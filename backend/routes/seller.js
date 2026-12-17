// backend/routes/seller.js
import express from "express";
import User from "../models/User.js";
import Payment from "../models/Payment.js";
import { protect, sellerOnly } from "../middleware/auth.js";
import {
  createSubaccount,
  createTransferRecipient,
  getSettlementHistory,
  fetchBalance,
} from "../lib/paystack.js";
import {
  tryFlushSellerPayout,
  syncSellerPayoutBreakdown,
  assertSellerCanWithdraw,
  getSellerPayoutMode,
  PAYSTACK_MIN_TRANSFER_GHS,
  PAYSTACK_TRANSFER_FEE_GHS,
} from "../lib/payouts.js";
import { bankCodeFor } from "../lib/momoBanks.js";

const router = express.Router();

router.use(protect, sellerOnly);

/* ---------------------------------------------------------------
   Never crash on missing user.
   --------------------------------------------------------------- */
function userIdOf(req) {
  const id = req.user?._id ?? req.user?.id ?? null;
  return id ? String(id) : null;
}

/* ---------------------------------------------------------------
   Normalize a Ghana MoMo number to the local format Paystack
   expects: 0XXXXXXXXX (10 digits, starting with 0).
   --------------------------------------------------------------- */
function normalizeGhMomo(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";

  if (digits.startsWith("233") && digits.length === 12) {
    return "0" + digits.slice(3);
  }
  if (digits.startsWith("0") && digits.length === 10) {
    return digits;
  }
  if (digits.length === 9) {
    return "0" + digits;
  }
  return digits;
}

function momoDigitsOnly(raw) {
  const local = normalizeGhMomo(raw);
  return local.replace(/\D/g, "").replace(/^0+/, "");
}

/* ---------------------------------------------------------------
   POST /api/seller/payout-setup

   Creates the Paystack subaccount + recipient so the seller can
   receive money. Idempotent on identical resubmission.

   NOTE: `hold: true` is NOT passed to Paystack. That flag blocks
   the first settlement until you manually verify the subaccount in
   the Paystack dashboard, which is what caused the `pending`
   payouts to never resolve. Without it, settlements follow the
   normal T+1 schedule.
   --------------------------------------------------------------- */
router.post("/payout-setup", async (req, res) => {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: "Not authenticated" });

    const { momoNetwork, momoNumber, momoAccountName } = req.body || {};
    if (!momoNetwork || !momoNumber || !momoAccountName) {
      return res.status(400).json({
        error: "Network, number and account name are all required.",
      });
    }

    const normalizedNumber = normalizeGhMomo(momoNumber);
    if (!normalizedNumber || normalizedNumber.length !== 10) {
      return res.status(400).json({
        error: "Enter a valid Ghana MoMo number (e.g. 0598361217).",
      });
    }

    const bankCode = bankCodeFor(momoNetwork);
    if (!bankCode) {
      return res.status(400).json({
        error: `Unsupported MoMo network "${momoNetwork}".`,
      });
    }

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: "Seller not found" });

    const sameNumber =
      momoDigitsOnly(user.momoNumber) === momoDigitsOnly(normalizedNumber);
    const sameNetwork =
      String(user.momoNetwork || "").trim() === String(momoNetwork).trim();
    const sameName =
      String(user.momoAccountName || "").trim().toUpperCase() ===
      String(momoAccountName).trim().toUpperCase();

    if (
      sameNumber &&
      sameNetwork &&
      sameName &&
      user.paystackSubaccountCode &&
      user.paystackRecipientCode
    ) {
      return res.json({
        success: true,
        subaccountCode: user.paystackSubaccountCode,
        recipientCode: user.paystackRecipientCode,
        momoNetwork: user.momoNetwork,
        momoNumber: user.momoNumber,
        momoAccountName: user.momoAccountName,
        unchanged: true,
      });
    }

    // -------- create Paystack objects --------
    // hold is deliberately NOT set. Default hold=false means the
    // first settlement lands on the regular T+1 schedule.
    const sub = await createSubaccount({
      businessName: momoAccountName,
      bankCode,
      accountNumber: normalizedNumber,
      percentageCharge: 0,
    });

    const rcpt = await createTransferRecipient({
      name: momoAccountName,
      accountNumber: normalizedNumber,
      bankCode,
    });

    user.momoNetwork = momoNetwork;
    user.momoNumber = normalizedNumber;
    user.momoAccountName = momoAccountName;
    user.paystackSubaccountCode = sub.subaccount_code || "";
    user.paystackRecipientCode = rcpt.recipient_code || "";
    user.paystackSubaccountCreatedAt = new Date();

    // Changing MoMo details invalidates the previous admin approval.
    user.payoutApproved = false;
    user.payoutApprovedAt = null;
    user.payoutApprovedBy = null;
    user.payoutApprovedNote = "";
    user.paystackAccountVerified = false;
    user.paystackAccountVerifiedAt = null;

    await user.save();

    try {
      await syncSellerPayoutBreakdown(user);
    } catch (syncErr) {
      console.warn(
        "[seller/payout-setup] breakdown sync failed (non-fatal):",
        syncErr?.message || syncErr
      );
    }

    return res.json({
      success: true,
      subaccountCode: user.paystackSubaccountCode,
      recipientCode: user.paystackRecipientCode,
      momoNetwork: user.momoNetwork,
      momoNumber: user.momoNumber,
      momoAccountName: user.momoAccountName,
    });
  } catch (err) {
    console.error("[seller/payout-setup]", err?.response?.data || err);
    return res
      .status(500)
      .json({ error: err.message || "Could not set up payouts." });
  }
});

/* ---------------------------------------------------------------
   PUT /api/seller/payout-settings
   Updates the MoMo text fields only. Does NOT recreate the
   Paystack subaccount/recipient. Invalidates approval if any
   identity field changes.
   --------------------------------------------------------------- */
router.put("/payout-settings", async (req, res) => {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: "Not authenticated" });

    const { momoNetwork, momoNumber, momoAccountName } = req.body || {};

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: "Seller not found" });

    let changed = false;

    if (momoNetwork && momoNetwork !== user.momoNetwork) {
      user.momoNetwork = momoNetwork;
      changed = true;
    }

    if (momoNumber) {
      const normalized = normalizeGhMomo(momoNumber);
      if (!normalized || normalized.length !== 10) {
        return res.status(400).json({
          error: "Enter a valid Ghana MoMo number (e.g. 0598361217).",
        });
      }
      if (momoDigitsOnly(normalized) !== momoDigitsOnly(user.momoNumber)) {
        user.momoNumber = normalized;
        changed = true;
      }
    }

    if (momoAccountName && momoAccountName !== user.momoAccountName) {
      user.momoAccountName = momoAccountName;
      changed = true;
    }

    if (changed) {
      user.payoutApproved = false;
      user.payoutApprovedAt = null;
      user.payoutApprovedBy = null;
      user.payoutApprovedNote = "";
      user.paystackAccountVerified = false;
      user.paystackAccountVerifiedAt = null;
    }

    await user.save();
    return res.json({ success: true, user });
  } catch (err) {
    console.error("[seller/payout-settings]", err);
    return res
      .status(500)
      .json({ error: err.message || "Could not update payout settings." });
  }
});

/* ---------------------------------------------------------------
   GET /api/seller/payout/balance

   White-labelled. Returns payoutMode so the frontend can decide
   whether to show the Withdraw button or the "Auto-paid after
   settlement" state.

   `pendingWithdrawals` lists withdrawal history entries whose
   status is still "pending" — these are transfers Paystack has
   accepted but not yet confirmed. The frontend should show them
   as "Processing" so the seller doesn't think the money vanished.

   `lastSettledPayoutAt` / `lastSettledPayoutAmountGHS` are the
   last CONFIRMED payout — set only by the transfer webhook.
   --------------------------------------------------------------- */
router.get("/payout/balance", async (req, res) => {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: "Not authenticated" });

    const seller = await User.findById(userId).lean();
    if (!seller) return res.status(404).json({ error: "Seller not found" });

    const payoutMode = getSellerPayoutMode(seller);
    const pending = Number(seller.pendingPayoutGHS || 0);
    const gate = assertSellerCanWithdraw(seller);

    const canWithdraw = !!gate.ok;
    const withdrawBlockedReason = gate.ok ? "" : gate.reason || "";

    // Platform-side pre-check: if Paystack's own available balance
    // can't cover a transfer + fee, warn the frontend so it can show
    // "payouts temporarily paused" instead of a confusing error.
    let platformHealthy = true;
    if (payoutMode === "escrow_transfer" && canWithdraw) {
      try {
        const bal = await fetchBalance();
        const required =
          Math.round(pending * 100) +
          Math.round(PAYSTACK_TRANSFER_FEE_GHS * 100);
        platformHealthy = bal.availablePesewas >= required;
      } catch {
        platformHealthy = true;
      }
    }

    const history = Array.isArray(seller.withdrawalHistory)
      ? seller.withdrawalHistory
      : [];

    // Pending = Paystack has accepted the transfer but hasn't
    // confirmed it yet. Show these to the seller so they can see
    // money is on the way.
    const pendingWithdrawals = history
      .filter((w) => w.status === "pending")
      .map((w) => ({
        amountGHS: Number(w.amountGHS || 0),
        requestedAt: w.requestedAt,
        transferCode: w.transferCode || "",
        reference: w.reference || "",
        initiatedBy: w.initiatedBy || "seller",
      }));

    return res.json({
      payoutMode,
      pendingPayoutGHS: pending,
      minimumTransferGHS: PAYSTACK_MIN_TRANSFER_GHS,
      canWithdraw,
      withdrawBlockedReason,
      recipientSetup: !!String(seller.paystackRecipientCode || "").trim(),
      platformHealthy,
      // NEW: transfers currently in flight
      pendingWithdrawals,
      breakdown: (seller.pendingPayoutBreakdown || []).map((b) => ({
        network: b.network || "",
        accountNumber: b.accountNumber || "",
        accountName: b.accountName || "",
        amountGHS: Number(b.amountGHS || 0),
        orderRefs: Array.isArray(b.orderRefs) ? b.orderRefs : [],
        lastAccruedAt: b.lastAccruedAt || null,
      })),
      // Confirmed payouts only — webhook sets these on transfer.success
      lastSettledPayoutAt: seller.lastPayoutAt || null,
      lastSettledPayoutAmountGHS: Number(seller.lastPayoutAmountGHS || 0),
      lastSettledPayoutReference: seller.lastPayoutReference || "",
      withdrawalHistory: history.slice(0, 20).map((w) => ({
        amountGHS: Number(w.amountGHS || 0),
        requestedAt: w.requestedAt,
        completedAt: w.completedAt,
        status: w.status, // "pending" | "success" | "failed"
        reference: w.reference,
        transferCode: w.transferCode || "",
        error: w.error,
        initiatedBy: w.initiatedBy || "seller",
      })),
    });
  } catch (err) {
    console.error("[seller/payout/balance]", err);
    return res
      .status(500)
      .json({ error: "Could not load payout balance." });
  }
});

/* ---------------------------------------------------------------
   GET /api/seller/payout/settlements

   Paystack settlement history for split-mode sellers. Returns []
   for escrow sellers (the frontend uses withdrawalHistory instead).
   --------------------------------------------------------------- */
router.get("/payout/settlements", async (req, res) => {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: "Not authenticated" });

    const seller = await User.findById(userId).lean();
    if (!seller) return res.status(404).json({ error: "Seller not found" });

    if (getSellerPayoutMode(seller) !== "split" || !seller.paystackSubaccountCode) {
      return res.json({ settlements: [] });
    }

    const settlements = await getSettlementHistory({
      subaccountCode: seller.paystackSubaccountCode,
    }).catch((e) => {
      console.warn("[seller/payout/settlements]", e.message);
      return [];
    });

    return res.json({ settlements });
  } catch (err) {
    console.error("[seller/payout/settlements]", err);
    return res
      .status(500)
      .json({ error: "Could not load settlements." });
  }
});

/* ---------------------------------------------------------------
   POST /api/seller/payout/withdraw
   Body: { amountGHS?: number }

   - Escrow sellers only. Split sellers get 403 split_mode.
   - amountGHS omitted → whole balance
   - amountGHS provided → partial withdrawal

   Returns 202 Accepted (not 200) because Paystack has only
   *accepted* the transfer request — the money has NOT moved yet.
   The webhook (transfer.success / transfer.failed) is the source
   of truth for whether it eventually succeeded.

   The response includes `pending: true` so the frontend can show
   "Processing — you'll get an SMS shortly" instead of "Done".
   --------------------------------------------------------------- */
router.post("/payout/withdraw", async (req, res) => {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: "Not authenticated" });

    const seller = await User.findById(userId);
    if (!seller) return res.status(404).json({ error: "Seller not found" });

    const gate = assertSellerCanWithdraw(seller);
    if (!gate.ok) {
      const status =
        gate.reason === "split_mode" ||
        gate.reason === "not_approved" ||
        gate.reason === "no_recipient"
          ? 403
          : 400;
      return res.status(status).json({
        message: gate.message,
        reason: gate.reason,
        payoutMode: gate.payoutMode || getSellerPayoutMode(seller),
        pendingGHS: gate.pendingGHS ?? Number(seller.pendingPayoutGHS || 0),
        minimumGHS: gate.minimumGHS ?? PAYSTACK_MIN_TRANSFER_GHS,
      });
    }

    let requestedAmount = Number(req.body?.amountGHS);
    if (!Number.isFinite(requestedAmount) || requestedAmount <= 0) {
      requestedAmount = Number(seller.pendingPayoutGHS || 0);
    }
    requestedAmount = Number(requestedAmount.toFixed(2));

    const pending = Number(seller.pendingPayoutGHS || 0);
    if (requestedAmount > pending) {
      return res.status(400).json({
        message: `You can withdraw up to GHS ${pending.toFixed(2)}.`,
        reason: "amount_exceeds_balance",
        pendingGHS: pending,
      });
    }
    if (requestedAmount < PAYSTACK_MIN_TRANSFER_GHS) {
      return res.status(400).json({
        message: `The minimum withdrawal is GHS ${PAYSTACK_MIN_TRANSFER_GHS}.`,
        reason: "below_minimum",
        pendingGHS: pending,
        minimumGHS: PAYSTACK_MIN_TRANSFER_GHS,
      });
    }

    // IMPORTANT: this only initiates the transfer. Paystack returns
    // "pending" here. The webhook confirms. `flush.pending === true`
    // means "accepted, not yet confirmed".
    const flush = await tryFlushSellerPayout(seller, {
      amountGHS: requestedAmount,
      initiatedBy: "seller",
    });

    if (!flush.flushed) {
      const copyByReason = {
        no_balance: "You have no balance to withdraw yet.",
        no_recipient:
          "Set up your MoMo payout account before withdrawing.",
        below_minimum: `The minimum withdrawal is GHS ${PAYSTACK_MIN_TRANSFER_GHS}.`,
        amount_exceeds_balance: `You can withdraw up to GHS ${pending.toFixed(2)}.`,
        split_mode:
          "Your payouts are sent directly to your MoMo by us after each order settles. No withdrawal is needed.",
        platform_balance_low:
          "Payouts are temporarily paused while we reconcile. Please try again in a few hours.",
        transfer_approval_required:
          "Your payout is pending approval and will be sent automatically once approved.",
        error:
          "We couldn't send your money right now. Please try again in a few minutes. If it persists, contact support.",
      };
      const httpStatus =
        flush.reason === "platform_balance_low" ||
        flush.reason === "transfer_approval_required"
          ? 503
          : 502;
      return res.status(httpStatus).json({
        message: copyByReason[flush.reason] || "Could not withdraw.",
        reason: flush.reason,
      });
    }

    // NOTE: DO NOT call markAccruedOrdersReleased here. The updated
    // tryFlushSellerPayout already flipped every affected order to
    // "releasing" and stamped payoutReference = transfer_code. The
    // transfer webhook will flip them to "released" on success, or
    // back to "accrued" on failure.
    //
    // 202 Accepted — Paystack has accepted the request, not paid yet.
    return res.status(202).json({
      ok: true,
      pending: true,
      message: `GHS ${flush.amountGHS.toFixed(
        2
      )} is on its way to your MoMo. You'll get a confirmation SMS from your network shortly.`,
      amountGHS: flush.amountGHS,
      transferCode: flush.transferCode || "",
      reference: flush.reference || "",
      affectedOrders: flush.affectedOrders || 0,
    });
  } catch (err) {
    console.error("[seller/payout/withdraw]", err);
    return res
      .status(500)
      .json({ error: err.message || "Could not withdraw." });
  }
});

/* ---------------------------------------------------------------
   GET /api/seller/payments — plan payment history
   --------------------------------------------------------------- */
router.get("/payments", async (req, res) => {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: "Not authenticated" });

    const user = await User.findById(userId).lean();
    if (!user) return res.status(404).json({ error: "Seller not found" });

    const payments = await Payment.find({ email: user.email }).sort({
      createdAt: -1,
    });
    return res.json({ payments });
  } catch (err) {
    console.error("[seller/payments]", err);
    return res
      .status(500)
      .json({ error: err.message || "Could not load payments." });
  }
});

/* ---------------------------------------------------------------
   POST /api/seller/auto-renew
   --------------------------------------------------------------- */
router.post("/auto-renew", async (req, res) => {
  try {
    const userId = userIdOf(req);
    if (!userId) return res.status(401).json({ error: "Not authenticated" });

    const { enabled } = req.body || {};
    const user = await User.findByIdAndUpdate(
      userId,
      { autoRenew: Boolean(enabled) },
      { new: true }
    );
    if (!user) return res.status(404).json({ error: "Seller not found" });

    return res.json({ success: true, autoRenew: user.autoRenew });
  } catch (err) {
    console.error("[seller/auto-renew]", err);
    return res
      .status(500)
      .json({ error: err.message || "Could not update auto-renew." });
  }
});

export default router;
// backend/lib/payouts.js
import Order from "../models/Order.js";
import User from "../models/User.js";
import {
  initiateTransfer,
  releaseSubaccountHold,
  fetchBalance,
  fetchTransferStatus,
} from "./paystack.js";
import { sweepScheduledReferralPayouts } from "./referrals.js";

/*
  Paystack Ghana's minimum transfer amount per MoMo transfer.
  We keep this at 1 GHS so sellers can withdraw small amounts.
  This is the ONLY place this constant lives — change it here and
  every route picks up the new value.
*/
export const PAYSTACK_MIN_TRANSFER_GHS = 1;

/*
  Paystack charges a flat GHS 1 per mobile money transfer in Ghana.
  Paid from the platform's Paystack balance, not deducted from the
  seller. Kept here so the admin dashboard can warn about shortfalls.
*/
export const PAYSTACK_TRANSFER_FEE_GHS = 1;

/*
  Determine the seller's effective payout mode.

    "split"           → Paystack pays the seller directly at settlement
                        (subaccount + transaction_charge on the order).
                        The seller NEVER calls /withdraw; the platform
                        never calls /transfer for them.

    "escrow_transfer" → legacy path. Buyer pays into the platform's
                        Paystack balance; the seller's share accrues in
                        pendingPayoutGHS and is later flushed with a
                        manual /transfer.

  A seller is on split mode iff they have an approved subaccount. If the
  admin later revokes payoutApproved, they fall back to escrow_transfer.
*/
export function getSellerPayoutMode(seller) {
  if (!seller) return "escrow_transfer";
  const hasSub =
    !!seller.paystackSubaccountCode &&
    String(seller.paystackSubaccountCode).trim().startsWith("ACCT_");
  if (!hasSub) return "escrow_transfer";
  return seller.payoutApproved ? "split" : "escrow_transfer";
}

/* ---------------------------------------------------------------
   Accrue `amountGHS` into the seller's pending bucket.
   Only relevant to escrow_transfer sellers. Split sellers have no
   pending bucket — their money is already routed by Paystack.
   --------------------------------------------------------------- */
export async function accrueSellerPayout({ seller, amountGHS, orderReference }) {
  if (!seller) throw new Error("accrueSellerPayout: seller missing");

  // Split sellers must never accumulate a pending balance.
  if (getSellerPayoutMode(seller) === "split") {
    return { accrued: 0, totalPending: 0, skipped: "split_mode" };
  }

  const amt = Number(amountGHS);
  if (!Number.isFinite(amt) || amt <= 0) {
    return { accrued: 0, totalPending: Number(seller.pendingPayoutGHS || 0) };
  }

  const network = String(seller.momoNetwork || "").trim();
  const accountNumber = String(seller.momoNumber || "").trim();
  const accountName = String(seller.momoAccountName || "").trim();
  const recipientCode = String(seller.paystackRecipientCode || "").trim();

  seller.pendingPayoutGHS = Number(
    ((Number(seller.pendingPayoutGHS) || 0) + amt).toFixed(2)
  );

  if (!Array.isArray(seller.pendingPayoutBreakdown)) {
    seller.pendingPayoutBreakdown = [];
  }

  const idx = seller.pendingPayoutBreakdown.findIndex(
    (b) =>
      String(b.network || "") === network &&
      String(b.accountNumber || "") === accountNumber
  );

  if (idx >= 0) {
    const b = seller.pendingPayoutBreakdown[idx];
    b.amountGHS = Number((Number(b.amountGHS || 0) + amt).toFixed(2));
    b.recipientCode = b.recipientCode || recipientCode;
    b.accountName = accountName || b.accountName || "";
    b.lastAccruedAt = new Date();
    if (orderReference && !b.orderRefs.includes(orderReference)) {
      b.orderRefs.push(orderReference);
    }
  } else {
    seller.pendingPayoutBreakdown.push({
      network,
      accountNumber,
      accountName,
      recipientCode,
      amountGHS: Number(amt.toFixed(2)),
      lastAccruedAt: new Date(),
      orderRefs: orderReference ? [orderReference] : [],
    });
  }

  await seller.save();
  return { accrued: amt, totalPending: seller.pendingPayoutGHS };
}

/* ---------------------------------------------------------------
   syncSellerPayoutBreakdown — collapse the breakdown to the current
   momo identity. Escrow_transfer only.
   --------------------------------------------------------------- */
export async function syncSellerPayoutBreakdown(seller) {
  if (!seller) throw new Error("syncSellerPayoutBreakdown: seller missing");
  if (getSellerPayoutMode(seller) === "split") {
    return { synced: false, reason: "split_mode" };
  }

  const pending = Number(seller.pendingPayoutGHS || 0);
  if (pending <= 0) return { synced: false, reason: "no_balance" };

  const network = String(seller.momoNetwork || "").trim();
  const accountNumber = String(seller.momoNumber || "").trim();
  const accountName = String(seller.momoAccountName || "").trim();
  const recipientCode = String(seller.paystackRecipientCode || "").trim();

  if (!recipientCode) {
    return { synced: false, reason: "no_recipient" };
  }

  const oldEntries = Array.isArray(seller.pendingPayoutBreakdown)
    ? seller.pendingPayoutBreakdown
    : [];

  const allRefs = new Set();
  for (const b of oldEntries) {
    if (Array.isArray(b.orderRefs)) {
      for (const r of b.orderRefs) allRefs.add(r);
    }
  }

  seller.pendingPayoutBreakdown = [
    {
      network,
      accountNumber,
      accountName,
      recipientCode,
      amountGHS: Number(pending.toFixed(2)),
      lastAccruedAt: new Date(),
      orderRefs: [...allRefs],
    },
  ];

  await seller.save();
  return {
    synced: true,
    totalPending: pending,
    recipientCode,
    accountName,
  };
}

/* ---------------------------------------------------------------
   THE single source of truth for "can this seller withdraw".
   --------------------------------------------------------------- */
export function assertSellerCanWithdraw(seller) {
  if (!seller) {
    return {
      ok: false,
      reason: "no_seller",
      message: "Seller not found.",
      payoutMode: "escrow_transfer",
    };
  }

  const payoutMode = getSellerPayoutMode(seller);

  if (payoutMode === "split") {
    return {
      ok: false,
      reason: "split_mode",
      message:
        "Your payouts are sent directly to your MoMo by Paystack after each order settles. No withdrawal is needed.",
      payoutMode,
      pendingGHS: 0,
      minimumGHS: PAYSTACK_MIN_TRANSFER_GHS,
    };
  }

  const pending = Number(seller.pendingPayoutGHS || 0);
  if (pending <= 0) {
    return {
      ok: false,
      reason: "no_balance",
      message: "You have no balance to withdraw yet.",
      payoutMode,
      pendingGHS: 0,
      minimumGHS: PAYSTACK_MIN_TRANSFER_GHS,
    };
  }

  if (pending < PAYSTACK_MIN_TRANSFER_GHS) {
    return {
      ok: false,
      reason: "below_minimum",
      message: `Your balance is GHS ${pending.toFixed(
        2
      )}. The minimum withdrawal is GHS ${PAYSTACK_MIN_TRANSFER_GHS}.`,
      payoutMode,
      pendingGHS: pending,
      minimumGHS: PAYSTACK_MIN_TRANSFER_GHS,
    };
  }

  const recipientCode = String(seller.paystackRecipientCode || "").trim();
  if (!recipientCode) {
    return {
      ok: false,
      reason: "no_recipient",
      message:
        "Set up your MoMo payout account first (network, number and account name).",
      payoutMode,
    };
  }

  if (!seller.payoutApproved) {
    return {
      ok: false,
      reason: "not_approved",
      message:
        "Your payout account is still being reviewed. You'll be able to withdraw as soon as it's approved — usually within a few hours.",
      payoutMode,
    };
  }

  return { ok: true, pendingGHS: pending, payoutMode };
}

/* ---------------------------------------------------------------
   tryFlushSellerPayout — escrow_transfer ONLY.

   CRITICAL CHANGE:
   This function used to mark the withdrawal as `status: "success"`
   and every accrued order as `payoutStatus: "released"` the moment
   Paystack's /transfer endpoint returned. But Paystack returns
   `{ status: "pending" }` at that point — the money has NOT moved
   yet. The truth arrives later via the `transfer.success` /
   `transfer.failed` webhook.

   Now:
     - Withdrawal history entry is written as `status: "pending"`.
     - Every accrued order is flipped to `payoutStatus: "releasing"`
       with `payoutReference = transfer_code` so the webhook can find
       it by transfer_code (Paystack sends transfer_code in the
       event payload, not our custom reference).
     - `seller.lastPayout*` fields are LEFT UNTOUCHED — the webhook
       sets them on real success.
     - Returns { flushed: true, pending: true, ... }. Callers MUST
       check `pending` before doing anything that assumes completion.
   --------------------------------------------------------------- */
export async function tryFlushSellerPayout(seller, opts = {}) {
  if (!seller) return { flushed: false, reason: "no_seller" };

  if (getSellerPayoutMode(seller) === "split") {
    return { flushed: false, reason: "split_mode" };
  }

  const pending = Number(seller.pendingPayoutGHS || 0);
  if (pending <= 0) return { flushed: false, reason: "no_balance" };

  let amountGHS = Number(opts.amountGHS);
  if (!Number.isFinite(amountGHS) || amountGHS <= 0) {
    amountGHS = pending;
  }
  amountGHS = Number(amountGHS.toFixed(2));

  if (amountGHS > pending) {
    return {
      flushed: false,
      reason: "amount_exceeds_balance",
      pendingGHS: pending,
      requestedGHS: amountGHS,
    };
  }

  if (amountGHS < PAYSTACK_MIN_TRANSFER_GHS) {
    return {
      flushed: false,
      reason: "below_minimum",
      pendingGHS: pending,
      requestedGHS: amountGHS,
      minimumGHS: PAYSTACK_MIN_TRANSFER_GHS,
    };
  }

  const recipientCode = String(seller.paystackRecipientCode || "").trim();
  if (!recipientCode) return { flushed: false, reason: "no_recipient" };

  // Pre-check the platform's Paystack available balance.
  try {
    const bal = await fetchBalance();
    const requiredPesewas =
      Math.round(amountGHS * 100) +
      Math.round(PAYSTACK_TRANSFER_FEE_GHS * 100);
    if (bal.availablePesewas < requiredPesewas) {
      return {
        flushed: false,
        reason: "platform_balance_low",
        requiredGHS: requiredPesewas / 100,
        availableGHS: bal.availablePesewas / 100,
        message:
          "Payouts are temporarily paused while we reconcile with Paystack. Please try again in a few hours.",
      };
    }
  } catch (balErr) {
    console.warn("[payouts] balance pre-check failed:", balErr.message);
  }

  const amountPesewas = Math.round(amountGHS * 100);

  // Drain BEFORE calling Paystack to prevent a concurrent double-spend.
  seller.pendingPayoutGHS = Number((pending - amountGHS).toFixed(2));
  await seller.save();

  let transfer = null;
  try {
    transfer = await initiateTransfer({
      amountPesewas,
      recipientCode,
      reason: `Emco seller payout — ${seller._id}`,
      reference: `payout_${seller._id}_${Date.now()}`,
    });
  } catch (err) {
    // Restore the bucket so the seller can retry.
    seller.pendingPayoutGHS = Number(
      ((Number(seller.pendingPayoutGHS) || 0) + amountGHS).toFixed(2)
    );
    await seller.save();

    const psData = err?.response?.data || {};
    const psMessage = psData?.message || "";

    if (/balance is not enough|insufficient/i.test(psMessage)) {
      return {
        flushed: false,
        reason: "platform_balance_low",
        message:
          "Payouts are temporarily paused while we reconcile with Paystack. Please try again in a few hours.",
        error: psMessage,
      };
    }

    if (/otp/i.test(psMessage) || /requires.?approval/i.test(psMessage)) {
      return {
        flushed: false,
        reason: "transfer_approval_required",
        message:
          "Your payout is pending approval on Paystack. It will be sent automatically once approved.",
        error: psMessage,
      };
    }

    return {
      flushed: false,
      reason: "error",
      error: psMessage || err.message || "Transfer failed",
    };
  }

  // ----- Paystack accepted the transfer (status: "pending") -----
  // The money has NOT moved yet. Record everything as pending, stamp
  // the transfer_code on orders so the webhook can find them, and
  // leave lastPayout* for the webhook to fill in.

  const transferCode =
    transfer?.transfer_code || transfer?.transferCode || "";
  const transferReference = transfer?.reference || "";

  // Re-proportion the breakdown so remaining buckets reflect the
  // amount that was sent.
  const breakdown = Array.isArray(seller.pendingPayoutBreakdown)
    ? seller.pendingPayoutBreakdown
    : [];
  let remaining = amountGHS;
  for (const b of breakdown) {
    if (remaining <= 0) break;
    const bucket = Number(b.amountGHS || 0);
    if (bucket <= 0) continue;
    const take = Math.min(bucket, remaining);
    b.amountGHS = Number((bucket - take).toFixed(2));
    remaining = Number((remaining - take).toFixed(2));
  }
  seller.pendingPayoutBreakdown = breakdown.filter(
    (b) => Number(b.amountGHS || 0) > 0
  );

  // Withdrawal history — status: pending. completedAt null.
  const history = Array.isArray(seller.withdrawalHistory)
    ? seller.withdrawalHistory
    : [];
  history.unshift({
    amountGHS,
    requestedAt: new Date(),
    completedAt: null,
    status: "pending",
    transferCode,
    reference: transferReference,
    error: "",
    initiatedBy: opts.initiatedBy === "admin" ? "admin" : "seller",
  });
  seller.withdrawalHistory = history.slice(0, 100);

  // Record the transfer_code so it's traceable even before the webhook.
  // DO NOT set lastPayoutAt / lastPayoutAmountGHS — those mean "actually
  // received", which hasn't happened yet.
  seller.lastPayoutReference = transferCode || transferReference || "";

  await seller.save();

  // Flip every accrued order for this seller to "releasing" and
  // stamp the transfer_code onto payoutReference so the webhook's
  // transfer.success/failed handler can match it back. The webhook
  // uses `payoutReference` for the lookup.
  let affected = 0;
  try {
    const res = await Order.updateMany(
      {
        sellerId: seller._id,
        payoutStatus: "accrued",
      },
      {
        $set: {
          payoutStatus: "releasing",
          payoutReference: transferCode || transferReference,
          payoutError: "",
        },
        $push: {
          statusHistory: {
            status: "delivered",
            by: "system",
            note: `Transfer initiated (GHS ${Number(amountGHS).toFixed(
              2
            )}) — awaiting Paystack confirmation`,
            at: new Date(),
          },
        },
      }
    );
    affected = res.modifiedCount || 0;
  } catch (e) {
    console.error(
      "[payouts] failed to mark orders as releasing:",
      e.message
    );
    // Non-fatal — the webhook will still find the orders by
    // payoutReference once we know the transfer_code. If it can't
    // find them, the sweep's reconcilePendingTransfer() will catch
    // them on the next pass.
  }

  // Best-effort subaccount hold release (unchanged — for legacy
  // flows where a subaccount was created with hold: true).
  try {
    if (seller.paystackSubaccountCode) {
      await releaseSubaccountHold(seller.paystackSubaccountCode);
    }
  } catch (holdErr) {
    console.warn(
      "[payouts] subaccount release failed (non-fatal):",
      holdErr.message
    );
  }

  return {
    flushed: true,
    pending: true, // ← callers must honour this
    amountGHS,
    transferCode,
    reference: transferReference,
    affectedOrders: affected,
  };
}

/* ---------------------------------------------------------------
   reconcilePendingTransfer — called from the sweep to recover
   missed webhooks.

   Given a seller with pending withdrawals in their history, ask
   Paystack for the truth on each transfer_code, then:

     - success   → flip orders to "released" and stamp lastPayout*
     - failed    → flip orders back to "accrued" for retry
     - reversed  → same as failed
     - pending   → do nothing, wait for next sweep
     - unknown   → do nothing
   --------------------------------------------------------------- */
export async function reconcilePendingTransfer(seller, { transferCode }) {
  if (!seller || !transferCode) {
    return { ok: false, reason: "missing_input" };
  }

  // Find the history entry.
  const history = Array.isArray(seller.withdrawalHistory)
    ? seller.withdrawalHistory
    : [];
  const idx = history.findIndex(
    (w) => w.transferCode === transferCode && w.status === "pending"
  );
  if (idx < 0) {
    return { ok: false, reason: "no_pending_entry" };
  }

  let status;
  try {
    status = await fetchTransferStatus({ transferCode });
  } catch (err) {
    console.warn(
      "[payouts] reconcile fetchTransferStatus failed:",
      err.message
    );
    return { ok: false, reason: "paystack_unreachable" };
  }

  const entry = history[idx];

  if (status.status === "success") {
    entry.status = "success";
    entry.completedAt = new Date();
    entry.error = "";

    seller.lastPayoutAt = new Date();
    seller.lastPayoutAmountGHS = Number(entry.amountGHS || 0);
    seller.lastPayoutReference = transferCode;

    await seller.save();

    // Flip orders covered by this transfer.
    await Order.updateMany(
      {
        sellerId: seller._id,
        payoutReference: transferCode,
        payoutStatus: "releasing",
      },
      {
        $set: {
          payoutStatus: "released",
          payoutAt: new Date(),
          payoutError: "",
          releasedByTransferRef: transferCode,
        },
        $push: {
          statusHistory: {
            status: "delivered",
            by: "system",
            note: `Transfer confirmed via reconcile (${transferCode})`,
            at: new Date(),
          },
        },
      }
    );

    return { ok: true, status: "success" };
  }

  if (status.status === "failed" || status.status === "reversed") {
    entry.status = "failed";
    entry.completedAt = null;
    entry.error = status.reason || status.status;

    // Restore the seller's bucket so they can retry.
    seller.pendingPayoutGHS = Number(
      (
        Number(seller.pendingPayoutGHS || 0) + Number(entry.amountGHS || 0)
      ).toFixed(2)
    );

    // Rebuild a matching breakdown bucket. Use the current momo
    // identity — the previous breakdown was zeroed out.
    if (!Array.isArray(seller.pendingPayoutBreakdown)) {
      seller.pendingPayoutBreakdown = [];
    }
    seller.pendingPayoutBreakdown.push({
      network: seller.momoNetwork || "",
      accountNumber: seller.momoNumber || "",
      accountName: seller.momoAccountName || "",
      recipientCode: seller.paystackRecipientCode || "",
      amountGHS: Number(entry.amountGHS || 0),
      lastAccruedAt: new Date(),
      orderRefs: [],
    });

    await seller.save();

    // Move orders back to accrued so they're retryable.
    await Order.updateMany(
      {
        sellerId: seller._id,
        payoutReference: transferCode,
        payoutStatus: "releasing",
      },
      {
        $set: {
          payoutStatus: "accrued",
          payoutReference: "",
          payoutError: status.reason || `Transfer ${status.status}`,
        },
        $push: {
          statusHistory: {
            status: "delivered",
            by: "system",
            note: `Transfer failed (${status.status}); re-queued for retry`,
            at: new Date(),
          },
        },
      }
    );

    return { ok: true, status: "failed" };
  }

  // pending / unknown → leave it. Webhook or next sweep will handle.
  return { ok: true, status: status.status };
}

/* ---------------------------------------------------------------
   findSellerByTransferCode — used by the transfer webhook to
   reverse-lookup a seller + orders from a transfer_code.

   Returns { seller, orders: [...] } or null.
   --------------------------------------------------------------- */
export async function findSellerByTransferCode(transferCode) {
  if (!transferCode) return null;

  // Primary lookup: an order still in "releasing" state carries this
  // transfer_code in payoutReference.
  const order = await Order.findOne({
    payoutReference: transferCode,
    payoutStatus: "releasing",
  }).lean();

  let sellerId = order?.sellerId;
  if (!sellerId) {
    // Fallback: a seller whose withdrawalHistory has a pending entry
    // with this transferCode.
    const seller = await User.findOne({
      "withdrawalHistory.transferCode": transferCode,
      "withdrawalHistory.status": "pending",
    }).select("_id");
    sellerId = seller?._id;
  }

  if (!sellerId) return null;

  const seller = await User.findById(sellerId);
  if (!seller) return null;

  const orders = await Order.find({
    sellerId: seller._id,
    payoutReference: transferCode,
  })
    .select("_id payoutStatus sellerPayoutGHS")
    .lean();

  return { seller, orders };
}

/* ---------------------------------------------------------------
   markAccruedOrdersReleased — DEPRECATED, kept for reference.

   This function was the source of the bug: it flipped every accrued
   order to "released" the moment /transfer returned — but Paystack
   returns "pending" at that point, so the money hadn't moved yet.
   The webhook (transfer.success/failed) is now the sole source of
   truth for whether a transfer actually completed.

   New callers should instead rely on:
     - tryFlushSellerPayout which sets "releasing"
     - the transfer webhook which sets "released" or "failed"
     - reconcilePendingTransfer for missed webhooks

   Do NOT call this function from anywhere. It exists only so old
   imports don't break at build time; delete it in the next major
   release.
   --------------------------------------------------------------- */
export async function markAccruedOrdersReleased(seller, flush) {
  // Intentionally a no-op. See docstring above.
  void seller;
  void flush;
  console.warn(
    "[payouts] markAccruedOrdersReleased called — this is deprecated. " +
      "The transfer webhook is now the source of truth for payout completion."
  );
  return 0;
}

/* ---------------------------------------------------------------
   runPayoutSweep — THE hourly sweep entry point.

   If you already have a sweep function elsewhere (e.g. in
   routes/payouts.js or a cron script), have it call this. It does:

     1. Reconcile every seller whose withdrawalHistory has a
        pending entry (transfer.success/failed webhooks may have
        been missed).
     2. Pay out any T+1 scheduled referral earnings whose window
        has elapsed.

   Returns a summary object for logging.
   --------------------------------------------------------------- */
export async function runPayoutSweep() {
  const summary = {
    reconciledSellers: 0,
    reconcileOk: 0,
    reconcileFailed: 0,
    referralResults: [],
    referralOk: 0,
    referralFailed: 0,
  };

  // ---- 1. Reconcile pending seller transfers ----
  try {
    const sellers = await User.find({
      "withdrawalHistory.status": "pending",
    }).select("_id email withdrawalHistory");

    summary.reconciledSellers = sellers.length;

    for (const seller of sellers) {
      const pendingEntries = (seller.withdrawalHistory || []).filter(
        (w) => w.status === "pending" && w.transferCode
      );
      for (const entry of pendingEntries) {
        try {
          const res = await reconcilePendingTransfer(seller, {
            transferCode: entry.transferCode,
          });
          if (res?.ok) {
            summary.reconcileOk += 1;
          } else {
            summary.reconcileFailed += 1;
          }
        } catch (err) {
          summary.reconcileFailed += 1;
          console.error(
            `[sweep] reconcile failed for seller ${seller._id}:`,
            err.message
          );
        }
      }
    }
  } catch (err) {
    console.error("[sweep] seller reconcile loop failed:", err.message);
  }

  // ---- 2. Pay out scheduled referral earnings (T+1) ----
  try {
    const results = await sweepScheduledReferralPayouts();
    summary.referralResults = results;
    for (const r of results) {
      if (r.ok) summary.referralOk += 1;
      else summary.referralFailed += 1;
    }
  } catch (err) {
    console.error("[sweep] referral payout sweep failed:", err.message);
  }

  return summary;
}
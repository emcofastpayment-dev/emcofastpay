// backend/routes/payments.js
import express from "express";
import crypto from "crypto";
import User from "../models/User.js";
import Payment from "../models/Payment.js";
import PaystackEvent from "../models/PaystackEvent.js";
import Order from "../models/Order.js";
import { protect } from "../middleware/auth.js";
import {
  initializeTransaction,
  verifyTransaction,
  verifyTransactionDetailed,
} from "../lib/paystack.js";
import {
  accrueSellerPayout,
  getSellerPayoutMode,
  findSellerByTransferCode,
} from "../lib/payouts.js";
import { PLANS } from "../lib/plans.js";
import { creditReferralFromPlan } from "../lib/referrals.js";

const router = express.Router();

/* ---------------------------------------------------------------
   activatePlan — idempotent under concurrency.
   Also fires the referral credit for the referee's referrer.
   --------------------------------------------------------------- */
async function activatePlan({ user, planId, reference, tx }) {
  const plan = PLANS[planId];
  if (!plan) throw new Error(`Unknown plan: ${planId}`);

  const now = Date.now();
  const durationMs = plan.durationDays
    ? plan.durationDays * 24 * 60 * 60 * 1000
    : null;

  let claimed = null;
  try {
    claimed = await Payment.findOneAndUpdate(
      { reference },
      {
        $setOnInsert: {
          email: user.email,
          planId,
          planName: plan.name,
          amountGHS: plan.priceGHS,
          reference,
          action: user.plan === planId ? "renewal" : "initial",
          durationDays: plan.durationDays,
          commissionRate: plan.commission,
        },
      },
      { upsert: true, new: true, lean: true }
    );
  } catch (err) {
    if (err?.code === 11000) {
      const existing = await Payment.findOne({ reference }).lean();
      return existing;
    }
    throw err;
  }

  const wasJustInserted =
    claimed &&
    Math.abs(new Date(claimed.createdAt).getTime() - Date.now()) < 5000;

  if (!wasJustInserted) return claimed;

  const base =
    user.plan === planId && user.planExpiresAt && user.planExpiresAt > now
      ? user.planExpiresAt
      : now;
  const expiresAt = durationMs ? base + durationMs : null;

  user.plan = planId;
  user.planExpiresAt = expiresAt;
  user.planActivatedAt = new Date();
  user.termsAcceptedAt = user.termsAcceptedAt || new Date();
  user.commissionRate = plan.commission;
  user.autoRenew = plan.priceGHS > 0;
  user.lastPaymentRef = reference || "";
  user.lastPaymentAmountGHS = plan.priceGHS;
  await user.save();

  /* ---------------------------------------------------------------
     REFERRAL CREDIT
     ---------------------------------------------------------------
     Fires exactly once per payment reference. creditReferralFromPlan
     is itself idempotent (unique sourceKey `plan_${reference}`), but
     we gate on `wasJustInserted` so webhook retries don't even reach
     it. Non-fatal: a referral failure must never break plan activation.
     --------------------------------------------------------------- */
  if (plan.priceGHS > 0) {
    try {
      await creditReferralFromPlan({
        refereeId: user._id,
        paymentReference: reference,
        planId,
        planName: plan.name,
        planPriceGHS: plan.priceGHS,
      });
    } catch (refErr) {
      console.error(
        "[payments/activatePlan] referral credit failed (non-fatal):",
        refErr
      );
    }
  }

  return claimed;
}

/* ---------------------------------------------------------------
   POST /api/payments/initialize-plan
   --------------------------------------------------------------- */
router.post("/initialize-plan", protect, async (req, res) => {
  try {
    const { planId } = req.body || {};
    const plan = PLANS[planId];
    if (!plan) return res.status(400).json({ message: "Unknown plan." });
    if (plan.priceGHS <= 0) {
      return res
        .status(400)
        .json({ message: "Free plan does not require payment." });
    }

    const reference = `plan_${req.user._id}_${planId}_${Date.now()}`;
    const callbackUrl = `${process.env.FRONTEND_URL}/seller/plan?ref=${encodeURIComponent(
      reference
    )}`;

    const tx = await initializeTransaction({
      email: req.user.email,
      amountPesewas: Math.round(plan.priceGHS * 100),
      reference,
      callbackUrl,
      metadata: {
        kind: "plan",
        planId,
        userId: String(req.user._id),
        custom_fields: [
          { display_name: "Plan", variable_name: "plan", value: plan.name },
          { display_name: "Seller", variable_name: "seller", value: req.user.email },
        ],
      },
    });

    return res.json({
      authorizationUrl: tx.authorization_url,
      reference: tx.reference,
    });
  } catch (err) {
    console.error("[payments/initialize-plan]", err?.response?.data || err);
    return res
      .status(500)
      .json({ message: "Could not start payment. Try again." });
  }
});

/* ---------------------------------------------------------------
   Shared plan verification logic.
   --------------------------------------------------------------- */
async function verifyPlanForUser(req, res) {
  const { reference } = req.params.reference ? req.params : req.body || {};
  if (!reference) {
    return res.status(400).json({ ok: false, message: "Missing reference." });
  }

  try {
    const result = await verifyTransactionDetailed(reference);

    if (!result.paid) {
      if (!result.retryable) {
        try {
          await PaystackEvent.updateOne(
            { eventKey: `verify_${reference}_${result.status}` },
            {
              $setOnInsert: {
                eventKey: `verify_${reference}_${result.status}`,
                reference,
                kind: "plan",
                status: result.status,
                amountPesewas: result.tx?.amount ?? 0,
                currency: result.tx?.currency ?? "GHS",
                channel: result.tx?.channel ?? "",
                email: result.tx?.customer?.email ?? req.user.email,
                metadata: result.tx?.metadata || {},
                verifiedAt: new Date(),
              },
            },
            { upsert: true }
          );
        } catch {
          /* non-fatal */
        }
      }
      return res.status(result.retryable ? 202 : 402).json({
        ok: false,
        status: result.status,
        paystackStatus: result.status,
        retryable: result.retryable,
        message: `Payment not successful (status: ${result.status})`,
      });
    }

    const tx = result.tx;

    const metaUser = tx?.metadata?.userId;
    if (metaUser && String(metaUser) !== String(req.user._id)) {
      return res
        .status(403)
        .json({ ok: false, message: "This payment belongs to another account." });
    }

    const planId = tx?.metadata?.planId;
    if (!planId || !PLANS[planId]) {
      return res
        .status(400)
        .json({ ok: false, message: "Payment has no plan attached." });
    }

    const expectedPesewas = Math.round(PLANS[planId].priceGHS * 100);
    if (tx.amount !== expectedPesewas) {
      return res
        .status(400)
        .json({ ok: false, message: "Payment amount does not match the plan." });
    }

    try {
      await PaystackEvent.updateOne(
        { eventKey: `verify_${reference}_success` },
        {
          $setOnInsert: {
            eventKey: `verify_${reference}_success`,
            reference: tx.reference,
            kind: "plan",
            amountPesewas: tx.amount,
            currency: tx.currency,
            status: tx.status,
            channel: tx.channel,
            email: tx.customer?.email || req.user.email,
            metadata: tx.metadata || {},
            verifiedAt: new Date(),
          },
        },
        { upsert: true }
      );
    } catch {
      /* non-fatal */
    }

    await activatePlan({
      user: req.user,
      planId,
      reference: tx.reference,
      tx,
    });

    const fresh = await User.findById(req.user._id).lean();
    return res.json({
      ok: true,
      status: "paid",
      user: fresh,
      reference: tx.reference,
      amountGHS: tx.amount / 100,
    });
  } catch (err) {
    console.error("[payments/verify]", err?.response?.data || err);
    return res.status(err.status || 502).json({
      ok: false,
      status: "error",
      paystackStatus: "error",
      retryable: true,
      message: err.message || "Could not verify payment.",
    });
  }
}

router.get("/verify/:reference", protect, verifyPlanForUser);
router.post("/verify-plan", protect, verifyPlanForUser);

/* ---------------------------------------------------------------
   POST /api/payments/webhook   — Paystack → us.

   ⚠️  MUST be mounted with express.raw BEFORE express.json().
   --------------------------------------------------------------- */
router.post("/webhook", async (req, res) => {
  try {
    const secret = process.env.PAYSTACK_SECRET_KEY;
    if (!secret) {
      console.error("[payments/webhook] PAYSTACK_SECRET_KEY missing");
      return res.status(500).send("Server misconfigured");
    }

    let raw;
    let event;
    if (Buffer.isBuffer(req.body)) {
      raw = req.body;
      try {
        event = JSON.parse(raw.toString("utf8"));
      } catch {
        return res.status(400).send("Invalid JSON");
      }
    } else {
      console.warn(
        "[payments/webhook] req.body is not raw — mount this route with express.raw BEFORE express.json(). Falling back to JSON.stringify which may break signature verification."
      );
      event = req.body;
      raw = Buffer.from(JSON.stringify(event));
    }

    const signature = req.headers["x-paystack-signature"];
    if (!signature) return res.status(400).send("Missing signature");

    const hash = crypto.createHmac("sha512", secret).update(raw).digest("hex");
    if (hash !== signature) {
      console.warn("[payments/webhook] invalid signature");
      return res.status(401).send("Invalid signature");
    }

    const tx = event?.data;
    if (!tx) return res.sendStatus(200);

    const eventKey =
      String(tx.id || "") ||
      `${tx.reference || ""}:${event?.event || ""}:${tx.status || ""}`;
    if (!eventKey) return res.sendStatus(200);

    try {
      await PaystackEvent.create({
        eventKey,
        reference: tx.reference || "",
        kind: tx?.metadata?.kind || "unknown",
        amountPesewas: tx.amount || 0,
        currency: tx.currency || "GHS",
        status: tx.status || event?.event || "",
        channel: tx.channel || "",
        email: tx.customer?.email || "",
        metadata: tx.metadata || {},
        verifiedAt: new Date(),
      });
    } catch (err) {
      if (err?.code === 11000) return res.sendStatus(200);
      throw err;
    }

    switch (event.event) {
      /* ============================================================
         charge.success
         ============================================================ */
      case "charge.success": {
        // --- Plan payment ---
        if (tx?.metadata?.kind === "plan" && tx?.metadata?.userId) {
          const user = await User.findById(tx.metadata.userId);
          if (user) {
            try {
              await activatePlan({
                user,
                planId: tx.metadata.planId,
                reference: tx.reference,
                tx,
              });
            } catch (e) {
              console.error("[payments/webhook] activatePlan failed", e);
            }
          }
        }

        // --- Order payment ---
        if (tx?.metadata?.kind === "order" || tx?.metadata?.orderId) {
          let order = null;
          if (tx.metadata.orderId) {
            order = await Order.findById(tx.metadata.orderId);
          }
          if (!order && tx.reference) {
            order = await Order.findOne({ paymentReference: tx.reference });
          }

          if (order && order.paymentStatus !== "paid") {
            const expected = Math.round(Number(order.totalGHS) * 100);

            if (tx.amount !== expected) {
              order.paymentStatus = "failed";
              order.payoutError = `Amount mismatch on webhook: expected ${expected}, got ${tx.amount}`;
              order.statusHistory = [
                ...(order.statusHistory || []),
                {
                  status: "failed",
                  by: "system",
                  note: "Webhook: amount mismatch",
                },
              ];
              await order.save();
            } else {
              order.paymentStatus = "paid";
              order.paidAt = new Date();
              order.paymentChannel = tx.channel || order.paymentChannel || "";
              if (order.status === "pending_payment") order.status = "paid";

              const paymentModel =
                order.paymentModel ||
                (order.sellerId &&
                tx?.subaccount &&
                String(tx.subaccount.account_code || "").startsWith("ACCT_")
                  ? "split"
                  : "escrow_transfer");

              order.paymentModel = paymentModel;

              if (paymentModel === "split") {
                order.payoutStatus = "releasing";
                order.payoutReference = tx.reference || "";
                order.payoutAt = null;
                order.payoutError = "";
                order.statusHistory = [
                  ...(order.statusHistory || []),
                  {
                    status: "paid",
                    by: "system",
                    note: "Webhook: charge.success (split payout to subaccount)",
                  },
                ];
                await order.save();
              } else {
                const alreadyAccrued = order.payoutStatus === "accrued";
                order.statusHistory = [
                  ...(order.statusHistory || []),
                  {
                    status: "paid",
                    by: "system",
                    note: alreadyAccrued
                      ? "Webhook: charge.success (already accrued — idempotent)"
                      : "Webhook: charge.success (escrow accrual)",
                  },
                ];
                await order.save();

                const payoutGHS = Number(order.sellerPayoutGHS || 0);
                if (payoutGHS > 0 && !alreadyAccrued) {
                  try {
                    const seller = await User.findById(order.sellerId);
                    if (seller) {
                      if (getSellerPayoutMode(seller) === "escrow_transfer") {
                        await accrueSellerPayout({
                          seller,
                          amountGHS: payoutGHS,
                          orderReference: tx.reference || "",
                        });
                        order.payoutStatus = "accrued";
                        await order.save();
                      } else {
                        order.paymentModel = "split";
                        order.payoutStatus = "releasing";
                        order.payoutReference = tx.reference || "";
                        await order.save();
                      }
                    }
                  } catch (accErr) {
                    console.error(
                      "[payments/webhook] accrueSellerPayout failed",
                      accErr
                    );
                    order.payoutStatus = "held";
                    order.payoutError = String(accErr.message || accErr);
                    await order.save();
                  }
                }
              }
            }
          }
        }
        break;
      }

      /* ============================================================
         charge.failed
         ============================================================ */
      case "charge.failed": {
        if (tx?.metadata?.orderId) {
          const order = await Order.findById(tx.metadata.orderId);
          if (order && order.paymentStatus === "pending") {
            order.paymentStatus = "failed";
            order.statusHistory = [
              ...(order.statusHistory || []),
              {
                status: "failed",
                by: "system",
                note: "Webhook: charge.failed",
              },
            ];
            await order.save();
          }
        }
        break;
      }

      /* ============================================================
         transfer.success / failed / reversed
         ============================================================ */
      case "transfer.success":
      case "transfer.failed":
      case "transfer.reversed": {
        const eventSuccess = event.event === "transfer.success";
        const transferCode = tx?.transfer_code || "";
        const ref = tx?.reference || "";
        const subaccountCode =
          tx?.subaccount?.subaccount_code ||
          tx?.recipient?.details?.subaccount ||
          "";

        const nextStatus = eventSuccess
          ? "released"
          : "failed";

        let orders = [];
        if (transferCode) {
          orders = await Order.find({
            payoutReference: transferCode,
            payoutStatus: "releasing",
          });
        }
        if (!orders.length && ref) {
          orders = await Order.find({
            payoutReference: ref,
            payoutStatus: "releasing",
          });
        }

        if (orders.length > 0) {
          const failureReason = eventSuccess
            ? ""
            : tx?.reason || tx?.failures?.message || event.event;

          for (const order of orders) {
            order.payoutStatus = nextStatus;
            order.payoutAt = eventSuccess ? new Date() : null;
            order.payoutError = failureReason;
            order.statusHistory = [
              ...(order.statusHistory || []),
              {
                status: order.status,
                by: "system",
                note: `Webhook: ${event.event} (${
                  transferCode || ref
                })`,
                at: new Date(),
              },
            ];
            await order.save();
          }
        }

        let seller = null;
        if (transferCode) {
          const resolved = await findSellerByTransferCode(transferCode);
          if (resolved?.seller) seller = resolved.seller;
        }
        if (!seller && ref) {
          seller = await User.findOne({
            "withdrawalHistory.reference": ref,
            "withdrawalHistory.status": "pending",
          });
        }
        if (!seller && subaccountCode) {
          seller = await User.findOne({
            paystackSubaccountCode: subaccountCode,
          });
        }

        if (seller) {
          const history = Array.isArray(seller.withdrawalHistory)
            ? seller.withdrawalHistory
            : [];
          const entryIdx = history.findIndex(
            (w) =>
              (w.status === "pending" &&
                (w.transferCode === transferCode ||
                  w.reference === ref)) ||
              (subaccountCode && w.transferCode === transferCode)
          );

          if (entryIdx >= 0) {
            history[entryIdx].status = eventSuccess ? "success" : "failed";
            history[entryIdx].completedAt = eventSuccess ? new Date() : null;
            history[entryIdx].error = eventSuccess
              ? ""
              : tx?.reason || event.event;
            seller.withdrawalHistory = history;
          } else if (subaccountCode) {
            history.unshift({
              amountGHS: Number(tx.amount || 0) / 100,
              requestedAt: new Date(),
              completedAt: eventSuccess ? new Date() : null,
              status: eventSuccess ? "success" : "failed",
              transferCode,
              reference: ref,
              error: eventSuccess ? "" : tx?.reason || event.event,
              initiatedBy: "seller",
            });
            seller.withdrawalHistory = history.slice(0, 100);
          }

          if (eventSuccess) {
            seller.lastPayoutAt = new Date();
            seller.lastPayoutAmountGHS = Number(tx.amount || 0) / 100;
            seller.lastPayoutReference = transferCode || ref;
          }

          await seller.save();
        }

        break;
      }

      /* ============================================================
         refund.processed
         ============================================================ */
      case "refund.processed": {
        if (tx?.metadata?.orderId) {
          const order = await Order.findById(tx.metadata.orderId);
          if (order) {
            order.paymentStatus = "refunded";
            order.status = "cancelled";
            order.cancelledAt = new Date();
            order.cancelledReason = "Refunded by Paystack";

            if (order.paymentModel === "escrow_transfer") {
              try {
                const seller = await User.findById(order.sellerId);
                if (seller && order.payoutStatus === "accrued") {
                  const refundable = Number(order.sellerPayoutGHS || 0);
                  if (refundable > 0) {
                    seller.pendingPayoutGHS = Math.max(
                      0,
                      Number(
                        (
                          Number(seller.pendingPayoutGHS || 0) - refundable
                        ).toFixed(2)
                      )
                    );
                    if (Array.isArray(seller.pendingPayoutBreakdown)) {
                      let toDeduct = refundable;
                      for (const b of seller.pendingPayoutBreakdown) {
                        if (toDeduct <= 0) break;
                        const take = Math.min(
                          Number(b.amountGHS || 0),
                          toDeduct
                        );
                        b.amountGHS = Number(
                          (Number(b.amountGHS || 0) - take).toFixed(2)
                        );
                        toDeduct = Number((toDeduct - take).toFixed(2));
                      }
                      seller.pendingPayoutBreakdown =
                        seller.pendingPayoutBreakdown.filter(
                          (b) => Number(b.amountGHS || 0) > 0
                        );
                    }
                    await seller.save();
                  }
                  order.payoutStatus = "failed";
                  order.payoutError = "Refunded before payout";
                } else if (order.payoutStatus === "releasing") {
                  order.payoutError =
                    "Refund during in-flight transfer — needs review";
                } else if (order.payoutStatus === "released") {
                  order.payoutStatus = "failed";
                  order.payoutError =
                    "Refunded after payout — manual clawback required";
                }
              } catch (revErr) {
                console.error(
                  "[payments/webhook] refund reversal failed",
                  revErr
                );
                order.payoutError =
                  "Refund reversal failed — needs manual review";
              }
            } else if (order.paymentModel === "split") {
              order.payoutStatus = "failed";
              order.payoutError =
                "Refunded after split settlement — manual clawback required";
            }

            order.statusHistory = [
              ...(order.statusHistory || []),
              {
                status: "cancelled",
                by: "system",
                note: "Webhook: refund.processed",
              },
            ];
            await order.save();
          }
        }
        break;
      }

      default:
        break;
    }

    return res.sendStatus(200);
  } catch (err) {
    console.error("[payments/webhook]", err);
    return res.sendStatus(200);
  }
});

/* ---------------------------------------------------------------
   POST /api/payments/activate-free
   --------------------------------------------------------------- */
router.post("/activate-free", protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: "User not found." });

    const plan = PLANS.free;
    if (!plan) {
      return res.status(500).json({ message: "Free plan not configured." });
    }

    if (user.plan === "free") {
      return res.json({ ok: true, user });
    }

    user.plan = "free";
    user.planExpiresAt = null;
    user.planActivatedAt = new Date();
    user.termsAcceptedAt = user.termsAcceptedAt || new Date();
    user.commissionRate = plan.commission;
    user.autoRenew = false;
    user.lastPaymentRef = "free_activation";
    user.lastPaymentAmountGHS = 0;
    await user.save();

    return res.json({ ok: true, user });
  } catch (err) {
    console.error("[payments/activate-free]", err);
    return res
      .status(500)
      .json({ message: err.message || "Could not activate Free plan." });
  }
});

export default router;
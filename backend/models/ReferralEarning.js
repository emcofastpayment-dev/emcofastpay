// backend/models/ReferralEarning.js
import mongoose from "mongoose";

/*
  One doc per commission credit. The unique index on `sourceKey`
  makes the whole pipeline idempotent — re-processing a webhook, a
  retry, or a manual reconcile will not double-credit the same order.

  sourceType values:
    - "order"  → commission from an order
    - "plan"   → commission from a plan payment
    - "manual" → admin adjustment (positive or negative)

  status:
    - "pending"    : credited to referralBalanceGHS, not yet withdrawn
    - "scheduled"  : withdrawal requested; waiting for T+1 Paystack
                     settlement window (money still in referralBalanceGHS
                     until the sweep picks it up)
    - "withdrawn"  : included in a successful withdrawal
    - "reversed"   : reversed because the underlying order/plan was
                     refunded or the referral was revoked

  T+1 fields:
    - `withdrawRequestedAt` : when the seller pressed Withdraw
    - `scheduledForAt`      : earliest time the sweep may transfer
                              (withdrawRequestedAt + 1 day, matching
                              Paystack's T+1 settlement cadence)
    - `transferCode`        : Paystack transfer_code once the sweep
                              has initiated the transfer
*/
const referralEarningSchema = new mongoose.Schema(
  {
    referrerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    refereeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    referralId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Referral",
      required: true,
      index: true,
    },

    sourceType: {
      type: String,
      enum: ["order", "plan", "manual"],
      required: true,
    },

    /*
      Idempotency key. For orders: the order's paymentRef.
      For plans: the payment reference.
      For manual: `manual_${adminId}_${timestamp}`.
      Unique — the E11000 duplicate-key error is how we detect a
      repeat and skip.
    */
    sourceKey: { type: String, required: true, unique: true, index: true },

    // Snapshot for history + dispute resolution.
    sourceReference: { type: String, default: "" },
    sourceAmountGHS: { type: Number, default: 0 }, // order total / plan price
    commissionGHS: { type: Number, default: 0 },   // platform commission on the source
    rate: { type: Number, default: 0 },            // 0.30 for plan, 0.01 for order

    // What the referrer actually earns from this event.
    amountGHS: { type: Number, required: true, min: 0 },

    status: {
      type: String,
      enum: ["pending", "scheduled", "withdrawn", "reversed"],
      default: "pending",
      index: true,
    },

    reversedAt: { type: Date, default: null },
    reversedReason: { type: String, default: "" },

    // Populated when this earning is included in a withdrawal.
    withdrawalCode: { type: String, default: "" },
    withdrawnAt: { type: Date, default: null },

    /* ---- T+1 scheduling (mirrors Paystack settlement cadence) ---- */
    withdrawRequestedAt: { type: Date, default: null, index: true },
    scheduledForAt: { type: Date, default: null, index: true },
    transferCode: { type: String, default: "", index: true },
  },
  { timestamps: true }
);

referralEarningSchema.index({ referrerId: 1, status: 1, createdAt: -1 });
referralEarningSchema.index({ referrerId: 1, createdAt: -1 });
// Sweep query: scheduled earnings whose T+1 window has elapsed.
referralEarningSchema.index({ status: 1, scheduledForAt: 1 });

export default mongoose.model("ReferralEarning", referralEarningSchema);
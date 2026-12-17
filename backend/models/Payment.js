// backend/models/Payment.js
import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, index: true },
    planId: { type: String, required: true },
    planName: { type: String, required: true },
    amountGHS: { type: Number, required: true },
    currency: { type: String, default: "GHS" },

    /*
      Paystack reference for this plan payment.

      Sparse + unique:
        • unique  → activatePlan can upsert atomically on this field,
                    making plan activation idempotent under the race
                    between the buyer's /verify call and the webhook.
        • sparse  → legacy rows with reference:"" or missing are
                    exempt from the unique check, so you don't need a
                    migration to add the index to an existing DB.

      Never write a duplicate reference. The backend generates the
      reference before calling Paystack, and Paystack rejects a
      duplicate reference on initialize — so uniqueness here mirrors
      Paystack's own guarantee.
    */
    reference: { type: String, default: "" },

    action: { type: String, default: "initial" }, // initial | renewal | upgrade
    durationDays: { type: Number, default: null },
    commissionRate: { type: Number, default: 0.05 },

    // "paid" | "failed" | "abandoned" | "refunded" | "pending"
    status: { type: String, default: "paid", index: true },
  },
  { timestamps: true }
);

// Unique only on non-empty references. Multiple legacy "" values
// coexist; real references cannot duplicate.
paymentSchema.index({ reference: 1 }, { unique: true, sparse: true });

// Fast lookups for admin/revenue dashboards.
paymentSchema.index({ email: 1, createdAt: -1 });
paymentSchema.index({ planId: 1, createdAt: -1 });

export default mongoose.model("Payment", paymentSchema);
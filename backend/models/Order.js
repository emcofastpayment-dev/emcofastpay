// backend/models/Order.js
import mongoose from "mongoose";

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    at: { type: Date, default: Date.now },
    by: { type: String, default: "" },
    note: { type: String, default: "" },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    // ----- parties -----
    storeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Store",
      required: true,
    },
    storeSlug: { type: String, required: true, index: true },
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // ----- product snapshot -----
    productId: { type: String, default: "" },
    productName: { type: String, required: true },
    productImage: { type: String, default: "" },
    productFields: { type: mongoose.Schema.Types.Mixed, default: {} },
    size: { type: String, default: "" },
    color: { type: String, default: "" },
    quantity: { type: Number, default: 1, min: 1 },

    // ----- money -----
    subtotalGHS: { type: Number, default: 0 },
    deliveryFeeGHS: { type: Number, default: 0 },
    totalGHS: { type: Number, required: true },
    commissionGHS: { type: Number, required: true, default: 0 },
    sellerPayoutGHS: { type: Number, required: true, default: 0 },
    commissionRate: { type: Number, default: 0.05 },
    currency: { type: String, default: "GHS" },

    // ----- buyer info -----
    buyerName: { type: String, default: "" },
    buyerEmail: { type: String, default: "" },
    buyerPhone: { type: String, default: "" },
    buyerLocation: { type: String, default: "" },
    deliverySelected: { type: Boolean, default: false },
    isDigital: { type: Boolean, default: false },
    deliveryCoords: {
      lat: Number,
      lng: Number,
      accuracy: Number,
    },

    // ----- payment -----
    paymentRef: { type: String, default: "", index: true },
    paymentChannel: { type: String, default: "" },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "refunded"],
      default: "pending",
      index: true,
    },
    paidAt: { type: Date, default: null },

    /* ---------------------------------------------------------------
       PAYMENT MODEL

       - "split"           : Paystack routed the seller's share to
                             their subaccount at capture. The platform
                             only ever sees its commission. No transfer
                             is ever initiated for this order.

       - "escrow_transfer" : buyer's money landed in the platform's
                             Paystack balance. The seller's share
                             accrued into pendingPayoutGHS and gets
                             flushed via /transfer later.
       --------------------------------------------------------------- */
    paymentModel: {
      type: String,
      enum: ["split", "escrow_transfer"],
      default: "escrow_transfer",
      index: true,
    },

    // ----- fulfilment -----
    status: {
      type: String,
      enum: [
        "pending_payment",
        "paid",
        "confirmed",
        "processing",
        "ready_for_pickup",
        "shipped",
        "delivered",
        "cancelled",
      ],
      default: "pending_payment",
      index: true,
    },

    // ----- dual confirmation -----
    buyerConfirmedAt: { type: Date, default: null, index: true },
    buyerConfirmedBy: { type: String, default: "" },
    sellerConfirmedAt: { type: Date, default: null, index: true },
    sellerConfirmedBy: { type: String, default: "" },
    autoConfirmAt: { type: Date, default: null },

    /* ---------------------------------------------------------------
       PAYOUT

       - "held"        : order paid, not yet settled. Default for both
                         split and escrow orders until trySettle runs.
       - "releasing"   : lock held by trySettle while accrue/flush runs.
                         Also set by the webhook on split orders while
                         Paystack settles the subaccount.
       - "accrued"     : escrow-only. Seller payout is sitting in
                         seller.pendingPayoutGHS, waiting for the bucket
                         to cross PAYSTACK_MIN_TRANSFER_GHS.
       - "released"    : this order's money has been included in a
                         successful transfer (escrow) OR the split
                         settlement completed (split).
       - "failed"      : unrecoverable error, admin attention.
       - "not_required": zero payout.
       --------------------------------------------------------------- */
    payoutStatus: {
      type: String,
      enum: [
        "held",
        "releasing",
        "accrued",
        "released",
        "failed",
        "not_required",
      ],
      default: "held",
      index: true,
    },
    payoutReference: { type: String, default: "" },
    payoutAt: { type: Date, default: null },
    payoutError: { type: String, default: "" },
    // Populated when the accrual/flush step runs on this order.
    accruedAt: { type: Date, default: null },
    // Reference of the transfer that eventually paid this order out.
    releasedByTransferRef: { type: String, default: "" },

    // ----- audit -----
    statusHistory: { type: [statusHistorySchema], default: [] },
    cancelledAt: { type: Date, default: null },
    cancelledReason: { type: String, default: "" },
  },
  { timestamps: true }
);

orderSchema.index({ sellerId: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1, payoutStatus: 1 });
orderSchema.index({
  buyerConfirmedAt: 1,
  sellerConfirmedAt: 1,
  payoutStatus: 1,
});
// Sweep + admin dashboards filter split vs escrow orders by model.
orderSchema.index({ paymentModel: 1, payoutStatus: 1 });
// Seller Payouts page queries "my split orders" / "my escrow orders".
orderSchema.index({ paymentModel: 1, sellerId: 1, createdAt: -1 });

export default mongoose.model("Order", orderSchema);
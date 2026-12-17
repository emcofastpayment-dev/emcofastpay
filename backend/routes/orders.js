// backend/routes/orders.js
import express from "express";
import mongoose from "mongoose";
import Order from "../models/Order.js";
import Store from "../models/Store.js";
import User from "../models/User.js";
import { protect, sellerOnly, adminOnly } from "../middleware/auth.js";
import {
  initializeTransaction,
  verifyTransactionDetailed,
} from "../lib/paystack.js";
import {
  accrueSellerPayout,
  tryFlushSellerPayout,
  reconcilePendingTransfer,
  getSellerPayoutMode,
  PAYSTACK_MIN_TRANSFER_GHS,
} from "../lib/payouts.js";
import { PLANS } from "../lib/plans.js";

const router = express.Router();

const HOLD_HOURS = Number(process.env.ORDER_HOLD_HOURS || 168);
const AUTO_CONFIRM_DAYS = Number(process.env.ORDER_AUTO_CONFIRM_DAYS || 7);

/* ------------------------------------------------------------------ *
 *  Helpers
 * ------------------------------------------------------------------ */

function commissionFor(seller) {
  const planId = seller?.plan || "free";
  const plan = PLANS[planId] || PLANS.free;
  return Number(plan.commission ?? 0.05);
}

function addStatus(order, status, by = "system", note = "") {
  order.status = status;
  order.statusHistory.push({ status, by, note, at: new Date() });
}

async function sellerFor(order) {
  if (!order.sellerId) return null;
  return User.findById(order.sellerId);
}

/* ------------------------------------------------------------------ *
 *  POST /api/orders/initialize
 * ------------------------------------------------------------------ */
router.post("/initialize", async (req, res) => {
  try {
    const {
      storeSlug,
      productId,
      quantity = 1,
      buyerName,
      buyerEmail,
      buyerPhone = "",
      deliverySelected = false,
      deliveryAddress = "",
      deliveryLandmark = "",
      deliveryCoords = null,
      size = "",
      color = "",
    } = req.body || {};

    if (!storeSlug || !productId) {
      return res
        .status(400)
        .json({ message: "storeSlug and productId are required." });
    }
    if (!buyerName || !buyerEmail) {
      return res
        .status(400)
        .json({ message: "buyerName and buyerEmail are required." });
    }
    if (!/^\S+@\S+\.\S+$/.test(String(buyerEmail))) {
      return res.status(400).json({ message: "Invalid buyer email." });
    }

    const store = await Store.findOne({ slug: storeSlug }).populate(
      "sellerId"
    );
    if (!store) return res.status(404).json({ message: "Store not found." });
    if (store.isPublic === false) {
      return res.status(403).json({ message: "Store is not public." });
    }

    const seller = store.sellerId;
    if (!seller) {
      return res.status(500).json({ message: "Store has no seller." });
    }

    const payoutMode = getSellerPayoutMode(seller);
    if (payoutMode === "split" && !seller.paystackSubaccountCode) {
      return res.status(400).json({
        message:
          "Seller has not been set up to receive payments yet. Try later.",
      });
    }
    if (payoutMode === "escrow_transfer" && !seller.paystackRecipientCode) {
      return res.status(400).json({
        message:
          "Seller has not been set up to receive payments yet. Try later.",
      });
    }

    const product = (store.products || []).find(
      (p) => String(p._id || p.id) === String(productId)
    );
    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    const qty = Math.max(1, Number(quantity) || 1);
    const unitPrice = Number(product.priceGHS) || 0;
    if (unitPrice <= 0) {
      return res.status(400).json({ message: "Product has no price." });
    }

    const isDigital =
      store.category === "digital" ||
      store.category === "services" ||
      store.category === "education";
    const subtotal = +(unitPrice * qty).toFixed(2);
    const deliveryFee =
      deliverySelected && !isDigital ? Number(store.deliveryFeeGHS || 0) : 0;
    const total = +(subtotal + deliveryFee).toFixed(2);

    const commissionRate = commissionFor(seller);
    const commission = +(subtotal * commissionRate).toFixed(2);
    const sellerPayout = +(subtotal - commission).toFixed(2);

    const reference = `emco_order_${new mongoose.Types.ObjectId()}_${Date.now()}`;
    const autoConfirmAt = new Date(
      Date.now() + AUTO_CONFIRM_DAYS * 24 * 60 * 60 * 1000
    );

    const useSplit = payoutMode === "split";
    const txArgs = {
      email: buyerEmail,
      amountPesewas: Math.round(total * 100),
      reference,
      callbackUrl: `${process.env.FRONTEND_URL}/buy/${store.slug}/success?ref=${encodeURIComponent(reference)}`,
      channels: ["mobile_money", "card"],
      metadata: {
        kind: "order",
        orderId: null,
        storeSlug: store.slug,
        sellerId: String(seller._id),
        payoutMode,
        custom_fields: [
          {
            display_name: "Store",
            variable_name: "store",
            value: store.shopName,
          },
          {
            display_name: "Product",
            variable_name: "product",
            value: `${product.name} × ${qty}`,
          },
          {
            display_name: "Buyer",
            variable_name: "buyer",
            value: buyerName,
          },
        ],
      },
    };

    if (useSplit) {
      txArgs.subaccount = seller.paystackSubaccountCode;
      txArgs.transactionChargePesewas = Math.round(commission * 100);
      txArgs.bearer = "account";
    }

    const order = await Order.create({
      storeId: store._id,
      storeSlug: store.slug,
      sellerId: seller._id,
      productId: String(product._id || product.id || productId),
      productName: product.name || "Product",
      productImage: product.imageUrl || "",
      productFields: product.fields || {},
      size,
      color,
      quantity: qty,
      subtotalGHS: subtotal,
      deliveryFeeGHS: deliveryFee,
      totalGHS: total,
      commissionGHS: commission,
      sellerPayoutGHS: sellerPayout,
      commissionRate,
      currency: "GHS",
      buyerName,
      buyerEmail,
      buyerPhone,
      buyerLocation: [deliveryAddress, deliveryLandmark]
        .filter(Boolean)
        .join(" · "),
      deliverySelected: !!deliverySelected,
      isDigital,
      deliveryCoords: deliveryCoords || undefined,
      paymentRef: reference,
      paymentStatus: "pending",
      status: "pending_payment",
      paymentModel: useSplit ? "split" : "escrow_transfer",
      payoutStatus: "held",
      autoConfirmAt,
      statusHistory: [
        {
          status: "pending_payment",
          by: "system",
          note: `Order initialized (${payoutMode} payout)`,
        },
      ],
    });

    txArgs.metadata.orderId = String(order._id);

    const tx = await initializeTransaction(txArgs);

    order.paymentRef = tx.reference;
    await order.save();

    return res.json({
      orderId: order._id,
      reference: tx.reference,
      authorizationUrl: tx.authorization_url,
      payoutMode,
    });
  } catch (err) {
    console.error("[orders/initialize]", err?.response?.data || err);
    return res
      .status(500)
      .json({ message: err.message || "Could not initialize order." });
  }
});

/* ------------------------------------------------------------------ *
 *  GET /api/orders/verify/:reference
 * ------------------------------------------------------------------ */
router.get("/verify/:reference", async (req, res) => {
  try {
    const { reference } = req.params;
    const order = await Order.findOne({ paymentRef: reference });
    if (!order) {
      return res
        .status(404)
        .json({ message: "Order not found for this reference." });
    }

    if (order.paymentStatus === "paid") {
      return res.json({
        ok: true,
        status: "paid",
        order,
        alreadyVerified: true,
      });
    }

    let result;
    try {
      result = await verifyTransactionDetailed(reference);
    } catch (err) {
      console.error(
        "[orders/verify] verify call failed:",
        err?.response?.data || err
      );
      return res.status(502).json({
        ok: false,
        status: "error",
        paystackStatus: "error",
        retryable: true,
        message: err.message || "Could not reach Paystack.",
      });
    }

    if (result.paid) {
      if (result.tx.amount !== Math.round(Number(order.totalGHS) * 100)) {
        order.paymentStatus = "failed";
        addStatus(order, "cancelled", "system", "Amount mismatch on verify");
        await order.save();
        return res.status(400).json({
          ok: false,
          status: "failed",
          paystackStatus: "amount_mismatch",
          retryable: false,
          message: "Payment amount does not match the order.",
        });
      }

      if (order.paymentStatus !== "paid") {
        order.paymentStatus = "paid";
        order.paidAt = new Date();
        order.paymentChannel = result.tx.channel || "";
        addStatus(
          order,
          "paid",
          "system",
          `Paystack verified (${result.status})`
        );
        await order.save();
      }
      return res.json({ ok: true, status: "paid", order });
    }

    if (!result.retryable) {
      const mapped =
        result.status === "abandoned"
          ? "failed"
          : result.status === "failed"
          ? "failed"
          : result.status === "reversed"
          ? "refunded"
          : order.paymentStatus;

      if (mapped !== order.paymentStatus) {
        order.paymentStatus = mapped;
        addStatus(order, order.status, "system", `Paystack: ${result.status}`);
        await order.save();
      }
    }

    const code = result.retryable ? 202 : 402;
    return res.status(code).json({
      ok: false,
      status: result.status,
      paystackStatus: result.status,
      retryable: result.retryable,
      order,
    });
  } catch (err) {
    console.error("[orders/verify]", err?.response?.data || err);
    return res.status(500).json({
      ok: false,
      status: "error",
      paystackStatus: "error",
      retryable: true,
      message: err.message || "Could not verify order.",
    });
  }
});

/* ------------------------------------------------------------------ *
 *  GET /api/orders/by-reference/:reference  (public)
 * ------------------------------------------------------------------ */
router.get("/by-reference/:reference", async (req, res) => {
  try {
    const { reference } = req.params;
    const order = await Order.findOne({ paymentRef: reference }).lean();
    if (!order) return res.status(404).json({ message: "Order not found." });

    const store = await Store.findOne({ slug: order.storeSlug })
      .select("shopName category whatsapp verified")
      .lean();

    return res.json({
      order: {
        _id: order._id,
        reference: order.paymentRef,
        paymentRef: order.paymentRef,
        orderNumber: `SIKA-${String(order._id).slice(-8).toUpperCase()}`,
        storeName: store?.shopName || order.storeSlug,
        storeSlug: order.storeSlug,
        storeCategory: store?.category || "",
        sellerWhatsapp: store?.whatsapp || "",
        productName: order.productName,
        productImage: order.productImage,
        productFields: order.productFields || {},
        quantity: order.quantity,
        size: order.size,
        color: order.color,
        subtotalGHS: order.subtotalGHS,
        deliveryFeeGHS: order.deliveryFeeGHS,
        totalGHS: order.totalGHS,
        commissionGHS: order.commissionGHS,
        sellerPayoutGHS: order.sellerPayoutGHS,
        commissionRate: order.commissionRate,
        currency: order.currency,
        paymentStatus: order.paymentStatus,
        paymentChannel: order.paymentChannel || "",
        status: order.status,
        paymentModel: order.paymentModel || "escrow_transfer",
        deliverySelected: order.deliverySelected,
        isDigital: order.isDigital,
        buyerName: order.buyerName,
        buyerEmail: order.buyerEmail,
        buyerPhone: order.buyerPhone,
        buyerLocation: order.buyerLocation,
        deliveryCoords: order.deliveryCoords || null,
        buyerConfirmedAt: order.buyerConfirmedAt,
        sellerConfirmedAt: order.sellerConfirmedAt,
        payoutStatus: order.payoutStatus,
        payoutError: order.payoutError || "",
        createdAt: order.createdAt,
        paidAt: order.paidAt,
        statusHistory: order.statusHistory,
      },
    });
  } catch (err) {
    console.error("[orders/by-reference]", err);
    return res.status(500).json({ message: "Could not look up order." });
  }
});

/* ------------------------------------------------------------------ *
 *  GET /api/orders  (seller, authenticated)
 * ------------------------------------------------------------------ */
router.get("/", protect, sellerOnly, async (req, res) => {
  try {
    const orders = await Order.find({ sellerId: req.user._id })
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ orders });
  } catch (err) {
    console.error("[orders/list]", err);
    return res.status(500).json({ message: "Could not list orders." });
  }
});

/* ------------------------------------------------------------------ *
 *  POST /api/orders/:id/retry
 * ------------------------------------------------------------------ */
router.post("/:id/retry", async (req, res) => {
  try {
    const { email } = req.body || {};
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: "Order not found." });
    if (
      String(order.buyerEmail).toLowerCase() !==
      String(email || "").toLowerCase()
    ) {
      return res
        .status(403)
        .json({ message: "This email does not match the order." });
    }
    if (order.paymentStatus === "paid") {
      return res.status(400).json({ message: "Order is already paid." });
    }
    if (order.paymentStatus === "refunded") {
      return res
        .status(400)
        .json({ message: "This order was refunded and cannot be retried." });
    }

    try {
      const old = await verifyTransactionDetailed(order.paymentRef);
      if (
        old.paid &&
        old.tx.amount === Math.round(Number(order.totalGHS) * 100)
      ) {
        order.paymentStatus = "paid";
        order.paidAt = new Date();
        order.paymentChannel = old.tx.channel || "";
        addStatus(order, "paid", "system", "Late verify on retry");
        await order.save();
        return res.json({ ok: true, order, alreadyPaid: true });
      }
      if (old.retryable) {
        return res.status(409).json({
          message:
            "Your previous payment is still being processed. Wait a moment and refresh before retrying.",
        });
      }
    } catch {
      /* old transaction is dead — fall through */
    }

    const seller = await User.findById(order.sellerId);
    if (!seller) {
      return res
        .status(400)
        .json({ message: "Seller is not set up for payments. Contact support." });
    }

    const payoutMode = getSellerPayoutMode(seller);
    if (payoutMode === "split" && !seller.paystackSubaccountCode) {
      return res
        .status(400)
        .json({ message: "Seller is not set up for payments. Contact support." });
    }
    if (payoutMode === "escrow_transfer" && !seller.paystackRecipientCode) {
      return res
        .status(400)
        .json({ message: "Seller is not set up for payments. Contact support." });
    }

    const newReference = `emco_order_${order._id}_retry_${Date.now()}`;

    const txArgs = {
      email: order.buyerEmail,
      amountPesewas: Math.round(Number(order.totalGHS) * 100),
      reference: newReference,
      callbackUrl: `${process.env.FRONTEND_URL}/buy/${order.storeSlug}/success?ref=${encodeURIComponent(newReference)}`,
      channels: ["mobile_money", "card"],
      metadata: {
        kind: "order",
        orderId: String(order._id),
        storeSlug: order.storeSlug,
        sellerId: String(order.sellerId),
        payoutMode,
        retry: true,
        previousReference: order.paymentRef,
      },
    };

    if (payoutMode === "split") {
      txArgs.subaccount = seller.paystackSubaccountCode;
      txArgs.transactionChargePesewas = Math.round(
        Number(order.commissionGHS) * 100
      );
      txArgs.bearer = "account";
    }

    const tx = await initializeTransaction(txArgs);

    order.statusHistory.push({
      status: order.status,
      by: "buyer",
      note: `Retry: ${order.paymentRef} → ${newReference}`,
      at: new Date(),
    });
    order.paymentRef = tx.reference;
    order.paymentStatus = "pending";
    order.paymentModel =
      payoutMode === "split" ? "split" : "escrow_transfer";
    await order.save();

    return res.json({
      ok: true,
      reference: tx.reference,
      authorizationUrl: tx.authorization_url,
      order,
    });
  } catch (err) {
    console.error("[orders/retry]", err?.response?.data || err);
    return res
      .status(500)
      .json({ message: err.message || "Could not retry payment." });
  }
});

/* ------------------------------------------------------------------ *
 *  PUT /api/orders/:id/status  (seller)
 * ------------------------------------------------------------------ */
const SELLER_ALLOWED_STATUSES = [
  "confirmed",
  "processing",
  "ready_for_pickup",
  "shipped",
  "cancelled",
];

router.put("/:id/status", protect, sellerOnly, async (req, res) => {
  try {
    const { status, note = "" } = req.body || {};
    if (!SELLER_ALLOWED_STATUSES.includes(status)) {
      return res
        .status(400)
        .json({ message: `Sellers cannot set status "${status}".` });
    }
    const order = await Order.findOne({
      _id: req.params.id,
      sellerId: req.user._id,
    });
    if (!order) return res.status(404).json({ message: "Order not found." });
    if (order.paymentStatus !== "paid") {
      return res.status(400).json({ message: "Order is not paid yet." });
    }
    if (["delivered", "cancelled"].includes(order.status)) {
      return res.status(400).json({ message: "Order is already closed." });
    }
    addStatus(order, status, "seller", note);
    if (status === "cancelled") {
      order.cancelledAt = new Date();
      order.cancelledReason = note;
    }
    await order.save();
    return res.json({ ok: true, order });
  } catch (err) {
    console.error("[orders/status]", err);
    return res
      .status(500)
      .json({ message: "Could not update order status." });
  }
});

/* ------------------------------------------------------------------ *
 *  POST /api/orders/:id/buyer-confirm
 * ------------------------------------------------------------------ */
router.post("/:id/buyer-confirm", async (req, res) => {
  try {
    const { email } = req.body || {};
    if (!email) return res.status(400).json({ message: "Email is required." });

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: "Order not found." });
    if (
      String(order.buyerEmail).toLowerCase() !== String(email).toLowerCase()
    ) {
      return res
        .status(403)
        .json({ message: "This email does not match the order." });
    }
    if (order.paymentStatus !== "paid") {
      return res.status(400).json({ message: "Order is not paid." });
    }
    if (order.buyerConfirmedAt) {
      return res.json({ ok: true, order, alreadyConfirmed: true });
    }

    order.buyerConfirmedAt = new Date();
    order.buyerConfirmedBy = "buyer";
    addStatus(order, order.status, "buyer", "Buyer confirmed receipt");

    await trySettle(order);

    await order.save();
    return res.json({ ok: true, order });
  } catch (err) {
    console.error("[orders/buyer-confirm]", err);
    return res.status(500).json({ message: "Could not confirm order." });
  }
});

/* ------------------------------------------------------------------ *
 *  POST /api/orders/:id/seller-confirm
 * ------------------------------------------------------------------ */
router.post("/:id/seller-confirm", protect, sellerOnly, async (req, res) => {
  try {
    const order = await Order.findOne({
      _id: req.params.id,
      sellerId: req.user._id,
    });
    if (!order) return res.status(404).json({ message: "Order not found." });
    if (order.paymentStatus !== "paid") {
      return res.status(400).json({ message: "Order is not paid." });
    }
    if (order.sellerConfirmedAt) {
      return res.json({ ok: true, order, alreadyConfirmed: true });
    }

    order.sellerConfirmedAt = new Date();
    order.sellerConfirmedBy = "seller";
    addStatus(
      order,
      order.status,
      "seller",
      "Seller confirmed buyer received"
    );

    await trySettle(order);

    await order.save();
    return res.json({ ok: true, order });
  } catch (err) {
    console.error("[orders/seller-confirm]", err);
    return res.status(500).json({ message: "Could not confirm order." });
  }
});

/* ------------------------------------------------------------------ *
 *  Settlement helper.
 *
 *  Split orders: Paystack already paid the seller at capture. This
 *  just marks the order released so the UI reflects the state. No
 *  accrual, no flush, no transfer.
 *
 *  Escrow orders: accrue into pendingPayoutGHS, try to flush the
 *  bucket. The flush call only INITIATES a transfer — Paystack
 *  returns "pending". The webhook (transfer.success/failed) is the
 *  source of truth for whether the money actually moved.
 *
 *  IMPORTANT: this function never sets payoutStatus to "released"
 *  for escrow orders. It sets it to "releasing" (via
 *  tryFlushSellerPayout internally) or "accrued" (below minimum).
 *  Only the transfer webhook can promote "releasing" → "released".
 * ------------------------------------------------------------------ */
async function trySettle(order) {
  if (!order.buyerConfirmedAt || !order.sellerConfirmedAt) return;
  if (
    ["released", "releasing", "accrued", "not_required"].includes(
      order.payoutStatus
    )
  ) {
    return;
  }

  // ---- Split orders ----
  if (order.paymentModel === "split") {
    order.payoutStatus = "released";
    order.payoutAt = new Date();
    order.payoutReference =
      order.payoutReference || order.paymentRef || "split_settlement";
    order.payoutError = "";
    addStatus(
      order,
      "delivered",
      "system",
      "Split payout — settled to MoMo by Paystack"
    );
    await order.save();
    return;
  }

  // ---- Escrow: lock the order so a concurrent sweep can't double-accrue. ----
  order.payoutStatus = "releasing";
  order.payoutError = "";
  await order.save();

  try {
    const seller = await sellerFor(order);
    if (!seller) throw new Error("Seller missing");

    const amountGHS = Number(order.sellerPayoutGHS) || 0;

    // Zero-value orders — nothing to accrue.
    if (amountGHS <= 0) {
      order.payoutStatus = "not_required";
      order.payoutAt = new Date();
      order.payoutReference = "zero_payout";
      addStatus(
        order,
        "delivered",
        "system",
        "Zero payout — nothing to transfer"
      );
      await order.save();
      return;
    }

    // Always accrue first — records the order ref in the bucket for
    // audit even if the bucket crosses the threshold immediately.
    const { totalPending } = await accrueSellerPayout({
      seller,
      amountGHS,
      orderReference: order.paymentRef || String(order._id),
    });

    const flush = await tryFlushSellerPayout(seller);

    if (flush.flushed) {
      // TryFlushSellerPayout already flipped every accrued order for
      // this seller to payoutStatus: "releasing" and stamped
      // payoutReference = transfer_code. Do NOT touch this order's
      // payoutStatus/payoutAt here — the webhook will flip it to
      // "released" when Paystack confirms the transfer.
      //
      // But we do need to reload the order from the DB because the
      // in-memory object still has the old values.
      const fresh = await Order.findById(order._id);
      if (fresh) {
        order.payoutStatus = fresh.payoutStatus;
        order.payoutReference = fresh.payoutReference;
        order.payoutAt = fresh.payoutAt;
      }
      // Add the log entry on the in-memory object.
      addStatus(
        order,
        order.status,
        "system",
        `Payout initiated via accrued bucket (GHS ${Number(
          flush.amountGHS
        ).toFixed(2)}) — awaiting Paystack confirmation`
      );
    } else if (flush.reason === "below_minimum") {
      order.payoutStatus = "accrued";
      order.accruedAt = new Date();
      order.payoutError = "";
      addStatus(
        order,
        order.status,
        "system",
        `Payout accrued — GHS ${amountGHS.toFixed(
          2
        )} (bucket now GHS ${totalPending.toFixed(
          2
        )}, needs GHS ${PAYSTACK_MIN_TRANSFER_GHS} to auto-transfer)`
      );
    } else {
      order.payoutStatus = "accrued";
      order.accruedAt = new Date();
      order.payoutError = `Accrued but not flushed: ${flush.reason}${
        flush.error ? ` (${JSON.stringify(flush.error)})` : ""
      }`;
      addStatus(
        order,
        order.status,
        "system",
        `Payout accrued — will retry flush later (${flush.reason})`
      );
      console.error("[orders/settle] flush failed:", flush);
    }
    await order.save();
  } catch (err) {
    order.payoutStatus = "failed";
    order.payoutError = err.message || "Payout failed";
    await order.save();
    console.error("[orders/settle]", order.payoutError);
  }
}

/* ------------------------------------------------------------------ *
 *  POST /api/orders/:id/force-settle  (admin)
 * ------------------------------------------------------------------ */
router.post("/:id/force-settle", protect, adminOnly, async (req, res) => {
  try {
    const { note = "" } = req.body || {};
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: "Order not found." });
    if (["released", "accrued", "releasing"].includes(order.payoutStatus)) {
      return res.json({ ok: true, order, alreadySettled: true });
    }

    if (!order.buyerConfirmedAt) {
      order.buyerConfirmedAt = new Date();
      order.buyerConfirmedBy = "admin";
    }
    if (!order.sellerConfirmedAt) {
      order.sellerConfirmedAt = new Date();
      order.sellerConfirmedBy = "admin";
    }
    addStatus(order, order.status, "admin", note || "Admin force-settled");
    await trySettle(order);
    await order.save();
    return res.json({ ok: true, order });
  } catch (err) {
    console.error("[orders/force-settle]", err);
    return res
      .status(500)
      .json({ message: "Could not force-settle order." });
  }
});

/* ------------------------------------------------------------------ *
 *  Cron sweep — auto-confirm, retry stuck, flush accrued buckets,
 *  reconcile pending transfers.
 * ------------------------------------------------------------------ */
export async function runOrderSweep() {
  const now = new Date();
  let autoConfirmed = 0;
  let reconciled = 0;
  let flushedSellers = 0;

  // 1) Auto-confirm buyers who never clicked.
  const toAutoConfirm = await Order.find({
    paymentStatus: "paid",
    buyerConfirmedAt: null,
    autoConfirmAt: { $lte: now },
    payoutStatus: { $in: ["held", "releasing", "failed"] },
  }).limit(200);

  for (const order of toAutoConfirm) {
    order.buyerConfirmedAt = new Date();
    order.buyerConfirmedBy = "auto";
    order.statusHistory.push({
      status: order.status,
      by: "system",
      note: `Auto-confirmed after ${AUTO_CONFIRM_DAYS} days`,
      at: new Date(),
    });
    await trySettle(order);
    await order.save();
    autoConfirmed++;
  }

  // 2) Reconcile orders stuck at "releasing" >30 min.
  //    This catches missed transfer.success / transfer.failed webhooks:
  //    ask Paystack directly what happened, then update the order.
  const stuckCutoff = new Date(Date.now() - 30 * 60 * 1000);
  const stuck = await Order.find({
    payoutStatus: "releasing",
    updatedAt: { $lte: stuckCutoff },
  }).limit(50);

  for (const order of stuck) {
    try {
      const transferCode =
        order.payoutReference || order.releasedByTransferRef || "";
      if (!transferCode) continue;

      const seller = await User.findById(order.sellerId);
      if (!seller) continue;

      const result = await reconcilePendingTransfer(seller, {
        transferCode,
      });
      if (result.ok && result.status !== "pending") {
        reconciled++;
      }
    } catch (e) {
      console.error(
        `[order-sweep] reconcile failed for order ${order._id}:`,
        e.message
      );
    }
  }

  // 3) Reconcile sellers with old pending withdrawal history entries.
  //    Catches the case where the order was reconciled above but the
  //    seller's history entry got out of sync.
  const pendingCutoff = new Date(Date.now() - 5 * 60 * 1000);
  const sellersWithPending = await User.find({
    "withdrawalHistory.status": "pending",
    "withdrawalHistory.requestedAt": { $lte: pendingCutoff },
  })
    .select("_id withdrawalHistory")
    .limit(50);

  for (const seller of sellersWithPending) {
    const pendingEntries = (seller.withdrawalHistory || []).filter(
      (w) =>
        w.status === "pending" &&
        w.transferCode &&
        w.requestedAt &&
        new Date(w.requestedAt).getTime() <= pendingCutoff.getTime()
    );
    for (const entry of pendingEntries) {
      try {
        const full = await User.findById(seller._id);
        if (!full) break;
        const res = await reconcilePendingTransfer(full, {
          transferCode: entry.transferCode,
        });
        if (res.ok && res.status !== "pending") reconciled++;
      } catch (e) {
        console.error(
          `[order-sweep] reconcile seller ${seller._id} failed:`,
          e.message
        );
      }
    }
  }

  // 4) Flush every seller whose bucket crossed the minimum.
  const sellers = await User.find({
    pendingPayoutGHS: { $gte: PAYSTACK_MIN_TRANSFER_GHS },
    paystackRecipientCode: { $ne: "" },
  }).limit(100);

  for (const seller of sellers) {
    const flush = await tryFlushSellerPayout(seller);
    if (flush.flushed) {
      flushedSellers++;
      // Do NOT call markAccruedOrdersReleased — tryFlushSellerPayout
      // already stamped every accrued order as "releasing" with the
      // transfer_code. The webhook flips them to "released".
    } else if (
      flush.reason !== "below_minimum" &&
      flush.reason !== "no_balance" &&
      flush.reason !== "split_mode"
    ) {
      console.warn(
        `[order-sweep] flush failed for seller ${seller._id}:`,
        flush
      );
    }
  }

  return { autoConfirmed, reconciled, flushedSellers };
}

export default router;
// src/pages/buyer/MyOrders.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Search,
  RefreshCw,
  Package,
  ShoppingBag,
  ClipboardList,
  CheckCircle2,
  Clock3,
  XCircle,
  Download,
  Eye,
  Store,
  CalendarDays,
  X,
  MapPin,
  UserRound,
  CreditCard,
  SearchX,
  Ruler,
  Palette,
  Zap,
  BadgeCheck,
  QrCode,
  Tag,
  Info,
  Wallet,
  Banknote,
  AlertCircle,
} from "lucide-react";
import {
  fetchOrderByReference,
  buyerConfirmOrder,
  retryOrderPayment,
  paystackStatusLabel,
} from "../../lib/store";

const HISTORY_KEY = "sika_orders_frontend_v1";

const money = (v, currency = "GHS") => {
  const n = Number(v);
  if (!Number.isFinite(n)) return "—";
  try {
    return new Intl.NumberFormat("en-GH", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
    }).format(n);
  } catch {
    return `GH₵${n.toFixed(2)}`;
  }
};

const text = (v) => String(v ?? "").trim();

function readHistory() {
  try {
    const data = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function readIndividual(ref) {
  try {
    const raw = localStorage.getItem(`sika_order_${ref}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function normalise(order) {
  if (!order || typeof order !== "object") return null;
  const reference = text(
    order.paymentRef || order.reference || order.referenceCode
  );
  if (!reference) return null;

  const status = text(
    order.status ||
      order.fulfillmentStatus ||
      order.fulfilmentStatus ||
      order.orderStatus ||
      "pending"
  )
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

  return {
    ...order,
    id: String(order._id || order.id || ""),
    _id: String(order._id || order.id || ""),
    reference,
    createdAt: order.createdAt || order.date || order.paidAt || null,
    paymentStatus: text(order.paymentStatus || "unknown").toLowerCase(),
    paymentChannel: order.paymentChannel || order.channel || "",
    paymentModel:
      order.paymentModel === "split" ? "split" : "escrow_transfer",
    fulfillmentStatus: status,
    buyerConfirmedAt: order.buyerConfirmedAt || null,
    buyerConfirmedBy: order.buyerConfirmedBy || "",
    sellerConfirmedAt: order.sellerConfirmedAt || null,
    sellerConfirmedBy: order.sellerConfirmedBy || "",
    payoutStatus: order.payoutStatus || "held",
    payoutAt: order.payoutAt || null,
    payoutReference: order.payoutReference || "",
    payoutError: order.payoutError || "",
    commissionGHS: Number(order.commissionGHS ?? 0),
    sellerPayoutGHS: Number(order.sellerPayoutGHS ?? 0),
    productFields: order.productFields || {},
    items: Array.isArray(order.items) ? order.items : [],
  };
}

function products(order) {
  if (order.items.length) {
    return order.items.map((x) => ({
      id: x?.productId || x?.id || "",
      name:
        x?.productName ||
        x?.name ||
        x?.product?.name ||
        order.productName ||
        "Product",
      qty: Math.max(1, Number(x?.qty ?? x?.quantity ?? 1) || 1),
      price: Number(x?.unitPrice ?? x?.price ?? x?.product?.price ?? 0),
      image: x?.productImage || x?.image || x?.product?.image || "",
      size: x?.size || order.size || "",
      color: x?.color || order.color || "",
      subtotal: Number(x?.subtotal ?? 0),
    }));
  }
  if (order.productName || order.productId) {
    return [
      {
        id: order.productId || "",
        name: order.productName || "Product",
        qty: Math.max(1, Number(order.quantity ?? order.qty ?? 1)),
        price: Number(
          order.subtotalGHS ??
            order.unitPrice ??
            order.subtotal ??
            order.totalGHS ??
            0
        ),
        image: order.productImage || "",
        size: order.size || "",
        color: order.color || "",
        subtotal: Number(order.subtotalGHS ?? order.subtotal ?? 0),
      },
    ];
  }
  return [];
}

function subtotal(order) {
  const saved = Number(order.subtotalGHS ?? order.subtotal);
  return Number.isFinite(saved) && saved >= 0
    ? saved
    : products(order).reduce((s, x) => s + x.price * x.qty, 0);
}

function total(order) {
  const saved = Number(order.totalGHS ?? order.totalAmount ?? order.total);
  return Number.isFinite(saved) && saved > 0
    ? saved
    : subtotal(order) +
        Number(order.deliveryFeeGHS ?? order.deliveryFee ?? 0);
}

function dateText(value) {
  if (!value || Number.isNaN(new Date(value).getTime()))
    return "Date unavailable";
  return new Date(value).toLocaleString("en-GH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function paid(order) {
  return ["paid", "success", "successful", "completed", "verified"].includes(
    order.paymentStatus
  );
}
function failed(order) {
  return ["failed", "cancelled", "refunded", "abandoned"].includes(
    order.paymentStatus
  );
}

function paymentText(status) {
  return (
    {
      paid: "Paid",
      success: "Paid",
      successful: "Paid",
      completed: "Paid",
      verified: "Paid",
      pending: "Payment pending",
      failed: "Payment failed",
      abandoned: "Payment abandoned",
      cancelled: "Cancelled",
      refunded: "Refunded",
      unknown: "Not confirmed",
    }[status] ||
    paystackStatusLabel(status) ||
    status ||
    "Not confirmed"
  );
}

function fulfilmentText(status) {
  return (
    {
      paid: "Paid",
      pending_payment: "Awaiting payment",
      pending: "Order received",
      confirmed: "Seller confirmed",
      processing: "Being prepared",
      ready: "Ready for collection",
      ready_for_pickup: "Ready for collection",
      shipped: "On the way",
      dispatched: "Dispatched",
      out_for_delivery: "Out for delivery",
      delivered: "Delivered",
      completed: "Completed",
      cancelled: "Cancelled",
    }[status] ||
    status ||
    "Order received"
  );
}

/**
 * Payout status copy — model-aware.
 *
 * Escrow: buyer confirm + seller confirm → release.
 * Split:  money moved to the seller at payment time via Paystack.
 *         Buyer confirm doesn't release anything; it just closes the
 *         order. The words "released" / "held" would be misleading.
 */
function payoutCopy(order) {
  if (order.paymentModel === "split") {
    if (order.payoutStatus === "released") return "Settled with seller";
    if (order.payoutStatus === "failed") return "Settlement issue — contact support";
    return "Sending to seller automatically";
  }
  if (order.payoutStatus === "released") return "Released to seller";
  if (order.payoutStatus === "failed") return "Failed — contact support";
  return "Held until both confirm";
}

function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
}

/* ================================================================
   RETRY BLOCK
   ================================================================ */
function RetryBlock({ order, onRetried }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function submit() {
    setErr("");
    if (!order?._id) return setErr("Order is missing an id.");
    setBusy(true);
    try {
      const res = await retryOrderPayment(order._id, order.buyerEmail);
      window.location.href = res.authorizationUrl;
      onRetried?.();
    } catch (e) {
      if (e?.status === 409) {
        setErr(
          "Your previous payment is still being processed. Wait a moment, refresh, and retry."
        );
      } else if (e?.status === 403) {
        setErr(
          "The email on file does not match this order. Refresh and use the email you used at checkout."
        );
      } else if (e?.status === 400) {
        setErr(
          e?.message ||
            "This order cannot be retried (it may already be paid or refunded)."
        );
      } else {
        setErr(e.message || "Could not retry payment.");
      }
      setBusy(false);
    }
  }

  return (
    <div className="mt-3">
      {err && <p className="mb-2 text-xs text-rose-700">{err}</p>}
      <button
        type="button"
        onClick={submit}
        disabled={busy}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-black text-white hover:bg-amber-700 disabled:opacity-60"
      >
        <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} />
        {busy ? "Starting…" : "Retry payment"}
      </button>
    </div>
  );
}

/* ================================================================
   ORDER RECEIPT MODAL
   ================================================================ */
function OrderReceipt({ order, onClose, onRefresh }) {
  const list = products(order);
  const currency = order.currency || "GHS";
  const attributeEntries = useMemo(() => {
    const fields = order.productFields || {};
    return Object.entries(fields)
      .filter(([, v]) => v !== undefined && v !== null && v !== "")
      .map(([key, value]) => ({
        key,
        label: key
          .replace(/([A-Z])/g, " $1")
          .replace(/^./, (s) => s.toUpperCase()),
        value: Array.isArray(value) ? value.join(", ") : String(value),
      }));
  }, [order.productFields]);

  const isDigital = !!order.isDigital;
  const source = order.source || "direct";
  const coords = order.deliveryCoords || null;
  const commissionGHS = Number(order.commissionGHS ?? 0);
  const sellerPayoutGHS = Number(order.sellerPayoutGHS ?? 0);
  const isSplit = order.paymentModel === "split";

  const isPaid = paid(order);
  const isCancelled =
    order.paymentStatus === "cancelled" ||
    order.fulfillmentStatus === "cancelled";
  const canConfirmReceipt = isPaid && !order.buyerConfirmedAt && !isCancelled;
  const canRetry = !isPaid && !isCancelled;

  const print = () => {
    const rows = list
      .map(
        (x) =>
          `<tr><td>${esc(x.name)}${
            x.size ? `<br><small>Size: ${esc(x.size)}</small>` : ""
          }${
            x.color ? `<br><small>Colour: ${esc(x.color)}</small>` : ""
          }</td><td>${x.qty}</td><td>${esc(
            money(x.price, currency)
          )}</td><td>${esc(money(x.price * x.qty, currency))}</td></tr>`
      )
      .join("");

    const attrs = attributeEntries.length
      ? `<div class="box"><strong>Product attributes</strong>${attributeEntries
          .map((a) => `<p>${esc(a.label)}: ${esc(a.value)}</p>`)
          .join("")}</div>`
      : "";

    const win = window.open("", "_blank", "width=900,height=850");
    if (!win) {
      window.alert(
        "Please allow pop-ups to print or save your receipt."
      );
      return;
    }
    win.document.open();
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Emco receipt ${esc(
      order.reference
    )}</title><style>
      *{box-sizing:border-box}body{margin:0;padding:32px;background:#f4f7f9;color:#172033;font:14px Arial}
      .paper{max-width:760px;margin:auto;padding:34px;background:white;border:1px solid #e5eaf0;border-radius:14px}
      .top{display:flex;justify-content:space-between;gap:20px;border-bottom:2px solid #0f9488;padding-bottom:20px}
      .brand{font-size:26px;font-weight:800;color:#0f9488}.muted{color:#718096}
      .grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:22px 0}
      .box{padding:14px;background:#f7f9fb;border:1px solid #e8edf2;border-radius:10px}.box p{margin:7px 0;overflow-wrap:anywhere}
      table{width:100%;border-collapse:collapse;margin:20px 0}th,td{text-align:left;padding:11px 8px;border-bottom:1px solid #e8edf2}th{background:#f4f7f8}
      .total{text-align:right;font-size:22px;font-weight:800;margin-top:18px}
      .foot{margin-top:28px;padding-top:16px;border-top:1px solid #e8edf2;color:#718096;font-size:12px}
      @media(max-width:600px){body{padding:0}.paper{padding:18px;border:0}.top{flex-direction:column}.grid{grid-template-columns:1fr}}
      @media print{body{padding:0;background:white}.paper{border:0;max-width:none}}
    </style></head><body><main class="paper"><div class="top">
      <div><div class="brand">Emco</div><p class="muted">Purchase receipt</p><strong>${esc(
        order.storeName || "Store"
      )}</strong></div>
      <div><strong>${
        paid(order) ? "PAYMENT RECEIVED" : "PAYMENT STATUS"
      }</strong><p class="muted">${esc(dateText(order.createdAt))}</p></div>
    </div><div class="grid">
      <div class="box"><strong>Order details</strong><p>Reference: ${esc(
        order.reference
      )}</p><p>Order number: ${esc(
      order.orderNumber || order.reference
    )}</p><p>Status: ${esc(
      fulfilmentText(order.fulfillmentStatus)
    )}</p><p>Source: ${esc(source)}</p></div>
      <div class="box"><strong>Customer</strong><p>${esc(
        order.buyerName || "Buyer"
      )}</p><p>${esc(order.buyerEmail || "")}</p><p>${esc(
      order.buyerPhone || ""
    )}</p></div>
      <div class="box"><strong>Delivery</strong><p>${
        isDigital
          ? "Digital delivery"
          : order.deliverySelected
          ? "Delivery"
          : "Pickup / arrange with seller"
      }</p><p>${esc(
      order.deliveryAddress || order.address || "No address supplied"
    )}</p>${
      coords
        ? `<p>GPS: ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}</p>`
        : ""
    }</div>
      <div class="box"><strong>Payment</strong><p>${esc(
        paymentText(order.paymentStatus)
      )}</p><p>${esc(
      order.paymentMethod || order.paymentChannel || order.channel || "Paystack"
    )}</p>${
      isSplit
        ? `<p>Payout model: Automatic</p>`
        : `<p>Payout model: Manual</p>`
    }${
      commissionGHS > 0
        ? `<p>Commission: ${esc(money(commissionGHS, currency))}</p>`
        : ""
    }${
      sellerPayoutGHS > 0
        ? `<p>Seller payout: ${esc(money(sellerPayoutGHS, currency))}</p>`
        : ""
    }</div>
      ${attrs}
    </div><table><thead><tr><th>Item</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr></thead>
      <tbody>${
        rows || '<tr><td colspan="4">No item details saved</td></tr>'
      }</tbody></table>
      <div class="total">Total: ${esc(
        money(total(order), currency)
      )}</div>
      <div class="foot">Thank you for shopping with Emco.</div></main><script>window.onload=()=>window.print()</script></body></html>`);
    win.document.close();
  };

  return (
    <div
      className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-6"
      onMouseDown={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Order details and receipt"
        onMouseDown={(e) => e.stopPropagation()}
        className="max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 px-5 py-4 backdrop-blur sm:px-7">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[.16em] text-teal-700">
              Order details
            </p>
            <h2 className="mt-1 text-xl font-black text-slate-950">
              Your purchase
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close details"
            className="grid h-10 w-10 place-items-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 p-5 sm:p-7">
          <div className="rounded-2xl bg-slate-50 p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500">Order reference</p>
                <p className="mt-1 break-all font-mono text-sm font-black">
                  {order.reference}
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  {dateText(order.createdAt)}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {order.storeCategory && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                      <Tag className="h-3 w-3" /> {order.storeCategory}
                    </span>
                  )}
                  {isDigital && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                      <Zap className="h-3 w-3" /> Digital
                    </span>
                  )}
                  {source === "qr" && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                      <QrCode className="h-3 w-3" /> Paid via QR
                    </span>
                  )}
                </div>
              </div>
              <span
                className={`rounded-full px-3 py-1.5 text-xs font-black ${
                  isPaid
                    ? "bg-emerald-100 text-emerald-800"
                    : failed(order)
                    ? "bg-rose-100 text-rose-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {paymentText(order.paymentStatus)}
              </span>
            </div>
          </div>

          {canRetry && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
              <p className="flex items-center gap-2 text-sm font-black text-amber-900">
                <AlertCircle className="h-4 w-4" /> Payment was not completed
              </p>
              <p className="mt-1 text-xs leading-5 text-amber-800">
                Your order is saved but the payment did not go through. Retry
                below to try again — nothing has been charged yet.
              </p>
              <RetryBlock order={order} onRetried={onRefresh} />
            </div>
          )}

          {canConfirmReceipt && (
            <BuyerConfirmBlock order={order} onConfirmed={onRefresh} />
          )}

          {isPaid && order.buyerConfirmedAt && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="flex items-center gap-2 text-sm font-black text-emerald-900">
                <CheckCircle2 className="h-4 w-4" />
                You confirmed receipt
              </p>
              <p className="mt-1 text-xs text-emerald-800">
                {new Date(order.buyerConfirmedAt).toLocaleString("en-GH")}
                {isSplit
                  ? order.payoutStatus === "released"
                    ? " · Payout settled with the seller."
                    : " · Payout will reach the seller's MoMo shortly."
                  : order.sellerConfirmedAt
                  ? " · Seller confirmed. Payout released."
                  : " · Waiting for the seller to confirm."}
              </p>
            </div>
          )}

          {isPaid && (
            <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
              <p className="mb-3 flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-500">
                <Wallet className="h-3.5 w-3.5" /> Delivery confirmation
              </p>
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Buyer confirmed</span>
                  <strong
                    className={
                      order.buyerConfirmedAt
                        ? "text-emerald-700"
                        : "text-amber-700"
                    }
                  >
                    {order.buyerConfirmedAt
                      ? new Date(order.buyerConfirmedAt).toLocaleString("en-GH")
                      : "Waiting for you"}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Seller confirmed</span>
                  <strong
                    className={
                      order.sellerConfirmedAt
                        ? "text-emerald-700"
                        : "text-amber-700"
                    }
                  >
                    {order.sellerConfirmedAt
                      ? new Date(order.sellerConfirmedAt).toLocaleString("en-GH")
                      : "Waiting for seller"}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Payout</span>
                  <strong
                    className={
                      order.payoutStatus === "released"
                        ? "text-emerald-700"
                        : order.payoutStatus === "failed"
                        ? "text-rose-700"
                        : "text-amber-700"
                    }
                  >
                    {payoutCopy(order)}
                  </strong>
                </div>
              </div>
            </div>
          )}

          <div>
            <div className="mb-3 flex justify-between">
              <h3 className="font-black">Items purchased</h3>
              <span className="text-xs text-slate-500">
                {list.length} items
              </span>
            </div>
            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-100 px-4">
              {list.map((x, i) => (
                <div
                  key={`${x.id || x.name}-${i}`}
                  className="flex items-center gap-3 py-4"
                >
                  <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-100">
                    {x.image ? (
                      <img
                        src={x.image}
                        alt={x.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Package className="h-6 w-6 text-slate-300" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-bold">{x.name}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Qty {x.qty} · {money(x.price, currency)}
                    </p>
                    {(x.size || x.color) && (
                      <p className="mt-1 flex flex-wrap gap-1.5">
                        {x.size && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                            <Ruler className="h-3 w-3" /> {x.size}
                          </span>
                        )}
                        {x.color && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                            <Palette className="h-3 w-3" /> {x.color}
                          </span>
                        )}
                      </p>
                    )}
                  </div>
                  <strong className="shrink-0 text-sm">
                    {money(x.price * x.qty, currency)}
                  </strong>
                </div>
              ))}
            </div>
          </div>

          {attributeEntries.length > 0 && (
            <div>
              <h3 className="mb-3 flex items-center gap-2 text-sm font-black text-slate-900">
                <Info className="h-4 w-4 text-teal-700" /> Product details from
                seller
              </h3>
              <dl className="grid gap-2 sm:grid-cols-2">
                {attributeEntries.map((a) => (
                  <div
                    key={a.key}
                    className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2"
                  >
                    <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      {a.label}
                    </dt>
                    <dd className="mt-0.5 break-words text-sm font-medium text-slate-800">
                      {a.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-100 p-4">
              <p className="text-xs font-black uppercase tracking-wider text-slate-400">
                Customer
              </p>
              <p className="mt-2 text-sm font-bold">
                {order.buyerName || "Buyer"}
              </p>
              <p className="mt-1 break-words text-xs text-slate-500">
                {order.buyerEmail || "Email not provided"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {order.buyerPhone || "Phone not provided"}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-100 p-4">
              <p className="text-xs font-black uppercase tracking-wider text-slate-400">
                Delivery
              </p>
              <p className="mt-2 text-sm font-bold">
                {isDigital
                  ? "Digital delivery"
                  : order.deliverySelected
                  ? "Delivery"
                  : "Pickup / collection"}
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                {isDigital
                  ? "No shipping address needed."
                  : order.deliveryAddress ||
                    order.buyerLocation ||
                    order.address ||
                    "No delivery address supplied"}
              </p>
              {coords && (
                <p className="mt-1 text-xs text-slate-500">
                  GPS: {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-3 rounded-2xl bg-slate-50 p-4">
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Subtotal</span>
              <strong>{money(subtotal(order), currency)}</strong>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">
                {isDigital ? "Delivery (digital)" : "Delivery"}
              </span>
              <strong>
                {isDigital
                  ? "No fee"
                  : money(order.deliveryFeeGHS ?? order.deliveryFee ?? 0, currency)}
              </strong>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-3">
              <span className="font-black">Order total</span>
              <strong className="text-xl font-black text-teal-700">
                {money(total(order), currency)}
              </strong>
            </div>
          </div>

          <button
            onClick={print}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3.5 text-sm font-black text-white hover:bg-teal-800"
          >
            <Download className="h-4 w-4" /> Print / save receipt as PDF
          </button>
        </div>
      </section>
    </div>
  );
}

/* ================================================================
   BUYER CONFIRMATION BLOCK — model-aware copy
   ================================================================ */
function BuyerConfirmBlock({ order, onConfirmed }) {
  const [email, setEmail] = useState(order.buyerEmail || "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const isSplit = order.paymentModel === "split";

  async function submit() {
    setErr("");
    if (!email.trim()) return setErr("Enter the email you used at checkout.");
    setBusy(true);
    try {
      await buyerConfirmOrder(order._id || order.id, email.trim());
      onConfirmed?.();
    } catch (e) {
      setErr(e.message || "Could not confirm. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-teal-200 bg-teal-50 p-4">
      <p className="text-sm font-black text-teal-900">
        Confirm you received this order
      </p>
      <p className="mt-1 text-xs leading-5 text-teal-800">
        {isSplit
          ? "Only confirm after you have the item in hand. This closes the order on both sides. The seller's payout is handled automatically by Emco and is not affected by your confirmation. If something is wrong, message the seller first."
          : "Only confirm after you have the item in hand. This releases the seller's payout. If something is wrong, message the seller first."}
      </p>
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Email you used at checkout"
        className="mt-3 h-10 w-full rounded-lg border border-teal-300 bg-white px-3 text-sm"
      />
      {err && <p className="mt-2 text-xs text-rose-700">{err}</p>}
      <button
        type="button"
        onClick={submit}
        disabled={busy}
        className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-black text-white hover:bg-teal-800 disabled:opacity-60"
      >
        <CheckCircle2 className="h-4 w-4" />
        {busy ? "Confirming…" : "I received this order"}
      </button>
    </div>
  );
}

/* ================================================================
   MY ORDERS PAGE
   ================================================================ */
export default function MyOrders() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadOrders = useCallback(async () => {
    const history = readHistory();
    const all = [...history];
    history.forEach((entry) => {
      const ref = text(
        entry?.reference || entry?.referenceCode || entry?.paymentRef
      );
      if (ref) {
        const saved = readIndividual(ref);
        if (saved) all.push(saved);
      }
    });

    const localMap = new Map();
    all
      .map(normalise)
      .filter(Boolean)
      .forEach((order) => {
        const old = localMap.get(order.reference);
        localMap.set(
          order.reference,
          old
            ? {
                ...old,
                ...order,
                items: order.items.length ? order.items : old.items,
              }
            : order
        );
      });

    const localList = [...localMap.values()].sort(
      (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    );
    setOrders(localList);
    setLoading(false);

    const refreshed = await Promise.all(
      localList.map(async (o) => {
        try {
          const live = await fetchOrderByReference(o.reference);
          if (!live) return o;
          return normalise({ ...o, ...live, items: o.items });
        } catch {
          return o;
        }
      })
    );
    refreshed.sort(
      (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    );
    setOrders(refreshed);

    setSelected((prev) => {
      if (!prev) return prev;
      return refreshed.find((o) => o.reference === prev.reference) || prev;
    });
  }, []);

  useEffect(() => {
    loadOrders();
    const onStorage = (e) => {
      if (!e.key || e.key === HISTORY_KEY || e.key.startsWith("sika_order_"))
        loadOrders();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") loadOrders();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", loadOrders);
    window.addEventListener("pageshow", loadOrders);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", loadOrders);
      window.removeEventListener("pageshow", loadOrders);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [loadOrders]);

  const counts = useMemo(
    () => ({
      all: orders.length,
      paid: orders.filter(paid).length,
      pending: orders.filter((o) => !paid(o) && !failed(o)).length,
      failed: orders.filter(failed).length,
    }),
    [orders]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      const matches =
        filter === "all" ||
        (filter === "paid" && paid(o)) ||
        (filter === "pending" && !paid(o) && !failed(o)) ||
        (filter === "failed" && failed(o));
      if (!matches) return false;
      if (!q) return true;
      return [
        o.reference,
        o.orderNumber,
        o.productName,
        o.storeName,
        o.buyerName,
        o.buyerEmail,
        ...products(o).map((x) => x.name),
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [orders, search, filter]);

  const spend = useMemo(
    () => orders.filter(paid).reduce((s, o) => s + total(o), 0),
    [orders]
  );

  return (
    <div className="min-h-screen bg-[#f5f7fb] pb-16 text-slate-800">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link
            to="/"
            className="text-xl font-black tracking-tight text-slate-950"
          >
            Emco<span className="text-teal-700">Shop</span>
          </Link>
          <button
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-10">
        <section className="mb-8 overflow-hidden rounded-3xl bg-gradient-to-r from-slate-950 via-slate-900 to-teal-950 p-6 text-white shadow-lg sm:p-9">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-xs font-black uppercase tracking-[.2em] text-teal-300">
                Your shopping account
              </p>
              <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">
                My orders
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300">
                A clear place to follow purchases, review payment status and
                keep receipts close.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <div className="rounded-2xl border border-white/10 bg-white/10 px-5 py-4">
                <p className="text-xs font-semibold text-slate-300">
                  Total orders
                </p>
                <p className="mt-1 text-3xl font-black">{counts.all}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/10 px-5 py-4">
                <p className="text-xs font-semibold text-slate-300">
                  Total paid
                </p>
                <p className="mt-1 text-2xl font-black">{money(spend)}</p>
              </div>
            </div>
          </div>
        </section>

        <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Metric
            label="All purchases"
            value={counts.all}
            icon={<ShoppingBag className="h-5 w-5" />}
            tone="teal"
          />
          <Metric
            label="Payment confirmed"
            value={counts.paid}
            icon={<CheckCircle2 className="h-5 w-5" />}
            tone="green"
          />
          <Metric
            label="Awaiting payment"
            value={counts.pending}
            icon={<Clock3 className="h-5 w-5" />}
            tone="amber"
          />
          <Metric
            label="Needs attention"
            value={counts.failed}
            icon={<XCircle className="h-5 w-5" />}
            tone="red"
          />
        </section>

        <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search order reference, product or store..."
                aria-label="Search orders"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm outline-none placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {[
                ["all", "All orders", counts.all],
                ["paid", "Paid", counts.paid],
                ["pending", "Pending", counts.pending],
                ["failed", "Other", counts.failed],
              ].map(([key, label, count]) => (
                <button
                  key={key}
                  onClick={() => setFilter(key)}
                  className={`rounded-xl px-3.5 py-2.5 text-xs font-black ${
                    filter === key
                      ? "bg-teal-700 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {label}
                  <span
                    className={`ml-2 ${
                      filter === key ? "text-teal-100" : "text-slate-400"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              ))}
              <button
                onClick={loadOrders}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-black text-slate-600 hover:bg-slate-50"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Refresh
              </button>
            </div>
          </div>
        </section>

        <div className="mb-3 px-1 text-sm font-bold text-slate-700">
          {filtered.length} {filtered.length === 1 ? "order" : "orders"} found
        </div>

        {loading ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-16 text-center">
            <RefreshCw className="mx-auto h-7 w-7 animate-spin text-teal-700" />
            <p className="mt-3 text-sm text-slate-500">
              Loading your orders...
            </p>
          </div>
        ) : filtered.length ? (
          <div className="space-y-4">
            {filtered.map((order) => (
              <OrderCard
                key={order.reference}
                order={order}
                onView={() => setSelected(order)}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-5 py-16 text-center shadow-sm">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-teal-50 text-teal-700">
              {search || filter !== "all" ? (
                <SearchX className="h-7 w-7" />
              ) : (
                <ClipboardList className="h-7 w-7" />
              )}
            </div>
            <h2 className="mt-5 text-xl font-black text-slate-950">
              {search || filter !== "all"
                ? "No matching orders"
                : "Your order history is empty"}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
              {search || filter !== "all"
                ? "Try another search or choose a different filter."
                : "When you complete a purchase, it will appear here with its items, payment status and receipt."}
            </p>
            {!search && filter === "all" && (
              <Link
                to="/stores"
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-black text-white hover:bg-teal-800"
              >
                <ShoppingBag className="h-4 w-4" /> Explore stores
              </Link>
            )}
          </div>
        )}

        <p className="mt-7 text-center text-xs leading-5 text-slate-400">
          Emco protects every order: sellers are only paid once delivery is
          confirmed on both sides. If anything looks wrong, message the seller
          before you confirm.
        </p>
      </main>

      {selected && (
        <OrderReceipt
          order={selected}
          onClose={() => setSelected(null)}
          onRefresh={loadOrders}
        />
      )}
    </div>
  );
}

function Metric({ label, value, icon, tone }) {
  const styles = {
    teal: "bg-teal-50 text-teal-700",
    green: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    red: "bg-rose-50 text-rose-700",
  };
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-500">{label}</span>
        <span className={`grid h-9 w-9 place-items-center rounded-xl ${styles[tone]}`}>
          {icon}
        </span>
      </div>
      <strong className="mt-3 block text-2xl font-black tracking-tight text-slate-950">
        {value}
      </strong>
    </div>
  );
}

function OrderCard({ order, onView }) {
  const list = products(order);
  const currency = order.currency || "GHS";
  const tone = paid(order)
    ? "bg-emerald-50 text-emerald-800 ring-emerald-100"
    : failed(order)
    ? "bg-rose-50 text-rose-800 ring-rose-100"
    : "bg-amber-50 text-amber-800 ring-amber-100";

  const isDigital = !!order.isDigital;
  const source = order.source || "direct";
  const isSplit = order.paymentModel === "split";
  const awaitingBuyerConfirm =
    paid(order) &&
    !order.buyerConfirmedAt &&
    order.fulfillmentStatus !== "cancelled";
  const awaitingPayment = !paid(order) && !failed(order);

  return (
    <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md">
      <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-start sm:justify-between sm:px-6">
        <div className="flex min-w-0 items-start gap-3">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600">
            <Store className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="break-words text-base font-black text-slate-950">
              {order.storeName || order.storeSlug || "Store purchase"}
            </h2>
            <p className="mt-1 break-all font-mono text-xs text-slate-500">
              Ref: {order.reference}
            </p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-400">
              <CalendarDays className="h-3.5 w-3.5" />
              {dateText(order.createdAt)}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {isDigital && (
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                  <Zap className="h-3 w-3" /> Digital
                </span>
              )}
              {source === "qr" && (
                <span className="inline-flex items-center gap-1 rounded-md bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                  <QrCode className="h-3 w-3" /> Paid via QR
                </span>
              )}
              {order.storeCategory && (
                <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                  <Tag className="h-3 w-3" /> {order.storeCategory}
                </span>
              )}
              {awaitingBuyerConfirm && (
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                  <Banknote className="h-3 w-3" />
                  {isSplit
                    ? "Confirm receipt to close order"
                    : "Confirm receipt to release payout"}
                </span>
              )}
              {awaitingPayment && (
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                  <AlertCircle className="h-3 w-3" /> Payment not completed —
                  open to retry
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 sm:justify-end">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-black ring-1 ${tone}`}
          >
            {paid(order) ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : failed(order) ? (
              <XCircle className="h-3.5 w-3.5" />
            ) : (
              <Clock3 className="h-3.5 w-3.5" />
            )}
            {paymentText(order.paymentStatus)}
          </span>
          <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">
            {fulfilmentText(order.fulfillmentStatus)}
          </span>
        </div>
      </div>

      <div className="grid gap-5 p-5 sm:grid-cols-[minmax(0,1fr)_190px] sm:px-6">
        <div className="min-w-0 space-y-3">
          {list.slice(0, 3).map((x, i) => (
            <div
              key={`${x.id || x.name}-${i}`}
              className="flex min-w-0 items-center gap-3"
            >
              <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-100">
                {x.image ? (
                  <img
                    src={x.image}
                    alt={x.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Package className="h-6 w-6 text-slate-300" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-bold text-slate-900">
                  {x.name}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Quantity: {x.qty}
                </p>
                {(x.size || x.color) && (
                  <p className="mt-1 flex flex-wrap gap-1.5">
                    {x.size && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                        <Ruler className="h-3 w-3" /> {x.size}
                      </span>
                    )}
                    {x.color && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                        <Palette className="h-3 w-3" /> {x.color}
                      </span>
                    )}
                  </p>
                )}
              </div>
              <span className="shrink-0 text-sm font-bold">
                {money(x.price * x.qty, currency)}
              </span>
            </div>
          ))}
          {list.length > 3 && (
            <p className="pl-[68px] text-xs font-bold text-teal-700">
              + {list.length - 3} more{" "}
              {list.length - 3 === 1 ? "item" : "items"} in this order
            </p>
          )}
          {!list.length && (
            <p className="text-sm text-slate-500">
              Item details are unavailable for this saved order.
            </p>
          )}
        </div>
        <div className="flex flex-row items-end justify-between gap-4 border-t border-slate-100 pt-4 sm:flex-col sm:items-end sm:justify-center sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
          <div className="sm:text-right">
            <p className="text-xs font-semibold text-slate-400">Order total</p>
            <p className="mt-1 text-2xl font-black tracking-tight text-slate-950">
              {money(total(order), currency)}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              {list.length} {list.length === 1 ? "line item" : "line items"}
            </p>
          </div>
          <button
            onClick={onView}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-xs font-black text-white hover:bg-teal-800"
          >
            <Eye className="h-4 w-4" /> View order
          </button>
        </div>
      </div>
    </article>
  );
}
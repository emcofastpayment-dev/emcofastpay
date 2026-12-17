// src/pages/buyer/PaymentSuccess.jsx
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  Download,
  MapPin,
  Package,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
  UserRound,
  CreditCard,
  AlertCircle,
  ClipboardList,
  Zap,
  Palette,
  Ruler,
  BadgeCheck,
  Navigation,
  QrCode,
  Tag,
  Info,
  Wallet,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import {
  findStore,
  verifyOrder,
  fetchOrderByReference,
  buyerConfirmOrder,
  retryOrderPayment,
  isPaymentRetryable,
  paystackStatusLabel,
} from "../../lib/store";

const HISTORY_KEY = "sika_orders_frontend_v1";
const orderKey = (ref) => `sika_order_${ref}`;

const steps = [
  ["paid", "Order received", "Your checkout details have been recorded."],
  ["confirmed", "Seller confirmed", "The seller has accepted your order."],
  ["processing", "Being prepared", "Your items are being prepared."],
  ["ready_for_pickup", "Ready", "Your order is ready for pickup or dispatch."],
  ["shipped", "On the way", "Your order is on its way to you."],
  ["delivered", "Delivered", "Your order has been delivered."],
];

const aliases = {
  created: "paid",
  placed: "paid",
  success: "paid",
  successful: "paid",
  pending: "paid",
  accepted: "confirmed",
  preparing: "processing",
  packed: "ready_for_pickup",
  ready: "ready_for_pickup",
  dispatched: "shipped",
  out_for_delivery: "shipped",
  complete: "delivered",
  completed: "delivered",
};

function readSnapshot(ref) {
  if (!ref || typeof window === "undefined") return null;
  try {
    const direct = localStorage.getItem(orderKey(ref));
    if (direct) return JSON.parse(direct);
    const history = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    return Array.isArray(history)
      ? history.find(
          (x) =>
            (x?.reference || x?.referenceCode || x?.paymentRef) === ref
        ) || null
      : null;
  } catch {
    return null;
  }
}

function statusOf(value) {
  const raw = String(value || "paid")
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, "_");
  return aliases[raw] || raw;
}

function money(value, currency = "GHS") {
  const n = Number(value);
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

function itemName(x) {
  return x?.name || x?.productName || x?.product?.name || "Product";
}
function itemPrice(x) {
  return Number(x?.price ?? x?.unitPrice ?? x?.product?.price ?? 0);
}
function itemQty(x) {
  const n = Number(x?.quantity ?? x?.qty ?? 1);
  return n > 0 ? n : 1;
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

function Row({ label, value, success, strong }) {
  return (
    <div className="flex justify-between gap-4 text-sm">
      <span className="text-slate-500">{label}</span>
      <strong
        className={`max-w-[62%] break-words text-right ${
          success
            ? "text-emerald-700"
            : strong
            ? "text-slate-900"
            : "text-slate-800"
        }`}
      >
        {value || "—"}
      </strong>
    </div>
  );
}

/**
 * Copy for the payout status card. Split mode has no "held until both
 * confirm" semantics — money already moved to the seller on payment.
 */
function payoutStatusCopy(order, isSplit) {
  if (isSplit) {
    if (order.payoutStatus === "released") {
      return { label: "Settled with seller", tone: "emerald" };
    }
    if (order.payoutStatus === "failed") {
      return { label: "Settlement issue — contact support", tone: "rose" };
    }
    return { label: "Payout sent automatically", tone: "sky" };
  }
  if (order.payoutStatus === "released") {
    return { label: "Released to seller", tone: "emerald" };
  }
  if (order.payoutStatus === "failed") {
    return { label: "Payout failed — contact support", tone: "rose" };
  }
  return { label: "Held until both confirm", tone: "amber" };
}

export default function PaymentSuccess() {
  const { slug } = useParams();
  const [query] = useSearchParams();
  const refFromUrl = query.get("ref") || "";
  const store = findStore(slug);

  const snapshot = useMemo(() => readSnapshot(refFromUrl), [refFromUrl]);
  const [order, setOrder] = useState(snapshot);
  const [verifying, setVerifying] = useState(!!refFromUrl);
  const [verifyError, setVerifyError] = useState("");
  const [verifyStatus, setVerifyStatus] = useState("");
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState(false);
  const [checkedAt, setCheckedAt] = useState(new Date());
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState("");
  const tried = useRef(false);

  /* ---------------- derived order state ---------------- */
  const payment = String(order?.paymentStatus || "pending").toLowerCase();
  const paid = ["paid", "success", "successful", "completed", "verified"].includes(
    payment
  );

  const isFailed = ["failed", "abandoned"].includes(payment);
  const isTerminal = ["cancelled", "refunded"].includes(payment);
  const isSplit = order?.paymentModel === "split";

  const status = statusOf(
    order?.status ||
      order?.fulfillmentStatus ||
      order?.fulfilmentStatus ||
      order?.orderStatus ||
      "pending_payment"
  );
  const currentStep = paid
    ? Math.max(0, steps.findIndex((x) => x[0] === status))
    : -1;

  /* ---------------- load / verify ---------------- */
  const loadLive = useCallback(
    async ({ silent = false } = {}) => {
      if (!refFromUrl) {
        setVerifying(false);
        return;
      }
      if (!silent) {
        setVerifying(true);
        setVerifyError("");
        setVerifyStatus("");
      }

      let finalResult = null;

      for (let attempt = 0; attempt < 3; attempt++) {
        const result = await verifyOrder(refFromUrl);
        finalResult = result;

        if (result.ok) break;
        if (!isPaymentRetryable(result)) break;

        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
      }

      if (finalResult?.ok) {
        setVerifyStatus("paid");
        setVerifyError("");
        setNotice("");
        if (finalResult.order)
          setOrder((prev) => ({ ...(prev || {}), ...finalResult.order }));
      } else if (finalResult) {
        const st = finalResult.paystackStatus || "unknown";
        setVerifyStatus(st);
        if (st === "abandoned") {
          setVerifyError(
            "You closed the Paystack window before finishing. Your order is saved — tap “Retry payment” below to try again. Nothing has been charged."
          );
        } else if (st === "failed") {
          setVerifyError(
            "Paystack declined this payment. If you were debited, contact support with your reference."
          );
        } else if (st === "reversed" || st === "refunded") {
          setVerifyError(
            "This payment was reversed or refunded by Paystack. Please start a new payment."
          );
        } else if (st === "pending" || st === "ongoing") {
          setVerifyError(
            "Your payment is still being processed by your bank or mobile money provider. Pull to refresh in a moment."
          );
        } else {
          setVerifyError(
            finalResult.message || "Could not verify payment with Paystack."
          );
        }
        if (finalResult.order)
          setOrder((prev) => ({ ...(prev || {}), ...finalResult.order }));
      }

      try {
        const live = await fetchOrderByReference(refFromUrl);
        if (live) setOrder((prev) => ({ ...(prev || {}), ...live }));
      } catch {
        /* ignore */
      }

      setVerifying(false);
      setCheckedAt(new Date());
    },
    [refFromUrl]
  );

  useEffect(() => {
    if (tried.current) return;
    tried.current = true;
    loadLive();
  }, [loadLive]);

  useEffect(() => {
    const onFocus = () => {
      if (!tried.current) return;
      if (paid || isTerminal) return;
      if (
        verifyStatus &&
        verifyStatus !== "pending" &&
        verifyStatus !== "ongoing"
      )
        return;
      loadLive({ silent: true });
    };
    const onStorage = (e) => {
      if (!e.key || e.key === HISTORY_KEY || e.key.startsWith("sika_order_")) {
        const fresh = readSnapshot(refFromUrl);
        if (fresh) setOrder((prev) => ({ ...(prev || {}), ...fresh }));
      }
    };
    window.addEventListener("focus", onFocus);
    window.addEventListener("pageshow", onFocus);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pageshow", onFocus);
      window.removeEventListener("storage", onStorage);
    };
  }, [loadLive, refFromUrl, paid, isTerminal, verifyStatus]);

  /* ---------------- item / total derivations ---------------- */
  const items = useMemo(() => {
    if (Array.isArray(order?.items) && order.items.length) return order.items;
    if (order?.productName || order?.productId) {
      return [
        {
          productId: order.productId,
          name: order.productName,
          image: order.productImage,
          quantity: order.quantity || order.qty || 1,
          price: order.subtotalGHS || order.unitPrice || 0,
          size: order.size || null,
          color: order.color || null,
          subtotal: order.subtotalGHS || order.subtotal,
        },
      ];
    }
    return [];
  }, [order]);

  const seller =
    order?.storeName || query.get("seller") || store?.shopName || "Your seller";
  const reference =
    refFromUrl || order?.paymentRef || order?.reference || "Not available";
  const orderNumber =
    order?.orderNumber ||
    `SIKA-${String(reference).slice(-8).toUpperCase()}`;
  const orderDate = order?.createdAt || order?.paidAt || order?.date;
  const buyerName = order?.buyerName || "Customer";
  const buyerEmail = order?.buyerEmail || "";
  const currency = order?.currency || "GHS";
  const delivery = order?.deliverySelected ?? (query.get("delivery") === "1");
  const isDigital = !!order?.isDigital;
  const address =
    order?.deliveryAddress || order?.buyerLocation || order?.address || "";
  const coords = order?.deliveryCoords || null;
  const fee = Number(order?.deliveryFeeGHS ?? order?.deliveryFee ?? 0);
  const subtotal = Number(
    order?.subtotalGHS ??
      order?.subtotal ??
      items.reduce((s, x) => s + itemPrice(x) * itemQty(x), 0)
  );
  const total = Number(order?.totalGHS ?? order?.totalAmount ?? subtotal + fee);
  const method =
    order?.channel ||
    order?.paymentChannel ||
    order?.paymentMethod ||
    "Paystack";
  const source = order?.source || query.get("src") || "direct";
  const commissionGHS = Number(order?.commissionGHS ?? 0);
  const sellerPayoutGHS = Number(order?.sellerPayoutGHS ?? 0);
  const commissionRate = Number(order?.commissionRate ?? 0);
  const storeCategory = order?.storeCategory || store?.category || "";
  const verified = !!store?.verified;
  const wa = String(query.get("wa") || store?.whatsapp || "").replace(
    /\D/g,
    ""
  );

  const productFields = order?.productFields || {};
  const attributeEntries = useMemo(() => {
    return Object.entries(productFields)
      .filter(([, v]) => v !== undefined && v !== null && v !== "")
      .map(([key, value]) => ({
        key,
        label: key
          .replace(/([A-Z])/g, " $1")
          .replace(/^./, (s) => s.toUpperCase()),
        value: Array.isArray(value) ? value.join(", ") : String(value),
      }));
  }, [productFields]);

  const firstItem = items[0] || null;
  const selectedSize = firstItem?.size || order?.size || "";
  const selectedColor = firstItem?.color || order?.color || "";

  const canConfirmReceipt =
    paid && !!order?._id && !order.buyerConfirmedAt && status !== "cancelled";
  const canRetry = !paid && !isTerminal && !!order?._id;

  const payoutCopy = payoutStatusCopy(order || {}, isSplit);

  /* ---------------- receipt builder ---------------- */
  const receipt = useMemo(() => {
    const rows = items
      .map(
        (x) =>
          `<tr><td>${esc(itemName(x))}${
            x.size ? `<br><small>Size: ${esc(x.size)}</small>` : ""
          }${
            x.color ? `<br><small>Colour: ${esc(x.color)}</small>` : ""
          }</td><td>${itemQty(x)}</td><td>${esc(
            money(itemPrice(x), currency)
          )}</td><td>${esc(
            money(Number(x?.subtotal ?? itemPrice(x) * itemQty(x)), currency)
          )}</td></tr>`
      )
      .join("");

    const attrBlock = attributeEntries.length
      ? `<div class="box"><strong>Product attributes</strong>${attributeEntries
          .map((a) => `<p>${esc(a.label)}: ${esc(a.value)}</p>`)
          .join("")}</div>`
      : "";

    return `<!doctype html><html><head><meta charset="utf-8"><title>Emco receipt</title><style>
      *{box-sizing:border-box}body{margin:0;padding:30px;background:#f4f7f8;color:#172033;font:14px Arial}
      .paper{max-width:760px;margin:auto;padding:34px;background:white;border:1px solid #e5eaf0;border-radius:16px}
      .head{display:flex;justify-content:space-between;gap:20px;border-bottom:2px solid #0f9488;padding-bottom:20px}
      .brand{font-size:25px;font-weight:800;color:#0f9488}.muted{color:#718096}
      .grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:22px 0}
      .box{padding:14px;background:#f7f9fb;border:1px solid #e8edf2;border-radius:10px}
      .box p{margin:7px 0;overflow-wrap:anywhere}
      table{width:100%;border-collapse:collapse;margin:20px 0}
      th,td{text-align:left;padding:11px 8px;border-bottom:1px solid #e8edf2}
      th{background:#f4f7f8}.total{text-align:right;font-size:22px;font-weight:800;margin-top:18px}
      .foot{border-top:1px solid #e8edf2;margin-top:28px;padding-top:15px;color:#718096;font-size:12px}
      @media(max-width:600px){body{padding:0}.paper{padding:20px;border:0}.head{flex-direction:column}.grid{grid-template-columns:1fr}}
      @media print{body{padding:0;background:white}.paper{border:0;max-width:none}}
    </style></head><body><main class="paper"><div class="head">
      <div><div class="brand">Emco</div><p class="muted">Order payment receipt</p><strong>${esc(
        seller
      )}</strong></div>
      <div><strong>${
        paid ? "PAYMENT RECEIVED" : "PAYMENT UNCONFIRMED"
      }</strong><p class="muted">${esc(dateText(orderDate))}</p></div>
    </div><div class="grid">
      <div class="box"><strong>Order information</strong><p>Order: ${esc(
        orderNumber
      )}</p><p>Reference: ${esc(reference)}</p><p>Store: ${esc(
      seller
    )}</p><p>Source: ${esc(source)}</p></div>
      <div class="box"><strong>Customer</strong><p>${esc(
        buyerName
      )}</p><p>${esc(buyerEmail)}</p><p>${esc(
      order?.buyerPhone || "Phone not provided"
    )}</p></div>
      <div class="box"><strong>Fulfilment</strong><p>${
        isDigital
          ? "Digital delivery"
          : delivery
          ? "Delivery"
          : "Pickup / arrange with seller"
      }</p><p>${esc(
      address || "No delivery address supplied"
    )}</p>${
      coords
        ? `<p>GPS: ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}</p>`
        : ""
    }</div>
      <div class="box"><strong>Payment</strong><p>${esc(
        method
      )}</p><p>Status: ${
      paid ? "Paid" : "Unconfirmed"
    }</p><p>Payout model: ${isSplit ? "Automatic" : "Manual"}</p><p>Currency: ${esc(currency)}</p>${
      commissionGHS > 0
        ? `<p>Commission: ${esc(money(commissionGHS, currency))}</p>`
        : ""
    }${
      sellerPayoutGHS > 0
        ? `<p>Seller payout: ${esc(money(sellerPayoutGHS, currency))}</p>`
        : ""
    }</div>
      ${attrBlock}
    </div><table><thead><tr><th>Item</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr></thead>
      <tbody>${
        rows || '<tr><td colspan="4">No item details were saved.</td></tr>'
      }</tbody></table>
      <div class="total">Total: ${esc(money(total, currency))}</div>
      <div class="foot">Thank you for shopping with ${esc(
        seller
      )} on Emco. Keep this receipt for your records.</div>
    </main><script>window.onload=()=>window.print()</script></body></html>`;
  }, [
    items,
    currency,
    seller,
    paid,
    orderDate,
    orderNumber,
    reference,
    buyerName,
    buyerEmail,
    order?.buyerPhone,
    delivery,
    address,
    coords,
    method,
    total,
    commissionGHS,
    sellerPayoutGHS,
    isDigital,
    source,
    attributeEntries,
    isSplit,
  ]);

  const printReceipt = () => {
    const popup = window.open("", "_blank", "width=900,height=800");
    if (!popup) {
      setNotice(
        "Your browser blocked the receipt window. Allow pop-ups and try again."
      );
      return;
    }
    popup.document.open();
    popup.document.write(receipt);
    popup.document.close();
  };

  const copyRef = async () => {
    try {
      await navigator.clipboard.writeText(reference);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setNotice(
        "Clipboard access is unavailable. Select the reference and copy it manually."
      );
    }
  };

  const handleRetry = async () => {
    if (retrying) return;
    setRetryError("");
    if (!order?._id) {
      setRetryError("Order is missing an id.");
      return;
    }
    setRetrying(true);
    try {
      const res = await retryOrderPayment(
        order._id,
        buyerEmail || order.buyerEmail
      );
      window.location.href = res.authorizationUrl;
    } catch (err) {
      if (err?.status === 409) {
        setRetryError(
          "Your previous payment is still being processed. Wait a moment, refresh, and retry."
        );
      } else if (err?.status === 403) {
        setRetryError(
          "The email you provided does not match this order. Use the email you used at checkout."
        );
      } else if (err?.status === 400) {
        setRetryError(
          err?.message ||
            "This order cannot be retried (it may already be paid or refunded)."
        );
      } else {
        setRetryError(err?.message || "Could not start a new payment.");
      }
    } finally {
      setRetrying(false);
    }
  };

  const waMessage = encodeURIComponent(
    `Hello ${seller}, I have completed checkout for my Emco order. My reference is ${reference}. Please let me know when there is an update.`
  );

  /* ---------------- hero copy ---------------- */
  const heroBadge = verifying
    ? "Confirming payment"
    : paid
    ? "Payment confirmed"
    : verifyStatus === "abandoned"
    ? "Payment abandoned"
    : verifyStatus === "pending" || verifyStatus === "ongoing"
    ? "Payment processing"
    : isTerminal
    ? "Payment closed"
    : isFailed
    ? "Payment failed"
    : "Payment not completed";

  const heroTitle = verifying
    ? "Checking your payment…"
    : paid
    ? `Thank you, ${buyerName.split(" ")[0]}!`
    : "Payment not confirmed";

  const heroBody = verifying
    ? "We are confirming your payment with Paystack. This only takes a moment."
    : paid
    ? "Your payment has been confirmed. Your complete order is shown below."
    : verifyStatus === "abandoned"
    ? "You closed the Paystack window before the payment finished. Your order is saved — you can retry the payment below."
    : verifyStatus === "pending" || verifyStatus === "ongoing"
    ? "Your payment is still being processed by your bank or mobile money provider. Refresh in a moment to check again."
    : isTerminal
    ? "This payment was reversed or refunded. Please start a new payment if you still want the item."
    : isFailed
    ? "Paystack rejected this payment. If you were charged, contact support with the reference below."
    : "Your order is saved, but the payment did not go through. You can retry it below.";

  const heroTone = verifying
    ? { iconBg: "bg-amber-100 text-amber-700", text: "text-amber-700" }
    : paid
    ? { iconBg: "bg-emerald-100 text-emerald-700", text: "text-emerald-700" }
    : { iconBg: "bg-amber-100 text-amber-700", text: "text-amber-700" };

  const verifyLabel = paid
    ? "Paid"
    : verifyStatus
    ? paystackStatusLabel(verifyStatus)
    : "Not confirmed";

  return (
    <div className="min-h-screen bg-[#f5f7fb] pb-12 text-slate-800">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link
            to={`/s/${slug}`}
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-teal-700"
          >
            <ArrowLeft className="h-4 w-4" /> Back to store
          </Link>
          <Link
            to="/my-orders"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold hover:border-teal-300 hover:text-teal-700"
          >
            <ClipboardList className="h-4 w-4" /> My orders
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-6 sm:py-10">
        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="bg-gradient-to-br from-emerald-50 via-white to-teal-50 p-6 sm:p-9">
            <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
              <div className="flex items-start gap-4">
                <div
                  className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl ${heroTone.iconBg}`}
                >
                  {verifying ? (
                    <RefreshCw className="h-7 w-7 animate-spin" />
                  ) : paid ? (
                    <CheckCircle2 className="h-8 w-8" />
                  ) : (
                    <AlertCircle className="h-8 w-8" />
                  )}
                </div>
                <div>
                  <p
                    className={`text-xs font-bold uppercase tracking-[.16em] ${heroTone.text}`}
                  >
                    {heroBadge}
                  </p>
                  <h1 className="mt-2 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
                    {heroTitle}
                  </h1>
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                    {heroBody}
                  </p>
                </div>
              </div>

              <div className="min-w-0 rounded-2xl border border-white bg-white/90 p-4 shadow-sm md:min-w-64">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Order reference
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <strong className="min-w-0 break-all font-mono text-sm">
                    {reference}
                  </strong>
                  <button
                    onClick={copyRef}
                    aria-label="Copy order reference"
                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {copied ? "Copied" : "Keep this reference for support"}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-slate-100 px-6 py-4 text-xs text-slate-500 sm:px-9">
            <span className="inline-flex items-center gap-2">
              <Clock3 className="h-4 w-4" />
              {dateText(orderDate)}
            </span>
            <span className="inline-flex items-center gap-2">
              <Store className="h-4 w-4" />
              {seller}
            </span>
            {verified && (
              <span className="inline-flex items-center gap-1.5 font-bold text-teal-700">
                <BadgeCheck className="h-4 w-4" /> Verified seller
              </span>
            )}
            <span
              className={`inline-flex items-center gap-2 font-bold ${
                paid ? "text-emerald-700" : "text-amber-700"
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              {verifyLabel}
            </span>
            {isSplit && (
              <span className="inline-flex items-center gap-1.5 font-bold text-sky-700">
                <Zap className="h-4 w-4" /> Auto-paid
              </span>
            )}
            {source === "qr" && (
              <span className="inline-flex items-center gap-1.5 font-bold text-slate-600">
                <QrCode className="h-4 w-4" /> Paid via QR
              </span>
            )}
            {isDigital && (
              <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700">
                <Zap className="h-4 w-4" /> Digital delivery
              </span>
            )}
          </div>
        </section>

        {canRetry && (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-start sm:justify-between"
          >
            <div className="flex gap-3">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <div>
                <strong>Payment was not completed.</strong>
                <p className="mt-1">
                  {verifyError
                    ? verifyError
                    : "This usually means the Paystack window was closed before you paid, or the mobile money charge did not go through."}
                </p>
                <p className="mt-1 text-xs">
                  Your order is saved. Try again below — nothing has been
                  charged yet.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRetry}
              disabled={retrying}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-black text-white hover:bg-amber-700 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${retrying ? "animate-spin" : ""}`}
              />
              {retrying ? "Starting…" : "Retry payment"}
            </button>
          </div>
        )}

        {retryError && (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            {retryError}
          </p>
        )}

        {!order && !verifying && (
          <div
            role="alert"
            className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
          >
            <AlertCircle className="h-5 w-5 shrink-0" />
            <div>
              <strong>Order details not found.</strong>
              <p className="mt-1">
                We could not load the order from this device or the server.
                Check My Orders on the checkout device, or contact the seller
                with your reference.
              </p>
            </div>
          </div>
        )}

        {notice && (
          <p
            role="status"
            className="rounded-xl border border-teal-100 bg-teal-50 px-4 py-3 text-sm text-teal-800"
          >
            {notice}
          </p>
        )}

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(300px,.8fr)]">
          <div className="space-y-6">
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
                    Order tracking
                  </p>
                  <h2 className="mt-1 text-xl font-black text-slate-950">
                    Your order journey
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Follow your purchase from checkout to delivery.
                  </p>
                </div>
                <button
                  onClick={() => loadLive()}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold hover:bg-slate-50"
                >
                  <RefreshCw className="h-4 w-4" /> Refresh
                </button>
              </div>
              <div className="relative space-y-0">
                <div className="absolute bottom-7 left-4 top-7 w-px bg-slate-200" />
                {steps.map((step, i) => {
                  const done = i <= currentStep;
                  return (
                    <div
                      key={step[0]}
                      className="relative flex gap-4 pb-6 last:pb-0"
                    >
                      <div
                        className={`relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 ${
                          done
                            ? "border-teal-600 bg-teal-600 text-white"
                            : "border-slate-200 bg-white text-slate-300"
                        }`}
                      >
                        {done ? (
                          <Check className="h-4 w-4" />
                        ) : (
                          <span className="h-2 w-2 rounded-full bg-current" />
                        )}
                      </div>
                      <div className="flex-1 pt-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3
                            className={`text-sm font-bold ${
                              done ? "text-slate-900" : "text-slate-400"
                            }`}
                          >
                            {step[1]}
                          </h3>
                          {i === currentStep && (
                            <span className="rounded-full bg-teal-50 px-2 py-1 text-[10px] font-bold text-teal-700">
                              Current status
                            </span>
                          )}
                        </div>
                        <p
                          className={`mt-1 text-xs leading-5 ${
                            done ? "text-slate-600" : "text-slate-400"
                          }`}
                        >
                          {step[2]}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-5 flex flex-wrap justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
                <span>Last checked: {dateText(checkedAt)}</span>
                <span>
                  {paid
                    ? status === "delivered"
                      ? "Order delivered"
                      : "Waiting for seller update"
                    : "Payment not confirmed"}
                </span>
              </div>
            </section>

            {paid && order?._id && (
              <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                <div className="mb-4 flex items-center gap-3">
                  <div className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                    <Wallet className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-slate-950">
                      {isSplit ? "Order confirmation" : "Delivery confirmation"}
                    </h2>
                    <p className="text-sm text-slate-500">
                      {isSplit
                        ? "Confirm receipt to close the order on both sides. Your seller is paid automatically by Emco."
                        : "Your money is held by Emco until both you and the seller confirm delivery."}
                    </p>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <EscrowStep
                    label="Buyer confirmed"
                    done={!!order.buyerConfirmedAt}
                    at={order.buyerConfirmedAt}
                    pendingText="You will confirm when the item arrives"
                  />
                  <EscrowStep
                    label="Seller confirmed"
                    done={!!order.sellerConfirmedAt}
                    at={order.sellerConfirmedAt}
                    pendingText="Waiting for seller"
                  />
                  <div
                    className={`rounded-2xl border p-3 ${
                      payoutCopy.tone === "emerald"
                        ? "border-emerald-200 bg-emerald-50"
                        : payoutCopy.tone === "rose"
                        ? "border-rose-200 bg-rose-50"
                        : payoutCopy.tone === "sky"
                        ? "border-sky-200 bg-sky-50"
                        : "border-amber-200 bg-amber-50"
                    }`}
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      {isSplit ? "Automatic payout" : "Payout"}
                    </p>
                    <p
                      className={`mt-1 text-sm font-black ${
                        payoutCopy.tone === "emerald"
                          ? "text-emerald-800"
                          : payoutCopy.tone === "rose"
                          ? "text-rose-800"
                          : payoutCopy.tone === "sky"
                          ? "text-sky-800"
                          : "text-amber-800"
                      }`}
                    >
                      {payoutCopy.label}
                    </p>
                  </div>
                </div>

                {canConfirmReceipt && (
                  <ConfirmReceipt
                    order={order}
                    isSplit={isSplit}
                    onConfirmed={() => loadLive()}
                  />
                )}

                {order.buyerConfirmedAt && (
                  <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                    <strong>Thank you.</strong> You confirmed receipt on{" "}
                    {dateText(order.buyerConfirmedAt)}.
                    {isSplit
                      ? order.sellerConfirmedAt
                        ? " The seller has confirmed too — your order is complete."
                        : " Order closed on your side. The seller's payout is handled automatically."
                      : order.sellerConfirmedAt
                      ? " The seller has confirmed too — your order is complete."
                      : " Waiting for the seller to confirm before the payout releases."}
                  </div>
                )}
              </section>
            )}

            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="mb-4 flex items-center gap-3">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-teal-50 text-teal-700">
                  <ShoppingBag className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-xl font-black text-slate-950">
                    Everything in your order
                  </h2>
                  <p className="text-sm text-slate-500">
                    {items.length} {items.length === 1 ? "item" : "items"}{" "}
                    purchased
                  </p>
                </div>
              </div>

              {items.length ? (
                <div className="divide-y divide-slate-100">
                  {items.map((item, i) => {
                    const name = itemName(item);
                    const qty = itemQty(item);
                    const price = itemPrice(item);
                    const image =
                      item?.image || item?.productImage || item?.product?.image;
                    const line = Number(item?.subtotal ?? qty * price);
                    const size = item?.size || "";
                    const color = item?.color || "";
                    return (
                      <article
                        key={item?.productId || item?.id || `${name}-${i}`}
                        className="flex items-center gap-3 py-4 sm:gap-4"
                      >
                        <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-100 sm:h-20 sm:w-20">
                          {image ? (
                            <img
                              src={image}
                              alt={name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <Package className="h-7 w-7 text-slate-300" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="break-words text-sm font-bold text-slate-900">
                            {name}
                          </h3>
                          <p className="mt-1 text-xs text-slate-500">
                            Qty {qty} · {money(price, currency)} each
                          </p>
                          {(size || color) && (
                            <p className="mt-1 flex flex-wrap gap-1.5">
                              {size && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                                  <Ruler className="h-3 w-3" /> {size}
                                </span>
                              )}
                              {color && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                                  <Palette className="h-3 w-3" /> {color}
                                </span>
                              )}
                            </p>
                          )}
                        </div>
                        <strong className="shrink-0 text-sm font-black">
                          {money(line, currency)}
                        </strong>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                  No item-level details were saved with this order.
                </p>
              )}

              {attributeEntries.length > 0 && (
                <div className="mt-6 border-t border-slate-100 pt-5">
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Info className="h-4 w-4 text-teal-700" /> Product details
                    from seller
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
            </section>
          </div>

          <aside className="space-y-6">
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex items-center gap-3">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                  <CreditCard className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-slate-950">
                    Payment summary
                  </h2>
                  <p className="text-xs text-slate-500">
                    Your checkout breakdown
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <Row
                  label="Payment status"
                  value={verifying ? "Verifying…" : verifyLabel}
                  success={paid}
                />
                <Row label="Payment method" value={method} />
                <Row label="Order number" value={orderNumber} />
                <Row label="Subtotal" value={money(subtotal, currency)} />
                <Row
                  label={isDigital ? "Delivery (digital)" : "Delivery"}
                  value={
                    isDigital
                      ? "No fee"
                      : delivery
                      ? money(fee, currency)
                      : "Pickup"
                  }
                />
                <div className="border-t border-dashed border-slate-200 pt-3">
                  <div className="flex justify-between gap-3">
                    <span className="font-bold">
                      {paid
                        ? "Total paid"
                        : isFailed
                        ? "Total (not charged)"
                        : "Total due"}
                    </span>
                    <strong className="text-2xl font-black">
                      {money(total, currency)}
                    </strong>
                  </div>
                </div>
              </div>

              {paid && commissionGHS > 0 && (
                <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-3 text-[11px] leading-5 text-slate-600">
                  {isSplit ? (
                    <>
                      <p className="font-bold text-slate-700">Automatic payout</p>
                      <p>
                        {money(sellerPayoutGHS, currency)} is being sent directly
                        to {seller} by Emco. No escrow hold.
                        {commissionRate > 0 &&
                          ` · Emco commission ${(commissionRate * 100).toFixed(
                            2
                          )}% (${money(commissionGHS, currency)})`}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-bold text-slate-700">Held in escrow</p>
                      <p>
                        {money(sellerPayoutGHS, currency)} to {seller} is held
                        until you confirm delivery.
                        {commissionRate > 0 &&
                          ` · Emco commission ${(commissionRate * 100).toFixed(
                            2
                          )}% (${money(commissionGHS, currency)})`}
                      </p>
                    </>
                  )}
                </div>
              )}

              <button
                onClick={printReceipt}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3.5 text-sm font-bold text-white hover:bg-teal-800"
              >
                <Download className="h-4 w-4" /> Download receipt / Save PDF
              </button>
              <p className="mt-2 text-center text-[11px] text-slate-400">
                A print-ready receipt opens in a new tab.
              </p>
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-4 flex items-center gap-3">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-slate-100 text-slate-700">
                  <Store className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-slate-950">
                    Seller & delivery
                  </h2>
                  <p className="text-xs text-slate-500">
                    Who is handling your order
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <h3 className="font-bold">{seller}</h3>
                {verified && <BadgeCheck className="h-4 w-4 text-teal-700" />}
              </div>
              {storeCategory && (
                <p className="mt-1 inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                  <Tag className="h-3 w-3" /> {storeCategory}
                </p>
              )}

              <div className="mt-4 space-y-3 text-sm text-slate-600">
                <div className="flex gap-2">
                  {isDigital ? (
                    <Zap className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <Truck className="h-4 w-4 shrink-0 text-slate-400" />
                  )}
                  <span>
                    {isDigital
                      ? "Digital delivery — no shipping required"
                      : delivery
                      ? "Delivery requested"
                      : "Pickup — arrange collection with seller"}
                  </span>
                </div>
                {address && (
                  <div className="flex gap-2">
                    <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                    <span>{address}</span>
                  </div>
                )}
                {coords && (
                  <div className="flex gap-2">
                    <Navigation className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>
                      GPS: {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
                    </span>
                  </div>
                )}
                <div className="flex gap-2">
                  <UserRound className="h-4 w-4 shrink-0 text-slate-400" />
                  <span>
                    Order placed by {buyerName}
                    {order?.buyerPhone ? ` · ${order.buyerPhone}` : ""}
                  </span>
                </div>
              </div>

              {wa && (
                <a
                  href={`https://wa.me/${wa}?text=${waMessage}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800 hover:bg-emerald-100"
                >
                  <FaWhatsapp className="h-4 w-4" /> Message seller
                </a>
              )}
            </section>
          </aside>
        </div>

        <section className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <div>
            <h2 className="font-black text-slate-950">
              Your order is safely recorded
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Return to your complete order history whenever you need it.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Link
              to="/my-orders"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white hover:bg-teal-800"
            >
              <ClipboardList className="h-4 w-4" /> View all my orders
            </Link>
            <Link
              to={`/s/${slug}`}
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold hover:bg-slate-50"
            >
              Continue shopping
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}

function EscrowStep({ label, done, at, pendingText }) {
  return (
    <div
      className={`rounded-2xl border p-3 ${
        done
          ? "border-emerald-200 bg-emerald-50"
          : "border-slate-200 bg-slate-50"
      }`}
    >
      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <p
        className={`mt-1 text-sm font-black ${
          done ? "text-emerald-800" : "text-slate-600"
        }`}
      >
        {done ? dateText(at) : "Pending"}
      </p>
      {!done && <p className="mt-1 text-[11px] text-slate-500">{pendingText}</p>}
    </div>
  );
}

function ConfirmReceipt({ order, isSplit, onConfirmed }) {
  const [email, setEmail] = useState(order.buyerEmail || "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function submit() {
    setErr("");
    if (!email.trim()) return setErr("Enter the email you used at checkout.");
    setBusy(true);
    try {
      await buyerConfirmOrder(order._id, email.trim());
      onConfirmed?.();
    } catch (e) {
      setErr(e.message || "Could not confirm. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 rounded-2xl border border-teal-200 bg-teal-50 p-4">
      <p className="text-sm font-black text-teal-900">
        Confirm you received this order
      </p>
      <p className="mt-1 text-xs leading-5 text-teal-800">
        {isSplit
          ? "Only confirm once the item is in your hands. This closes the order on both sides. Your seller has already been paid automatically by Emco — your confirmation does not move any money. If something is wrong, message the seller first."
          : "Only confirm once the item is in your hands. This releases the seller's payout. If something is wrong, message the seller first."}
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
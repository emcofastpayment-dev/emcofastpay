// src/pages/seller/Orders.jsx
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Package,
  Search,
  RefreshCw,
  Filter,
  ChevronDown,
  ChevronUp,
  Truck,
  CheckCircle2,
  XCircle,
  Clock3,
  MapPin,
  Phone,
  Navigation,
  Ruler,
  Palette,
  Zap,
  QrCode,
  Tag,
  Info,
  Printer,
  BadgeCheck,
  CalendarDays,
  UserRound,
  Mail,
  ArrowRight,
  X,
  Eye,
  ClipboardList,
  Store,
  CornerDownLeft,
  SearchX,
  ArrowUpRight,
  Layers,
  Users,
  Wallet,
  Banknote,
  Hourglass,
  Loader2,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa6";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import Toast from "../../components/ui/Toast";
import {
  currentUser,
  listOrdersBySeller,
  updateOrderStatus,
  sellerConfirmOrder,
  getSellerPayoutBalance,
  withdrawSellerPayout,
} from "../../lib/store";
import { ghs, relativeTime, normalizeGhPhone } from "../../lib/format";

const MIN_TRANSFER_GHS = 1;

/* ================================================================
   Status workflow
   ================================================================ */
const FLOW = [
  { id: "paid",             label: "Paid",              icon: CheckCircle2, tone: "success" },
  { id: "confirmed",        label: "Confirmed",         icon: BadgeCheck,   tone: "info"    },
  { id: "processing",       label: "Processing",        icon: Package,      tone: "warning" },
  { id: "ready_for_pickup", label: "Ready",             icon: Package,      tone: "warning" },
  { id: "shipped",          label: "Shipped",           icon: Truck,        tone: "info"    },
  { id: "delivered",        label: "Delivered",         icon: CheckCircle2, tone: "success" },
];

const CANCELLED = { id: "cancelled", label: "Cancelled", icon: XCircle, tone: "danger" };
const PENDING_PAYMENT = { id: "pending_payment", label: "Awaiting payment", icon: Clock3, tone: "warning" };

const STATUS_ALIASES = {
  created: "paid",
  placed: "paid",
  success: "paid",
  successful: "paid",
  pending: "paid",
  preparing: "processing",
  packed: "ready_for_pickup",
  ready: "ready_for_pickup",
  dispatched: "shipped",
  out_for_delivery: "shipped",
  complete: "delivered",
  completed: "delivered",
  cancel: "cancelled",
};

function normalizeStatus(raw) {
  const value = String(raw || "paid").toLowerCase().trim().replace(/[\s-]+/g, "_");
  return STATUS_ALIASES[value] || value;
}

function statusMeta(id) {
  if (id === CANCELLED.id) return CANCELLED;
  if (id === PENDING_PAYMENT.id) return PENDING_PAYMENT;
  return FLOW.find((s) => s.id === id) || FLOW[0];
}

const SELLER_TRANSITIONS = {
  paid: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["ready_for_pickup", "shipped", "cancelled"],
  ready_for_pickup: ["shipped", "cancelled"],
  shipped: ["cancelled"],
  delivered: [],
  cancelled: [],
  pending_payment: [],
};

function nextSellerStatus(current) {
  const allowed = SELLER_TRANSITIONS[current] || [];
  return allowed.find((id) => id !== "cancelled") || null;
}

/* ================================================================
   Order normalisation
   ================================================================ */
function normalizeOrder(raw) {
  if (!raw || typeof raw !== "object") return null;
  const reference = String(raw.paymentRef || raw.reference || raw.referenceCode || "").trim();
  if (!reference) return null;

  const items = Array.isArray(raw.items) && raw.items.length
    ? raw.items
    : raw.productName || raw.productId
    ? [{
        productId: raw.productId,
        name: raw.productName,
        image: raw.productImage,
        size: raw.size || null,
        color: raw.color || null,
        quantity: raw.quantity ?? raw.qty ?? 1,
        price: raw.unitPrice ?? raw.subtotalGHS ?? 0,
        subtotal: raw.subtotalGHS ?? 0,
      }]
    : [];

  const fulfillment = normalizeStatus(
    raw.status || raw.fulfillmentStatus || raw.fulfilmentStatus || raw.orderStatus || "paid"
  );

  return {
    ...raw,
    id: String(raw._id || raw.id || ""),
    _id: String(raw._id || raw.id || ""),
    reference,
    items,
    status: fulfillment,
    fulfillmentStatus: fulfillment,
    paymentStatus: String(raw.paymentStatus || "paid").toLowerCase(),
    paymentModel: raw.paymentModel || "escrow_transfer",
    buyerConfirmedAt: raw.buyerConfirmedAt || null,
    buyerConfirmedBy: raw.buyerConfirmedBy || "",
    sellerConfirmedAt: raw.sellerConfirmedAt || null,
    sellerConfirmedBy: raw.sellerConfirmedBy || "",
    payoutStatus: raw.payoutStatus || "held",
    payoutAt: raw.payoutAt || null,
    payoutReference: raw.payoutReference || "",
    payoutError: raw.payoutError || "",
    accruedAt: raw.accruedAt || null,
    releasedByTransferRef: raw.releasedByTransferRef || "",
    commissionGHS: Number(raw.commissionGHS ?? 0),
    sellerPayoutGHS: Number(raw.sellerPayoutGHS ?? 0),
    isDigital: !!raw.isDigital,
    source: raw.source || "direct",
    productFields: raw.productFields || {},
    deliveryCoords: raw.deliveryCoords || null,
    createdAt: raw.createdAt || raw.paidAt || raw.date || new Date().toISOString(),
    updatedAt: raw.updatedAt || raw.createdAt || null,
  };
}

function itemName(x) { return x?.name || x?.productName || "Product"; }
function itemPrice(x) { return Number(x?.price ?? x?.unitPrice ?? 0); }
function itemQty(x) { const n = Number(x?.quantity ?? x?.qty ?? 1); return n > 0 ? n : 1; }
function orderTotal(o) {
  const v = Number(o?.totalGHS ?? o?.totalAmount ?? o?.total);
  if (Number.isFinite(v) && v > 0) return v;
  return o.items.reduce((s, x) => s + itemPrice(x) * itemQty(x), 0);
}

/* ================================================================
   Search suggestions
   ================================================================ */
function highlightMatch(text, query) {
  if (!query || !text) return text;
  const idx = String(text).toLowerCase().indexOf(String(query).toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {String(text).slice(0, idx)}
      <mark className="bg-amber-200/70 text-ink-900 rounded px-0.5">
        {String(text).slice(idx, idx + String(query).length)}
      </mark>
      {String(text).slice(idx + String(query).length)}
    </>
  );
}

function buildSuggestions(orders, query) {
  const q = query.trim().toLowerCase();
  if (!q) {
    return { references: [], buyers: [], stores: [], products: [], statuses: [], items: [] };
  }

  const references = new Map();
  const buyers = new Map();
  const stores = new Map();
  const products = new Map();
  const statuses = new Map();
  const items = [];

  for (const o of orders) {
    const ref = String(o.reference || "");
    if (ref.toLowerCase().includes(q)) {
      references.set(ref, {
        key: `ref-${ref}`,
        reference: ref,
        storeName: o.storeName || o.storeSlug || "",
        buyerName: o.buyerName || "",
        status: statusMeta(o.status).label,
        total: orderTotal(o),
        createdAt: o.createdAt,
        order: o,
      });
    }

    const buyerKey = String(o.buyerName || "").trim();
    if (
      buyerKey &&
      (buyerKey.toLowerCase().includes(q) ||
        String(o.buyerEmail || "").toLowerCase().includes(q) ||
        String(o.buyerPhone || "").toLowerCase().includes(q))
    ) {
      const k = buyerKey.toLowerCase();
      if (!buyers.has(k)) {
        buyers.set(k, {
          key: `buyer-${k}`,
          name: buyerKey,
          email: o.buyerEmail || "",
          phone: o.buyerPhone || "",
          count: 0,
          lastAt: o.createdAt,
        });
      }
      const b = buyers.get(k);
      b.count += 1;
      if (new Date(o.createdAt).getTime() > new Date(b.lastAt).getTime()) b.lastAt = o.createdAt;
    }

    const storeKey = String(o.storeName || o.storeSlug || "").trim();
    if (storeKey && storeKey.toLowerCase().includes(q)) {
      const k = storeKey.toLowerCase();
      if (!stores.has(k)) {
        stores.set(k, { key: `store-${k}`, name: storeKey, slug: o.storeSlug || "", count: 0 });
      }
      stores.get(k).count += 1;
    }

    for (const it of o.items) {
      const name = itemName(it);
      if (name && name.toLowerCase().includes(q)) {
        const k = name.toLowerCase();
        if (!products.has(k)) {
          products.set(k, { key: `prod-${k}`, name, image: it.image || "", count: 0 });
        }
        products.get(k).count += 1;
      }
    }

    const statusObj = statusMeta(o.status);
    if (statusObj.label.toLowerCase().includes(q) || statusObj.id.includes(q)) {
      const k = statusObj.id;
      if (!statuses.has(k)) {
        statuses.set(k, {
          key: `status-${k}`,
          id: k,
          label: statusObj.label,
          icon: statusObj.icon,
          count: 0,
        });
      }
      statuses.get(k).count += 1;
    }

    const orderLine = [
      o.reference, o.orderNumber, o.storeName, o.storeSlug,
      o.buyerName, o.buyerEmail, o.buyerPhone,
      ...o.items.map(itemName),
    ].join(" ").toLowerCase();
    if (orderLine.includes(q)) items.push(o);
  }

  return {
    references: [...references.values()].slice(0, 6),
    buyers: [...buyers.values()].slice(0, 5),
    stores: [...stores.values()].slice(0, 5),
    products: [...products.values()].slice(0, 5),
    statuses: [...statuses.values()].slice(0, 6),
    items: items.slice(0, 8),
  };
}

/* ================================================================
   Seller page
   ================================================================ */
export default function SellerOrders() {
  const [user, setUser] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState({ msg: "", type: "success" });
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [expandedId, setExpandedId] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);

  const [payoutBalance, setPayoutBalance] = useState({
    payoutMode: "escrow_transfer",
    pendingPayoutGHS: 0,
    minimumTransferGHS: MIN_TRANSFER_GHS,
    canWithdraw: false,
    canShowWithdrawButton: false,
    recipientSetup: false,
    breakdown: [],
    platformHealthy: true,
    pendingWithdrawals: [],
  });
  const [withdrawing, setWithdrawing] = useState(false);

  // Auto-refresh handle while a transfer is in flight.
  const autoRef = useRef(null);

  /* -------- boot user -------- */
  useEffect(() => {
    let alive = true;
    (async () => {
      const u = await currentUser();
      if (!alive) return;
      setUser(u);
    })();
    return () => { alive = false; };
  }, []);

  /* -------- load payout balance -------- */
  const loadPayoutBalance = useCallback(async () => {
    try {
      const data = await getSellerPayoutBalance();
      setPayoutBalance((prev) => ({ ...prev, ...data }));
    } catch {
      // keep previous; orders page isn't the primary payout surface
    }
  }, []);

  /* -------- load orders -------- */
  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await listOrdersBySeller();
      const list = (rows || [])
        .map(normalizeOrder)
        .filter(Boolean)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setOrders(list);
      setSelectedOrder((prev) => {
        if (!prev) return prev;
        const fresh = list.find((o) => o.reference === prev.reference);
        return fresh || prev;
      });
      loadPayoutBalance();
    } catch (err) {
      setToast({ msg: err.message || "Could not load orders.", type: "error" });
    } finally {
      setLoading(false);
    }
  }, [loadPayoutBalance]);

  useEffect(() => {
    loadOrders();
    const onFocus = () => loadOrders();
    const onStorage = (e) => {
      if (!e.key || e.key === "sikashop:order-update") loadOrders();
    };
    window.addEventListener("focus", onFocus);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("storage", onStorage);
    };
  }, [loadOrders]);

  /* -------- auto-refresh while a transfer is in flight -------- */
  const hasPendingWithdrawals =
    (payoutBalance.pendingWithdrawals || []).length > 0;
  const hasReleasingOrders = useMemo(
    () => orders.some((o) => o.payoutStatus === "releasing"),
    [orders]
  );

  useEffect(() => {
    const shouldPoll = hasPendingWithdrawals || hasReleasingOrders;
    if (!shouldPoll) {
      if (autoRef.current) {
        clearInterval(autoRef.current);
        autoRef.current = null;
      }
      return;
    }
    if (autoRef.current) return;
    autoRef.current = setInterval(() => {
      loadOrders();
    }, 10_000);
    return () => {
      if (autoRef.current) {
        clearInterval(autoRef.current);
        autoRef.current = null;
      }
    };
  }, [hasPendingWithdrawals, hasReleasingOrders, loadOrders]);

  useEffect(() => {
    return () => {
      if (autoRef.current) clearInterval(autoRef.current);
    };
  }, []);

  // Keyboard shortcut: "/" opens search
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "/") return;
      const tag = (e.target?.tagName || "").toLowerCase();
      const isField = tag === "input" || tag === "textarea" || e.target?.isContentEditable;
      if (isField) return;
      e.preventDefault();
      setSearchOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* -------- status update -------- */
  async function updateStatus(order, nextStatusId, note = "") {
    if (!order?.id) {
      setToast({ msg: "Order has no server id.", type: "error" });
      return;
    }
    if (!SELLER_TRANSITIONS[order.status]?.includes(nextStatusId)) {
      setToast({
        msg: `Cannot move a ${statusMeta(order.status).label.toLowerCase()} order to ${statusMeta(nextStatusId).label.toLowerCase()}.`,
        type: "error",
      });
      return;
    }
    try {
      const updated = await updateOrderStatus(order.id, nextStatusId, note);
      const norm = normalizeOrder(updated);
      setOrders((prev) =>
        prev.map((o) => (o.reference === order.reference ? norm : o))
      );
      if (selectedOrder?.reference === order.reference) setSelectedOrder(norm);
      setToast({
        msg: `Order ${order.reference.slice(-6)} → ${statusMeta(nextStatusId).label}.`,
        type: nextStatusId === "cancelled" ? "error" : "success",
      });
    } catch (err) {
      setToast({ msg: err.message || "Could not update order.", type: "error" });
    }
  }

  /* -------- seller confirms buyer received -------- */
  async function handleSellerConfirm(order) {
    if (!order?.id) {
      setToast({ msg: "Order has no server id.", type: "error" });
      return;
    }
    try {
      const updated = await sellerConfirmOrder(order.id);
      const norm = normalizeOrder(updated);
      setOrders((prev) =>
        prev.map((o) => (o.reference === order.reference ? norm : o))
      );
      if (selectedOrder?.reference === order.reference) setSelectedOrder(norm);

      // Toast tailored to payout model + settlement state.
      let msg;
      if (norm.paymentModel === "split") {
        msg = `Delivery confirmed. Payout of ${ghs(norm.sellerPayoutGHS)} will arrive in your MoMo the next business day.`;
      } else if (norm.payoutStatus === "released") {
        msg = `Delivery confirmed. Payout of ${ghs(norm.sellerPayoutGHS)} released to your MoMo.`;
      } else if (norm.payoutStatus === "releasing") {
        msg = `Delivery confirmed. Payout of ${ghs(norm.sellerPayoutGHS)} is on its way to your MoMo — you'll get an SMS shortly.`;
      } else if (norm.payoutStatus === "accrued") {
        msg = `Delivery confirmed. ${ghs(norm.sellerPayoutGHS)} added to your accrued balance — it will transfer automatically when your balance reaches ${ghs(payoutBalance.minimumTransferGHS || MIN_TRANSFER_GHS)}.`;
      } else if (norm.payoutStatus === "failed") {
        msg = `Delivery confirmed, but the payout could not be sent. ${norm.payoutError || "Contact support."}`;
      } else {
        msg = "Delivery confirmed.";
      }
      setToast({
        msg,
        type: norm.payoutStatus === "failed" ? "error" : "success",
      });

      loadPayoutBalance();
    } catch (err) {
      setToast({ msg: err.message || "Could not confirm delivery.", type: "error" });
    }
  }

  /* -------- withdraw accrued balance (escrow only) -------- */
  async function handleWithdraw() {
    if (withdrawing) return;
    setWithdrawing(true);
    try {
      const result = await withdrawSellerPayout();
      // Backend returns 202 Accepted with pending: true. The transfer
      // hasn't completed yet — Paystack's webhook will confirm.
      setToast({
        msg:
          result?.message ||
          `GHS ${Number(result?.amountGHS || 0).toFixed(2)} is on its way to your MoMo. You'll get a confirmation SMS shortly.`,
        type: "success",
      });
      await loadPayoutBalance();
      await loadOrders();
    } catch (err) {
      const reason = err?.reason || "";
      const minimum = ghs(payoutBalance.minimumTransferGHS || MIN_TRANSFER_GHS);
      const copyByReason = {
        split_mode:
          "Your payouts are automatic — no withdrawal is needed. Earnings arrive in your MoMo after each order settles.",
        platform_balance_low:
          "Payouts are briefly paused while we reconcile. Please try again shortly.",
        transfer_approval_required:
          "Your payout is pending approval. It will be sent automatically once approved.",
        below_minimum: `Your balance is below the ${minimum} minimum withdrawal.`,
        not_approved:
          "Your payout account is still being reviewed. Withdrawals will unlock once approved.",
        no_recipient:
          "Add your MoMo payout account in the Payouts page before withdrawing.",
      };
      setToast({
        msg: copyByReason[reason] || err.message || "Could not withdraw.",
        type: "error",
      });
    } finally {
      setWithdrawing(false);
    }
  }

  /* -------- derived -------- */
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (!q) return true;
      return [
        o.reference, o.orderNumber, o.storeName, o.storeSlug,
        o.buyerName, o.buyerEmail, o.buyerPhone,
        ...o.items.map(itemName),
      ].join(" ").toLowerCase().includes(q);
    });
  }, [orders, search, statusFilter]);

  const counts = useMemo(() => {
    const base = { all: orders.length, cancelled: 0 };
    FLOW.forEach((s) => { base[s.id] = 0; });
    base.pending_payment = 0;
    orders.forEach((o) => {
      if (o.status === "cancelled") base.cancelled += 1;
      else if (base[o.status] !== undefined) base[o.status] += 1;
    });
    return base;
  }, [orders]);

  const revenue = useMemo(
    () => orders
      .filter((o) => o.paymentStatus === "paid")
      .reduce((s, o) => s + Number(o.sellerPayoutGHS || 0), 0),
    [orders]
  );

  const heldRevenue = useMemo(
    () => orders
      .filter((o) => o.paymentStatus === "paid" && o.payoutStatus === "held")
      .reduce((s, o) => s + Number(o.sellerPayoutGHS || 0), 0),
    [orders]
  );

  const accruedRevenue = useMemo(() => {
    // Prefer the live backend balance; fall back to summing order flags.
    if (payoutBalance.pendingPayoutGHS > 0) return payoutBalance.pendingPayoutGHS;
    return orders
      .filter((o) => o.payoutStatus === "accrued")
      .reduce((s, o) => s + Number(o.sellerPayoutGHS || 0), 0);
  }, [orders, payoutBalance]);

  /* -------- render -------- */
  return (
    <div className="space-y-5">
      <Toast message={toast.msg} type={toast.type} onClose={() => setToast({ msg: "", type: "success" })} />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-semibold">Orders</h1>
          <p className="text-sm text-ink-500 mt-0.5">
            Track and update every paid order across your stores.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 text-xs text-ink-500">
          <span>
            Net payout: <strong className="text-ink-900">{ghs(revenue)}</strong>
          </span>
          <span>
            Held in escrow: <strong className="text-amber-700">{ghs(heldRevenue)}</strong>
          </span>
          <AccruedBalanceChip
            balance={payoutBalance}
            accruedFallbackGHS={accruedRevenue}
            onWithdraw={handleWithdraw}
            withdrawing={withdrawing}
          />
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-line-subtle bg-white p-3 shadow-card sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="group inline-flex items-center gap-2 h-10 pl-3 pr-3 sm:pr-2 rounded-lg border border-line-strong bg-white text-sm font-medium text-ink-700 hover:border-brand-400 hover:bg-surface-base transition w-full sm:w-auto min-w-0"
              aria-label="Open search"
            >
              <Search className="w-4 h-4 text-ink-400 flex-shrink-0" />
              <span className="truncate">Search</span>
              <kbd className="hidden sm:inline-flex items-center justify-center w-5 h-5 rounded border border-line-strong bg-surface-base text-[10px] font-mono text-ink-500 flex-shrink-0">
                /
              </kbd>
            </button>

            {search && (
              <span className="inline-flex items-center gap-1 max-w-[160px] h-8 pl-2 pr-1 rounded-full bg-brand-50 text-brand-700 border border-brand-200 text-xs font-medium">
                <Search className="w-3 h-3 flex-shrink-0" />
                <span className="truncate">{search}</span>
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="w-5 h-5 grid place-items-center rounded-full hover:bg-brand-100 flex-shrink-0"
                  aria-label="Clear search"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide flex-1 min-w-0">
            <StatusChip
              active={statusFilter === "all"}
              count={counts.all}
              label="All"
              onClick={() => setStatusFilter("all")}
            />
            {FLOW.map((s) => (
              <StatusChip
                key={s.id}
                active={statusFilter === s.id}
                count={counts[s.id] || 0}
                label={s.label}
                onClick={() => setStatusFilter(s.id)}
              />
            ))}
            <StatusChip
              active={statusFilter === "cancelled"}
              count={counts.cancelled}
              label="Cancelled"
              onClick={() => setStatusFilter("cancelled")}
            />
          </div>

          <button
            type="button"
            onClick={loadOrders}
            className="inline-flex items-center gap-2 h-10 px-3 rounded-lg border border-line-strong text-sm font-medium text-ink-700 hover:bg-surface-sunken flex-shrink-0"
          >
            <RefreshCw className="w-4 h-4" />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* Orders list */}
      <Card>
        {loading ? (
          <div className="p-16 text-center">
            <RefreshCw className="w-7 h-7 animate-spin text-brand-600 mx-auto" />
            <p className="mt-3 text-sm text-ink-500">Loading orders…</p>
          </div>
        ) : orders.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No orders yet"
            body="Orders will appear here when buyers pay through your store links."
          />
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Filter className="w-8 h-8 text-ink-300 mx-auto mb-3" />
            <p className="font-medium text-ink-900">No orders match your filter.</p>
            <p className="text-sm text-ink-500 mt-1">Try a different search or status.</p>
            <button
              type="button"
              onClick={() => { setSearch(""); setStatusFilter("all"); }}
              className="text-sm text-brand-600 font-medium hover:underline mt-3"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="divide-y divide-line-subtle">
            {filtered.map((order) => (
              <OrderRow
                key={order.reference}
                order={order}
                accruedBalanceGHS={accruedRevenue}
                expanded={expandedId === order.reference}
                onToggleExpand={() =>
                  setExpandedId((prev) => (prev === order.reference ? null : order.reference))
                }
                onView={() => setSelectedOrder(order)}
                onAdvance={(statusId) => updateStatus(order, statusId)}
                onSellerConfirm={() => handleSellerConfirm(order)}
              />
            ))}
          </div>
        )}
      </Card>

      {selectedOrder && (
        <OrderDetailModal
          order={selectedOrder}
          accruedBalanceGHS={accruedRevenue}
          minimumTransferGHS={payoutBalance.minimumTransferGHS || MIN_TRANSFER_GHS}
          onClose={() => setSelectedOrder(null)}
          onUpdateStatus={(statusId, note) => updateStatus(selectedOrder, statusId, note)}
          onSellerConfirm={() => handleSellerConfirm(selectedOrder)}
        />
      )}

      {searchOpen && (
        <SearchModal
          orders={orders}
          initialQuery={search}
          onClose={() => setSearchOpen(false)}
          onPickQuery={(q) => { setSearch(q); setSearchOpen(false); }}
          onPickOrder={(o) => { setSearchOpen(false); setSelectedOrder(o); }}
        />
      )}
    </div>
  );
}

/* ================================================================
   Accrued balance chip — split-aware
   ================================================================ */
function AccruedBalanceChip({ balance, accruedFallbackGHS, onWithdraw, withdrawing }) {
  const pending = Number(balance.pendingPayoutGHS || accruedFallbackGHS || 0);
  const minimum = Number(balance.minimumTransferGHS || MIN_TRANSFER_GHS);
  const isSplit = balance.payoutMode === "split";
  const inFlight = (balance.pendingWithdrawals || []).length;
  const canShowButton =
    !isSplit &&
    balance.platformHealthy !== false &&
    !!balance.canWithdraw &&
    pending >= minimum &&
    !!balance.recipientSetup;

  if (pending <= 0 && !isSplit && inFlight === 0) {
    return (
      <span className="inline-flex items-center gap-1.5">
        <Banknote className="w-3.5 h-3.5 text-ink-400" />
        Accrued: <strong className="text-ink-900">{ghs(0)}</strong>
      </span>
    );
  }

  if (isSplit) {
    return (
      <span className="inline-flex items-center gap-2 flex-wrap">
        <span className="inline-flex items-center gap-1.5">
          <Banknote className="w-3.5 h-3.5 text-emerald-600" />
          Pending payout:{" "}
          <strong className="text-emerald-700">{ghs(pending)}</strong>
        </span>
        <span className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-semibold">
          <Zap className="w-3 h-3" />
          Auto-paid
        </span>
        <span className="text-[10px] text-ink-400">
          (next business day to MoMo)
        </span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-2 flex-wrap">
      <span className="inline-flex items-center gap-1.5">
        <Banknote className="w-3.5 h-3.5 text-emerald-600" />
        Accrued:{" "}
        <strong className={canShowButton ? "text-emerald-700" : "text-amber-700"}>
          {ghs(pending)}
        </strong>
      </span>
      {canShowButton ? (
        <button
          type="button"
          onClick={onWithdraw}
          disabled={withdrawing}
          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700 disabled:opacity-60"
        >
          {withdrawing ? (
            <RefreshCw className="w-3 h-3 animate-spin" />
          ) : (
            <Wallet className="w-3 h-3" />
          )}
          {withdrawing ? "Sending…" : "Withdraw"}
        </button>
      ) : (
        <span className="text-[10px] text-ink-400">
          (will auto-transfer at {ghs(minimum)})
        </span>
      )}
      {inFlight > 0 && (
        <span className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-semibold">
          <Hourglass className="w-3 h-3" />
          {inFlight} in flight
        </span>
      )}
    </span>
  );
}

/* ================================================================
   Status chip
   ================================================================ */
function StatusChip({ active, count, label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-medium whitespace-nowrap transition ${
        active ? "bg-ink-900 text-white" : "bg-surface-sunken text-ink-700 hover:bg-line-strong"
      }`}
    >
      {label}
      <span className={`text-[10px] px-1.5 rounded-full ${active ? "bg-white/20" : "bg-white text-ink-600"}`}>
        {count}
      </span>
    </button>
  );
}

/* ================================================================
   Escrow badges — split-aware + releasing-aware
   ================================================================ */
function escrowBadges(order) {
  const out = [];
  if (order.paymentStatus !== "paid") return out;

  out.push({
    key: "buyer",
    label: order.buyerConfirmedAt ? "Buyer confirmed" : "Awaiting buyer",
    tone: order.buyerConfirmedAt ? "success" : "warning",
    icon: order.buyerConfirmedAt ? CheckCircle2 : Clock3,
  });
  out.push({
    key: "seller",
    label: order.sellerConfirmedAt ? "Seller confirmed" : "Awaiting you",
    tone: order.sellerConfirmedAt ? "success" : "warning",
    icon: order.sellerConfirmedAt ? CheckCircle2 : Clock3,
  });

  if (order.paymentModel === "split") {
    if (order.payoutStatus === "released") {
      out.push({ key: "payout", label: "Payout settled", tone: "success", icon: Wallet });
    } else if (order.payoutStatus === "failed") {
      out.push({ key: "payout", label: "Payout issue", tone: "danger", icon: XCircle });
    } else if (order.payoutStatus === "releasing") {
      out.push({
        key: "payout",
        label: `Processing · ${ghs(order.sellerPayoutGHS)}`,
        tone: "info",
        icon: Hourglass,
      });
    } else {
      out.push({
        key: "payout",
        label: `Payout on the way · ${ghs(order.sellerPayoutGHS)}`,
        tone: "info",
        icon: Zap,
      });
    }
  } else if (order.payoutStatus === "released") {
    out.push({ key: "payout", label: "Payout released", tone: "success", icon: Wallet });
  } else if (order.payoutStatus === "releasing") {
    out.push({
      key: "payout",
      label: `Processing · ${ghs(order.sellerPayoutGHS)}`,
      tone: "info",
      icon: Hourglass,
    });
  } else if (order.payoutStatus === "accrued") {
    out.push({
      key: "payout",
      label: `Payout accrued · ${ghs(order.sellerPayoutGHS)} in balance`,
      tone: "info",
      icon: Banknote,
    });
  } else if (order.payoutStatus === "failed") {
    out.push({ key: "payout", label: "Payout failed", tone: "danger", icon: XCircle });
  } else {
    out.push({ key: "payout", label: "Payout held", tone: "warning", icon: Banknote });
  }
  return out;
}

/* ================================================================
   Order row
   ================================================================ */
function OrderRow({
  order,
  accruedBalanceGHS,
  expanded,
  onToggleExpand,
  onView,
  onAdvance,
  onSellerConfirm,
}) {
  const status = statusMeta(order.status);
  const StatusIcon = status.icon;
  const next = nextSellerStatus(order.status);
  const canAdvance = !!next;
  const canCancel = (SELLER_TRANSITIONS[order.status] || []).includes("cancelled");
  const canConfirmReceipt =
    order.paymentStatus === "paid" &&
    order.buyerConfirmedAt &&
    !order.sellerConfirmedAt &&
    order.status !== "cancelled";
  const badges = escrowBadges(order);

  return (
    <div>
      <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4">
        <div className="min-w-0 flex items-start gap-3">
          <div className={`w-9 h-9 rounded-lg grid place-items-center flex-shrink-0 ${toneBg(status.tone)}`}>
            <StatusIcon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium text-ink-900 truncate">{order.storeName || order.storeSlug || "Store"}</p>
              {order.isDigital && (
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                  <Zap className="w-3 h-3" /> Digital
                </span>
              )}
              {order.source === "qr" && (
                <span className="inline-flex items-center gap-1 rounded-md bg-surface-sunken px-1.5 py-0.5 text-[10px] font-bold text-ink-600">
                  <QrCode className="w-3 h-3" /> QR
                </span>
              )}
            </div>
            <p className="mt-0.5 break-all font-mono text-[11px] text-ink-500">{order.reference}</p>
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-ink-500">
              <span className="inline-flex items-center gap-1">
                <UserRound className="w-3 h-3" /> {order.buyerName || "Buyer"}
              </span>
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="w-3 h-3" /> {relativeTime(order.createdAt)}
              </span>
              {order.items.length > 0 && (
                <span className="inline-flex items-center gap-1">
                  <Package className="w-3 h-3" /> {order.items.length} item{order.items.length === 1 ? "" : "s"}
                </span>
              )}
              {order.deliverySelected && !order.isDigital && (
                <span className="inline-flex items-center gap-1 text-amber-700">
                  <Truck className="w-3 h-3" /> Delivery
                </span>
              )}
            </div>

            {badges.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {badges.map((b) => {
                  const BIcon = b.icon;
                  return (
                    <span
                      key={b.key}
                      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${toneBg(b.tone)}`}
                    >
                      <BIcon
                        className={`w-3 h-3 ${
                          b.label?.startsWith("Processing") ? "animate-pulse" : ""
                        }`}
                      />
                      {b.label}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <div className="text-right mr-2">
            <p className="text-[10px] text-ink-500 uppercase tracking-wide">Payout</p>
            <p className="font-semibold text-brand-700">{ghs(order.sellerPayoutGHS || orderTotal(order))}</p>
          </div>
          <Badge tone={status.tone}>{status.label}</Badge>

          {canAdvance && (
            <button
              type="button"
              onClick={() => onAdvance(next)}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-ink-900 text-white text-[11px] font-semibold hover:bg-ink-800"
            >
              <ArrowRight className="w-3 h-3" />
              {statusMeta(next).label}
            </button>
          )}

          {canConfirmReceipt && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSellerConfirm?.();
              }}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700"
            >
              <CheckCircle2 className="w-3 h-3" />
              Confirm buyer received
            </button>
          )}

          {canCancel && (
            <button
              type="button"
              onClick={() => onAdvance("cancelled")}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-rose-200 text-rose-700 text-[11px] font-semibold hover:bg-rose-50"
            >
              <XCircle className="w-3 h-3" />
              Cancel
            </button>
          )}

          <button
            type="button"
            onClick={onToggleExpand}
            className="w-8 h-8 grid place-items-center rounded-lg border border-line-strong text-ink-700 hover:bg-surface-sunken"
            aria-label={expanded ? "Collapse order" : "Expand order"}
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onView}
            className="w-8 h-8 grid place-items-center rounded-lg border border-line-strong text-ink-700 hover:bg-surface-sunken"
            aria-label="View order details"
          >
            <Eye className="w-4 h-4" />
          </button>
        </div>
      </div>

      {expanded && (
        <div className="px-4 pb-5 bg-surface-base border-t border-line-subtle">
          <OrderDetails
            order={order}
            accruedBalanceGHS={accruedBalanceGHS}
            onAdvance={onAdvance}
            next={next}
            onSellerConfirm={onSellerConfirm}
          />
        </div>
      )}
    </div>
  );
}

/* ================================================================
   Expanded details
   ================================================================ */
function OrderDetails({ order, accruedBalanceGHS, onAdvance, next, onSellerConfirm }) {
  const attrs = useMemo(() => {
    const f = order.productFields || {};
    return Object.entries(f)
      .filter(([, v]) => v !== undefined && v !== null && v !== "")
      .map(([key, value]) => ({
        key,
        label: key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase()),
        value: Array.isArray(value) ? value.join(", ") : String(value),
      }));
  }, [order.productFields]);

  const waNumber = normalizeGhPhone(order.buyerPhone || "");
  const canConfirmReceipt =
    order.paymentStatus === "paid" &&
    order.buyerConfirmedAt &&
    !order.sellerConfirmedAt &&
    order.status !== "cancelled";

  return (
    <div className="grid gap-5 pt-4 lg:grid-cols-2">
      <div>
        <h3 className="text-xs font-semibold text-ink-700 uppercase tracking-wide mb-2">Order tracking</h3>
        <div className="bg-white rounded-xl border border-line-subtle p-3 space-y-1.5">
          {FLOW.map((step, i) => {
            const current = statusMeta(order.status);
            const isCancelled = order.status === "cancelled";
            const currentIdx = FLOW.findIndex((s) => s.id === current.id);
            const done = !isCancelled && i <= currentIdx;
            const isNext = !isCancelled && i === currentIdx + 1;
            const StepIcon = step.icon;
            return (
              <div key={step.id} className="flex items-center gap-2.5">
                <div
                  className={`w-6 h-6 rounded-full grid place-items-center flex-shrink-0 ${
                    done ? toneBg(step.tone) : "bg-surface-sunken text-ink-400"
                  }`}
                >
                  <StepIcon className="w-3 h-3" />
                </div>
                <span className={`text-xs ${done ? "text-ink-900 font-medium" : "text-ink-500"}`}>
                  {step.label}
                </span>
                {isNext && next === step.id && (
                  <button
                    type="button"
                    onClick={() => onAdvance(step.id)}
                    className="ml-auto text-[11px] font-semibold text-brand-600 hover:underline"
                  >
                    Mark {step.label.toLowerCase()} →
                  </button>
                )}
                {done && i === currentIdx && !isCancelled && (
                  <span className="ml-auto text-[10px] font-semibold text-brand-700 bg-brand-50 px-1.5 py-0.5 rounded-full">
                    Now
                  </span>
                )}
              </div>
            );
          })}
          {order.status === "cancelled" && (
            <div className="flex items-center gap-2 pt-1 border-t border-line-subtle mt-1">
              <div className="w-6 h-6 rounded-full grid place-items-center bg-rose-50 text-rose-700">
                <XCircle className="w-3 h-3" />
              </div>
              <span className="text-xs font-semibold text-rose-700">Cancelled</span>
            </div>
          )}
        </div>

        {next && (
          <Button size="sm" className="mt-3" onClick={() => onAdvance(next)}>
            Advance to {statusMeta(next).label}
            <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
          </Button>
        )}

        {canConfirmReceipt && (
          <Button size="sm" className="mt-3 ml-2 !bg-emerald-600 hover:!bg-emerald-700" onClick={onSellerConfirm}>
            <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
            Confirm buyer received
          </Button>
        )}

        {(SELLER_TRANSITIONS[order.status] || []).includes("cancelled") && (
          <Button
            size="sm"
            variant="secondary"
            className="mt-3 ml-2 !border-rose-200 !text-rose-700 hover:!bg-rose-50"
            onClick={() => onAdvance("cancelled")}
          >
            Cancel order
          </Button>
        )}

        <div className="mt-3 bg-white rounded-xl border border-line-subtle p-3">
          <h3 className="text-[11px] font-semibold text-ink-700 uppercase tracking-wide mb-2 flex items-center gap-1">
            <Wallet className="w-3 h-3" /> Escrow status
          </h3>
          <div className="space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-ink-500">Buyer confirmed</span>
              <span className={order.buyerConfirmedAt ? "font-semibold text-emerald-700" : "text-amber-700"}>
                {order.buyerConfirmedAt ? new Date(order.buyerConfirmedAt).toLocaleString("en-GH") : "Pending"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-ink-500">Seller confirmed</span>
              <span className={order.sellerConfirmedAt ? "font-semibold text-emerald-700" : "text-amber-700"}>
                {order.sellerConfirmedAt ? new Date(order.sellerConfirmedAt).toLocaleString("en-GH") : "Pending"}
              </span>
            </div>
            <div className="flex items-start justify-between gap-3">
              <span className="text-ink-500 shrink-0">Payout</span>
              <div className="text-right">
                <PayoutStatusLabel order={order} accruedBalanceGHS={accruedBalanceGHS} />
              </div>
            </div>
            {order.payoutError && (
              <p className="text-[10px] text-rose-700 mt-1 break-words">{order.payoutError}</p>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <div>
          <h3 className="text-xs font-semibold text-ink-700 uppercase tracking-wide mb-2">Items</h3>
          <div className="bg-white rounded-xl border border-line-subtle divide-y divide-line-subtle">
            {order.items.length === 0 && (
              <p className="p-3 text-xs text-ink-500">No item details were saved for this order.</p>
            )}
            {order.items.map((item, i) => (
              <div key={i} className="flex items-start gap-3 p-3">
                <div className="w-12 h-12 rounded-lg overflow-hidden bg-surface-sunken flex-shrink-0 grid place-items-center">
                  {item.image ? (
                    <img src={item.image} alt={itemName(item)} className="w-full h-full object-cover" />
                  ) : (
                    <Package className="w-4 h-4 text-ink-300" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink-900 truncate">{itemName(item)}</p>
                  <p className="text-[11px] text-ink-500 mt-0.5">
                    {itemQty(item)} × {ghs(itemPrice(item))}
                  </p>
                  {(item.size || item.color) && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {item.size && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-surface-sunken px-1.5 py-0.5 text-[10px] font-medium text-ink-700">
                          <Ruler className="w-2.5 h-2.5" /> {item.size}
                        </span>
                      )}
                      {item.color && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-surface-sunken px-1.5 py-0.5 text-[10px] font-medium text-ink-700">
                          <Palette className="w-2.5 h-2.5" /> {item.color}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <span className="text-sm font-semibold text-ink-900">
                  {ghs(itemPrice(item) * itemQty(item))}
                </span>
              </div>
            ))}
          </div>
        </div>

        {attrs.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold text-ink-700 uppercase tracking-wide mb-2 flex items-center gap-1">
              <Info className="w-3 h-3" /> Product attributes
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {attrs.map((a) => (
                <div key={a.key} className="rounded-lg bg-white border border-line-subtle px-2.5 py-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-500">{a.label}</p>
                  <p className="text-xs font-medium text-ink-900 truncate">{a.value}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="bg-white rounded-xl border border-line-subtle p-3">
          <h3 className="text-xs font-semibold text-ink-700 uppercase tracking-wide mb-2">Buyer</h3>
          <p className="text-sm font-medium text-ink-900">{order.buyerName || "Buyer"}</p>
          {order.buyerEmail && (
            <p className="text-[11px] text-ink-500 mt-0.5 flex items-center gap-1">
              <Mail className="w-3 h-3" /> {order.buyerEmail}
            </p>
          )}
          {order.buyerPhone && (
            <p className="text-[11px] text-ink-500 mt-0.5 flex items-center gap-1">
              <Phone className="w-3 h-3" /> {order.buyerPhone}
            </p>
          )}
          {waNumber && (
            <a
              href={`https://wa.me/${waNumber}?text=${encodeURIComponent(
                `Hello ${order.buyerName || "there"}, this is ${order.storeName || "the seller"} about your order ${order.reference}.`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 hover:underline"
            >
              <FaWhatsapp className="w-3.5 h-3.5" /> Message buyer
            </a>
          )}
        </div>

        <div className="bg-white rounded-xl border border-line-subtle p-3">
          <h3 className="text-xs font-semibold text-ink-700 uppercase tracking-wide mb-2 flex items-center gap-1">
            <Truck className="w-3 h-3" /> Delivery
          </h3>
          {order.isDigital ? (
            <p className="text-xs text-emerald-700">Digital delivery — no shipping required.</p>
          ) : order.deliverySelected ? (
            <>
              <p className="text-xs text-ink-700">{order.deliveryAddress || order.buyerLocation || "No address supplied"}</p>
              {order.deliveryCoords && (
                <a
                  href={`https://www.google.com/maps?q=${order.deliveryCoords.lat},${order.deliveryCoords.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 hover:underline"
                >
                  <Navigation className="w-3 h-3" /> Open in Maps
                </a>
              )}
              <p className="text-[11px] text-ink-500 mt-1">Fee: {ghs(order.deliveryFeeGHS || 0)}</p>
            </>
          ) : (
            <p className="text-xs text-ink-600">Pickup — buyer will collect.</p>
          )}
        </div>
      </div>
    </div>
  );
}

/* ================================================================
   Payout status label — split-aware + releasing-aware
   ================================================================ */
function PayoutStatusLabel({ order, accruedBalanceGHS }) {
  // Shared "in flight" presentation for both models.
  if (order.payoutStatus === "releasing") {
    return (
      <span className="font-semibold text-sky-700 inline-flex items-center gap-1">
        <Hourglass className="w-3 h-3 animate-pulse" />
        Processing — awaiting Paystack
        <span className="block w-full text-[10px] font-normal text-ink-500 mt-0.5">
          Usually confirms within a minute
        </span>
      </span>
    );
  }

  if (order.paymentModel === "split") {
    if (order.payoutStatus === "released") {
      return (
        <span className="font-semibold text-emerald-700">
          Settled{order.payoutReference ? ` · ${order.payoutReference}` : ""}
        </span>
      );
    }
    if (order.payoutStatus === "failed") {
      return <span className="font-semibold text-rose-700">Settlement issue — contact support</span>;
    }
    return (
      <span className="font-semibold text-sky-700">
        On the way to your MoMo
        <span className="block text-[10px] font-normal text-ink-500">
          Next business day
        </span>
      </span>
    );
  }

  if (order.payoutStatus === "released") {
    return (
      <span className="font-semibold text-emerald-700">
        Released{order.payoutReference ? ` · ${order.payoutReference}` : ""}
      </span>
    );
  }
  if (order.payoutStatus === "accrued") {
    const total = Number(accruedBalanceGHS || order.sellerPayoutGHS || 0);
    return (
      <span className="font-semibold text-sky-700">
        Accrued — {ghs(order.sellerPayoutGHS)} in your {ghs(total)} balance
        <span className="block text-[10px] font-normal text-ink-500">
          Auto-transfers at {ghs(MIN_TRANSFER_GHS)}
        </span>
      </span>
    );
  }
  if (order.payoutStatus === "failed") {
    return <span className="font-semibold text-rose-700">Failed — contact support</span>;
  }
  return <span className="text-amber-700">Held until both confirm</span>;
}

/* ================================================================
   Full-screen detail modal
   ================================================================ */
function OrderDetailModal({
  order,
  accruedBalanceGHS,
  minimumTransferGHS,
  onClose,
  onUpdateStatus,
  onSellerConfirm,
}) {
  const status = statusMeta(order.status);
  const StatusIcon = status.icon;
  const minTransfer = Number(minimumTransferGHS || MIN_TRANSFER_GHS);
  const attrs = useMemo(() => {
    const f = order.productFields || {};
    return Object.entries(f)
      .filter(([, v]) => v !== undefined && v !== null && v !== "")
      .map(([key, value]) => ({
        key,
        label: key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase()),
        value: Array.isArray(value) ? value.join(", ") : String(value),
      }));
  }, [order.productFields]);

  const canConfirmReceipt =
    order.paymentStatus === "paid" &&
    order.buyerConfirmedAt &&
    !order.sellerConfirmedAt &&
    order.status !== "cancelled";

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center p-3 sm:p-6 bg-ink-900/60 backdrop-blur-sm"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white shadow-modal"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between p-4 border-b border-line-subtle bg-white/95 backdrop-blur">
          <div className="flex items-center gap-2 min-w-0">
            <div className={`w-9 h-9 rounded-lg grid place-items-center ${toneBg(status.tone)}`}>
              <StatusIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-ink-500 truncate">{order.storeName || order.storeSlug}</p>
              <p className="text-sm font-semibold text-ink-900 break-all font-mono">{order.reference}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg grid place-items-center hover:bg-surface-sunken flex-shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={status.tone}>{status.label}</Badge>
            <Badge tone={order.paymentStatus === "paid" ? "success" : "warning"}>
              {order.paymentStatus === "paid" ? "Paid" : order.paymentStatus}
            </Badge>
            {order.isDigital && <Badge tone="info">Digital</Badge>}
            {order.source === "qr" && <Badge tone="neutral">Paid via QR</Badge>}
            <span className="ml-auto text-xs text-ink-500 flex items-center gap-1">
              <CalendarDays className="w-3 h-3" /> {relativeTime(order.createdAt)}
            </span>
          </div>

          {canConfirmReceipt && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
              <p className="text-xs font-semibold text-emerald-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Buyer has confirmed receipt
              </p>
              <p className="text-[11px] text-emerald-800 mt-1">
                {order.paymentModel === "split"
                  ? `Confirm here to finalize the order. Your payout of ${ghs(order.sellerPayoutGHS)} arrives in your MoMo the next business day.`
                  : Number(order.sellerPayoutGHS) >= minTransfer
                  ? `Confirm here to release the payout. ${ghs(order.sellerPayoutGHS)} will be transferred to your MoMo — you'll get an SMS once Paystack confirms it (usually within a minute).`
                  : `${ghs(order.sellerPayoutGHS)} will be added to your accrued balance and transferred automatically when your balance reaches ${ghs(minTransfer)}.`}
              </p>
              <button
                type="button"
                onClick={onSellerConfirm}
                className="mt-2 inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Confirm buyer received
              </button>
            </div>
          )}

          <div className="bg-surface-base rounded-xl border border-line-subtle p-3">
            <p className="text-[11px] font-semibold text-ink-700 uppercase tracking-wide mb-2">Escrow status</p>
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-ink-500">Buyer confirmed</span>
                <span className={order.buyerConfirmedAt ? "font-semibold text-emerald-700" : "text-amber-700"}>
                  {order.buyerConfirmedAt ? new Date(order.buyerConfirmedAt).toLocaleString("en-GH") : "Pending"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-500">Seller confirmed</span>
                <span className={order.sellerConfirmedAt ? "font-semibold text-emerald-700" : "text-amber-700"}>
                  {order.sellerConfirmedAt ? new Date(order.sellerConfirmedAt).toLocaleString("en-GH") : "Pending"}
                </span>
              </div>
              <div className="flex items-start justify-between gap-3">
                <span className="text-ink-500 shrink-0">Payout</span>
                <div className="text-right">
                  <PayoutStatusLabel order={order} accruedBalanceGHS={accruedBalanceGHS} />
                </div>
              </div>
              {order.payoutError && (
                <p className="text-[10px] text-rose-700 mt-1 break-words">{order.payoutError}</p>
              )}
            </div>
          </div>

          <div className="bg-surface-base rounded-xl border border-line-subtle p-3">
            <p className="text-[11px] font-semibold text-ink-700 uppercase tracking-wide mb-2">Update status</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {FLOW.map((s) => {
                const Icon = s.icon;
                const active = order.status === s.id;
                const allowed = (SELLER_TRANSITIONS[order.status] || []).includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onUpdateStatus(s.id)}
                    disabled={active || !allowed}
                    className={`flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium transition ${
                      active
                        ? "bg-ink-900 text-white"
                        : allowed
                        ? "bg-white border border-line-strong text-ink-700 hover:bg-surface-sunken"
                        : "bg-white border border-line-subtle text-ink-300 cursor-not-allowed"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {s.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => onUpdateStatus("cancelled")}
                disabled={
                  order.status === "cancelled" ||
                  !(SELLER_TRANSITIONS[order.status] || []).includes("cancelled")
                }
                className={`flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium transition ${
                  order.status === "cancelled"
                    ? "bg-rose-600 text-white"
                    : (SELLER_TRANSITIONS[order.status] || []).includes("cancelled")
                    ? "bg-white border border-line-strong text-rose-700 hover:bg-rose-50"
                    : "bg-white border border-line-subtle text-ink-300 cursor-not-allowed"
                }`}
              >
                <XCircle className="w-3.5 h-3.5" /> Cancel
              </button>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-ink-900 mb-2 flex items-center gap-1.5">
              <Package className="w-4 h-4" /> Items
            </h3>
            <div className="divide-y divide-line-subtle bg-white border border-line-subtle rounded-xl">
              {order.items.length === 0 ? (
                <p className="p-3 text-sm text-ink-500">No items saved for this order.</p>
              ) : (
                order.items.map((item, i) => (
                  <div key={i} className="flex items-start gap-3 p-3">
                    <div className="w-14 h-14 rounded-lg overflow-hidden bg-surface-sunken flex-shrink-0 grid place-items-center">
                      {item.image ? (
                        <img src={item.image} alt={itemName(item)} className="w-full h-full object-cover" />
                      ) : (
                        <Package className="w-5 h-5 text-ink-300" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-ink-900">{itemName(item)}</p>
                      <p className="text-[11px] text-ink-500 mt-0.5">
                        {itemQty(item)} × {ghs(itemPrice(item))}
                      </p>
                      {(item.size || item.color) && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {item.size && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-surface-sunken px-1.5 py-0.5 text-[10px] font-medium text-ink-700">
                              <Ruler className="w-2.5 h-2.5" /> {item.size}
                            </span>
                          )}
                          {item.color && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-surface-sunken px-1.5 py-0.5 text-[10px] font-medium text-ink-700">
                              <Palette className="w-2.5 h-2.5" /> {item.color}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <span className="text-sm font-semibold text-ink-900">
                      {ghs(itemPrice(item) * itemQty(item))}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {attrs.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-ink-900 mb-2 flex items-center gap-1.5">
                <Info className="w-4 h-4" /> Product attributes
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {attrs.map((a) => (
                  <div key={a.key} className="rounded-lg bg-surface-base border border-line-subtle px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-500">{a.label}</p>
                    <p className="text-sm font-medium text-ink-900 break-words">{a.value}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-line-subtle bg-white p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500 mb-1.5">Buyer</p>
              <p className="text-sm font-medium text-ink-900">{order.buyerName || "Buyer"}</p>
              {order.buyerEmail && (
                <p className="text-[11px] text-ink-500 flex items-center gap-1 mt-0.5">
                  <Mail className="w-3 h-3" /> {order.buyerEmail}
                </p>
              )}
              {order.buyerPhone && (
                <p className="text-[11px] text-ink-500 flex items-center gap-1 mt-0.5">
                  <Phone className="w-3 h-3" /> {order.buyerPhone}
                </p>
              )}
            </div>
            <div className="rounded-xl border border-line-subtle bg-white p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500 mb-1.5">Delivery</p>
              {order.isDigital ? (
                <p className="text-xs text-emerald-700">Digital delivery — no shipping required.</p>
              ) : order.deliverySelected ? (
                <>
                  <p className="text-xs text-ink-700">{order.deliveryAddress || order.buyerLocation || "No address supplied"}</p>
                  {order.deliveryCoords && (
                    <a
                      href={`https://www.google.com/maps?q=${order.deliveryCoords.lat},${order.deliveryCoords.lng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 hover:underline"
                    >
                      <Navigation className="w-3 h-3" /> Open in Maps
                    </a>
                  )}
                </>
              ) : (
                <p className="text-xs text-ink-600">Pickup — buyer will collect.</p>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-surface-base border border-line-subtle p-3 space-y-1.5 text-sm">
            <FinRow label="Subtotal" value={ghs(order.subtotalGHS || order.items.reduce((s, x) => s + itemPrice(x) * itemQty(x), 0))} />
            <FinRow label="Delivery" value={order.isDigital ? "Digital — no fee" : order.deliverySelected ? ghs(order.deliveryFeeGHS || 0) : "Pickup"} />
            <FinRow label="Total" value={ghs(orderTotal(order))} strong />
            {Number(order.commissionGHS) > 0 && (
              <FinRow label="Emco commission" value={`−${ghs(order.commissionGHS)}`} muted />
            )}
            {Number(order.sellerPayoutGHS) > 0 && (
              <FinRow label="Your payout" value={ghs(order.sellerPayoutGHS)} tone="success" strong />
            )}
          </div>

          <div className="flex flex-wrap gap-2 justify-end">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-line-strong text-xs font-medium text-ink-700 hover:bg-surface-sunken"
            >
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-ink-900 text-white text-xs font-semibold hover:bg-ink-800"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function FinRow({ label, value, strong, muted, tone }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-ink-500">{label}</span>
      <span
        className={`font-medium ${
          tone === "success" ? "text-brand-700" : muted ? "text-ink-500" : strong ? "text-ink-900" : "text-ink-700"
        }`}
      >
        {value}
      </span>
    </div>
  );
}

/* ================================================================
   Tone helper
   ================================================================ */
function toneBg(tone) {
  switch (tone) {
    case "success": return "bg-emerald-50 text-emerald-700";
    case "warning": return "bg-amber-50 text-amber-700";
    case "danger":  return "bg-rose-50 text-rose-700";
    case "info":    return "bg-sky-50 text-sky-700";
    default:        return "bg-surface-sunken text-ink-700";
  }
}

/* ================================================================
   Search modal + helpers
   ================================================================ */
function SearchModal({ orders, initialQuery, onClose, onPickQuery, onPickOrder }) {
  const [query, setQuery] = useState(initialQuery || "");
  const [activeRow, setActiveRow] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); onClose(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const suggestions = useMemo(() => buildSuggestions(orders, query), [orders, query]);

  const flatRows = useMemo(() => {
    const rows = [];
    suggestions.references.forEach((r) => rows.push({ kind: "reference", value: r.reference, payload: r }));
    suggestions.buyers.forEach((r) => rows.push({ kind: "buyer", value: r.name, payload: r }));
    suggestions.stores.forEach((r) => rows.push({ kind: "store", value: r.name, payload: r }));
    suggestions.products.forEach((r) => rows.push({ kind: "product", value: r.name, payload: r }));
    suggestions.statuses.forEach((r) => rows.push({ kind: "status", value: r.label, payload: r }));
    return rows;
  }, [suggestions]);

  useEffect(() => { setActiveRow(0); }, [query]);

  useEffect(() => {
    const el = listRef.current?.querySelector(`[data-row="${activeRow}"]`);
    if (el) el.scrollIntoView({ block: "nearest" });
  }, [activeRow]);

  function onKeyDown(e) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveRow((i) => Math.min(flatRows.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveRow((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const row = flatRows[activeRow];
      if (row) {
        if (row.kind === "reference" && row.payload.order) onPickOrder(row.payload.order);
        else onPickQuery(row.value);
      } else if (query.trim()) {
        onPickQuery(query.trim());
      }
    }
  }

  const hasResults =
    suggestions.references.length ||
    suggestions.buyers.length ||
    suggestions.stores.length ||
    suggestions.products.length ||
    suggestions.statuses.length;

  return (
    <div
      className="fixed inset-0 z-50 bg-ink-900/60 backdrop-blur-sm p-3 sm:p-6"
      onMouseDown={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search orders"
        onMouseDown={(e) => e.stopPropagation()}
        className="mx-auto w-full max-w-2xl max-h-[90vh] flex flex-col bg-white rounded-2xl shadow-modal overflow-hidden"
      >
        <div className="flex items-center gap-2 px-4 py-3 border-b border-line-subtle">
          <Search className="w-4 h-4 text-ink-400 flex-shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search reference, buyer, store, product, status…"
            className="flex-1 min-w-0 h-9 px-1 text-sm bg-transparent outline-none placeholder:text-ink-400"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="w-7 h-7 rounded grid place-items-center text-ink-400 hover:text-ink-700 hover:bg-surface-sunken flex-shrink-0"
              aria-label="Clear"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <kbd className="hidden sm:inline-flex items-center h-6 px-1.5 rounded border border-line-strong bg-surface-base text-[10px] font-mono text-ink-500 flex-shrink-0">ESC</kbd>
          <button
            type="button"
            onClick={onClose}
            className="sm:hidden w-7 h-7 rounded grid place-items-center text-ink-400 hover:text-ink-700 flex-shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div ref={listRef} className="flex-1 overflow-y-auto">
          {!query.trim() ? (
            <EmptyPrompt orders={orders} onPick={(q) => onPickQuery(q)} />
          ) : !hasResults ? (
            <div className="p-10 text-center">
              <SearchX className="w-10 h-10 text-ink-300 mx-auto mb-3" />
              <p className="text-sm font-medium text-ink-900 break-words">
                No matches for "{query}"
              </p>
              <p className="text-xs text-ink-500 mt-1">
                Try a reference, buyer name, product, or status.
              </p>
              <button
                type="button"
                onClick={() => onPickQuery(query.trim())}
                className="mt-4 inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-ink-900 text-white text-xs font-semibold hover:bg-ink-800"
              >
                <Search className="w-3.5 h-3.5" /> Search anyway
              </button>
            </div>
          ) : (
            <div className="py-2">
              {suggestions.references.length > 0 && (
                <SuggestionGroup icon={Hash} title="Order references">
                  {suggestions.references.map((r) => {
                    const idx = flatRows.findIndex((x) => x.kind === "reference" && x.value === r.reference);
                    return (
                      <SuggestionRow
                        key={r.key}
                        index={idx}
                        active={activeRow === idx}
                        onHover={() => setActiveRow(idx)}
                        onClick={() => onPickOrder(r.order)}
                        icon={Hash}
                        title={highlightMatch(r.reference, query)}
                        subtitle={`${r.storeName || "Store"} · ${r.buyerName || "Buyer"}`}
                        right={<span className="text-[11px] font-medium text-ink-500">{ghs(r.total)}</span>}
                      />
                    );
                  })}
                </SuggestionGroup>
              )}

              {suggestions.buyers.length > 0 && (
                <SuggestionGroup icon={Users} title="Buyers">
                  {suggestions.buyers.map((r) => {
                    const idx = flatRows.findIndex((x) => x.kind === "buyer" && x.value === r.name);
                    return (
                      <SuggestionRow
                        key={r.key}
                        index={idx}
                        active={activeRow === idx}
                        onHover={() => setActiveRow(idx)}
                        onClick={() => onPickQuery(r.name)}
                        icon={UserRound}
                        title={highlightMatch(r.name, query)}
                        subtitle={[r.email, r.phone].filter(Boolean).join(" · ") || "No contact info"}
                        right={<span className="text-[11px] text-ink-500">{r.count} order{r.count === 1 ? "" : "s"}</span>}
                      />
                    );
                  })}
                </SuggestionGroup>
              )}

              {suggestions.stores.length > 0 && (
                <SuggestionGroup icon={Layers} title="Stores">
                  {suggestions.stores.map((r) => {
                    const idx = flatRows.findIndex((x) => x.kind === "store" && x.value === r.name);
                    return (
                      <SuggestionRow
                        key={r.key}
                        index={idx}
                        active={activeRow === idx}
                        onHover={() => setActiveRow(idx)}
                        onClick={() => onPickQuery(r.name)}
                        icon={Store}
                        title={highlightMatch(r.name, query)}
                        subtitle={r.slug || ""}
                        right={<span className="text-[11px] text-ink-500">{r.count} order{r.count === 1 ? "" : "s"}</span>}
                      />
                    );
                  })}
                </SuggestionGroup>
              )}

              {suggestions.products.length > 0 && (
                <SuggestionGroup icon={Tag} title="Products">
                  {suggestions.products.map((r) => {
                    const idx = flatRows.findIndex((x) => x.kind === "product" && x.value === r.name);
                    return (
                      <SuggestionRow
                        key={r.key}
                        index={idx}
                        active={activeRow === idx}
                        onHover={() => setActiveRow(idx)}
                        onClick={() => onPickQuery(r.name)}
                        icon={Package}
                        title={highlightMatch(r.name, query)}
                        subtitle={`${r.count} order${r.count === 1 ? "" : "s"} contain this product`}
                        image={r.image}
                      />
                    );
                  })}
                </SuggestionGroup>
              )}

              {suggestions.statuses.length > 0 && (
                <SuggestionGroup icon={CheckCircle2} title="Statuses">
                  {suggestions.statuses.map((r) => {
                    const idx = flatRows.findIndex((x) => x.kind === "status" && x.value === r.label);
                    const Icon = r.icon || CheckCircle2;
                    return (
                      <SuggestionRow
                        key={r.key}
                        index={idx}
                        active={activeRow === idx}
                        onHover={() => setActiveRow(idx)}
                        onClick={() => onPickQuery(r.id === "all" ? "" : r.label)}
                        icon={Icon}
                        title={highlightMatch(r.label, query)}
                        subtitle={`${r.count} matching order${r.count === 1 ? "" : "s"}`}
                      />
                    );
                  })}
                </SuggestionGroup>
              )}

              {suggestions.items.length > 0 && (
                <div className="pt-2 pb-1">
                  <div className="px-4 pb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-ink-500">
                    <ClipboardList className="w-3 h-3" />
                    Matching orders
                  </div>
                  <div className="divide-y divide-line-subtle border-y border-line-subtle">
                    {suggestions.items.map((o) => (
                      <button
                        key={o.reference}
                        type="button"
                        onClick={() => onPickOrder(o)}
                        className="w-full text-left px-4 py-2.5 hover:bg-surface-base flex items-center gap-3"
                      >
                        <div className="w-8 h-8 rounded-md grid place-items-center bg-surface-sunken text-ink-700 flex-shrink-0">
                          <ClipboardList className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-ink-900 truncate">
                            {highlightMatch(o.reference, query)}
                          </p>
                          <p className="text-[11px] text-ink-500 truncate">
                            {o.buyerName || "Buyer"} · {o.storeName || o.storeSlug}
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-ink-900 flex-shrink-0">
                          {ghs(orderTotal(o))}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="border-t border-line-subtle px-4 py-2 flex items-center justify-between gap-2 text-[11px] text-ink-500 bg-surface-base">
          <span className="hidden sm:inline-flex items-center gap-1.5">
            <kbd className="inline-flex items-center h-5 px-1 rounded border border-line-strong bg-white text-[10px] font-mono">↑</kbd>
            <kbd className="inline-flex items-center h-5 px-1 rounded border border-line-strong bg-white text-[10px] font-mono">↓</kbd>
            to navigate
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="inline-flex items-center gap-0.5 h-5 px-1 rounded border border-line-strong bg-white text-[10px] font-mono">
              <CornerDownLeft className="w-2.5 h-2.5" /> Enter
            </kbd>
            to apply
          </span>
          <span className="ml-auto hidden sm:inline">{orders.length} total orders indexed</span>
        </div>
      </div>
    </div>
  );
}

function EmptyPrompt({ orders, onPick }) {
  const topReferences = useMemo(
    () => orders.slice(0, 4).map((o) => o.reference),
    [orders]
  );
  const topBuyers = useMemo(() => {
    const map = new Map();
    orders.forEach((o) => {
      const k = String(o.buyerName || "").trim();
      if (!k) return;
      map.set(k, (map.get(k) || 0) + 1);
    });
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([name]) => name);
  }, [orders]);
  const topStores = useMemo(() => {
    const map = new Map();
    orders.forEach((o) => {
      const k = String(o.storeName || o.storeSlug || "").trim();
      if (!k) return;
      map.set(k, (map.get(k) || 0) + 1);
    });
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([name]) => name);
  }, [orders]);

  const total = orders.length;

  if (total === 0) {
    return (
      <div className="p-10 text-center">
        <SearchX className="w-10 h-10 text-ink-300 mx-auto mb-3" />
        <p className="text-sm font-medium text-ink-900">Nothing to search yet</p>
        <p className="text-xs text-ink-500 mt-1">Orders will appear here once buyers pay.</p>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      <div className="rounded-xl bg-surface-base border border-line-subtle p-3">
        <p className="text-xs font-semibold text-ink-700">Start typing to search orders</p>
        <p className="text-[11px] text-ink-500 mt-1">
          Try a reference, buyer name, store, product name, or order status. Results update live as you type.
        </p>
      </div>

      {topReferences.length > 0 && (
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-500 mb-1.5 px-1">
            Recent references
          </p>
          <div className="flex flex-wrap gap-1.5">
            {topReferences.map((ref) => (
              <button
                key={ref}
                type="button"
                onClick={() => onPick(ref)}
                className="inline-flex items-center gap-1 h-7 px-2 rounded-full bg-surface-sunken text-[11px] font-mono text-ink-700 hover:bg-line-strong"
              >
                <Hash className="w-3 h-3" />
                {ref.slice(-10)}
              </button>
            ))}
          </div>
        </div>
      )}

      {topBuyers.length > 0 && (
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-500 mb-1.5 px-1">
            Frequent buyers
          </p>
          <div className="flex flex-wrap gap-1.5">
            {topBuyers.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => onPick(name)}
                className="inline-flex items-center gap-1 h-7 px-2 rounded-full bg-surface-sunken text-[11px] text-ink-700 hover:bg-line-strong"
              >
                <UserRound className="w-3 h-3" />
                {name}
              </button>
            ))}
          </div>
        </div>
      )}

      {topStores.length > 0 && (
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-500 mb-1.5 px-1">
            Stores
          </p>
          <div className="flex flex-wrap gap-1.5">
            {topStores.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => onPick(name)}
                className="inline-flex items-center gap-1 h-7 px-2 rounded-full bg-surface-sunken text-[11px] text-ink-700 hover:bg-line-strong"
              >
                <Store className="w-3 h-3" />
                {name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function SuggestionGroup({ icon: Icon, title, children }) {
  return (
    <div className="py-1">
      <div className="px-4 pb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-ink-500">
        <Icon className="w-3 h-3" /> {title}
      </div>
      <div>{children}</div>
    </div>
  );
}

function SuggestionRow({
  index, active, onHover, onClick, icon: Icon, title, subtitle, image, right,
}) {
  return (
    <button
      type="button"
      data-row={index}
      onMouseEnter={onHover}
      onClick={onClick}
      className={`w-full text-left flex items-center gap-3 px-4 py-2 transition ${
        active ? "bg-brand-50" : "hover:bg-surface-base"
      }`}
    >
      {image ? (
        <img src={image} alt="" className="w-8 h-8 rounded-md object-cover bg-surface-sunken flex-shrink-0" />
      ) : (
        <div className={`w-8 h-8 rounded-md grid place-items-center flex-shrink-0 ${
          active ? "bg-brand-100 text-brand-700" : "bg-surface-sunken text-ink-600"
        }`}>
          <Icon className="w-4 h-4" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink-900 truncate">{title}</p>
        {subtitle && <p className="text-[11px] text-ink-500 truncate">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-1.5 flex-shrink-0">
        {right}
        <ArrowUpRight className={`w-3.5 h-3.5 ${active ? "text-brand-700" : "text-ink-300"}`} />
      </div>
    </button>
  );
}
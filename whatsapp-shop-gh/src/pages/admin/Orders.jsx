// src/pages/admin/Orders.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Package,
  Search,
  RefreshCw,
  Eye,
  X,
  CheckCircle2,
  Clock3,
  XCircle,
  Wallet,
  Banknote,
  AlertTriangle,
  Truck,
  Store,
  UserRound,
  Mail,
  Phone,
  MapPin,
  Navigation,
  CalendarDays,
  Hash,
  Info,
  Ruler,
  Palette,
  Zap,
  Layers,
  Hourglass,
} from "lucide-react";
import Card from "../../components/ui/Card";
import DataTable from "../../components/ui/DataTable";
import Badge from "../../components/ui/Badge";
import EmptyState from "../../components/ui/EmptyState";
import Toast from "../../components/ui/Toast";
import Button from "../../components/ui/Button";
import {
  adminListOrders,
  adminGetOrder,
  adminForceSettleOrder,
} from "../../lib/store";
import { ghs, relativeTime } from "../../lib/format";

const PAGE_SIZE = 30;

const STATUS_TONE = {
  pending_payment: "warning",
  paid: "success",
  confirmed: "info",
  processing: "warning",
  ready_for_pickup: "warning",
  shipped: "info",
  delivered: "success",
  cancelled: "danger",
};

const STATUS_LABEL = {
  pending_payment: "Awaiting payment",
  paid: "Paid",
  confirmed: "Seller confirmed",
  processing: "Processing",
  ready_for_pickup: "Ready for pickup",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const PAYOUT_TONE = {
  held: "warning",
  accrued: "info",
  releasing: "info",
  released: "success",
  failed: "danger",
  not_required: "neutral",
};

const PAYOUT_LABEL = {
  held: "Held",
  accrued: "Accrued",
  releasing: "Releasing",
  released: "Released",
  failed: "Failed",
  not_required: "No payout",
};

const MODEL_TONE = {
  split: "info",
  escrow_transfer: "neutral",
};

const MODEL_LABEL = {
  split: "Split (auto)",
  escrow_transfer: "Escrow",
};

const ORDER_FILTERS = [
  "",
  "pending_payment",
  "paid",
  "confirmed",
  "processing",
  "ready_for_pickup",
  "shipped",
  "delivered",
  "cancelled",
];

const PAYOUT_FILTERS = [
  "",
  "held",
  "accrued",
  "releasing",
  "released",
  "failed",
  "not_required",
];

function statusMeta(status) {
  const id = String(status || "").toLowerCase();
  return {
    id,
    label: STATUS_LABEL[id] || status || "—",
    tone: STATUS_TONE[id] || "neutral",
  };
}

function payoutMeta(status) {
  const id = String(status || "held").toLowerCase();
  return {
    id,
    label: PAYOUT_LABEL[id] || status || "Held",
    tone: PAYOUT_TONE[id] || "neutral",
  };
}

function modelMeta(model) {
  const id = String(model || "escrow_transfer").toLowerCase();
  return {
    id,
    label: MODEL_LABEL[id] || model || "Escrow",
    tone: MODEL_TONE[id] || "neutral",
  };
}

function itemName(x) { return x?.name || x?.productName || "Product"; }
function itemPrice(x) { return Number(x?.price ?? x?.unitPrice ?? 0); }
function itemQty(x) { const n = Number(x?.quantity ?? x?.qty ?? 1); return n > 0 ? n : 1; }
function orderTotal(o) {
  const v = Number(o?.totalGHS);
  if (Number.isFinite(v) && v > 0) return v;
  return (o?.items || []).reduce((s, x) => s + itemPrice(x) * itemQty(x), 0);
}

function dateText(value) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleString("en-GH", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

function releasingFor(value) {
  if (!value) return "";
  const ms = Date.now() - new Date(value).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "";
  const min = Math.floor(ms / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default function AdminOrders() {
  const [orders, setOrders] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [payoutFilter, setPayoutFilter] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [toast, setToast] = useState({ msg: "", type: "success" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminListOrders({
        page,
        limit: PAGE_SIZE,
        status: statusFilter,
        payout: payoutFilter,
        q: search.trim(),
      });
      setOrders(Array.isArray(res.orders) ? res.orders : []);
      setTotal(Number(res.total) || 0);
      setPages(Number(res.pages) || 1);
    } catch (err) {
      setToast({ msg: err.message || "Could not load orders.", type: "error" });
      setOrders([]);
      setTotal(0);
      setPages(1);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, payoutFilter, search]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search, statusFilter, payoutFilter]);

  const openDetail = useCallback(async (id) => {
    setSelectedId(id);
    setDetail(null);
    setDetailError("");
    setDetailLoading(true);
    try {
      const res = await adminGetOrder(id);
      setDetail(res);
    } catch (err) {
      setDetailError(err.message || "Could not load order details.");
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const closeDetail = useCallback(() => {
    setSelectedId(null);
    setDetail(null);
    setDetailError("");
  }, []);

  async function handleForceSettle(id, currentOrder) {
    if (!id) return;

    // Extra safety: refuse if the transfer is already in flight.
    const order = currentOrder || orders.find((o) => String(o._id) === String(id));
    if (order?.payoutStatus === "releasing") {
      setToast({
        msg: "This order has a transfer in flight. Wait for Paystack to confirm before force-settling.",
        type: "error",
      });
      return;
    }

    const note = window.prompt(
      "Force-settle this order? This will release the seller's payout. Add a short note for the audit log."
    );
    if (note === null) return;
    try {
      await adminForceSettleOrder(
        id,
        note || "Admin force-settle from Orders page"
      );
      setToast({ msg: "Order settled.", type: "success" });
      await load();
      if (selectedId === id) await openDetail(id);
    } catch (err) {
      setToast({ msg: err.message || "Could not settle order.", type: "error" });
    }
  }

  const cols = useMemo(
    () => [
      {
        key: "order",
        label: "Order",
        render: (r) => {
          const model = modelMeta(r.paymentModel);
          return (
            <div className="min-w-0">
              <p className="font-medium text-ink-900 truncate">
                {r.productName || (r.items && r.items[0]?.name) || "Order"}
              </p>
              <p className="text-[11px] text-ink-500 font-mono truncate">{r.paymentRef}</p>
              <p className="text-[11px] text-ink-400 truncate">
                {r.storeSlug} · {r.quantity || (r.items?.[0]?.quantity ?? 1)} unit
                {Number(r.quantity) === 1 ? "" : "s"}
              </p>
              <div className="mt-1 flex flex-wrap gap-1">
                <span
                  className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[9px] font-semibold ${
                    model.id === "split"
                      ? "bg-sky-100 text-sky-800"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {model.id === "split" ? <Zap className="w-2.5 h-2.5" /> : <Layers className="w-2.5 h-2.5" />}
                  {model.label}
                </span>
              </div>
            </div>
          );
        },
      },
      {
        key: "parties",
        label: "Buyer / seller",
        render: (r) => (
          <div className="text-xs">
            <div className="flex items-center gap-1 text-ink-700">
              <UserRound className="w-3 h-3 text-ink-400" />
              <span className="font-medium truncate max-w-[180px]">{r.buyerName || "Buyer"}</span>
            </div>
            <div className="flex items-center gap-1 text-ink-500 mt-0.5 truncate max-w-[180px]">
              <Mail className="w-3 h-3 text-ink-400" />
              {r.buyerEmail || "—"}
            </div>
            <div className="flex items-center gap-1 text-ink-500 mt-0.5">
              <Store className="w-3 h-3 text-ink-400" />
              <span className="truncate max-w-[180px]">{r.storeName || r.storeSlug}</span>
            </div>
          </div>
        ),
      },
      {
        key: "money",
        label: "Money",
        align: "right",
        render: (r) => (
          <div className="text-xs text-right">
            <p className="text-ink-900 font-medium">{ghs(orderTotal(r))}</p>
            <p className="text-ink-500">
              <span className="text-brand-700">−{ghs(r.commissionGHS || 0)}</span>
            </p>
            <p className="text-ink-900">{ghs(r.sellerPayoutGHS || 0)}</p>
          </div>
        ),
      },
      {
        key: "delivery",
        label: "Delivery",
        render: (r) =>
          r.isDigital ? (
            <Badge tone="info">Digital</Badge>
          ) : r.deliverySelected ? (
            <Badge tone="warning">Delivery</Badge>
          ) : (
            <Badge tone="neutral">Pickup</Badge>
          ),
      },
      {
        key: "confirmations",
        label: "Escrow",
        render: (r) => {
          const pay = payoutMeta(r.payoutStatus);
          const showAge =
            r.payoutStatus === "releasing" && r.payoutAt === null && r.updatedAt;
          return (
            <div className="text-xs space-y-1">
              <div className={r.buyerConfirmedAt ? "text-emerald-700" : "text-amber-700"}>
                <span className="font-semibold">Buyer:</span>{" "}
                {r.buyerConfirmedAt ? relativeTime(r.buyerConfirmedAt) : "pending"}
              </div>
              <div className={r.sellerConfirmedAt ? "text-emerald-700" : "text-amber-700"}>
                <span className="font-semibold">Seller:</span>{" "}
                {r.sellerConfirmedAt ? relativeTime(r.sellerConfirmedAt) : "pending"}
              </div>
              <div>
                <Badge tone={pay.tone}>
                  {pay.id === "releasing" ? (
                    <span className="inline-flex items-center gap-1">
                      <Hourglass className="w-3 h-3 animate-pulse" />
                      {pay.label}
                    </span>
                  ) : (
                    pay.label
                  )}
                </Badge>
                {showAge && (
                  <p className="text-[10px] text-ink-400 mt-0.5">
                    since {releasingFor(r.updatedAt)}
                  </p>
                )}
              </div>
            </div>
          );
        },
      },
      {
        key: "status",
        label: "Status",
        render: (r) => {
          const s = statusMeta(r.status);
          return <Badge tone={s.tone}>{s.label}</Badge>;
        },
      },
      {
        key: "date",
        label: "Date",
        align: "right",
        render: (r) => (
          <span className="text-[11px] text-ink-500 whitespace-nowrap">
            {relativeTime(r.createdAt)}
          </span>
        ),
      },
      {
        key: "actions",
        label: "",
        align: "right",
        render: (r) => {
          // Cannot force-settle while a transfer is in flight, or after
          // it has settled, or on a cancelled order.
          const isReleasing = r.payoutStatus === "releasing";
          const isReleased = r.payoutStatus === "released";
          const isCancelled = r.status === "cancelled";
          const canForce =
            r.paymentStatus === "paid" &&
            !isReleasing &&
            !isReleased &&
            !isCancelled;
          const disabledReason = isReleasing
            ? "A transfer is already in flight"
            : isReleased
            ? "Payout already released"
            : isCancelled
            ? "Order is cancelled"
            : "";

          return (
            <div className="flex items-center gap-1.5 justify-end">
              <button
                type="button"
                onClick={() => openDetail(r._id)}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-line-strong text-[11px] font-medium text-ink-700 hover:bg-surface-sunken"
              >
                <Eye className="w-3.5 h-3.5" />
                View
              </button>
              {canForce ? (
                <button
                  type="button"
                  onClick={() => handleForceSettle(r._id, r)}
                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-ink-900 text-white text-[11px] font-semibold hover:bg-ink-800"
                >
                  <Wallet className="w-3.5 h-3.5" />
                  Settle
                </button>
              ) : disabledReason ? (
                <span
                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-line-subtle text-[11px] font-medium text-ink-400 cursor-help"
                  title={disabledReason}
                >
                  <Wallet className="w-3.5 h-3.5" />
                  Settle
                </span>
              ) : null}
            </div>
          );
        },
      },
    ],
    [openDetail, orders]
  );

  return (
    <div className="space-y-5">
      <Toast
        message={toast.msg}
        type={toast.type}
        onClose={() => setToast({ msg: "", type: "success" })}
      />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-semibold">Orders</h1>
          <p className="text-sm text-ink-500 mt-0.5">
            Every order across the platform, with escrow state and confirmation trail.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 px-3 rounded-lg border border-line-strong bg-white text-sm"
          >
            {ORDER_FILTERS.map((s) => (
              <option key={s || "all"} value={s}>
                {s ? STATUS_LABEL[s] || s : "All statuses"}
              </option>
            ))}
          </select>
          <select
            value={payoutFilter}
            onChange={(e) => setPayoutFilter(e.target.value)}
            className="h-9 px-3 rounded-lg border border-line-strong bg-white text-sm"
          >
            {PAYOUT_FILTERS.map((p) => (
              <option key={p || "all"} value={p}>
                {p ? PAYOUT_LABEL[p] || p : "All payouts"}
              </option>
            ))}
          </select>
          <div className="relative">
            <Search className="w-4 h-4 text-ink-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Reference, buyer, seller, product…"
              className="h-9 w-64 pl-9 pr-3 rounded-lg border border-line-strong bg-white text-sm"
            />
          </div>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-2 h-9 px-3 rounded-lg border border-line-strong text-sm font-medium text-ink-700 hover:bg-surface-sunken"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>
      </div>

      <Card>
        {loading ? (
          <div className="p-16 text-center">
            <RefreshCw className="w-7 h-7 animate-spin text-brand-600 mx-auto" />
            <p className="mt-3 text-sm text-ink-500">Loading orders…</p>
          </div>
        ) : orders.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No orders found"
            body={
              search || statusFilter || payoutFilter
                ? "No orders match the current filters. Try a broader search."
                : "Orders will appear here as sellers make sales."
            }
          />
        ) : (
          <DataTable columns={cols} rows={orders} />
        )}
      </Card>

      {pages > 1 && (
        <div className="flex items-center justify-between text-xs text-ink-500">
          <span>
            Page {page} of {pages} · {total} order{total === 1 ? "" : "s"}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="inline-flex items-center h-8 px-3 rounded-lg border border-line-strong text-ink-700 hover:bg-surface-sunken disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(pages, p + 1))}
              disabled={page >= pages}
              className="inline-flex items-center h-8 px-3 rounded-lg border border-line-strong text-ink-700 hover:bg-surface-sunken disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {selectedId && (
        <OrderDetailModal
          loading={detailLoading}
          error={detailError}
          detail={detail}
          onClose={closeDetail}
          onForceSettle={() => handleForceSettle(selectedId, detail?.order)}
          canForceSettle={
            !!detail?.order &&
            detail.order.paymentStatus === "paid" &&
            detail.order.payoutStatus !== "released" &&
            detail.order.payoutStatus !== "releasing" &&
            detail.order.status !== "cancelled"
          }
        />
      )}
    </div>
  );
}

/* ================================================================
   Detail modal
   ================================================================ */
function OrderDetailModal({ loading, error, detail, onClose, onForceSettle, canForceSettle }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const order = detail?.order || null;
  const seller = detail?.seller || null;
  const status = statusMeta(order?.status);
  const payout = payoutMeta(order?.payoutStatus);
  const model = modelMeta(order?.paymentModel);

  const releasingAge =
    order?.payoutStatus === "releasing" && order?.updatedAt
      ? releasingFor(order.updatedAt)
      : "";

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center p-3 sm:p-6 bg-ink-900/60 backdrop-blur-sm"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white shadow-modal"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between p-4 border-b border-line-subtle bg-white/95 backdrop-blur">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-9 h-9 rounded-lg grid place-items-center bg-surface-sunken text-ink-700">
              <Hash className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-ink-500 truncate">
                {order?.storeSlug || "Order"}
              </p>
              <p className="text-sm font-semibold text-ink-900 break-all font-mono">
                {order?.paymentRef || "Loading…"}
              </p>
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

        {loading ? (
          <div className="p-10 text-center">
            <RefreshCw className="w-6 h-6 animate-spin text-brand-600 mx-auto" />
            <p className="mt-2 text-sm text-ink-500">Loading order details…</p>
          </div>
        ) : error ? (
          <div className="p-8 text-center">
            <AlertTriangle className="w-8 h-8 text-rose-600 mx-auto mb-2" />
            <p className="text-sm text-rose-700">{error}</p>
          </div>
        ) : !order ? null : (
          <div className="p-5 space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={status.tone}>{status.label}</Badge>
              <Badge tone={payout.tone}>
                {payout.id === "releasing" ? (
                  <span className="inline-flex items-center gap-1">
                    <Hourglass className="w-3 h-3 animate-pulse" />
                    {payout.label}
                  </span>
                ) : (
                  payout.label
                )}
              </Badge>
              <Badge tone={model.tone}>
                {model.id === "split" ? (
                  <span className="inline-flex items-center gap-1">
                    <Zap className="w-3 h-3" /> {model.label}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1">
                    <Layers className="w-3 h-3" /> {model.label}
                  </span>
                )}
              </Badge>
              {order.isDigital && <Badge tone="info">Digital</Badge>}
              {order.deliverySelected && !order.isDigital && (
                <Badge tone="warning">Delivery requested</Badge>
              )}
              <span className="ml-auto text-xs text-ink-500 flex items-center gap-1">
                <CalendarDays className="w-3 h-3" /> {dateText(order.createdAt)}
              </span>
            </div>

            <section className="rounded-xl bg-surface-base border border-line-subtle p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500 mb-2 flex items-center gap-1">
                <Wallet className="w-3.5 h-3.5" /> Escrow timeline
              </p>
              <div className="space-y-2 text-sm">
                <Row
                  label="Paid at"
                  value={order.paidAt ? dateText(order.paidAt) : "—"}
                />
                <Row
                  label="Buyer confirmed"
                  value={
                    order.buyerConfirmedAt
                      ? `${dateText(order.buyerConfirmedAt)} (${order.buyerConfirmedBy || "buyer"})`
                      : "Waiting"
                  }
                  tone={order.buyerConfirmedAt ? "success" : "warning"}
                />
                <Row
                  label="Seller confirmed"
                  value={
                    order.sellerConfirmedAt
                      ? `${dateText(order.sellerConfirmedAt)} (${order.sellerConfirmedBy || "seller"})`
                      : "Waiting"
                  }
                  tone={order.sellerConfirmedAt ? "success" : "warning"}
                />
                <Row
                  label="Payout"
                  value={
                    order.payoutStatus === "released"
                      ? `Released ${dateText(order.payoutAt)}${
                          order.payoutReference ? ` · ${order.payoutReference}` : ""
                        }`
                      : order.payoutStatus === "failed"
                      ? `Failed — ${order.payoutError || "unknown error"}`
                      : order.payoutStatus === "releasing"
                      ? `Processing — awaiting Paystack${
                          releasingAge ? ` (${releasingAge})` : ""
                        }${order.payoutReference ? ` · ${order.payoutReference}` : ""}`
                      : order.payoutStatus === "accrued"
                      ? "In seller's accrued balance"
                      : order.paymentModel === "split"
                      ? "Paystack will settle to seller's MoMo automatically"
                      : "Held until both confirmations"
                  }
                  tone={
                    order.payoutStatus === "released"
                      ? "success"
                      : order.payoutStatus === "failed"
                      ? "danger"
                      : order.payoutStatus === "releasing"
                      ? "info"
                      : "warning"
                  }
                />
                {order.payoutStatus === "releasing" && order.updatedAt && (
                  <p className="text-[10px] text-ink-500 leading-relaxed">
                    {releasingAge.startsWith("just") ||
                    parseInt(releasingAge) < 5
                      ? "Paystack usually confirms within 1 minute."
                      : "If this has been processing for more than 5 minutes, check Paystack's Transfers dashboard for the transfer_code above. The sweep will reconcile it automatically every 30 minutes."}
                  </p>
                )}
                {order.autoConfirmAt && !order.buyerConfirmedAt && (
                  <Row
                    label="Auto-confirms at"
                    value={dateText(order.autoConfirmAt)}
                  />
                )}
              </div>
            </section>

            <section className="rounded-xl border border-line-subtle bg-white p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500 mb-2 flex items-center gap-1">
                <Package className="w-3.5 h-3.5" /> Order
              </p>
              <div className="flex items-start gap-3">
                <div className="w-14 h-14 rounded-lg bg-surface-sunken grid place-items-center overflow-hidden flex-shrink-0">
                  {order.productImage ? (
                    <img
                      src={order.productImage}
                      alt={order.productName || "Product"}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Package className="w-5 h-5 text-ink-300" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink-900 truncate">
                    {order.productName || "Product"}
                  </p>
                  <p className="text-[11px] text-ink-500 mt-0.5">
                    {order.quantity || 1} × {ghs(order.subtotalGHS || 0)}
                  </p>
                  {(order.size || order.color) && (
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {order.size && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-surface-sunken px-1.5 py-0.5 text-[10px] font-medium text-ink-700">
                          <Ruler className="w-2.5 h-2.5" /> {order.size}
                        </span>
                      )}
                      {order.color && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-surface-sunken px-1.5 py-0.5 text-[10px] font-medium text-ink-700">
                          <Palette className="w-2.5 h-2.5" /> {order.color}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-line-subtle bg-white p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500 mb-2 flex items-center gap-1">
                <Banknote className="w-3.5 h-3.5" /> Money
              </p>
              <div className="space-y-1.5 text-sm">
                <Row label="Subtotal" value={ghs(order.subtotalGHS || 0)} />
                <Row label="Delivery" value={ghs(order.deliveryFeeGHS || 0)} />
                <Row label="Total charged" value={ghs(order.totalGHS || 0)} strong />
                <Row
                  label={`Commission (${(Number(order.commissionRate || 0) * 100).toFixed(2)}%)`}
                  value={ghs(order.commissionGHS || 0)}
                  tone="brand"
                />
                <Row label="Seller payout" value={ghs(order.sellerPayoutGHS || 0)} strong />
              </div>
            </section>

            <section className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-line-subtle bg-white p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500 mb-2 flex items-center gap-1">
                  <UserRound className="w-3.5 h-3.5" /> Buyer
                </p>
                <p className="text-sm font-medium text-ink-900">
                  {order.buyerName || "Buyer"}
                </p>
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
                {order.buyerLocation && (
                  <p className="text-[11px] text-ink-500 flex items-start gap-1 mt-1">
                    <MapPin className="w-3 h-3 mt-0.5 flex-shrink-0" /> {order.buyerLocation}
                  </p>
                )}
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
              </div>

              <div className="rounded-xl border border-line-subtle bg-white p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500 mb-2 flex items-center gap-1">
                  <Store className="w-3.5 h-3.5" /> Seller
                </p>
                <p className="text-sm font-medium text-ink-900">
                  {seller?.fullName || seller?.email || order.storeSlug || "Seller"}
                </p>
                {seller?.email && (
                  <p className="text-[11px] text-ink-500 flex items-center gap-1 mt-0.5">
                    <Mail className="w-3 h-3" /> {seller.email}
                  </p>
                )}
                {seller?.phone && (
                  <p className="text-[11px] text-ink-500 flex items-center gap-1 mt-0.5">
                    <Phone className="w-3 h-3" /> {seller.phone}
                  </p>
                )}
                {seller?.momoNumber && (
                  <p className="text-[11px] text-ink-500 flex items-center gap-1 mt-0.5">
                    <Banknote className="w-3 h-3" /> {seller.momoNetwork} · {seller.momoNumber}
                  </p>
                )}
                {seller?.payoutMode && (
                  <p className="text-[10px] mt-1">
                    <span
                      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-semibold ${
                        seller.payoutMode === "split"
                          ? "bg-sky-100 text-sky-800"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {seller.payoutMode === "split" ? (
                        <><Zap className="w-2.5 h-2.5" /> Split mode</>
                      ) : (
                        <><Layers className="w-2.5 h-2.5" /> Escrow mode</>
                      )}
                    </span>
                  </p>
                )}
                {seller?.paystackSubaccountCode ? (
                  <p className="text-[10px] text-emerald-700 mt-1 break-all font-mono">
                    sub: {seller.paystackSubaccountCode}
                  </p>
                ) : (
                  <p className="text-[10px] text-rose-700 mt-1">
                    Seller has no Paystack subaccount — payouts will fail.
                  </p>
                )}
              </div>
            </section>

            {Array.isArray(order.statusHistory) && order.statusHistory.length > 0 && (
              <section className="rounded-xl border border-line-subtle bg-white p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500 mb-2 flex items-center gap-1">
                  <Info className="w-3.5 h-3.5" /> History
                </p>
                <ol className="space-y-1.5 text-[11px]">
                  {order.statusHistory.map((h, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1 w-1.5 h-1.5 rounded-full bg-ink-300 flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="text-ink-900 font-medium">
                          {STATUS_LABEL[h.status] || h.status}
                          <span className="text-ink-400 font-normal"> · {h.by || "system"}</span>
                        </p>
                        <p className="text-ink-500">
                          {dateText(h.at)}
                          {h.note ? ` — ${h.note}` : ""}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            <div className="flex flex-wrap gap-2 justify-end">
              <Button variant="secondary" onClick={onClose}>
                Close
              </Button>
              {canForceSettle && (
                <Button onClick={onForceSettle}>
                  <Wallet className="w-4 h-4 mr-1.5" />
                  Force settle
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Row({ label, value, strong, tone }) {
  const toneCls =
    tone === "success"
      ? "text-emerald-700"
      : tone === "warning"
      ? "text-amber-700"
      : tone === "info"
      ? "text-sky-700"
      : tone === "danger"
      ? "text-rose-700"
      : tone === "brand"
      ? "text-brand-700"
      : "text-ink-700";
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-ink-500">{label}</span>
      <span className={`text-right ${strong ? "font-semibold text-ink-900" : ""} ${toneCls}`}>
        {value}
      </span>
    </div>
  );
}
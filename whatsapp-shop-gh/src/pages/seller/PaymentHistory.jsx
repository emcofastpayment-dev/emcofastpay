// src/pages/seller/PaymentHistory.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Receipt,
  Wallet,
  TrendingUp,
  Calendar,
  Crown,
  ArrowUpRight,
  ArrowDownRight,
  RefreshCw,
  Download,
  Search,
  Package,
  ShoppingBag,
  Filter,
  Banknote,
  Truck,
  CheckCircle2,
  X,
  Loader2,
  Clock3,
  Zap,
  AlertCircle,
  Gift,
} from "lucide-react";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import Modal from "../../components/ui/Modal";
import DataTable from "../../components/ui/DataTable";
import {
  currentUser,
  getPaymentHistory,
  listOrdersBySeller,
  listStoresBySeller,
  listReferralEarnings,
} from "../../lib/store";
import { getPlan, planLabel } from "../../lib/brand";
import { ghs, relativeTime } from "../../lib/format";

/* ================================================================
   CONSTANTS
   ================================================================ */
const PLAN_ACTIONS = {
  initial: { label: "Plan activated", tone: "info", icon: Crown },
  renewal: { label: "Plan renewed", tone: "success", icon: RefreshCw },
  upgrade: { label: "Plan upgraded", tone: "success", icon: ArrowUpRight },
  downgrade: { label: "Plan downgraded", tone: "warning", icon: ArrowDownRight },
};

const RANGES = [
  { id: "all", label: "All time", ms: null },
  { id: "7", label: "Last 7 days", ms: 7 * 24 * 60 * 60 * 1000 },
  { id: "30", label: "Last 30 days", ms: 30 * 24 * 60 * 60 * 1000 },
  { id: "90", label: "Last 90 days", ms: 90 * 24 * 60 * 60 * 1000 },
];

const TYPES = [
  { id: "all", label: "All" },
  { id: "plan", label: "Plan" },
  { id: "sale", label: "Sales" },
  { id: "referral", label: "Referrals" },
];

/* ================================================================
   SETTLEMENT STATE — shared by the KPI strip and the receipt modal
   ================================================================ */
function settlementStateFor(order) {
  const isSplit = order.paymentModel === "split";
  const isReleased = order.payoutStatus === "released";
  const isReleasing = order.payoutStatus === "releasing";
  const isAccrued = order.payoutStatus === "accrued";
  const isFailed = order.payoutStatus === "failed";

  if (isSplit) {
    if (isReleased) {
      return {
        key: "settled",
        label: "Settled to MoMo",
        tone: "success",
        icon: CheckCircle2,
        inTotals: true,
      };
    }
    if (isFailed) {
      return {
        key: "failed",
        label: "Settlement issue",
        tone: "danger",
        icon: AlertCircle,
        inTotals: false,
      };
    }
    if (isReleasing) {
      return {
        key: "releasing",
        label: "Processing — awaiting Paystack",
        tone: "info",
        icon: Loader2,
        inTotals: false,
      };
    }
    return {
      key: "settling",
      label: "Settling to MoMo",
      tone: "info",
      icon: Zap,
      inTotals: false,
    };
  }

  if (isReleased) {
    return {
      key: "settled",
      label: "Settled to MoMo",
      tone: "success",
      icon: CheckCircle2,
      inTotals: true,
    };
  }
  if (isReleasing) {
    return {
      key: "releasing",
      label: "Processing — awaiting Paystack",
      tone: "info",
      icon: Loader2,
      inTotals: false,
    };
  }
  if (isAccrued) {
    return {
      key: "accrued",
      label: "In your accrued balance",
      tone: "info",
      icon: Banknote,
      inTotals: false,
    };
  }
  if (isFailed) {
    return {
      key: "failed",
      label: "Payout failed",
      tone: "danger",
      icon: AlertCircle,
      inTotals: false,
    };
  }
  return {
    key: "held",
    label: "Held until delivery",
    tone: "warning",
    icon: Clock3,
    inTotals: false,
  };
}

/* ================================================================
   PAGE
   ================================================================ */
export default function PaymentHistory() {
  const [user, setUser] = useState(null);
  const [planPayments, setPlanPayments] = useState([]);
  const [orders, setOrders] = useState([]);
  const [stores, setStores] = useState([]);
  const [referralEarnings, setReferralEarnings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const [range, setRange] = useState("all");
  const [selected, setSelected] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const u = await currentUser();
      if (!u) {
        setLoading(false);
        return;
      }
      setUser(u);

      const [payments, orderRows, storeRows, referralRows] = await Promise.all([
        getPaymentHistory().catch(() => []),
        listOrdersBySeller().catch(() => []),
        listStoresBySeller().catch(() => []),
        listReferralEarnings(200).catch(() => []),
      ]);
      setPlanPayments(Array.isArray(payments) ? payments : []);
      setOrders(Array.isArray(orderRows) ? orderRows : []);
      setStores(Array.isArray(storeRows) ? storeRows : []);
      setReferralEarnings(Array.isArray(referralRows) ? referralRows : []);
    } catch (err) {
      setError(err.message || "Could not load payment history.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const storeNameBySlug = useMemo(() => {
    const map = new Map();
    for (const s of stores) {
      if (s?.slug) map.set(s.slug, s.shopName || s.slug);
    }
    return map;
  }, [stores]);

  /* ----- Build the unified ledger ----- */
  const ledger = useMemo(() => {
    if (!user) return [];

    const planRows = (planPayments || []).map((p) => ({
      id: `plan_${p._id || p.id || p.reference || Math.random()}`,
      kind: "plan",
      at: p.createdAt || p.paidAt || p.at || Date.now(),
      amountGHS: Number(p.amountGHS) || 0,
      planId: p.planId,
      planName: p.planName || planLabel(p.planId),
      action: p.action || "initial",
      reference: p.reference || null,
      periodStart: p.periodStart || null,
      periodEnd: p.periodEnd || null,
      stacked: !!p.stacked,
      forfeitedDays: p.forfeitedDays || 0,
      raw: p,
    }));

    const saleRows = (orders || [])
      .filter((o) => o.paymentStatus === "paid")
      .map((o) => {
        const state = settlementStateFor(o);
        return {
          id: `order_${o._id || o.id || o.paymentRef}`,
          kind: "sale",
          at: o.paidAt || o.createdAt || Date.now(),
          amountGHS: Number(o.sellerPayoutGHS) || 0,
          grossGHS: Number(o.totalGHS) || 0,
          commissionGHS: Number(o.commissionGHS) || 0,
          productName: o.productName || "Product",
          storeSlug: o.storeSlug || "",
          storeName: storeNameBySlug.get(o.storeSlug) || o.storeSlug || "",
          buyerEmail: o.buyerEmail || "",
          deliverySelected: !!o.deliverySelected,
          status: o.status || "paid",
          deliveredAt: o.deliveredAt || o.payoutAt || null,
          paymentModel: o.paymentModel || "escrow_transfer",
          payoutStatus: o.payoutStatus || "held",
          settlementState: state,
          raw: o,
        };
      });

    const referralRows = (referralEarnings || []).map((r) => ({
      id: `referral_${r._id}`,
      kind: "referral",
      at: r.withdrawnAt || r.createdAt || Date.now(),
      amountGHS: Number(r.amountGHS) || 0,
      grossGHS: Number(r.sourceAmountGHS) || 0,
      commissionGHS: Number(r.commissionGHS) || 0,
      ratePct: Number(r.ratePct) || 0,
      sourceType: r.sourceType,          // "plan" | "order" | "manual"
      sourceReference: r.sourceReference || "",
      refereeName: r.refereeName || "—",
      refereeEmail: r.refereeEmail || "",
      status: r.status,                   // pending | scheduled | withdrawn | reversed
      scheduledForAt: r.scheduledForAt || null,
      transferCode: r.transferCode || "",
      reference: r.sourceReference || "",
      raw: r,
    }));

    return [...planRows, ...saleRows, ...referralRows].sort(
      (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()
    );
  }, [user, planPayments, orders, storeNameBySlug, referralEarnings]);

  /* ----- Apply filters ----- */
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rangeObj = RANGES.find((r) => r.id === range);
    const cutoff =
      rangeObj?.ms != null ? Date.now() - rangeObj.ms : null;

    return ledger.filter((row) => {
      if (type !== "all" && row.kind !== type) return false;

      if (cutoff) {
        const t = new Date(row.at).getTime();
        if (!Number.isFinite(t) || t < cutoff) return false;
      }

      if (!q) return true;

      const haystack = [
        row.kind,
        row.planName,
        row.action,
        row.reference,
        row.productName,
        row.storeName,
        row.storeSlug,
        row.buyerEmail,
        row.refereeName,
        row.refereeEmail,
        row.sourceType,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [ledger, type, range, query]);

  /* ----- Aggregates (respect current filter) ----- */
  const summary = useMemo(() => {
    let planTotal = 0;
    let gross = 0;
    let commission = 0;
    let payout = 0;
    let orderCount = 0;
    for (const row of filtered) {
      if (row.kind === "plan") {
        planTotal += row.amountGHS;
      } else if (row.kind === "referral") {
        if (row.status === "withdrawn") payout += row.amountGHS;
      } else {
        orderCount += 1;
        gross += row.grossGHS;
        commission += row.commissionGHS;
        if (row.settlementState?.inTotals) {
          payout += row.amountGHS;
        }
      }
    }
    return { planTotal, gross, commission, payout, orderCount };
  }, [filtered]);

  /* ----- All-time KPIs (unfiltered) ----- */
  const allTime = useMemo(() => {
    let planTotal = 0;
    let referralTotal = 0;
    let receivedTotal = 0;
    let pendingTotal = 0;
    let orderCount = 0;
    for (const row of ledger) {
      if (row.kind === "plan") {
        planTotal += row.amountGHS;
      } else if (row.kind === "referral") {
        referralTotal += row.amountGHS;
        if (row.status === "withdrawn") receivedTotal += row.amountGHS;
        else if (row.status !== "reversed") pendingTotal += row.amountGHS;
      } else {
        orderCount += 1;
        if (row.settlementState?.inTotals) {
          receivedTotal += row.amountGHS;
        } else if (row.settlementState?.key !== "failed") {
          pendingTotal += row.amountGHS;
        }
      }
    }
    return {
      planTotal,
      referralTotal,
      receivedTotal,
      pendingTotal,
      orderCount,
      planCount: ledger.filter((r) => r.kind === "plan").length,
      referralCount: ledger.filter((r) => r.kind === "referral").length,
    };
  }, [ledger]);

  /* ----- Table columns ----- */
  const cols = useMemo(
    () => [
      {
        key: "date",
        label: "Date",
        render: (r) => (
          <div>
            <p className="text-sm text-ink-900">{formatDate(r.at)}</p>
            <p className="text-[11px] text-ink-500">{relativeTime(r.at)}</p>
          </div>
        ),
      },
      {
        key: "type",
        label: "Type",
        render: (r) =>
          r.kind === "plan" ? (
            <Badge tone="info">
              <Crown className="w-3 h-3 mr-1" />
              Plan
            </Badge>
          ) : r.kind === "referral" ? (
            <Badge tone="warning">
              <Gift className="w-3 h-3 mr-1" />
              Referral
            </Badge>
          ) : (
            <Badge tone="success">
              <ShoppingBag className="w-3 h-3 mr-1" />
              Sale
            </Badge>
          ),
      },
      {
        key: "description",
        label: "Description",
        render: (r) => {
          if (r.kind === "plan") {
            return (
              <div>
                <p className="text-sm font-medium text-ink-900">{r.planName}</p>
                <p className="text-[11px] text-ink-500">
                  {(PLAN_ACTIONS[r.action] || PLAN_ACTIONS.initial).label}
                </p>
              </div>
            );
          }
          if (r.kind === "referral") {
            return (
              <div>
                <p className="text-sm font-medium text-ink-900">
                  {r.sourceType === "plan"
                    ? "Referral — plan commission"
                    : r.sourceType === "order"
                    ? "Referral — order commission"
                    : "Referral adjustment"}
                </p>
                <p className="text-[11px] text-ink-500 truncate">
                  From {r.refereeName}
                  {r.refereeEmail ? ` · ${r.refereeEmail}` : ""}
                  {r.ratePct ? ` · ${r.ratePct}%` : ""}
                </p>
              </div>
            );
          }
          return (
            <div>
              <p className="text-sm font-medium text-ink-900 truncate">
                {r.productName}
              </p>
              <p className="text-[11px] text-ink-500 truncate">
                {r.storeName || r.storeSlug}
                {r.buyerEmail ? ` · ${r.buyerEmail}` : ""}
              </p>
            </div>
          );
        },
      },
      {
        key: "settlement",
        label: "Status",
        render: (r) => {
          if (r.kind === "plan") {
            return (
              <span className="text-[10px] font-semibold bg-ink-100 text-ink-700 px-2 py-0.5 rounded-md">
                Paid
              </span>
            );
          }
          if (r.kind === "referral") {
            const map = {
              pending: { label: "Pending", cls: "bg-amber-100 text-amber-800", icon: Clock3 },
              scheduled: { label: "Scheduled (T+1)", cls: "bg-sky-100 text-sky-800", icon: Clock3 },
              withdrawn: { label: "Withdrawn", cls: "bg-emerald-100 text-emerald-800", icon: CheckCircle2 },
              reversed: { label: "Reversed", cls: "bg-rose-100 text-rose-800", icon: AlertCircle },
            };
            const m = map[r.status] || map.pending;
            const Icon = m.icon;
            return (
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md ${m.cls}`}
              >
                <Icon className="w-3 h-3" />
                {m.label}
              </span>
            );
          }
          const state = r.settlementState;
          if (!state) return null;
          const Icon = state.icon;
          return (
            <span
              className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md ${toneBg(
                state.tone
              )}`}
            >
              <Icon
                className={`w-3 h-3 ${
                  state.key === "releasing" ? "animate-spin" : ""
                }`}
              />
              {state.label}
            </span>
          );
        },
      },
      {
        key: "gross",
        label: "Gross",
        align: "right",
        render: (r) => {
          if (r.kind === "sale") {
            return <span className="text-xs text-ink-500">{ghs(r.grossGHS)}</span>;
          }
          if (r.kind === "referral") {
            return <span className="text-xs text-ink-500">{ghs(r.grossGHS)}</span>;
          }
          return <span className="text-xs text-ink-300">—</span>;
        },
      },
      {
        key: "commission",
        label: "Commission",
        align: "right",
        render: (r) => {
          if (r.kind === "sale") {
            return (
              <span className="text-xs text-ink-500">
                −{ghs(r.commissionGHS)}
              </span>
            );
          }
          if (r.kind === "referral") {
            return (
              <span className="text-xs text-ink-500">
                {r.ratePct}% · {ghs(r.amountGHS)}
              </span>
            );
          }
          return <span className="text-xs text-ink-300">—</span>;
        },
      },
      {
        key: "net",
        label: "Net",
        align: "right",
        render: (r) => (
          <span className="font-medium text-ink-900">{ghs(r.amountGHS)}</span>
        ),
      },
      {
        key: "reference",
        label: "Reference",
        render: (r) => (
          <button
            onClick={() => setSelected(r)}
            className="text-xs text-brand-600 hover:underline font-mono"
          >
            {r.kind === "plan"
              ? r.reference
                ? r.reference.slice(-12)
                : "—"
              : r.kind === "referral"
              ? r.sourceReference
                ? r.sourceReference.slice(-12)
                : "—"
              : r.raw?._id
              ? `#${String(r.raw._id).slice(-8)}`
              : r.raw?.paymentRef
              ? `#${String(r.raw.paymentRef).slice(-8)}`
              : "—"}
          </button>
        ),
      },
    ],
    []
  );

  /* ---------------- render gates ---------------- */
  if (loading) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-ink-900">
            Payment history
          </h1>
          <p className="text-sm text-ink-500 mt-0.5">
            Every cedi that has moved — plan payments, order settlements, and
            referral earnings in one ledger.
          </p>
        </div>
        <Card className="p-16 text-center">
          <Loader2 className="w-6 h-6 animate-spin text-brand-600 mx-auto" />
          <p className="mt-3 text-sm text-ink-500">Loading your ledger…</p>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-ink-900">
            Payment history
          </h1>
        </div>
        <Card className="p-8 text-center">
          <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-3" />
          <p className="font-medium text-ink-900">Could not load history</p>
          <p className="text-sm text-ink-500 mt-1">{error}</p>
          <Button className="mt-4" onClick={load}>
            <RefreshCw className="w-4 h-4" /> Try again
          </Button>
        </Card>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-semibold text-ink-900">
            Payment history
          </h1>
          <p className="text-sm text-ink-500 mt-0.5">
            Every cedi that has moved — plan payments, order settlements, and
            referral earnings in one ledger.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={load}
            disabled={loading}
          >
            <RefreshCw
              className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => exportCsv(filtered, user)}
            disabled={filtered.length === 0}
          >
            <Download className="w-4 h-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* TOP KPI STRIP (all-time) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi
          icon={Crown}
          label="Plan payments"
          value={ghs(allTime.planTotal)}
          hint={`${allTime.planCount} plan payment${
            allTime.planCount === 1 ? "" : "s"
          }`}
        />
        <Kpi
          icon={Gift}
          label="Referral earnings"
          value={ghs(allTime.referralTotal)}
          hint={`${allTime.referralCount} referral credit${
            allTime.referralCount === 1 ? "" : "s"
          }`}
        />
        <Kpi
          icon={Wallet}
          label="Received in MoMo"
          value={ghs(allTime.receivedTotal)}
          hint={
            allTime.pendingTotal > 0
              ? `+ ${ghs(allTime.pendingTotal)} still pending`
              : "Every settlement so far"
          }
        />
        <Kpi
          icon={TrendingUp}
          label="Total sales volume"
          value={ghs(allTime.receivedTotal + allTime.pendingTotal)}
          hint={`${allTime.orderCount} order${
            allTime.orderCount === 1 ? "" : "s"
          } across all your stores`}
        />
      </div>

      {/* MAIN CARD */}
      <Card>
        {/* Toolbar */}
        <div className="px-5 py-4 border-b border-line-subtle space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-ink-500" />
              <h2 className="font-display font-semibold text-ink-900">
                All payments
              </h2>
              <span className="text-xs text-ink-400">
                {filtered.length} of {ledger.length}
              </span>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search plan, product, buyer, referee, reference…"
                className="w-full h-9 pl-8 pr-8 rounded-lg border border-line-subtle bg-white text-xs text-ink-900 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
              />
              {query && (
                <button
                  onClick={() => setQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-700"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <FilterPill icon={Filter} label="Type">
              {TYPES.map((t) => (
                <FilterOption
                  key={t.id}
                  active={type === t.id}
                  onClick={() => setType(t.id)}
                >
                  {t.label}
                </FilterOption>
              ))}
            </FilterPill>
            <FilterPill icon={Calendar} label="Range">
              {RANGES.map((r) => (
                <FilterOption
                  key={r.id}
                  active={range === r.id}
                  onClick={() => setRange(r.id)}
                >
                  {r.label}
                </FilterOption>
              ))}
            </FilterPill>
          </div>
        </div>

        {/* Summary strip for the filtered view */}
        <div className="px-5 py-3 bg-surface-base border-b border-line-subtle flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px]">
          <SummaryItem
            icon={Crown}
            label="Plan spend"
            value={ghs(summary.planTotal)}
          />
          <SummaryItem
            icon={ShoppingBag}
            label="Gross sales"
            value={ghs(summary.gross)}
          />
          <SummaryItem
            icon={Banknote}
            label="Commission"
            value={ghs(summary.commission)}
            tone="muted"
          />
          <SummaryItem
            icon={Wallet}
            label="Received"
            value={ghs(summary.payout)}
            tone="brand"
          />
          <SummaryItem
            icon={Package}
            label="Orders"
            value={String(summary.orderCount)}
          />
        </div>

        {/* Table / Empty states */}
        {ledger.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="No history yet"
            body="Once you activate a plan, receive your first order, or earn a referral commission, every payment will be listed here with its reference and period."
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No matches"
            body="No payments match your filters. Try a different range, type, or search term."
          />
        ) : (
          <DataTable columns={cols} rows={filtered} />
        )}
      </Card>

      {/* RECEIPT MODAL (adaptive) */}
      <ReceiptModal
        row={selected}
        user={user}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}

/* ================================================================
   SUB-COMPONENTS
   ================================================================ */
function Kpi({ icon: Icon, label, value, hint }) {
  return (
    <Card className="p-5">
      <div className="flex items-center gap-2 mb-1">
        <Icon className="w-4 h-4 text-ink-400" />
        <p className="text-xs text-ink-500">{label}</p>
      </div>
      <p className="font-display font-semibold text-xl text-ink-900">{value}</p>
      {hint && <p className="text-[11px] text-ink-400 mt-1">{hint}</p>}
    </Card>
  );
}

function FilterPill({ icon: Icon, label, children }) {
  return (
    <div className="inline-flex items-center gap-1.5 rounded-lg border border-line-subtle bg-white px-2 h-8">
      <Icon className="w-3.5 h-3.5 text-ink-400" />
      <span className="text-[10px] uppercase tracking-wider text-ink-400 font-semibold">
        {label}
      </span>
      <div className="flex items-center gap-0.5">{children}</div>
    </div>
  );
}

function FilterOption({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`px-2 h-6 rounded-md text-[11px] font-medium transition ${
        active
          ? "bg-brand-500 text-white"
          : "text-ink-600 hover:bg-surface-sunken"
      }`}
    >
      {children}
    </button>
  );
}

function SummaryItem({ icon: Icon, label, value, tone = "default" }) {
  const toneCls =
    tone === "brand"
      ? "text-brand-700"
      : tone === "muted"
      ? "text-ink-500"
      : "text-ink-900";
  return (
    <div className="inline-flex items-center gap-1.5">
      <Icon className="w-3 h-3 text-ink-400" />
      <span className="text-ink-500">{label}:</span>
      <span className={`font-semibold ${toneCls}`}>{value}</span>
    </div>
  );
}

/* ================================================================
   RECEIPT MODAL — adapts to plan vs sale vs referral
   ================================================================ */
function ReceiptModal({ row, user, onClose }) {
  if (!row) return null;

  return (
    <Modal
      open={!!row}
      onClose={onClose}
      title={
        row.kind === "plan"
          ? "Plan payment receipt"
          : row.kind === "referral"
          ? "Referral commission receipt"
          : "Sale receipt"
      }
    >
      {row.kind === "plan" ? (
        <PlanReceipt row={row} user={user} onClose={onClose} />
      ) : row.kind === "referral" ? (
        <ReferralReceipt row={row} user={user} onClose={onClose} />
      ) : (
        <SaleReceipt row={row} user={user} onClose={onClose} />
      )}
    </Modal>
  );
}

function PlanReceipt({ row, user, onClose }) {
  const action = PLAN_ACTIONS[row.action] || PLAN_ACTIONS.initial;
  return (
    <div className="space-y-4 text-sm">
      <div className="bg-surface-base rounded-xl border border-line-subtle p-4 space-y-2">
        <Row label="Seller" value={user.businessName || user.fullName} />
        <Row label="Email" value={user.email} />
        <Row label="Plan" value={row.planName} />
        <Row label="Type" value={action.label} />
        <Row label="Amount" value={ghs(row.amountGHS)} strong />
        <Row label="Paid at" value={formatDate(row.at, true)} />
        <Row
          label="Covers"
          value={`${formatDate(row.periodStart)} → ${
            row.periodEnd ? formatDate(row.periodEnd) : "—"
          }`}
        />
        <Row label="Reference" value={row.reference || "—"} mono />
        {row.stacked && (
          <Row label="Note" value="Extended existing plan (time stacked)" />
        )}
        {row.forfeitedDays > 0 && (
          <Row
            label="Note"
            value={`Switched plan — ${row.forfeitedDays} day(s) remaining were forfeited`}
          />
        )}
      </div>
      <div className="flex justify-end">
        <Button onClick={onClose}>Close</Button>
      </div>
    </div>
  );
}

function SaleReceipt({ row, user, onClose }) {
  const state = row.settlementState;
  const StateIcon = state?.icon || CheckCircle2;

  return (
    <div className="space-y-4 text-sm">
      <div className="bg-surface-base rounded-xl border border-line-subtle p-4 space-y-2">
        <Row label="Seller" value={user.businessName || user.fullName} />
        <Row label="Store" value={row.storeName || row.storeSlug} />
        <Row label="Product" value={row.productName} />
        <Row label="Buyer" value={row.buyerEmail || "—"} />
        <Row
          label="Delivery"
          value={row.deliverySelected ? "Required" : "Pickup"}
        />
        <Row
          label="Status"
          value={
            row.status === "delivered"
              ? "Delivered"
              : row.status === "cancelled"
              ? "Cancelled"
              : "Paid"
          }
        />
        <div className="h-px bg-line-subtle my-1" />
        <Row label="Gross sale" value={ghs(row.grossGHS)} />
        <Row
          label="Commission"
          value={`− ${ghs(row.commissionGHS)}`}
          tone="muted"
        />
        <Row label="Your payout" value={ghs(row.amountGHS)} strong />
        <Row
          label="Settlement"
          value={
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                state?.tone === "success"
                  ? "text-emerald-700"
                  : state?.tone === "info"
                  ? "text-sky-700"
                  : state?.tone === "danger"
                  ? "text-rose-700"
                  : "text-amber-700"
              }`}
            >
              <StateIcon
                className={`w-3 h-3 ${
                  state?.key === "releasing" ? "animate-spin" : ""
                }`}
              />
              {state?.label || "Pending"}
            </span>
          }
        />
        <div className="h-px bg-line-subtle my-1" />
        <Row label="Paid at" value={formatDate(row.at, true)} />
        {row.deliveredAt && (
          <Row label="Delivered at" value={formatDate(row.deliveredAt, true)} />
        )}
        <Row
          label="Order reference"
          value={
            row.raw?._id
              ? `#${String(row.raw._id).slice(-12)}`
              : row.raw?.paymentRef
              ? `#${String(row.raw.paymentRef).slice(-12)}`
              : "—"
          }
          mono
        />
      </div>

      <div className="flex items-center gap-2 text-[11px] text-ink-500">
        <StateIcon
          className={`w-3.5 h-3.5 ${
            state?.tone === "success"
              ? "text-emerald-600"
              : state?.tone === "danger"
              ? "text-rose-600"
              : "text-sky-600"
          } ${state?.key === "releasing" ? "animate-spin" : ""}`}
        />
        {row.paymentModel === "split"
          ? state?.key === "settled"
            ? `Settled directly to your ${user.momoNetwork || "MoMo"} · ${
                user.momoNumber ? maskPhone(user.momoNumber) : "—"
              }`
            : state?.key === "releasing"
            ? `Processing — Paystack is sending this to your ${
                user.momoNetwork || "MoMo"
              }`
            : state?.key === "failed"
            ? "Settlement issue — contact support"
            : `Settling to your ${user.momoNetwork || "MoMo"} by Emco (automatic payout)`
          : state?.key === "settled"
          ? `Settled directly to your ${user.momoNetwork || "MoMo"} · ${
              user.momoNumber ? maskPhone(user.momoNumber) : "—"
            }`
          : state?.key === "releasing"
          ? `Processing — Paystack is sending this to your ${
              user.momoNetwork || "MoMo"
            }`
          : state?.key === "accrued"
          ? "In your accrued balance — will transfer when it reaches the minimum"
          : state?.key === "failed"
          ? "Payout failed — contact support"
          : "Held until buyer + seller confirm delivery"}
      </div>

      <div className="flex justify-end">
        <Button onClick={onClose}>Close</Button>
      </div>
    </div>
  );
}

function ReferralReceipt({ row, user, onClose }) {
  const typeLabel =
    row.sourceType === "plan"
      ? "Referral — plan commission"
      : row.sourceType === "order"
      ? "Referral — order commission"
      : "Referral adjustment";

  const statusLabel = {
    pending: "Pending",
    scheduled: "Scheduled (T+1)",
    withdrawn: "Withdrawn",
    reversed: "Reversed",
  }[row.status] || row.status;

  return (
    <div className="space-y-4 text-sm">
      <div className="bg-surface-base rounded-xl border border-line-subtle p-4 space-y-2">
        <Row label="Seller" value={user.businessName || user.fullName} />
        <Row label="Type" value={typeLabel} />
        <Row label="Referee" value={row.refereeName || "—"} />
        {row.refereeEmail && (
          <Row label="Referee email" value={row.refereeEmail} />
        )}
        <div className="h-px bg-line-subtle my-1" />
        <Row label="Source amount" value={ghs(row.grossGHS)} />
        <Row label="Commission base" value={ghs(row.commissionGHS)} tone="muted" />
        <Row label="Rate" value={`${row.ratePct}%`} />
        <Row label="You earned" value={ghs(row.amountGHS)} strong />
        <div className="h-px bg-line-subtle my-1" />
        <Row label="Status" value={statusLabel} />
        <Row label="Credited at" value={formatDate(row.at, true)} />
        {row.scheduledForAt && (
          <Row
            label="Scheduled for"
            value={formatDate(row.scheduledForAt, true)}
          />
        )}
        <Row
          label="Reference"
          value={row.sourceReference || "—"}
          mono
        />
      </div>
      <div className="flex justify-end">
        <Button onClick={onClose}>Close</Button>
      </div>
    </div>
  );
}

/* ================================================================
   HELPERS
   ================================================================ */
function Row({ label, value, strong, mono, tone }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-xs text-ink-500">{label}</span>
      <span
        className={`text-xs text-right ${
          strong
            ? "font-semibold text-ink-900"
            : tone === "muted"
            ? "text-ink-500"
            : "text-ink-900"
        } ${mono ? "font-mono break-all" : ""}`}
      >
        {value}
      </span>
    </div>
  );
}

function toneBg(tone) {
  switch (tone) {
    case "success":
      return "bg-emerald-100 text-emerald-800";
    case "danger":
      return "bg-rose-100 text-rose-800";
    case "info":
      return "bg-sky-100 text-sky-800";
    case "warning":
      return "bg-amber-100 text-amber-800";
    default:
      return "bg-ink-100 text-ink-700";
  }
}

function formatDate(ts, withTime = false) {
  if (!ts) return "—";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "—";
  const date = d.toLocaleDateString("en-GH", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  if (!withTime) return date;
  const time = d.toLocaleTimeString("en-GH", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${date} · ${time}`;
}

function maskPhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length < 4) return digits || "—";
  return `•••• ${digits.slice(-4)}`;
}

function exportCsv(rows, user) {
  if (!rows || rows.length === 0) return;
  const headers = [
    "Date",
    "Type",
    "Description",
    "Gross (GHS)",
    "Commission (GHS)",
    "Net (GHS)",
    "Status",
    "Reference",
  ];
  const lines = rows.map((r) => {
    const date = formatDate(r.at, true);
    const type =
      r.kind === "plan" ? "Plan" : r.kind === "referral" ? "Referral" : "Sale";
    const desc =
      r.kind === "plan"
        ? `${r.planName} (${(PLAN_ACTIONS[r.action] || PLAN_ACTIONS.initial).label})`
        : r.kind === "referral"
        ? `Referral — ${r.sourceType} from ${r.refereeName}`
        : `${r.productName} — ${r.storeName || r.storeSlug}`;
    const status =
      r.kind === "plan"
        ? "Paid"
        : r.kind === "referral"
        ? r.status
        : r.settlementState?.label || "—";
    const ref =
      r.kind === "plan"
        ? r.reference || ""
        : r.kind === "referral"
        ? r.sourceReference || ""
        : r.raw?._id || r.raw?.paymentRef || "";

    return [
      date,
      type,
      desc,
      Number(r.grossGHS || 0).toFixed(2),
      Number(r.commissionGHS || 0).toFixed(2),
      Number(r.amountGHS || 0).toFixed(2),
      status,
      ref,
    ]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(",");
  });

  const csv = [headers.join(","), ...lines].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `payment-history-${user?.email || "seller"}-${Date.now()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
// src/pages/admin/AdminDashboard.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  DollarSign,
  Users,
  Package,
  TrendingUp,
  Store,
  ShieldOff,
  Crown,
  UserCog,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  Wallet,
  CreditCard,
  Repeat,
  Zap,
  Info,
  CalendarDays,
  ChevronRight,
} from "lucide-react";
import StatCard from "../../components/ui/StatCard";
import Card from "../../components/ui/Card";
import DataTable from "../../components/ui/DataTable";
import EmptyState from "../../components/ui/EmptyState";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import {
  AreaChartSVG,
  LineChartSVG,
  DonutSVG,
} from "../../components/charts/Charts";
import {
  adminStats,
  adminListUsers,
  adminListOrders,
  adminRevenueSeries,
  adminPendingStoreCount,
} from "../../lib/store";
import { ghs, relativeTime } from "../../lib/format";

/* ================================================================
   Config
   ================================================================ */
const PLAN_ORDER = ["free", "daily", "weekly", "monthly", "yearly"];

const PLAN_LABELS = {
  free: "Free · 5%",
  daily: "Daily · 4%",
  weekly: "Weekly · 3%",
  monthly: "Monthly · 2%",
  yearly: "Yearly · 1%",
};

const PLAN_TONES = {
  free: "neutral",
  daily: "info",
  weekly: "info",
  monthly: "success",
  yearly: "brand",
};

const STATUS_COLORS = {
  paid: "#0284c7",
  confirmed: "#0ea5e9",
  processing: "#f59e0b",
  ready_for_pickup: "#eab308",
  shipped: "#a855f7",
  delivered: "#10b981",
  cancelled: "#ef4444",
  pending_payment: "#94a3b8",
  other: "#64748b",
};

/* ================================================================
   MAIN
   ================================================================ */
export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [recentUsers, setRecentUsers] = useState([]);
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [revenueSeries, setRevenueSeries] = useState([]);
  const [pendingStores, setPendingStores] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [
        statsRes,
        recentOrdersRes,
        recentUsersRes,
        blockedRes,
        seriesRes,
        pendingStoreCount,
      ] = await Promise.all([
        adminStats(),
        // NOTE: no status filter. "status" on Order is the FULFILLMENT
        // state, so filtering status="paid" hides every order once a
        // seller confirms/ships/delivers it. We instead fetch a recent
        // slice of all orders and filter by paymentStatus client-side —
        // same predicate AdminOrders.jsx uses for the money columns.
        adminListOrders({ limit: 60 }).catch(() => ({ orders: [] })),
        adminListUsers({ limit: 5, role: "seller" }).catch(() => ({ users: [] })),
        adminListUsers({ status: "blocked", limit: 5 }).catch(() => ({ users: [] })),
        adminRevenueSeries(30).catch(() => ({ series: [] })),
        adminPendingStoreCount().catch(() => 0),
      ]);

      setStats(statsRes || null);

      // Keep every order we got. Money columns on the "Latest paid orders"
      // table are only shown for paymentStatus === "paid" — see below.
      const orders = Array.isArray(recentOrdersRes?.orders)
        ? recentOrdersRes.orders
        : [];
      setRecentOrders(orders);

      setRecentUsers(
        Array.isArray(recentUsersRes?.users) ? recentUsersRes.users : []
      );
      setBlockedUsers(
        Array.isArray(blockedRes?.users) ? blockedRes.users : []
      );
      setRevenueSeries(
        Array.isArray(seriesRes?.series) ? seriesRes.series : []
      );
      setPendingStores(Number(pendingStoreCount) || 0);
    } catch (err) {
      console.error("Admin dashboard load error:", err);
      setError(err.message || "Could not load platform data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  /* ================================================================
     DERIVED
     ================================================================ */
  const userTotals = useMemo(() => {
    const total = Number(stats?.users?.total || 0);
    const admins = Number(stats?.users?.admins || 0);
    const blocked = Number(stats?.users?.blocked || 0);
    return { total, sellers: Math.max(0, total - admins), admins, blocked };
  }, [stats]);

  const storeTotals = useMemo(() => {
    const total = Number(stats?.stores || 0);
    const approved = Number(stats?.storesApproved || 0);
    const pending = Number(stats?.storesPending || 0);
    return { total, live: approved, pending };
  }, [stats]);

  const orderTotals = useMemo(() => {
    const total = Number(stats?.orders || 0);
    const volume = Number(stats?.money?.volumeGHS || 0);
    const commission = Number(stats?.money?.commissionGHS || 0);
    const payouts = Number(stats?.money?.sellerPayoutGHS || 0);
    const splitOrders = Number(stats?.paymentModels?.splitOrders || 0);
    const escrowOrders = Number(stats?.paymentModels?.escrowOrders || 0);
    return {
      total,
      volume,
      commission,
      payouts,
      splitOrders,
      escrowOrders,
    };
  }, [stats]);

  const planTotals = useMemo(() => {
    const counts = stats?.plans?.counts || {};
    const revenue = stats?.plans?.revenue || {};
    const byPlan = revenue.byPlan || {};
    const paidSellers =
      Number(stats?.plans?.paidSellers || 0) ||
      counts.daily + counts.weekly + counts.monthly + counts.yearly;
    const autoRenew = Number(stats?.plans?.autoRenew || 0);

    const list = PLAN_ORDER.map((id) => ({
      id,
      label: PLAN_LABELS[id] || id,
      tone: PLAN_TONES[id] || "neutral",
      count: Number(counts[id] || 0),
      revenueGHS: Number(byPlan?.[id]?.total || 0),
      revenueCount: Number(byPlan?.[id]?.count || 0),
    }));

    const freeSellers = Number(counts.free || 0);

    return {
      list,
      paidSellers,
      freeSellers,
      autoRenew,
      revenueAllTime: Number(revenue.allTimeGHS || 0),
      revenueLast7: Number(revenue.last7GHS || 0),
      revenueLast30: Number(revenue.last30GHS || 0),
    };
  }, [stats]);

  const platformTake = useMemo(
    () => orderTotals.commission + planTotals.revenueAllTime,
    [orderTotals.commission, planTotals.revenueAllTime]
  );

  /* -------- paid-only slice for money views -------- */
  const paidOrders = useMemo(
    () => recentOrders.filter((o) => o.paymentStatus === "paid"),
    [recentOrders]
  );

  /* -------- top sellers from paid orders -------- */
  const topSellers = useMemo(() => {
    const map = new Map();
    for (const o of paidOrders) {
      const key = String(o.sellerId || "");
      if (!key) continue;
      const prev = map.get(key) || {
        sellerId: key,
        storeName: o.storeName || "—",
        storeSlug: o.storeSlug || "",
        volume: 0,
        commission: 0,
        orders: 0,
        last: 0,
      };
      prev.volume += Number(o.totalGHS || 0);
      prev.commission += Number(o.commissionGHS || 0);
      prev.orders += 1;
      const t = new Date(o.createdAt || 0).getTime();
      if (Number.isFinite(t) && t > prev.last) prev.last = t;
      map.set(key, prev);
    }
    return Array.from(map.values())
      .sort((a, b) => b.volume - a.volume)
      .slice(0, 5);
  }, [paidOrders]);

  /* -------- revenue series (last 30 days) -------- */
  const revenueChart = useMemo(() => {
    const rows = revenueSeries.slice(-30);
    const planTotal = rows.reduce(
      (s, r) => s + Number(r.planRevenue || 0),
      0
    );
    const orderTotal = rows.reduce(
      (s, r) => s + Number(r.orderCommission || 0),
      0
    );

    // Combine the two components into one stacked value so the area
    // chart shows a single revenue line the admin can read at a glance.
    // The two components still show separately in the legend.
    const chartRows = rows.map((r, i) => {
      const plan = Number(r.planRevenue || 0);
      const order = Number(r.orderCommission || 0);
      const d = new Date(r.date);
      const label = Number.isNaN(d.getTime())
        ? r.date
        : d.toLocaleDateString("en-GH", {
            day: "numeric",
            month: "short",
          });
      // Only label ~6 ticks so the axis doesn't overcrowd.
      const step = Math.max(1, Math.ceil(rows.length / 6));
      return {
        label: i % step === 0 ? label : "",
        value: plan + order,
        planValue: plan,
        orderValue: order,
      };
    });

    return { chartRows, planTotal, orderTotal, rows: chartRows };
  }, [revenueSeries]);

  /* -------- orders series (last 30 days) -------- */
  const orderChart = useMemo(() => {
    const rows = revenueSeries.slice(-30);
    const chartRows = rows.map((r, i) => {
      const d = new Date(r.date);
      const label = Number.isNaN(d.getTime())
        ? r.date
        : d.toLocaleDateString("en-GH", {
            day: "numeric",
            month: "short",
          });
      const step = Math.max(1, Math.ceil(rows.length / 6));
      return {
        label: i % step === 0 ? label : "",
        orders: Number(r.orderCount || 0),
      };
    });
    return chartRows;
  }, [revenueSeries]);

  /* -------- orders by status (donut) -------- */
  const statusSplit = useMemo(() => {
    // Use the recent paid orders so statuses reflect reality across
    // the whole pipeline (paid, shipped, delivered, etc.).
    const counts = {};
    for (const o of paidOrders) {
      const s = String(o.status || "other").toLowerCase();
      counts[s] = (counts[s] || 0) + 1;
    }
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([name, value]) => ({
        name: prettyStatus(name),
        value,
        color: STATUS_COLORS[name] || STATUS_COLORS.other,
      }));
  }, [paidOrders]);

  /* ================================================================
     LOADING
     ================================================================ */
  if (loading) {
    return (
      <div className="min-h-[60vh] grid place-items-center">
        <div className="text-center">
          <RefreshCw className="w-7 h-7 animate-spin text-brand-600 mx-auto" />
          <p className="mt-3 text-sm text-ink-500">Loading platform data…</p>
        </div>
      </div>
    );
  }

  /* ================================================================
     ORDER TABLE COLUMNS
     ================================================================ */
  const orderCols = [
    {
      key: "order",
      label: "Order",
      render: (r) => (
        <div className="min-w-0">
          <p className="font-medium text-ink-900 truncate max-w-[180px] sm:max-w-none">
            {r.productName || "—"}
          </p>
          <p className="text-xs text-ink-500 truncate">
            {r.storeName ? `${r.storeName}` : ""}
            {r.storeSlug ? ` · /s/${r.storeSlug}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: "buyer",
      label: "Buyer",
      render: (r) => (
        <span className="text-xs text-ink-500">
          {r.buyerName || r.buyerEmail || "—"}
        </span>
      ),
    },
    {
      key: "total",
      label: "Total",
      align: "right",
      render: (r) => <span className="text-ink-900">{ghs(r.totalGHS)}</span>,
    },
    {
      key: "commission",
      label: "Commission",
      align: "right",
      render: (r) => (
        <span className="font-medium text-brand-700">
          {ghs(r.commissionGHS)}
        </span>
      ),
    },
    {
      key: "payout",
      label: "Seller payout",
      align: "right",
      render: (r) => (
        <span className="text-ink-700">{ghs(r.sellerPayoutGHS)}</span>
      ),
    },
    {
      key: "date",
      label: "Date",
      align: "right",
      render: (r) => (
        <span className="text-xs text-ink-500 whitespace-nowrap">
          {relativeTime(r.createdAt)}
        </span>
      ),
    },
  ];

  /* ================================================================
     RENDER
     ================================================================ */
  return (
    <div className="space-y-4 sm:space-y-6">
      {/* ============ HEADER ============ */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-display font-semibold text-ink-900">
            Platform overview
          </h1>
          <p className="text-xs sm:text-sm text-ink-500 mt-0.5 leading-relaxed">
            Every seller, store, plan, and cedi moving on SikaShop — live.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <Button variant="secondary" size="sm" onClick={loadAll}>
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          <Link to="/admin/sellers">
            <Button size="sm">
              <Users className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Manage users</span>
              <span className="sm:hidden">Users</span>
            </Button>
          </Link>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-3 text-xs sm:text-sm flex items-start gap-2">
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <span className="leading-relaxed">{error}</span>
        </div>
      )}

      {/* ============ PENDING STORE BANNER ============ */}
      {pendingStores > 0 && (
        <Link
          to="/admin/stores"
          className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 hover:bg-amber-100 transition"
        >
          <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-700 grid place-items-center flex-shrink-0">
            <Store className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-amber-900">
              {pendingStores} store{pendingStores === 1 ? "" : "s"} waiting for approval
            </p>
            <p className="text-xs text-amber-700/80">
              Review them to unlock their storefronts.
            </p>
          </div>
          <ChevronRight className="w-4 h-4 text-amber-700 flex-shrink-0" />
        </Link>
      )}

      {/* ============ MONEY STRIP ============ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 lg:gap-4">
        <StatCard
          label="Gross volume"
          value={ghs(orderTotals.volume)}
          icon={TrendingUp}
        />
        <StatCard
          label="Platform take"
          value={ghs(platformTake)}
          icon={DollarSign}
        />
        <StatCard
          label="Seller payouts"
          value={ghs(orderTotals.payouts)}
          icon={Wallet}
        />
        <StatCard
          label="Total orders"
          value={orderTotals.total}
          icon={Package}
        />
      </div>

      {/* ============ USER + PLAN KPIs ============ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 lg:gap-4">
        <StatCard label="Total users" value={userTotals.total} icon={Users} />
        <StatCard label="Sellers" value={userTotals.sellers} icon={Store} />
        <StatCard
          label="Paid sellers"
          value={planTotals.paidSellers}
          icon={CreditCard}
        />
        <StatCard
          label="Auto-renewing"
          value={planTotals.autoRenew}
          icon={Repeat}
        />
      </div>

      {/* ============ REVENUE CHART (shared AreaChart) ============ */}
      <Card className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2 mb-3 flex-wrap">
          <div>
            <h2 className="font-display font-semibold text-ink-900 text-sm sm:text-base">
              Revenue · last 30 days
            </h2>
            <p className="text-[11px] sm:text-xs text-ink-500 mt-0.5">
              Plan revenue + order commission, daily.
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-ink-500">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-brand-500" />
              Plans {ghs(revenueChart.planTotal)}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Orders {ghs(revenueChart.orderTotal)}
            </span>
          </div>
        </div>
        <AreaChartSVG
          data={revenueChart.chartRows}
          height={220}
          formatValue={(v) => ghs(v)}
        />
      </Card>

      {/* ============ ORDERS + STATUS SPLIT ============ */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4 sm:p-5">
          <div className="mb-3 flex items-start justify-between">
            <div>
              <h2 className="font-display font-semibold text-ink-900 text-sm sm:text-base">
                Orders · last 30 days
              </h2>
              <p className="text-[11px] sm:text-xs text-ink-500 mt-0.5">
                Daily order volume.
              </p>
            </div>
            <Badge tone="neutral">
              {orderChart.reduce((s, r) => s + (r.orders || 0), 0)} total
            </Badge>
          </div>
          <LineChartSVG data={orderChart} dataKey="orders" height={220} />
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="mb-3">
            <h2 className="font-display font-semibold text-ink-900 text-sm sm:text-base">
              Orders by status
            </h2>
            <p className="text-[11px] sm:text-xs text-ink-500 mt-0.5">
              Where paid orders are in the fulfillment flow.
            </p>
          </div>
          <div className="mt-1">
            <DonutSVG data={statusSplit} height={180} />
          </div>
          <ul className="mt-2 space-y-1">
            {statusSplit.map((c) => (
              <li
                key={c.name}
                className="flex items-center justify-between text-xs"
              >
                <span className="inline-flex items-center gap-2 text-ink-600">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: c.color }}
                  />
                  {c.name}
                </span>
                <span className="font-medium text-ink-900">{c.value}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* ============ PLAN DISTRIBUTION ============ */}
      <Card>
        <div className="px-3 sm:px-5 py-3 sm:py-4 border-b border-line-subtle flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-display font-semibold text-ink-900 text-sm sm:text-base">
              Plans & subscriptions
            </h2>
            <p className="text-[11px] sm:text-xs text-ink-500 mt-0.5">
              Sellers per plan, and revenue each plan has produced.
            </p>
          </div>
          <Link
            to="/admin/commissions"
            className="text-[11px] sm:text-xs text-brand-600 hover:underline font-medium flex-shrink-0"
          >
            View commissions
          </Link>
        </div>

        <div className="divide-y divide-line-subtle">
          {planTotals.list.map((p) => (
            <div
              key={p.id}
              className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 px-3 sm:px-5 py-3"
            >
              <div className="flex-1 min-w-0 flex items-center gap-2">
                <Badge tone={p.tone}>{p.label}</Badge>
              </div>
              <div className="grid grid-cols-3 sm:flex sm:items-center gap-2 sm:gap-6 text-xs">
                <div>
                  <p className="text-ink-500 text-[10px] uppercase tracking-wide">
                    Sellers
                  </p>
                  <p className="font-display font-semibold text-ink-900">
                    {p.count}
                  </p>
                </div>
                <div>
                  <p className="text-ink-500 text-[10px] uppercase tracking-wide">
                    Revenue
                  </p>
                  <p className="font-display font-semibold text-brand-700">
                    {ghs(p.revenueGHS)}
                  </p>
                </div>
                <div>
                  <p className="text-ink-500 text-[10px] uppercase tracking-wide">
                    Payments
                  </p>
                  <p className="font-medium text-ink-900">{p.revenueCount}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="px-3 sm:px-5 py-3 border-t border-line-subtle grid grid-cols-2 sm:grid-cols-4 gap-3 bg-surface-base">
          <div>
            <p className="text-ink-500 text-[10px] uppercase tracking-wide">
              All-time plan revenue
            </p>
            <p className="font-display font-semibold text-ink-900">
              {ghs(planTotals.revenueAllTime)}
            </p>
          </div>
          <div>
            <p className="text-ink-500 text-[10px] uppercase tracking-wide">
              Last 7 days
            </p>
            <p className="font-display font-semibold text-ink-900">
              {ghs(planTotals.revenueLast7)}
            </p>
          </div>
          <div>
            <p className="text-ink-500 text-[10px] uppercase tracking-wide">
              Last 30 days
            </p>
            <p className="font-display font-semibold text-ink-900">
              {ghs(planTotals.revenueLast30)}
            </p>
          </div>
          <div>
            <p className="text-ink-500 text-[10px] uppercase tracking-wide">
              Auto-renew
            </p>
            <p className="font-display font-semibold text-ink-900">
              {planTotals.autoRenew} / {planTotals.paidSellers}
            </p>
          </div>
        </div>
      </Card>

      {/* ============ TOP SELLERS ============ */}
      {topSellers.length > 0 && (
        <Card>
          <div className="px-3 sm:px-5 py-3 sm:py-4 border-b border-line-subtle flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-display font-semibold text-ink-900 text-sm sm:text-base">
                Top sellers
              </h2>
              <p className="text-[11px] sm:text-xs text-ink-500 mt-0.5">
                From the most recent paid orders across the platform.
              </p>
            </div>
            <Link
              to="/admin/commissions"
              className="text-[11px] sm:text-xs text-brand-600 hover:underline font-medium flex-shrink-0"
            >
              All sellers
            </Link>
          </div>
          <div className="divide-y divide-line-subtle">
            {topSellers.map((s, i) => (
              <div
                key={s.sellerId}
                className="flex items-center gap-2 sm:gap-3 px-3 sm:px-5 py-2.5 sm:py-3"
              >
                <div className="w-7 h-7 rounded-full bg-brand-50 text-brand-700 grid place-items-center text-[11px] font-semibold flex-shrink-0">
                  {i + 1}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink-900 truncate">
                    {s.storeName || "—"}
                  </p>
                  <p className="text-[11px] text-ink-500 truncate">
                    {s.orders} order{s.orders === 1 ? "" : "s"} · last{" "}
                    {s.last ? relativeTime(new Date(s.last).toISOString()) : "—"}
                  </p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-semibold text-ink-900">
                    {ghs(s.volume)}
                  </p>
                  <p className="text-[10px] text-brand-700 font-medium">
                    {ghs(s.commission)} comm.
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* ============ STORE + ORDER HEALTH ============ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 lg:gap-4">
        <StatCard
          label="Stores total"
          value={storeTotals.total}
          icon={Store}
        />
        <StatCard
          label="Stores live"
          value={storeTotals.live}
          icon={Package}
        />
        <StatCard
          label="Stores pending"
          value={storeTotals.pending}
          icon={CalendarDays}
        />
        <StatCard
          label="Avg order"
          value={
            orderTotals.total > 0
              ? ghs(orderTotals.volume / orderTotals.total)
              : ghs(0)
          }
          icon={DollarSign}
        />
      </div>

      {/* ============ PAYMENT MODEL SPLIT ============ */}
      {orderTotals.total > 0 && (
        <Card className="p-3 sm:p-5">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h2 className="font-display font-semibold text-ink-900 text-sm sm:text-base">
                Payout pipeline
              </h2>
              <p className="text-[11px] sm:text-xs text-ink-500 mt-0.5">
                How orders flow through the two settlement models.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-line-subtle bg-surface-base p-3">
              <div className="flex items-center gap-1.5 mb-1">
                <Zap className="w-3.5 h-3.5 text-emerald-600" />
                <p className="text-[10px] uppercase tracking-wide font-semibold text-ink-500">
                  Auto-paid (split)
                </p>
              </div>
              <p className="font-display font-semibold text-ink-900">
                {orderTotals.splitOrders}
              </p>
              <p className="text-[11px] text-ink-500 mt-0.5">
                Paid directly to MoMo by Paystack
              </p>
            </div>
            <div className="rounded-lg border border-line-subtle bg-surface-base p-3">
              <div className="flex items-center gap-1.5 mb-1">
                <Wallet className="w-3.5 h-3.5 text-slate-600" />
                <p className="text-[10px] uppercase tracking-wide font-semibold text-ink-500">
                  Escrow
                </p>
              </div>
              <p className="font-display font-semibold text-ink-900">
                {orderTotals.escrowOrders}
              </p>
              <p className="text-[11px] text-ink-500 mt-0.5">
                Held until buyer confirms, then paid out
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* ============ QUICK ACTION STRIP ============ */}
      <div className="grid md:grid-cols-3 gap-3 sm:gap-4">
        <Card className="p-3 sm:p-5 flex items-start gap-2 sm:gap-3">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-brand-50 text-brand-600 grid place-items-center flex-shrink-0">
            <UserCog className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-display font-semibold text-ink-900 text-sm">
              Manage users
            </h3>
            <p className="text-[11px] sm:text-xs text-ink-500 mt-0.5 leading-relaxed">
              Search accounts, promote to admin, block bad actors, unblock
              recovered sellers.
            </p>
            <Link
              to="/admin/sellers"
              className="mt-2 sm:mt-3 inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-brand-600 hover:underline"
            >
              Open sellers <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </Card>

        <Card className="p-3 sm:p-5 flex items-start gap-2 sm:gap-3">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-amber-50 text-amber-700 grid place-items-center flex-shrink-0">
            <Store className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-display font-semibold text-ink-900 text-sm">
              Store approvals
            </h3>
            <p className="text-[11px] sm:text-xs text-ink-500 mt-0.5 leading-relaxed">
              {pendingStores > 0
                ? `${pendingStores} store${pendingStores === 1 ? "" : "s"} waiting to go live.`
                : "Every store is either approved or rejected."}
            </p>
            <Link
              to="/admin/stores"
              className="mt-2 sm:mt-3 inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-amber-700 hover:underline"
            >
              Review stores <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </Card>

        <Card className="p-3 sm:p-5 flex items-start gap-2 sm:gap-3">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-red-50 text-red-600 grid place-items-center flex-shrink-0">
            <ShieldOff className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-display font-semibold text-ink-900 text-sm">
              Blocked users
            </h3>
            <p className="text-[11px] sm:text-xs text-ink-500 mt-0.5 leading-relaxed">
              {userTotals.blocked > 0
                ? `${userTotals.blocked} account${userTotals.blocked > 1 ? "s are" : " is"} currently blocked from logging in.`
                : "No blocked accounts right now."}
            </p>
            <Link
              to="/admin/sellers?status=blocked"
              className="mt-2 sm:mt-3 inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-red-600 hover:underline"
            >
              Review blocked <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </Card>
      </div>

      {/* ============ RECENT SIGNUPS + BLOCKED ============ */}
      <div className="grid lg:grid-cols-2 gap-3 sm:gap-4">
        <Card>
          <div className="px-3 sm:px-5 py-3 sm:py-4 border-b border-line-subtle flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-display font-semibold text-ink-900 text-sm sm:text-base">
                Newest sellers
              </h2>
              <p className="text-[11px] sm:text-xs text-ink-500 mt-0.5">
                Last 5 accounts to sign up.
              </p>
            </div>
            <Link
              to="/admin/sellers"
              className="text-[11px] sm:text-xs text-brand-600 hover:underline font-medium flex-shrink-0"
            >
              View all
            </Link>
          </div>
          {recentUsers.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No sellers yet"
              body="Sellers will appear here when they register."
            />
          ) : (
            <div className="divide-y divide-line-subtle">
              {recentUsers.map((u) => (
                <div
                  key={u._id}
                  className="flex items-center gap-2 sm:gap-3 px-3 sm:px-5 py-2.5 sm:py-3"
                >
                  <div className="w-8 h-8 rounded-full bg-ink-900 text-white grid place-items-center text-[11px] font-semibold flex-shrink-0">
                    {(u.fullName || u.email || "U").charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-sm font-medium text-ink-900 truncate">
                        {u.fullName || u.email}
                      </p>
                      {u.role === "admin" && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-brand-50 text-brand-700 border border-brand-200 px-1.5 h-5 rounded-full flex-shrink-0">
                          <Crown className="w-2.5 h-2.5" />
                          Admin
                        </span>
                      )}
                      {u.isBlocked && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200 px-1.5 h-5 rounded-full flex-shrink-0">
                          <ShieldOff className="w-2.5 h-2.5" />
                          Blocked
                        </span>
                      )}
                      {u.plan && u.plan !== "pending" && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium bg-surface-sunken text-ink-700 px-1.5 h-5 rounded-full flex-shrink-0">
                          {u.plan}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-ink-500 truncate">
                      {u.email}
                      {u.createdAt ? ` · ${relativeTime(u.createdAt)}` : ""}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <div className="px-3 sm:px-5 py-3 sm:py-4 border-b border-line-subtle flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-display font-semibold text-ink-900 text-sm sm:text-base">
                Blocked accounts
              </h2>
              <p className="text-[11px] sm:text-xs text-ink-500 mt-0.5">
                Accounts currently unable to log in.
              </p>
            </div>
            {blockedUsers.length > 0 && (
              <Link
                to="/admin/sellers?status=blocked"
                className="text-[11px] sm:text-xs text-brand-600 hover:underline font-medium flex-shrink-0"
              >
                View all
              </Link>
            )}
          </div>
          {blockedUsers.length === 0 ? (
            <EmptyState
              icon={ShieldOff}
              title="No blocked accounts"
              body="Every account is currently active."
            />
          ) : (
            <div className="divide-y divide-line-subtle">
              {blockedUsers.map((u) => (
                <div
                  key={u._id}
                  className="flex items-center gap-2 sm:gap-3 px-3 sm:px-5 py-2.5 sm:py-3"
                >
                  <div className="w-8 h-8 rounded-full bg-red-50 text-red-600 grid place-items-center flex-shrink-0">
                    <ShieldOff className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink-900 truncate">
                      {u.fullName || u.email}
                    </p>
                    <p className="text-[11px] text-ink-500 truncate">
                      {u.blockedReason || "Blocked by admin"}
                      {u.blockedAt ? ` · ${relativeTime(u.blockedAt)}` : ""}
                    </p>
                  </div>
                  <Badge tone="danger" className="flex-shrink-0">
                    Blocked
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* ============ LATEST PAID ORDERS ============ */}
      <Card>
        <div className="px-3 sm:px-5 py-3 sm:py-4 border-b border-line-subtle flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-display font-semibold text-ink-900 text-sm sm:text-base">
              Latest paid orders
            </h2>
            <p className="text-[11px] sm:text-xs text-ink-500 mt-0.5">
              Every paid order — including delivered ones.
            </p>
          </div>
          <Link
            to="/admin/orders"
            className="text-[11px] sm:text-xs text-brand-600 hover:underline font-medium flex-shrink-0"
          >
            All orders
          </Link>
        </div>
        {paidOrders.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No paid orders yet"
            body="Activity will appear here once sellers start selling."
          />
        ) : (
          <div className="overflow-x-auto -mx-3 sm:mx-0 px-3 sm:px-0">
            <DataTable columns={orderCols} rows={paidOrders.slice(0, 10)} />
          </div>
        )}
      </Card>

      {/* ============ FOOTNOTE ============ */}
      <p className="text-[10px] text-ink-400 text-center flex items-center justify-center gap-1">
        <Info className="w-3 h-3" />
        Aggregates come from /admin/stats — server-side, full database.
        "Latest paid orders" includes delivered orders.
      </p>
    </div>
  );
}

/* ================================================================
   Small helpers
   ================================================================ */
function StatusBadge({ status }) {
  const s = String(status || "").toLowerCase();
  const tone =
    s === "delivered"
      ? "success"
      : s === "cancelled"
      ? "danger"
      : s === "paid" || s === "confirmed"
      ? "info"
      : "warning";
  return <Badge tone={tone}>{prettyStatus(s)}</Badge>;
}

function prettyStatus(s) {
  const map = {
    paid: "Paid",
    confirmed: "Confirmed",
    processing: "Processing",
    ready_for_pickup: "Ready",
    shipped: "Shipped",
    delivered: "Delivered",
    cancelled: "Cancelled",
    pending_payment: "Awaiting payment",
  };
  return map[s] || s;
}
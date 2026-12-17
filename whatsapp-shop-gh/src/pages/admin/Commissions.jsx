// src/pages/admin/AdminCommissions.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  DollarSign,
  RefreshCw,
  Zap,
  Wallet,
  Users,
  CalendarDays,
  CalendarRange,
  CalendarCheck,
  TrendingUp,
  Receipt,
  Info,
} from "lucide-react";
import Card from "../../components/ui/Card";
import StatCard from "../../components/ui/StatCard";
import DataTable from "../../components/ui/DataTable";
import EmptyState from "../../components/ui/EmptyState";
import Toast from "../../components/ui/Toast";
import { adminCommissions, adminListStores } from "../../lib/store";
import { ghs, shortDate } from "../../lib/format";

/* ================================================================
   Period windows — same definitions used on the seller dashboard
   ================================================================ */
function startOfDay(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function startOfWeek(d = new Date()) {
  const x = startOfDay(d);
  const dow = x.getDay();
  x.setDate(x.getDate() - (dow === 0 ? 6 : dow - 1));
  return x;
}
function startOfMonth(d = new Date()) {
  const x = startOfDay(d);
  x.setDate(1);
  return x;
}
function startOfYear(d = new Date()) {
  const x = startOfDay(d);
  x.setMonth(0, 1);
  return x;
}

function periodFrom(key) {
  const now = new Date();
  if (key === "today") return startOfDay(now);
  if (key === "week") return startOfWeek(now);
  if (key === "month") return startOfMonth(now);
  if (key === "year") return startOfYear(now);
  return null; // "all"
}

const PERIODS = [
  { id: "all", label: "All time", icon: TrendingUp },
  { id: "today", label: "Today", icon: CalendarDays },
  { id: "week", label: "This week", icon: CalendarRange },
  { id: "month", label: "This month", icon: CalendarCheck },
  { id: "year", label: "This year", icon: Receipt },
];

/* ================================================================
   MAIN
   ================================================================ */
export default function AdminCommissions() {
  const [rows, setRows] = useState([]);
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState({ msg: "", type: "success" });
  const [period, setPeriod] = useState("all");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Server-side aggregation. This is the endpoint that was built
      // for exactly this page — it filters paymentStatus="paid" and
      // commissionGHS>0, groups by seller, and adds the store name.
      //
      // NOTE: previously this page paged through /admin/orders with
      // status="paid" — which matches the *fulfillment* status, not
      // the *payment* status, so any delivered order was excluded.
      // That's why the page looked empty even when commissions existed.
      const [sellers, storesRes] = await Promise.all([
        adminCommissions(),
        adminListStores({ status: "all", limit: 500 }).catch(() => ({
          stores: [],
        })),
      ]);

      setRows(Array.isArray(sellers) ? sellers : []);
      setStores(Array.isArray(storesRes?.stores) ? storesRes.stores : []);
    } catch (err) {
      setToast({
        msg: err.message || "Could not load commissions.",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /* -------- period filtering -------- */
  const filtered = useMemo(() => {
    const cutoff = periodFrom(period);
    if (!cutoff) return rows;
    return rows.filter((r) => {
      const t = new Date(r.last || 0).getTime();
      return Number.isFinite(t) && t >= cutoff.getTime();
    });
  }, [rows, period]);

  /* -------- aggregates over the current filter -------- */
  const totals = useMemo(() => {
    let commission = 0;
    let splitCommission = 0;
    let escrowCommission = 0;
    let orders = 0;
    for (const r of filtered) {
      commission += Number(r.commission || 0);
      splitCommission += Number(r.splitCommission || 0);
      escrowCommission += Number(r.escrowCommission || 0);
      orders += Number(r.orders || 0);
    }
    return { commission, splitCommission, escrowCommission, orders };
  }, [filtered]);

  /* -------- store name enrichment (in case backend misses) -------- */
  const enriched = useMemo(() => {
    return filtered.map((r) => {
      // Backend already sets storeName; fallback to lookup if it's "—".
      if (r.storeName && r.storeName !== "—") return r;
      const s = stores.find((st) => String(st.sellerId) === String(r._id));
      return { ...r, storeName: s?.shopName || "—" };
    });
  }, [filtered, stores]);

  const cols = [
    {
      key: "store",
      label: "Store",
      render: (r) => (
        <div>
          <p className="font-medium text-ink-900">{r.storeName || "—"}</p>
          <p className="text-[11px] text-ink-400 font-mono truncate max-w-[160px]">
            {String(r._id || "").slice(-8)}
          </p>
        </div>
      ),
    },
    {
      key: "orders",
      label: "Paid orders",
      align: "right",
      render: (r) => (
        <span className="font-medium text-ink-900">{r.orders || 0}</span>
      ),
    },
    {
      key: "commission",
      label: "Commission",
      align: "right",
      render: (r) => (
        <span className="font-semibold text-brand-700">
          {ghs(r.commission || 0)}
        </span>
      ),
    },
    {
      key: "model",
      label: "Model",
      align: "right",
      render: (r) => {
        const hasSplit = Number(r.splitCommission || 0) > 0;
        const hasEscrow = Number(r.escrowCommission || 0) > 0;
        if (hasSplit && hasEscrow) {
          return (
            <span className="text-[10px] font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
              Mixed
            </span>
          );
        }
        if (hasSplit) {
          return (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md">
              <Zap className="w-3 h-3" /> Auto-paid
            </span>
          );
        }
        if (hasEscrow) {
          return (
            <span className="text-[10px] font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
              Escrow
            </span>
          );
        }
        return <span className="text-xs text-ink-400">—</span>;
      },
    },
    {
      key: "last",
      label: "Last sale",
      align: "right",
      render: (r) =>
        r.last ? (
          <span className="text-xs text-ink-500">
            {shortDate(new Date(r.last).toISOString())}
          </span>
        ) : (
          <span className="text-xs text-ink-400">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <Toast
        message={toast.msg}
        type={toast.type}
        onClose={() => setToast({ msg: "" })}
      />

      {/* HEADER */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-semibold">Commissions</h1>
          <p className="text-sm text-ink-500 mt-0.5">
            Platform revenue from every paid order, aggregated per seller.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-line-strong p-0.5">
            {PERIODS.map((p) => {
              const Icon = p.icon;
              return (
                <button
                  key={p.id}
                  onClick={() => setPeriod(p.id)}
                  className={`inline-flex items-center gap-1 px-2.5 h-7 rounded-md text-[11px] font-medium transition ${
                    period === p.id
                      ? "bg-ink-900 text-white"
                      : "text-ink-600 hover:bg-surface-sunken"
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  {p.label}
                </button>
              );
            })}
          </div>
          <button
            onClick={load}
            disabled={loading}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-line-strong text-xs font-medium hover:bg-surface-sunken disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total commission"
          value={ghs(totals.commission)}
          icon={DollarSign}
        />
        <StatCard
          label="From auto-paid"
          value={ghs(totals.splitCommission)}
          icon={Zap}
        />
        <StatCard
          label="From escrow"
          value={ghs(totals.escrowCommission)}
          icon={Wallet}
        />
        <StatCard
          label="Sellers earning"
          value={enriched.length}
          icon={Users}
        />
      </div>

      {/* CONTEXT LINE */}
      <p className="text-[11px] text-ink-500 flex items-center gap-1.5">
        <Info className="w-3 h-3" />
        {period === "all"
          ? `Showing all-time commission across ${enriched.length} seller${
              enriched.length === 1 ? "" : "s"
            } · ${totals.orders} paid order${totals.orders === 1 ? "" : "s"}.`
          : `Showing ${PERIODS.find((p) => p.id === period)?.label.toLowerCase()} · ${
              enriched.length
            } seller${enriched.length === 1 ? "" : "s"} · ${totals.orders} paid order${
              totals.orders === 1 ? "" : "s"
            } in the period.`}
      </p>

      {/* TABLE */}
      <Card>
        {loading ? (
          <div className="py-16 text-center">
            <RefreshCw className="w-6 h-6 animate-spin text-brand-600 mx-auto" />
            <p className="mt-3 text-sm text-ink-500">Loading commissions…</p>
          </div>
        ) : enriched.length === 0 ? (
          <EmptyState
            icon={DollarSign}
            title={
              period === "all"
                ? "No commissions yet"
                : "No commissions in this period"
            }
            body={
              period === "all"
                ? "Commission is earned when a seller makes a paid sale. Both auto-paid (split) and escrow orders count."
                : "Try a wider period, or wait for the next paid order."
            }
          />
        ) : (
          <DataTable columns={cols} rows={enriched} />
        )}
      </Card>

      {/* FOOTNOTE */}
      {!loading && enriched.length > 0 && (
        <p className="text-[11px] text-ink-400 text-center">
          Aggregated server-side from all paid orders. Split (auto-paid) and
          escrow commissions are counted together — use the "Model" column to
          see which pipeline produced each row.
        </p>
      )}
    </div>
  );
}
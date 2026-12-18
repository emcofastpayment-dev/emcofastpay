// src/pages/ambassador/AmbassadorEarnings.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Wallet,
  TrendingUp,
  Crown,
  Banknote,
  Loader2,
  AlertCircle,
  RefreshCw,
  Check,
  Clock3,
  ArrowLeftRight,
} from "lucide-react";
import Badge from "../../components/ui/Badge";
import EmptyState from "../../components/ui/EmptyState";
import DataTable from "../../components/ui/DataTable";
import {
  getAmbassadorSummary,
  listAmbassadorEarnings,
} from "../../lib/store";
import { ghs, relativeTime } from "../../lib/format";

export default function AmbassadorEarnings() {
  const [summary, setSummary] = useState(null);
  const [earnings, setEarnings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all"); // all | plan | order

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [s, rows] = await Promise.all([
        getAmbassadorSummary(),
        listAmbassadorEarnings(),
      ]);
      setSummary(s);
      setEarnings(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setError(err.message || "Could not load your earnings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    if (filter === "all") return earnings;
    return earnings.filter((e) => e.sourceType === filter);
  }, [earnings, filter]);

  const totals = useMemo(() => {
    let pending = 0;
    let scheduled = 0;
    let withdrawn = 0;
    let reversed = 0;
    for (const e of earnings) {
      const amt = Number(e.amountGHS || 0);
      if (e.status === "pending") pending += amt;
      else if (e.status === "scheduled") scheduled += amt;
      else if (e.status === "withdrawn") withdrawn += amt;
      else if (e.status === "reversed") reversed += amt;
    }
    return { pending, scheduled, withdrawn, reversed };
  }, [earnings]);

  const columns = useMemo(
    () => [
      {
        key: "date",
        label: "Date",
        render: (r) => (
          <div>
            <p className="text-[12px] text-ink-900 tabular-nums">
              {formatDate(r.createdAt)}
            </p>
            <p className="text-[11px] text-ink-500">
              {relativeTime(r.createdAt)}
            </p>
          </div>
        ),
      },
      {
        key: "referee",
        label: "From",
        render: (r) => (
          <div className="min-w-0">
            <p className="text-[12.5px] font-medium text-ink-900 truncate">
              {r.refereeName || "—"}
            </p>
            <p className="text-[11px] text-ink-500 truncate">
              {r.refereeEmail || ""}
            </p>
          </div>
        ),
      },
      {
        key: "source",
        label: "Source",
        render: (r) =>
          r.sourceType === "plan" ? (
            <Badge tone="info">
              <Crown className="w-3 h-3 mr-1" /> Plan
            </Badge>
          ) : r.sourceType === "manual" ? (
            <Badge tone="neutral">Adjustment</Badge>
          ) : (
            <Badge tone="success">
              <TrendingUp className="w-3 h-3 mr-1" /> Order
            </Badge>
          ),
      },
      {
        key: "commission",
        label: "Source amount",
        align: "right",
        render: (r) => (
          <span className="text-[11.5px] text-ink-500 tabular-nums">
            {ghs(r.commissionGHS)}
          </span>
        ),
      },
      {
        key: "rate",
        label: "Rate",
        align: "right",
        render: (r) => (
          <span className="text-[11px] text-ink-500 tabular-nums">
            {r.ratePct}%
          </span>
        ),
      },
      {
        key: "amount",
        label: "You earned",
        align: "right",
        render: (r) => (
          <span className="text-[12.5px] font-semibold text-emerald-700 tabular-nums">
            +{ghs(r.amountGHS)}
          </span>
        ),
      },
      {
        key: "status",
        label: "Status",
        render: (r) => {
          if (r.status === "reversed") {
            return (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-rose-100 text-rose-800 px-2 py-0.5 rounded-md">
                <AlertCircle className="w-3 h-3" /> Reversed
              </span>
            );
          }
          if (r.status === "withdrawn") {
            return (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md">
                <Check className="w-3 h-3" /> Withdrawn
              </span>
            );
          }
          if (r.status === "scheduled") {
            return (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-sky-100 text-sky-800 px-2 py-0.5 rounded-md">
                <Clock3 className="w-3 h-3" /> Scheduled (T+1)
              </span>
            );
          }
          return (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-md">
              <Clock3 className="w-3 h-3" /> Pending
            </span>
          );
        },
      },
    ],
    []
  );

  if (loading) {
    return (
      <div className="rounded-md border border-line-subtle bg-white p-16 grid place-items-center">
        <Loader2 className="w-5 h-5 animate-spin text-ink-400" />
        <p className="mt-2 text-[12px] text-ink-500">Loading earnings…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-md border border-line-subtle bg-white p-6">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-medium text-ink-900">
              Could not load earnings
            </p>
            <p className="text-[12px] text-ink-500 mt-1 leading-relaxed">
              {error}
            </p>
            <button
              onClick={load}
              className="mt-3 inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-line-strong bg-white text-[12px] font-medium text-ink-700 hover:bg-surface-sunken transition"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10.5px] font-medium uppercase tracking-wider text-brand-600 mb-1">
            Ambassador · Earnings
          </p>
          <h1 className="text-[20px] sm:text-[22px] font-semibold tracking-tight text-ink-900 leading-tight">
            Earnings history
          </h1>
          <p className="text-[12.5px] text-ink-500 mt-1">
            Every credit to your balance — plan purchases and order commissions.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-line-strong bg-white text-[12px] font-medium text-ink-700 hover:bg-surface-sunken transition"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi
          icon={Wallet}
          label="Total earned"
          value={ghs(summary?.earningsTotal || 0)}
          tone="emerald"
        />
        <Kpi
          icon={Clock3}
          label="Pending"
          value={ghs(totals.pending)}
        />
        <Kpi
          icon={ArrowLeftRight}
          label="Scheduled"
          value={ghs(totals.scheduled)}
        />
        <Kpi
          icon={Banknote}
          label="Withdrawn"
          value={ghs(totals.withdrawn)}
          tone="brand"
        />
      </div>

      <div className="rounded-md border border-line-subtle bg-white overflow-hidden">
        <div className="px-4 py-3 border-b border-line-subtle flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Wallet className="w-3.5 h-3.5 text-ink-400 shrink-0" />
            <h2 className="text-[13px] font-medium text-ink-900 truncate">
              All earnings
            </h2>
            <span className="text-[11px] text-ink-400 tabular-nums">
              ({filtered.length}
              {filter !== "all" ? ` of ${earnings.length}` : ""})
            </span>
          </div>
          <div className="inline-flex items-center rounded-md border border-line-strong bg-white overflow-hidden text-[11.5px] font-medium">
            {[
              { k: "all", l: "All" },
              { k: "plan", l: "Plans" },
              { k: "order", l: "Orders" },
            ].map(({ k, l }) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={`h-8 px-3 ${
                  filter === k
                    ? "bg-ink-900 text-white"
                    : "text-ink-700 hover:bg-surface-sunken"
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        {earnings.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="No earnings yet"
            body="Earnings appear the moment a referred seller buys a plan or makes a sale."
          />
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-[12px] text-ink-500">
              No {filter} earnings yet.
            </p>
          </div>
        ) : (
          <DataTable columns={columns} rows={filtered} />
        )}
      </div>

      <p className="text-[11px] text-ink-400 leading-relaxed">
        Pending earnings become scheduled once you request a withdrawal, and are
        sent to your MoMo within 24 hours (T+1 settlement via Paystack).{" "}
        <Link
          to="/ambassador/dashboard"
          className="text-brand-600 hover:underline font-medium"
        >
          Back to overview
        </Link>
      </p>
    </div>
  );
}

function Kpi({ icon: Icon, label, value, tone }) {
  const toneCls =
    tone === "emerald"
      ? "text-emerald-700"
      : tone === "brand"
      ? "text-brand-700"
      : "text-ink-900";
  const iconCls =
    tone === "emerald"
      ? "bg-emerald-50 text-emerald-600"
      : tone === "brand"
      ? "bg-brand-50 text-brand-600"
      : "bg-surface-sunken text-ink-500";
  return (
    <div className="rounded-md border border-line-subtle bg-white p-4">
      <div className="flex items-center justify-between mb-2">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-500">
          {label}
        </p>
        <div className={`w-6 h-6 rounded grid place-items-center ${iconCls}`}>
          <Icon className="w-3.5 h-3.5" />
        </div>
      </div>
      <p
        className={`text-[20px] font-display font-semibold tabular-nums leading-none ${toneCls}`}
      >
        {value}
      </p>
    </div>
  );
}

function formatDate(ts) {
  if (!ts) return "—";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GH", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
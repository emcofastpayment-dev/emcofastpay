// src/pages/ambassador/AmbassadorWithdrawals.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeftRight,
  Banknote,
  Loader2,
  AlertCircle,
  RefreshCw,
  Check,
  Clock3,
  ExternalLink,
  Settings,
} from "lucide-react";
import Badge from "../../components/ui/Badge";
import EmptyState from "../../components/ui/EmptyState";
import DataTable from "../../components/ui/DataTable";
import {
  getAmbassadorPayoutBalance,
  getAmbassadorSummary,
  listAmbassadorEarnings,
} from "../../lib/store";
import { ghs, relativeTime } from "../../lib/format";

export default function AmbassadorWithdrawals() {
  const [summary, setSummary] = useState(null);
  const [balance, setBalance] = useState(null);
  const [earnings, setEarnings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [s, b, rows] = await Promise.all([
        getAmbassadorSummary(),
        getAmbassadorPayoutBalance().catch(() => null),
        listAmbassadorEarnings(),
      ]);
      setSummary(s);
      setBalance(b);
      setEarnings(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setError(err.message || "Could not load your withdrawals.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /* Group withdrawn/scheduled earnings into logical withdrawal entries.
     A single "Withdraw" click schedules multiple earning rows at the same
     timestamp with the same transferCode/reference — we group on that. */
  const withdrawals = useMemo(() => {
    const rows = earnings.filter(
      (e) => e.status === "withdrawn" || e.status === "scheduled"
    );
    const groups = new Map();
    for (const e of rows) {
      const key =
        e.transferCode || e.withdrawalCode || e.scheduledForAt || e._id;
      const k = String(key);
      if (!groups.has(k)) {
        groups.set(k, {
          key: k,
          amountGHS: 0,
          status: e.status,
          requestedAt: e.withdrawRequestedAt || e.createdAt,
          scheduledForAt: e.scheduledForAt || null,
          withdrawnAt: e.withdrawnAt || null,
          transferCode: e.transferCode || "",
          withdrawalCode: e.withdrawalCode || "",
          count: 0,
        });
      }
      const g = groups.get(k);
      g.amountGHS += Number(e.amountGHS || 0);
      g.count += 1;
      // If any row in the group is "withdrawn", the whole group is withdrawn.
      if (e.status === "withdrawn") {
        g.status = "withdrawn";
        if (e.withdrawnAt) g.withdrawnAt = e.withdrawnAt;
      }
    }
    return [...groups.values()].sort(
      (a, b) =>
        new Date(b.withdrawnAt || b.scheduledForAt || b.requestedAt || 0) -
        new Date(a.withdrawnAt || a.scheduledForAt || a.requestedAt || 0)
    );
  }, [earnings]);

  const columns = useMemo(
    () => [
      {
        key: "requestedAt",
        label: "Requested",
        render: (r) => (
          <div>
            <p className="text-[12px] text-ink-900 tabular-nums">
              {formatDate(r.requestedAt)}
            </p>
            <p className="text-[11px] text-ink-500">
              {relativeTime(r.requestedAt)}
            </p>
          </div>
        ),
      },
      {
        key: "amount",
        label: "Amount",
        align: "right",
        render: (r) => (
          <span className="text-[12.5px] font-semibold text-ink-900 tabular-nums">
            {ghs(r.amountGHS)}
          </span>
        ),
      },
      {
        key: "reference",
        label: "Reference",
        render: (r) => {
          const ref = r.withdrawalCode || r.transferCode || "—";
          if (!ref || ref === "—") {
            return <span className="text-[11px] text-ink-400">—</span>;
          }
          return (
            <span className="text-[11px] font-mono text-ink-600 truncate max-w-[180px] inline-block">
              {ref}
            </span>
          );
        },
      },
      {
        key: "scheduledFor",
        label: "Scheduled / Paid",
        render: (r) => {
          if (r.status === "withdrawn" && r.withdrawnAt) {
            return (
              <span className="text-[11.5px] text-ink-700 tabular-nums">
                {formatDate(r.withdrawnAt)}
              </span>
            );
          }
          if (r.scheduledForAt) {
            return (
              <span className="text-[11.5px] text-ink-500 tabular-nums">
                {formatDate(r.scheduledForAt)}
              </span>
            );
          }
          return <span className="text-[11px] text-ink-400">—</span>;
        },
      },
      {
        key: "status",
        label: "Status",
        align: "right",
        render: (r) =>
          r.status === "withdrawn" ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md">
              <Check className="w-3 h-3" /> Paid
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-sky-100 text-sky-800 px-2 py-0.5 rounded-md">
              <Clock3 className="w-3 h-3" /> Scheduled (T+1)
            </span>
          ),
      },
    ],
    []
  );

  if (loading) {
    return (
      <div className="rounded-md border border-line-subtle bg-white p-16 grid place-items-center">
        <Loader2 className="w-5 h-5 animate-spin text-ink-400" />
        <p className="mt-2 text-[12px] text-ink-500">Loading withdrawals…</p>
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
              Could not load withdrawals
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

  const balanceGHS = Number(balance?.balanceGHS || 0);
  const minWithdraw = Number(balance?.minimumWithdrawGHS || 20);
  const canWithdraw = balanceGHS >= minWithdraw;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10.5px] font-medium uppercase tracking-wider text-brand-600 mb-1">
            Ambassador · Withdrawals
          </p>
          <h1 className="text-[20px] sm:text-[22px] font-semibold tracking-tight text-ink-900 leading-tight">
            Withdrawals
          </h1>
          <p className="text-[12.5px] text-ink-500 mt-1">
            Every withdrawal you've requested, plus what's currently scheduled.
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

      {/* Balance strip */}
      <div className="rounded-md border border-line-subtle bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-md bg-emerald-50 text-emerald-700 grid place-items-center shrink-0">
              <Banknote className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-500 mb-1">
                Available to withdraw
              </p>
              <p className="text-[26px] font-display font-semibold text-ink-900 tabular-nums leading-none">
                {ghs(balanceGHS)}
              </p>
              <p className="text-[11px] text-ink-500 mt-2 leading-relaxed">
                Minimum withdrawal is{" "}
                <strong className="text-ink-700">{ghs(minWithdraw)}</strong>.
                Payouts reach your MoMo within 24 hours (T+1).
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/ambassador/dashboard/settings"
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-line-strong bg-white text-[12px] font-medium text-ink-700 hover:bg-surface-sunken transition"
            >
              <Settings className="w-3.5 h-3.5" />
              Payout settings
            </Link>
            <Link
              to="/ambassador/dashboard"
              className={`inline-flex items-center gap-2 h-9 px-3.5 rounded-md text-[12.5px] font-semibold transition ${
                canWithdraw
                  ? "bg-ink-900 text-white hover:bg-ink-800"
                  : "bg-surface-sunken text-ink-400 cursor-not-allowed pointer-events-none"
              }`}
            >
              <ArrowLeftRight className="w-4 h-4" />
              Withdraw
            </Link>
          </div>
        </div>
      </div>

      {/* Withdrawals table */}
      <div className="rounded-md border border-line-subtle bg-white overflow-hidden">
        <div className="px-4 py-3 border-b border-line-subtle flex items-center gap-2">
          <ArrowLeftRight className="w-3.5 h-3.5 text-ink-400 shrink-0" />
          <h2 className="text-[13px] font-medium text-ink-900 truncate">
            Withdrawal history
          </h2>
          <span className="text-[11px] text-ink-400 tabular-nums">
            ({withdrawals.length})
          </span>
        </div>

        {withdrawals.length === 0 ? (
          <EmptyState
            icon={ArrowLeftRight}
            title="No withdrawals yet"
            body="Once your balance reaches the minimum, tap Withdraw on the overview. Your request appears here."
          />
        ) : (
          <DataTable columns={columns} rows={withdrawals} />
        )}
      </div>

      <p className="text-[11px] text-ink-400 leading-relaxed flex items-start gap-1.5">
        <ExternalLink className="w-3 h-3 mt-0.5 shrink-0" />
        <span>
          Withdrawals are scheduled in the next hourly sweep and released
          within 24 hours (T+1). Scheduled rows show{" "}
          <strong className="text-ink-600">Scheduled</strong> until Paystack
          confirms the transfer; they then show{" "}
          <strong className="text-ink-600">Paid</strong> with a reference code.{" "}
          <Link
            to="/ambassador/dashboard"
            className="text-brand-600 hover:underline font-medium"
          >
            Back to overview
          </Link>
        </span>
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
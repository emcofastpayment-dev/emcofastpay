// src/pages/ambassador/AmbassadorDashboard.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Copy,
  Check,
  Users,
  Wallet,
  TrendingUp,
  Crown,
  Banknote,
  Loader2,
  AlertCircle,
  Clock3,
  X,
  ArrowRight,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Gift,
  ArrowLeftRight,
  BarChart3,
  PieChart as PieIcon,
} from "lucide-react";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Toast from "../../components/ui/Toast";
import EmptyState from "../../components/ui/EmptyState";
import DataTable from "../../components/ui/DataTable";
import { AreaChartSVG, LineChartSVG, DonutSVG } from "../../components/charts/Charts";
import {
  currentUser,
  getAmbassadorSummary,
  getAmbassadorAnalytics,
  listAmbassadorReferees,
  listAmbassadorEarnings,
  withdrawAmbassadorEarnings,
} from "../../lib/store";
import { ghs, relativeTime } from "../../lib/format";

/* ================================================================
   Plan colours — same palette as AdminDashboard
   ================================================================ */
const PLAN_COLORS = {
  Free: "#94a3b8",
  Daily: "#0ea5e9",
  Weekly: "#6366f1",
  Monthly: "#f59e0b",
  Yearly: "#059669",
};
const STATUS_COLORS = {
  Active: "#10b981",
  Revoked: "#ef4444",
};

export default function AmbassadorDashboard() {
  const [user, setUser] = useState(null);
  const [summary, setSummary] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [referees, setReferees] = useState([]);
  const [earnings, setEarnings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState({ msg: "", type: "success" });
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [range, setRange] = useState(30);

  const load = useCallback(async (days = range) => {
    setLoading(true);
    setError("");
    try {
      const u = await currentUser();
      if (!u) {
        setLoading(false);
        return;
      }
      setUser(u);
      const s = await getAmbassadorSummary();
      setSummary(s);
      if (s?.status === "approved") {
        const [rs, es, an] = await Promise.all([
          listAmbassadorReferees().catch(() => []),
          listAmbassadorEarnings().catch(() => []),
          getAmbassadorAnalytics(days).catch(() => null),
        ]);
        setReferees(rs);
        setEarnings(es);
        setAnalytics(an);
      }
    } catch (err) {
      setError(err.message || "Could not load your ambassador dashboard.");
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function changeRange(days) {
    setRange(days);
    load(days);
  }

  async function copyText(text, which) {
    try {
      await navigator.clipboard.writeText(text);
      if (which === "code") {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 1800);
      } else {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 1800);
      }
    } catch {
      setToast({ msg: "Copy failed — select manually.", type: "error" });
    }
  }

  async function doWithdraw(amountGHS) {
    setWithdrawing(true);
    try {
      const res = await withdrawAmbassadorEarnings(amountGHS);
      setToast({
        msg:
          res?.message ||
          `GHS ${Number(res?.amountGHS || 0).toFixed(
            2
          )} scheduled. It will reach your MoMo within 24 hours.`,
        type: "success",
      });
      setWithdrawOpen(false);
      await load();
    } catch (err) {
      const reason = err?.reason || "";
      const copyByReason = {
        no_balance: "No ambassador balance to withdraw yet.",
        below_minimum: `Minimum withdrawal is ${ghs(
          summary?.minWithdrawGHS || 20
        )}.`,
        no_recipient: "Add a MoMo payout account first.",
        not_approved: "Your ambassador application is still under review.",
        platform_balance_low: "Payouts are temporarily paused.",
      };
      setToast({
        msg: copyByReason[reason] || err.message || "Could not withdraw.",
        type: "error",
      });
    } finally {
      setWithdrawing(false);
    }
  }

  /* ---------------- Chart data ---------------- */

  const signupsChart = useMemo(() => {
    const rows = analytics?.signupsSeries || [];
    if (!rows.length) return [];
    const step = Math.max(1, Math.ceil(rows.length / 6));
    return rows.map((r, i) => {
      const d = new Date(r.date);
      const label = Number.isNaN(d.getTime())
        ? r.date
        : d.toLocaleDateString("en-GH", { day: "numeric", month: "short" });
      return {
        label: i % step === 0 ? label : "",
        value: Number(r.count || 0),
      };
    });
  }, [analytics]);

  const earningsChart = useMemo(() => {
    const rows = analytics?.earningsSeries || [];
    if (!rows.length) return [];
    const step = Math.max(1, Math.ceil(rows.length / 6));
    return rows.map((r, i) => {
      const d = new Date(r.date);
      const label = Number.isNaN(d.getTime())
        ? r.date
        : d.toLocaleDateString("en-GH", { day: "numeric", month: "short" });
      return {
        label: i % step === 0 ? label : "",
        value: Number(r.total || 0),
        plan: Number(r.plan || 0),
        order: Number(r.order || 0),
      };
    });
  }, [analytics]);

  const planMix = useMemo(() => {
    const rows = analytics?.planMix || [];
    return rows.map((r) => ({
      name: r.name,
      value: Number(r.value || 0),
      color: PLAN_COLORS[r.name] || "#64748b",
    }));
  }, [analytics]);

  const statusMix = useMemo(() => {
    const rows = analytics?.statusMix || [];
    return rows.map((r) => ({
      name: r.name,
      value: Number(r.value || 0),
      color: STATUS_COLORS[r.name] || "#64748b",
    }));
  }, [analytics]);

  const totalSignupsInRange = useMemo(
    () => signupsChart.reduce((s, r) => s + (r.value || 0), 0),
    [signupsChart]
  );
  const totalEarnedInRange = useMemo(
    () => earningsChart.reduce((s, r) => s + (r.value || 0), 0),
    [earningsChart]
  );

  /* ---------------- Columns ---------------- */

  const refereesCols = useMemo(
    () => [
      {
        key: "referee",
        label: "Referee",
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
        key: "plan",
        label: "Plan",
        render: (r) =>
          r.signupPlanId && r.signupPlanId !== "free" ? (
            <Badge tone="brand">
              <Crown className="w-3 h-3 mr-1" />
              {r.signupPlanName || r.signupPlanId}
            </Badge>
          ) : (
            <Badge tone="neutral">Free</Badge>
          ),
      },
      {
        key: "joined",
        label: "Joined",
        render: (r) => (
          <span className="text-[11.5px] text-ink-500 tabular-nums">
            {relativeTime(r.signedUpAt)}
          </span>
        ),
      },
      {
        key: "earned",
        label: "You earned",
        align: "right",
        render: (r) => (
          <span className="text-[12.5px] font-semibold text-emerald-700 tabular-nums">
            {ghs(r.totalEarnedGHS || 0)}
          </span>
        ),
      },
    ],
    []
  );

  const earningsCols = useMemo(
    () => [
      {
        key: "date",
        label: "Date",
        render: (r) => (
          <span className="text-[11.5px] text-ink-500 tabular-nums">
            {relativeTime(r.createdAt)}
          </span>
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
          ) : (
            <Badge tone="success">Order</Badge>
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
        render: (r) =>
          r.status === "withdrawn" ? (
            <Badge tone="success">Withdrawn</Badge>
          ) : r.status === "scheduled" ? (
            <Badge tone="info">Scheduled</Badge>
          ) : r.status === "reversed" ? (
            <Badge tone="danger">Reversed</Badge>
          ) : (
            <Badge tone="warning">Pending</Badge>
          ),
      },
    ],
    []
  );

  /* ---------------- States ---------------- */

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="rounded-md border border-line-subtle bg-white p-4 animate-pulse"
            >
              <div className="h-2 w-16 rounded bg-surface-sunken mb-2" />
              <div className="h-5 w-20 rounded bg-surface-sunken" />
            </div>
          ))}
        </div>
        <div className="rounded-md border border-line-subtle bg-white p-8 grid place-items-center">
          <Loader2 className="w-5 h-5 animate-spin text-ink-400" />
          <p className="mt-2 text-[12px] text-ink-500">
            Loading your ambassador data…
          </p>
        </div>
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
              Could not load your dashboard
            </p>
            <p className="text-[12px] text-ink-500 mt-1 leading-relaxed">
              {error}
            </p>
            <button
              onClick={() => load()}
              className="mt-3 inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-line-strong bg-white text-[12px] font-medium text-ink-700 hover:bg-surface-sunken transition"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!summary) return null;

  /* ---------------- PENDING ---------------- */
  if (summary.status === "pending") {
    return (
      <>
        <Toast
          message={toast.msg}
          type={toast.type}
          onClose={() => setToast({ msg: "" })}
        />
        <div className="rounded-md border border-line-subtle bg-white p-8">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-md bg-amber-50 text-amber-700 grid place-items-center shrink-0">
              <Clock3 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[10.5px] font-medium uppercase tracking-wider text-amber-700 mb-1">
                Under review
              </p>
              <h1 className="text-[18px] font-semibold tracking-tight text-ink-900">
                Your application is being reviewed
              </h1>
              <p className="text-[12.5px] text-ink-500 mt-1.5 leading-relaxed max-w-lg">
                Thanks for applying to the Emco Ambassador Program. We review
                every application personally — most decisions are made within{" "}
                <strong className="text-ink-900">48 hours</strong>.
              </p>
              {summary.appliedAt && (
                <p className="text-[11px] text-ink-400 mt-3">
                  Applied {relativeTime(summary.appliedAt)}
                </p>
              )}
              <div className="mt-4 inline-flex items-center gap-2 text-[11px] text-ink-500">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-500 animate-pulse" />
                Waiting for admin approval
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  /* ---------------- REJECTED ---------------- */
  if (summary.status === "rejected") {
    return (
      <>
        <Toast
          message={toast.msg}
          type={toast.type}
          onClose={() => setToast({ msg: "" })}
        />
        <div className="rounded-md border border-line-subtle bg-white p-8">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-md bg-red-50 text-red-600 grid place-items-center shrink-0">
              <AlertCircle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[10.5px] font-medium uppercase tracking-wider text-red-700 mb-1">
                Not approved
              </p>
              <h1 className="text-[18px] font-semibold tracking-tight text-ink-900">
                We couldn't approve your application
              </h1>
              <p className="text-[12.5px] text-ink-600 mt-1.5 leading-relaxed max-w-lg">
                {summary.rejectionReason || "No reason provided."}
              </p>

              <div className="mt-4 rounded-md border border-line-subtle bg-surface-base p-3 text-[11.5px] text-ink-600 leading-relaxed">
                You can still use Emco as a seller, or re-apply after
                addressing the feedback above.
              </div>

              <div className="mt-4 flex flex-col sm:flex-row gap-2">
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-md bg-ink-900 text-white text-[12.5px] font-semibold hover:bg-ink-800 transition"
                >
                  Become a seller instead
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <a
                  href="https://wa.me/233000000000"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-md border border-line-strong bg-white text-[12.5px] font-medium text-ink-700 hover:bg-surface-sunken transition"
                >
                  Contact support
                </a>
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  /* ---------------- APPROVED ---------------- */
  const canWithdraw = summary.balanceGHS >= summary.minWithdrawGHS;
  const firstName = user?.fullName?.split(" ")[0] || "there";

  return (
    <>
      <Toast
        message={toast.msg}
        type={toast.type}
        onClose={() => setToast({ msg: "" })}
      />

      {/* PAGE HEADER */}
      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <p className="text-[10.5px] font-medium uppercase tracking-wider text-brand-600 mb-1">
            Ambassador · Overview
          </p>
          <h1 className="text-[20px] sm:text-[22px] font-semibold tracking-tight text-ink-900 leading-tight">
            Hi {firstName}
          </h1>
          <p className="text-[12.5px] text-ink-500 mt-1">
            Here's how your referrals are performing over the last {range} days.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded-md border border-line-strong bg-white overflow-hidden text-[11.5px] font-medium">
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => changeRange(d)}
                className={`h-8 px-2.5 ${
                  range === d
                    ? "bg-ink-900 text-white"
                    : "text-ink-700 hover:bg-surface-sunken"
                }`}
              >
                {d}d
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => load()}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-line-strong bg-white text-[12px] font-medium text-ink-700 hover:bg-surface-sunken transition"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* KPI STRIP */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <Kpi
          icon={Users}
          label="Total signups"
          value={summary.totalReferrals}
        />
        <Kpi
          icon={TrendingUp}
          label="Active"
          value={summary.activeReferrals}
        />
        <Kpi
          icon={Wallet}
          label="Total earned"
          value={ghs(summary.earningsTotal)}
          tone="emerald"
        />
        <Kpi
          icon={Banknote}
          label="Available"
          value={ghs(summary.balanceGHS)}
          tone="brand"
        />
      </div>

      {/* CHART — Signups over time */}
      <Card className="p-4 sm:p-5 mb-5">
        <div className="flex items-start justify-between gap-2 mb-3 flex-wrap">
          <div>
            <h2 className="font-display font-semibold text-ink-900 text-sm sm:text-base flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-ink-500" />
              Signups · last {range} days
            </h2>
            <p className="text-[11px] text-ink-500 mt-0.5">
              New referrals attributed to your link each day.
            </p>
          </div>
          <Badge tone="neutral">{totalSignupsInRange} total</Badge>
        </div>
        <AreaChartSVG
          data={signupsChart}
          height={200}
          formatValue={(v) => `${v} signups`}
        />
      </Card>

      {/* CHART — Earnings over time */}
      <Card className="p-4 sm:p-5 mb-5">
        <div className="flex items-start justify-between gap-2 mb-3 flex-wrap">
          <div>
            <h2 className="font-display font-semibold text-ink-900 text-sm sm:text-base flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-ink-500" />
              Earnings · last {range} days
            </h2>
            <p className="text-[11px] text-ink-500 mt-0.5">
              Daily earnings credited to your balance.
            </p>
          </div>
          <Badge tone="brand">{ghs(totalEarnedInRange)} total</Badge>
        </div>
        <AreaChartSVG
          data={earningsChart}
          height={200}
          formatValue={(v) => ghs(v)}
        />
      </Card>

      {/* DONUTS — Plan mix + status mix */}
      <div className="grid gap-4 lg:grid-cols-2 mb-5">
        <Card className="p-4 sm:p-5">
          <div className="mb-3">
            <h2 className="font-display font-semibold text-ink-900 text-sm sm:text-base flex items-center gap-1.5">
              <PieIcon className="w-4 h-4 text-ink-500" />
              Plan mix
            </h2>
            <p className="text-[11px] text-ink-500 mt-0.5">
              Which plans your referrals subscribed to.
            </p>
          </div>
          {planMix.length === 0 ? (
            <EmptyState
              icon={Crown}
              title="No plan data yet"
              body="Once your referrals buy a plan, the breakdown shows here."
            />
          ) : (
            <>
              <DonutSVG data={planMix} height={180} />
              <ul className="mt-2 space-y-1">
                {planMix.map((p) => (
                  <li
                    key={p.name}
                    className="flex items-center justify-between text-[11.5px]"
                  >
                    <span className="inline-flex items-center gap-2 text-ink-600">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: p.color }}
                      />
                      {p.name}
                    </span>
                    <span className="font-medium text-ink-900 tabular-nums">
                      {p.value}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="mb-3">
            <h2 className="font-display font-semibold text-ink-900 text-sm sm:text-base flex items-center gap-1.5">
              <PieIcon className="w-4 h-4 text-ink-500" />
              Referral status
            </h2>
            <p className="text-[11px] text-ink-500 mt-0.5">
              Active vs revoked referrals.
            </p>
          </div>
          {statusMix.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No referral status yet"
              body="Statuses appear here once you have referrals."
            />
          ) : (
            <>
              <DonutSVG data={statusMix} height={180} />
              <ul className="mt-2 space-y-1">
                {statusMix.map((s) => (
                  <li
                    key={s.name}
                    className="flex items-center justify-between text-[11.5px]"
                  >
                    <span className="inline-flex items-center gap-2 text-ink-600">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: s.color }}
                      />
                      {s.name}
                    </span>
                    <span className="font-medium text-ink-900 tabular-nums">
                      {s.value}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      </div>

      {/* CODE + LINK */}
      <div className="grid md:grid-cols-2 gap-3 mb-5">
        <div className="rounded-md border border-line-subtle bg-white p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-500">
              Your ambassador code
            </p>
            <Gift className="w-3.5 h-3.5 text-ink-400" />
          </div>
          <div className="flex items-center gap-2">
            <div className="flex-1 min-w-0 h-10 px-3 rounded-md border border-line-strong bg-surface-base text-[13px] font-mono font-semibold text-ink-900 flex items-center">
              {summary.code}
            </div>
            <button
              type="button"
              onClick={() => copyText(summary.code, "code")}
              className="inline-flex items-center gap-1.5 h-10 px-3 rounded-md border border-line-strong bg-white text-[12px] font-medium text-ink-700 hover:bg-surface-sunken transition shrink-0"
            >
              {copiedCode ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedCode ? "Copied" : "Copy"}
            </button>
          </div>
        </div>

        <div className="rounded-md border border-line-subtle bg-white p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-500">
              Signup link
            </p>
            <Sparkles className="w-3.5 h-3.5 text-ink-400" />
          </div>
          <div className="flex items-center gap-2">
            <input
              readOnly
              value={summary.link}
              onFocus={(e) => e.target.select()}
              className="flex-1 min-w-0 h-10 px-3 rounded-md border border-line-strong bg-surface-base text-[12px] font-mono text-ink-700 outline-none focus:border-ink-900"
            />
            <button
              type="button"
              onClick={() => copyText(summary.link, "link")}
              className="inline-flex items-center gap-1.5 h-10 px-3 rounded-md bg-ink-900 text-white text-[12px] font-semibold hover:bg-ink-800 transition shrink-0"
            >
              {copiedLink ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedLink ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      </div>

      {/* BALANCE + WITHDRAW */}
      <div className="rounded-md border border-line-subtle bg-white p-5 mb-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-500 mb-1">
              Ambassador balance
            </p>
            <p className="text-[28px] font-display font-semibold text-ink-900 tabular-nums leading-none">
              {ghs(summary.balanceGHS)}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-500">
              <span>
                Pending{" "}
                <strong className="text-ink-700 tabular-nums">
                  {ghs(summary.pendingTotal)}
                </strong>
              </span>
              <span className="w-1 h-1 rounded-full bg-line-strong" />
              <span>
                Scheduled{" "}
                <strong className="text-ink-700 tabular-nums">
                  {ghs(summary.scheduledTotal)}
                </strong>
              </span>
              <span className="w-1 h-1 rounded-full bg-line-strong" />
              <span>
                Withdrawn{" "}
                <strong className="text-ink-700 tabular-nums">
                  {ghs(summary.withdrawnTotal)}
                </strong>
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setWithdrawOpen(true)}
            disabled={!canWithdraw}
            className={`inline-flex items-center gap-2 h-10 px-4 rounded-md text-[12.5px] font-semibold transition shrink-0 ${
              canWithdraw
                ? "bg-ink-900 text-white hover:bg-ink-800"
                : "bg-surface-sunken text-ink-400 cursor-not-allowed"
            }`}
          >
            <Banknote className="w-4 h-4" /> Withdraw
          </button>
        </div>
        <p className="text-[11px] text-ink-400 mt-3 leading-relaxed">
          Minimum withdrawal is{" "}
          <strong className="text-ink-600">
            {ghs(summary.minWithdrawGHS)}
          </strong>
          . Payouts reach your MoMo within 24 hours (T+1).
        </p>
      </div>

      {/* PROGRAM INFO */}
      <div className="rounded-md border border-line-subtle bg-white p-4 mb-5">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-md bg-brand-50 text-brand-600 grid place-items-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[12.5px] font-medium text-ink-900">
              You earn {summary.rates.planRatePct}% of every plan your
              referrals buy
            </p>
            <p className="text-[11.5px] text-ink-500 mt-1 leading-relaxed">
              Every seller who joins with your code earns you{" "}
              <strong className="text-ink-700">
                {summary.rates.planRatePct}%
              </strong>{" "}
              of every plan they purchase for{" "}
              <strong className="text-ink-700">
                {summary.attributionWindowDays} days
              </strong>{" "}
              after signup. Payouts land in your MoMo within 24 hours.
            </p>
          </div>
        </div>
      </div>

      {/* REFEREES */}
      <div className="rounded-md border border-line-subtle bg-white overflow-hidden mb-5">
        <div className="px-4 py-3 border-b border-line-subtle flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Users className="w-3.5 h-3.5 text-ink-400 shrink-0" />
            <h2 className="text-[13px] font-medium text-ink-900 truncate">
              People you referred
            </h2>
            <span className="text-[11px] text-ink-400 tabular-nums">
              ({referees.length})
            </span>
          </div>
          {referees.length > 0 && (
            <Link
              to="/ambassador/dashboard/referees"
              className="text-[11.5px] font-medium text-brand-600 hover:underline shrink-0"
            >
              View all
            </Link>
          )}
        </div>
        {referees.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No referrals yet"
            body="Share your link on TikTok, Instagram, YouTube or WhatsApp. Every signup using your code appears here."
          />
        ) : (
          <DataTable columns={refereesCols} rows={referees.slice(0, 5)} />
        )}
      </div>

      {/* EARNINGS */}
      <div className="rounded-md border border-line-subtle bg-white overflow-hidden">
        <div className="px-4 py-3 border-b border-line-subtle flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Wallet className="w-3.5 h-3.5 text-ink-400 shrink-0" />
            <h2 className="text-[13px] font-medium text-ink-900 truncate">
              Recent earnings
            </h2>
            <span className="text-[11px] text-ink-400 tabular-nums">
              ({earnings.length})
            </span>
          </div>
          {earnings.length > 0 && (
            <Link
              to="/ambassador/dashboard/earnings"
              className="text-[11.5px] font-medium text-brand-600 hover:underline shrink-0"
            >
              View all
            </Link>
          )}
        </div>
        {earnings.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="No earnings yet"
            body="Earnings appear the moment a referred seller buys a plan."
          />
        ) : (
          <DataTable columns={earningsCols} rows={earnings.slice(0, 5)} />
        )}
      </div>

      {/* WITHDRAW MODAL */}
      {withdrawOpen && (
        <WithdrawModal
          balance={summary.balanceGHS}
          minimum={summary.minWithdrawGHS}
          busy={withdrawing}
          onClose={() => setWithdrawOpen(false)}
          onSubmit={doWithdraw}
        />
      )}
    </>
  );
}

/* ================================================================
   KPI
   ================================================================ */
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

/* ================================================================
   WITHDRAW MODAL
   ================================================================ */
function WithdrawModal({ balance, minimum, busy, onClose, onSubmit }) {
  const [amount, setAmount] = useState(Number(balance).toFixed(2));
  const numeric = Number(amount);
  const invalid =
    !Number.isFinite(numeric) ||
    numeric < minimum ||
    numeric > Number(balance);

  return (
    <div
      className="fixed inset-0 bg-ink-900/40 z-50 grid place-items-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Withdraw earnings"
    >
      <div className="w-full max-w-sm rounded-md border border-line-subtle bg-white p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-[14px] font-semibold text-ink-900">
            Withdraw earnings
          </h3>
          <button
            onClick={onClose}
            disabled={busy}
            className="w-7 h-7 grid place-items-center rounded text-ink-400 hover:bg-surface-sunken hover:text-ink-700 disabled:opacity-50"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-md border border-line-subtle bg-surface-base p-3 mb-4">
          <div className="flex items-center justify-between text-[11.5px]">
            <span className="text-ink-500">Available</span>
            <span className="font-semibold text-ink-900 tabular-nums">
              {ghs(Number(balance))}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11.5px] mt-1">
            <span className="text-ink-500">Minimum</span>
            <span className="text-ink-700 tabular-nums">{ghs(minimum)}</span>
          </div>
        </div>

        <label
          htmlFor="withdraw-amount"
          className="block text-[12px] font-medium text-ink-700 mb-1"
        >
          Amount to withdraw
        </label>
        <input
          id="withdraw-amount"
          type="number"
          min={minimum}
          max={balance}
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="w-full h-10 px-3 rounded-md border border-line-strong bg-white text-[13px] tabular-nums outline-none focus:border-ink-900 focus:ring-1 focus:ring-ink-900/10"
        />
        {invalid && (
          <p className="text-[11px] text-red-700 mt-1.5">
            Enter an amount between {ghs(minimum)} and {ghs(Number(balance))}.
          </p>
        )}

        <p className="mt-3 text-[11px] text-ink-500 leading-relaxed">
          Payouts are scheduled and reach your MoMo within 24 hours (T+1).
        </p>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="flex-1 h-9 rounded-md border border-line-strong bg-white text-[12.5px] font-medium text-ink-700 hover:bg-surface-sunken disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => !invalid && onSubmit(Number(numeric.toFixed(2)))}
            disabled={busy || invalid}
            className="flex-[2] h-9 rounded-md bg-ink-900 text-white text-[12.5px] font-semibold hover:bg-ink-800 disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
          >
            {busy ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Scheduling…
              </>
            ) : (
              <>
                Withdraw <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
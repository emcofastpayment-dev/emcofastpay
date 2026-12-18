// src/pages/ambassador/AmbassadorReferees.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Users,
  Crown,
  Loader2,
  AlertCircle,
  RefreshCw,
  Copy,
  Check,
  Link2,
  Package,
  Search,
} from "lucide-react";
import Badge from "../../components/ui/Badge";
import EmptyState from "../../components/ui/EmptyState";
import DataTable from "../../components/ui/DataTable";
import {
  getAmbassadorSummary,
  listAmbassadorReferees,
} from "../../lib/store";
import { ghs, relativeTime } from "../../lib/format";

export default function AmbassadorReferees() {
  const [summary, setSummary] = useState(null);
  const [referees, setReferees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [copiedId, setCopiedId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [s, rows] = await Promise.all([
        getAmbassadorSummary(),
        listAmbassadorReferees(),
      ]);
      setSummary(s);
      setReferees(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setError(err.message || "Could not load your referees.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return referees;
    return referees.filter((r) => {
      const hay = [
        r.refereeName,
        r.refereeEmail,
        r.signupPlanName,
        r.signupPlanId,
        r.signupCode,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [referees, query]);

  async function copyLink(link, id) {
    try {
      await navigator.clipboard.writeText(link);
      setCopiedId(id);
      setTimeout(() => setCopiedId(""), 1800);
    } catch {
      /* silent */
    }
  }

  const columns = useMemo(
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
        key: "signupLink",
        label: "Link used",
        render: (r) => {
          const link = r.signupLink || "";
          if (!link) {
            return <span className="text-[11px] text-ink-400">—</span>;
          }
          const isCopied = copiedId === r.referralId;
          return (
            <button
              type="button"
              onClick={() => copyLink(link, r.referralId)}
              className="inline-flex items-center gap-1 text-[11px] text-ink-600 hover:text-brand-700 max-w-[220px] truncate"
              title={link}
            >
              <Link2 className="w-3 h-3 flex-shrink-0" />
              <span className="truncate font-mono">
                {decodeURIComponent(link)}
              </span>
              {isCopied ? (
                <Check className="w-3 h-3 text-emerald-600 flex-shrink-0" />
              ) : (
                <Copy className="w-3 h-3 flex-shrink-0" />
              )}
            </button>
          );
        },
      },
      {
        key: "plan",
        label: "Plan",
        render: (r) => {
          if (!r.signupPlanId || r.signupPlanId === "free") {
            return (
              <Badge tone="neutral">
                <Package className="w-3 h-3 mr-1" /> Free
              </Badge>
            );
          }
          return (
            <Badge tone="brand">
              <Crown className="w-3 h-3 mr-1" />
              {r.signupPlanName || planLabel(r.signupPlanId)}
            </Badge>
          );
        },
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
      {
        key: "status",
        label: "Status",
        align: "right",
        render: (r) =>
          r.status === "revoked" ? (
            <Badge tone="danger">Revoked</Badge>
          ) : (
            <Badge tone="success">Active</Badge>
          ),
      },
    ],
    [copiedId]
  );

  if (loading) {
    return (
      <div className="rounded-md border border-line-subtle bg-white p-16 grid place-items-center">
        <Loader2 className="w-5 h-5 animate-spin text-ink-400" />
        <p className="mt-2 text-[12px] text-ink-500">Loading referees…</p>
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
              Could not load referees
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
            Ambassador · Referees
          </p>
          <h1 className="text-[20px] sm:text-[22px] font-semibold tracking-tight text-ink-900 leading-tight">
            People you referred
          </h1>
          <p className="text-[12.5px] text-ink-500 mt-1">
            Every seller who signed up with your code. Shows the exact link
            they used and the plan they picked.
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
          icon={Users}
          label="Total signups"
          value={String(summary?.totalReferrals ?? referees.length)}
        />
        <Kpi
          icon={Users}
          label="Active"
          value={String(summary?.activeReferrals ?? 0)}
        />
        <Kpi
          icon={Crown}
          label="Paid plans"
          value={String(
            referees.filter(
              (r) => r.signupPlanId && r.signupPlanId !== "free"
            ).length
          )}
        />
        <Kpi
          icon={Crown}
          label="Total earned"
          value={ghs(summary?.earningsTotal || 0)}
          tone="brand"
        />
      </div>

      <div className="rounded-md border border-line-subtle bg-white overflow-hidden">
        <div className="px-4 py-3 border-b border-line-subtle flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Users className="w-3.5 h-3.5 text-ink-400 shrink-0" />
            <h2 className="text-[13px] font-medium text-ink-900 truncate">
              Referred sellers
            </h2>
            <span className="text-[11px] text-ink-400 tabular-nums">
              ({filtered.length}
              {query ? ` of ${referees.length}` : ""})
            </span>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-ink-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, email, plan…"
              className="h-8 w-56 pl-8 pr-2.5 rounded-md border border-line-strong bg-white text-[12px] text-ink-900 placeholder:text-ink-400 outline-none focus:border-ink-900"
            />
          </div>
        </div>

        {referees.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No referrals yet"
            body="Share your link on TikTok, Instagram, YouTube or WhatsApp. Every signup using your code appears here."
          />
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-[12px] text-ink-500">
              No referees match “{query}”.
            </p>
          </div>
        ) : (
          <DataTable columns={columns} rows={filtered} />
        )}
      </div>

      <p className="text-[11px] text-ink-400 leading-relaxed">
        Attribution lasts {summary?.attributionWindowDays || 90} days from
        signup. After that, new activity no longer credits you — but anything
        already earned stays in your balance.{" "}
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
    tone === "brand" ? "text-brand-700" : "text-ink-900";
  const iconCls =
    tone === "brand"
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

function planLabel(planId) {
  const map = {
    free: "Free",
    daily: "Daily",
    weekly: "Weekly",
    monthly: "Monthly Pro",
    yearly: "Yearly Pro",
  };
  return map[String(planId || "").toLowerCase()] || String(planId || "");
}
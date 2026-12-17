// src/pages/admin/AdminReferrals.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Users,
  Search,
  RefreshCw,
  Wallet,
  Gift,
  Ban,
  Eye,
  X,
  AlertCircle,
  Loader2,
  Link2,
  Copy,
  Check,
  Crown,
  Package,
  Clock3,
  ExternalLink,
} from "lucide-react";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Toast from "../../components/ui/Toast";
import DataTable from "../../components/ui/DataTable";
import EmptyState from "../../components/ui/EmptyState";
import {
  adminListReferrals,
  adminGetReferralEarnings,
  adminRevokeReferral,
  adminListReferralRows,
  adminGetReferralDetail,
} from "../../lib/store";
import { ghs, relativeTime } from "../../lib/format";

/* ================================================================
   Main page
   ================================================================ */

export default function AdminReferrals() {
  const [view, setView] = useState("referrers"); // "referrers" | "referees"
  const [rows, setRows] = useState([]);
  const [referralRows, setReferralRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(""); // "" | "active" | "revoked"
  const [toast, setToast] = useState({ msg: "", type: "success" });

  // Referrer drawer state
  const [selected, setSelected] = useState(null); // { referrer, earnings }
  const [detailLoading, setDetailLoading] = useState(false);

  // Referral-row drawer state
  const [selectedReferralId, setSelectedReferralId] = useState(null);
  const [referralDetail, setReferralDetail] = useState(null);
  const [referralDetailLoading, setReferralDetailLoading] = useState(false);

  const [revoking, setRevoking] = useState(false);
  const [copiedId, setCopiedId] = useState("");

  /* ---------------- load ---------------- */

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (view === "referrers") {
        // Server now returns BOTH `referrers` (pre-aggregated with
        // earnings totals + balance) and `items` (raw referral rows).
        const res = await adminListReferrals({ limit: 200 });
        let referrers = Array.isArray(res?.referrers) ? res.referrers : [];
        const needle = search.trim().toLowerCase();
        if (needle) {
          referrers = referrers.filter((r) => {
            const hay = [r.referrerName, r.referrerEmail, r.code]
              .filter(Boolean)
              .join(" ")
              .toLowerCase();
            return hay.includes(needle);
          });
        }
        setRows(referrers);
      } else {
        // IMPORTANT: backend param is `q` (not `search`). Passing
        // `search` here silently does nothing on the backend — that
        // was the bug that made the search box appear dead on the
        // "By referee" tab.
        const params = { limit: 200 };
        if (statusFilter) params.status = statusFilter;
        if (search.trim()) params.q = search.trim();

        const { rows: list } = await adminListReferralRows(params);
        setReferralRows(Array.isArray(list) ? list : []);
      }
    } catch (err) {
      setToast({
        msg: err.message || "Could not load referrals.",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [view, search, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  /* ---------------- drawers ---------------- */

  async function openReferrer(referrerId) {
    setDetailLoading(true);
    setSelected({ referrer: { _id: referrerId }, earnings: [] });
    try {
      const res = await adminGetReferralEarnings(referrerId, { limit: 200 });
      setSelected({
        referrer: res?.referrer || { _id: referrerId },
        earnings: Array.isArray(res?.earnings) ? res.earnings : [],
      });
    } catch (err) {
      setToast({
        msg: err.message || "Could not load earnings.",
        type: "error",
      });
    } finally {
      setDetailLoading(false);
    }
  }

  async function openReferralRow(referralId) {
    setSelectedReferralId(referralId);
    setReferralDetailLoading(true);
    setReferralDetail(null);
    try {
      const res = await adminGetReferralDetail(referralId);
      setReferralDetail(res || null);
    } catch (err) {
      setToast({
        msg: err.message || "Could not load referral.",
        type: "error",
      });
    } finally {
      setReferralDetailLoading(false);
    }
  }

  /* ---------------- revoke ---------------- */

  async function revokeReferral(referralId, label) {
    const reason = window.prompt(
      `Revoke this referral?\n\n${label || ""}\n\nThe referee will no longer credit the referrer. Existing earnings are NOT reversed.\n\nReason (admin-only, appears in the audit log):`
    );
    if (reason === null) return;

    setRevoking(true);
    try {
      await adminRevokeReferral(referralId, reason);
      setToast({ msg: "Referral revoked.", type: "success" });
      await load();

      if (selectedReferralId === referralId) {
        await openReferralRow(referralId);
      }
      if (selected?.referrer?._id) {
        await openReferrer(selected.referrer._id);
      }
    } catch (err) {
      setToast({ msg: err.message || "Could not revoke.", type: "error" });
    } finally {
      setRevoking(false);
    }
  }

  /* ---------------- clipboard ---------------- */

  async function copyLink(link, id) {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedId(id);
      setTimeout(() => setCopiedId(""), 1800);
    } catch {
      setToast({ msg: "Copy failed — select manually.", type: "error" });
    }
  }

  /* ---------------- referrer table columns ---------------- */

  const referrerCols = useMemo(
    () => [
      {
        key: "referrer",
        label: "Referrer",
        render: (r) => (
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink-900 truncate">
              {r.referrerName || "—"}
            </p>
            <p className="text-[11px] text-ink-500 truncate">
              {r.referrerEmail || ""}
            </p>
            <p className="text-[10px] text-ink-400 font-mono mt-0.5">
              {r.code || "—"}
            </p>
          </div>
        ),
      },
      {
        key: "signups",
        label: "Signups",
        align: "right",
        render: (r) => (
          <div>
            <p className="text-sm font-semibold text-ink-900">
              {r.totalReferrals || 0}
            </p>
            <p className="text-[10px] text-ink-500">
              {r.activeReferrals || 0} active
            </p>
          </div>
        ),
      },
      {
        key: "earned",
        label: "Total earned",
        align: "right",
        render: (r) => (
          <span className="font-semibold text-emerald-700">
            {ghs(r.earningsTotal || 0)}
          </span>
        ),
      },
      {
        key: "scheduled",
        label: "Scheduled",
        align: "right",
        render: (r) => (
          <span className="text-xs text-sky-700">
            {ghs(r.scheduledTotal || 0)}
          </span>
        ),
      },
      {
        key: "balance",
        label: "Balance",
        align: "right",
        render: (r) => (
          <span className="font-semibold text-ink-900">
            {ghs(r.balanceGHS || 0)}
          </span>
        ),
      },
      {
        key: "actions",
        label: "",
        align: "right",
        render: (r) => (
          <button
            type="button"
            onClick={() => openReferrer(r._id)}
            className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-line-strong text-[11px] font-medium text-ink-700 hover:bg-surface-sunken"
          >
            <Eye className="w-3.5 h-3.5" />
            View
          </button>
        ),
      },
    ],
    []
  );

  /* ---------------- referee table columns ---------------- */

  const refereeCols = useMemo(
    () => [
      {
        key: "referee",
        label: "Referee",
        render: (r) => (
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink-900 truncate">
              {r.refereeName || "—"}
            </p>
            <p className="text-[11px] text-ink-500 truncate">
              {r.refereeEmail || ""}
            </p>
          </div>
        ),
      },
      {
        key: "referrer",
        label: "Referrer",
        render: (r) => (
          <div className="min-w-0">
            <p className="text-sm text-ink-900 truncate">
              {r.referrerName || "—"}
            </p>
            <p className="text-[10px] text-ink-400 font-mono truncate">
              {r.code || "—"}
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
          const copied = copiedId === r.referralId;
          return (
            <button
              type="button"
              onClick={() => copyLink(link, r.referralId)}
              className="inline-flex items-center gap-1 text-[11px] text-ink-600 hover:text-brand-700 max-w-[200px] truncate"
              title={link}
            >
              <Link2 className="w-3 h-3 flex-shrink-0" />
              <span className="truncate font-mono">{link}</span>
              {copied ? (
                <Check className="w-3 h-3 text-emerald-600 flex-shrink-0" />
              ) : (
                <Copy className="w-3 h-3 flex-shrink-0" />
              )}
            </button>
          );
        },
      },
      {
        key: "signupPlan",
        label: "Plan bought",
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
        key: "signedUpAt",
        label: "Joined",
        render: (r) => (
          <span className="text-xs text-ink-500">
            {relativeTime(r.signedUpAt)}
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
      {
        key: "actions",
        label: "",
        align: "right",
        render: (r) => (
          <div className="flex items-center justify-end gap-1">
            <button
              type="button"
              onClick={() => openReferralRow(r.referralId)}
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-line-strong text-[11px] font-medium text-ink-700 hover:bg-surface-sunken"
            >
              <Eye className="w-3.5 h-3.5" />
              View
            </button>
            {r.status !== "revoked" && (
              <button
                type="button"
                disabled={revoking}
                onClick={() =>
                  revokeReferral(
                    r.referralId,
                    `${r.refereeName || r.refereeEmail} → ${r.referrerName || r.referrerEmail}`
                  )
                }
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-rose-200 text-[11px] font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
              >
                <Ban className="w-3.5 h-3.5" />
                Revoke
              </button>
            )}
          </div>
        ),
      },
    ],
    [copiedId, revoking]
  );

  /* ---------------- render ---------------- */

  return (
    <div className="space-y-5">
      <Toast
        message={toast.msg}
        type={toast.type}
        onClose={() => setToast({ msg: "" })}
      />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-semibold">Referrals</h1>
          <p className="text-sm text-ink-500 mt-0.5">
            Full transparency into which links drove which signups, and
            which plan each referee bought.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, code, link…"
              className="h-9 w-64 pl-8 pr-3 rounded-lg border border-line-strong bg-white text-sm focus:outline-none focus:border-brand-500"
            />
          </div>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-line-strong text-xs font-medium hover:bg-surface-sunken"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
        </div>
      </div>

      {/* View tabs + status filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-line-strong overflow-hidden">
          <button
            type="button"
            onClick={() => setView("referrers")}
            className={`px-3 h-9 text-xs font-medium ${
              view === "referrers"
                ? "bg-brand-600 text-white"
                : "bg-white text-ink-700 hover:bg-surface-sunken"
            }`}
          >
            By referrer
          </button>
          <button
            type="button"
            onClick={() => setView("referees")}
            className={`px-3 h-9 text-xs font-medium border-l border-line-strong ${
              view === "referees"
                ? "bg-brand-600 text-white"
                : "bg-white text-ink-700 hover:bg-surface-sunken"
            }`}
          >
            By referee
          </button>
        </div>

        {view === "referees" && (
          <div className="flex items-center gap-2 text-xs">
            <label className="text-ink-500">Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 px-2 rounded-lg border border-line-strong bg-white text-xs"
            >
              <option value="">All</option>
              <option value="active">Active</option>
              <option value="revoked">Revoked</option>
            </select>
          </div>
        )}
      </div>

      <Card>
        {loading ? (
          <div className="p-16 text-center">
            <Loader2 className="w-6 h-6 animate-spin text-brand-600 mx-auto" />
            <p className="mt-3 text-sm text-ink-500">Loading referrals…</p>
          </div>
        ) : view === "referrers" ? (
          rows.length === 0 ? (
            <EmptyState
              icon={Gift}
              title="No referral activity yet"
              body="When sellers start sharing their codes and getting signups, they'll appear here."
            />
          ) : (
            <DataTable columns={referrerCols} rows={rows} />
          )
        ) : referralRows.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No referee rows"
            body="Each row here is one signup via a referral link. Nothing matches the current filter."
          />
        ) : (
          <DataTable columns={refereeCols} rows={referralRows} />
        )}
      </Card>

      {/* Drawer: referrer detail */}
      {selected && (
        <ReferrerDetailModal
          loading={detailLoading}
          referrer={selected.referrer}
          earnings={selected.earnings}
          onClose={() => setSelected(null)}
        />
      )}

      {/* Drawer: single referral row detail */}
      {selectedReferralId && (
        <ReferralDetailModal
          loading={referralDetailLoading}
          detail={referralDetail}
          revoking={revoking}
          onClose={() => {
            setSelectedReferralId(null);
            setReferralDetail(null);
          }}
          onRevoke={() =>
            referralDetail &&
            revokeReferral(
              referralDetail.referralId,
              `${referralDetail.referee?.name} → ${referralDetail.referrer?.name}`
            )
          }
          onCopyLink={(link) => copyLink(link, "detail")}
          copied={copiedId === "detail"}
        />
      )}
    </div>
  );
}

/* ================================================================
   Helpers
   ================================================================ */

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

/* ================================================================
   Referrer detail modal (aggregated view)
   ================================================================ */

function ReferrerDetailModal({ loading, referrer, earnings, onClose }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const totals = useMemo(() => {
    let earned = 0;
    let pending = 0;
    let scheduled = 0;
    let withdrawn = 0;
    let reversed = 0;
    for (const e of earnings) {
      const amt = Number(e.amountGHS || 0);
      if (e.status === "reversed") reversed += amt;
      else if (e.status === "withdrawn") withdrawn += amt;
      else if (e.status === "scheduled") scheduled += amt;
      else pending += amt;
      if (e.status !== "reversed") earned += amt;
    }
    return { earned, pending, scheduled, withdrawn, reversed };
  }, [earnings]);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center p-3 sm:p-6 bg-ink-900/60 backdrop-blur-sm"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white shadow-modal"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between p-4 border-b border-line-subtle bg-white/95 backdrop-blur">
          <div className="min-w-0">
            <p className="text-xs text-ink-500">Referrer</p>
            <p className="text-sm font-semibold text-ink-900 truncate">
              {referrer?.referrerName ||
                referrer?.name ||
                referrer?.fullName ||
                referrer?.businessName ||
                "—"}
            </p>
            <p className="text-[11px] text-ink-500 truncate">
              {referrer?.referrerEmail ||
                referrer?.email ||
                ""}
            </p>
            {(referrer?.code || referrer?.referralCode) && (
              <p className="text-[10px] text-ink-400 font-mono mt-0.5">
                Code: {referrer.code || referrer.referralCode}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg grid place-items-center hover:bg-surface-sunken"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Totals strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 p-4 border-b border-line-subtle bg-surface-sunken">
          <TotalPill label="Earned" value={totals.earned} tone="emerald" />
          <TotalPill label="Pending" value={totals.pending} tone="amber" />
          <TotalPill label="Scheduled" value={totals.scheduled} tone="sky" />
          <TotalPill label="Withdrawn" value={totals.withdrawn} tone="emerald" />
          <TotalPill label="Reversed" value={totals.reversed} tone="rose" />
        </div>

        {loading ? (
          <div className="p-10 text-center">
            <Loader2 className="w-6 h-6 animate-spin text-brand-600 mx-auto" />
            <p className="mt-2 text-sm text-ink-500">Loading earnings…</p>
          </div>
        ) : earnings.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="No earnings yet"
            body="This referrer hasn't earned any commission yet."
          />
        ) : (
          <div className="p-5">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="text-left text-ink-500 border-b border-line-subtle">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Date</th>
                    <th className="py-2 pr-3 font-medium">Referee</th>
                    <th className="py-2 pr-3 font-medium">Source</th>
                    <th className="py-2 pr-3 font-medium text-right">
                      Commission
                    </th>
                    <th className="py-2 pr-3 font-medium text-right">Rate</th>
                    <th className="py-2 pr-3 font-medium text-right">Earned</th>
                    <th className="py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle">
                  {earnings.map((e) => (
                    <tr key={e._id} className="align-top">
                      <td className="py-2 pr-3 text-ink-700 whitespace-nowrap">
                        {relativeTime(e.createdAt)}
                      </td>
                      <td className="py-2 pr-3 text-ink-700">
                        <p className="truncate max-w-[140px]">
                          {e.refereeName || "—"}
                        </p>
                        <p className="text-[10px] text-ink-400 truncate max-w-[140px]">
                          {e.refereeEmail || ""}
                        </p>
                      </td>
                      <td className="py-2 pr-3">
                        <Badge
                          tone={e.sourceType === "plan" ? "info" : "success"}
                        >
                          {e.sourceType}
                        </Badge>
                      </td>
                      <td className="py-2 pr-3 text-right text-ink-700">
                        {ghs(e.commissionGHS)}
                      </td>
                      <td className="py-2 pr-3 text-right text-ink-500">
                        {e.ratePct}%
                      </td>
                      <td className="py-2 pr-3 text-right font-semibold text-emerald-700">
                        {ghs(e.amountGHS)}
                      </td>
                      <td className="py-2">
                        {e.status === "reversed" ? (
                          <Badge tone="danger">
                            <AlertCircle className="w-3 h-3 mr-1" />
                            Reversed
                          </Badge>
                        ) : e.status === "withdrawn" ? (
                          <Badge tone="success">Withdrawn</Badge>
                        ) : e.status === "scheduled" ? (
                          <Badge tone="info">
                            <Clock3 className="w-3 h-3 mr-1" />
                            Scheduled (T+1)
                          </Badge>
                        ) : (
                          <Badge tone="warning">Pending</Badge>
                        )}
                        {e.scheduledForAt && e.status === "scheduled" && (
                          <p className="text-[10px] text-ink-400 mt-1">
                            Pays {relativeTime(e.scheduledForAt)}
                          </p>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2">
              <p className="text-[11px] text-ink-500">
                {earnings.length} earning{earnings.length === 1 ? "" : "s"}
              </p>
              <Button variant="secondary" onClick={onClose}>
                Close
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ================================================================
   Referral row detail modal (single referral transparency view)
   ================================================================ */

function ReferralDetailModal({
  loading,
  detail,
  revoking,
  onClose,
  onRevoke,
  onCopyLink,
  copied,
}) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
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
        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white shadow-modal"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between p-4 border-b border-line-subtle bg-white/95 backdrop-blur">
          <div className="min-w-0">
            <p className="text-xs text-ink-500">Referral</p>
            <p className="text-sm font-semibold text-ink-900 truncate">
              {detail?.referee?.name || "—"}{" "}
              <span className="text-ink-400 font-normal">via</span>{" "}
              {detail?.referrer?.name || "—"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg grid place-items-center hover:bg-surface-sunken"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div className="p-10 text-center">
            <Loader2 className="w-6 h-6 animate-spin text-brand-600 mx-auto" />
            <p className="mt-2 text-sm text-ink-500">Loading referral…</p>
          </div>
        ) : !detail ? (
          <EmptyState
            icon={AlertCircle}
            title="Referral not found"
            body="It may have been deleted, or the server couldn't load it."
          />
        ) : (
          <div className="p-5 space-y-5">
            {/* Status + dates */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <StatCell
                label="Status"
                value={detail.status === "revoked" ? "Revoked" : "Active"}
                tone={detail.status === "revoked" ? "rose" : "emerald"}
              />
              <StatCell
                label="Signed up"
                value={
                  detail.signedUpAt ? shortDate(detail.signedUpAt) : "—"
                }
              />
              <StatCell
                label="Attribution ends"
                value={
                  detail.attributionExpiresAt
                    ? shortDate(detail.attributionExpiresAt)
                    : "—"
                }
              />
              <StatCell
                label="Total earned"
                value={ghs(detail.totals?.earnedGHS || 0)}
                tone="emerald"
              />
            </div>

            {/* Referrer + referee identity */}
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-line-subtle p-3">
                <p className="text-[10px] uppercase tracking-wide text-ink-500 font-semibold mb-1">
                  Referrer
                </p>
                <p className="text-sm font-semibold text-ink-900 truncate">
                  {detail.referrer?.name || "—"}
                </p>
                <p className="text-[11px] text-ink-500 truncate">
                  {detail.referrer?.email || ""}
                </p>
                <p className="text-[10px] text-ink-400 font-mono mt-1">
                  Code: {detail.referrer?.referralCode || "—"}
                </p>
              </div>
              <div className="rounded-xl border border-line-subtle p-3">
                <p className="text-[10px] uppercase tracking-wide text-ink-500 font-semibold mb-1">
                  Referee
                </p>
                <p className="text-sm font-semibold text-ink-900 truncate">
                  {detail.referee?.name || "—"}
                </p>
                <p className="text-[11px] text-ink-500 truncate">
                  {detail.referee?.email || ""}
                </p>
                <p className="text-[10px] text-ink-400 mt-1">
                  Plan now:{" "}
                  <strong>
                    {planLabel(detail.referee?.plan) ||
                      detail.referee?.plan ||
                      "—"}
                  </strong>
                </p>
              </div>
            </div>

            {/* Link + plan */}
            <div className="rounded-xl border border-line-subtle p-3 space-y-2">
              <div>
                <p className="text-[10px] uppercase tracking-wide text-ink-500 font-semibold mb-1">
                  Link used
                </p>
                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    value={detail.signupLink || ""}
                    onFocus={(e) => e.target.select()}
                    className="flex-1 min-w-0 h-9 px-2.5 rounded-lg border border-line-strong bg-surface-base text-[11px] font-mono text-ink-700"
                  />
                  <button
                    type="button"
                    onClick={() => onCopyLink(detail.signupLink)}
                    className="inline-flex items-center gap-1 h-9 px-3 rounded-lg border border-line-strong text-xs font-medium hover:bg-surface-sunken"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copied ? "Copied" : "Copy"}
                  </button>
                  {detail.signupLink && (
                    <a
                      href={detail.signupLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 h-9 px-2.5 rounded-lg border border-line-strong text-xs text-ink-700 hover:bg-surface-sunken"
                      title="Open link"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>

              <div>
                <p className="text-[10px] uppercase tracking-wide text-ink-500 font-semibold mb-1">
                  Plan subscribed
                </p>
                {!detail.signupPlanId || detail.signupPlanId === "free" ? (
                  <Badge tone="neutral">
                    <Package className="w-3 h-3 mr-1" /> Free
                  </Badge>
                ) : (
                  <Badge tone="brand">
                    <Crown className="w-3 h-3 mr-1" />
                    {detail.signupPlanName ||
                      planLabel(detail.signupPlanId)}
                  </Badge>
                )}
              </div>
            </div>

            {/* Earnings */}
            <div>
              <p className="text-xs font-semibold text-ink-900 mb-2">
                Earnings from this referral
              </p>
              {detail.earnings.length === 0 ? (
                <p className="text-xs text-ink-500">
                  No earnings recorded yet.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-line-subtle">
                  <table className="w-full text-xs">
                    <thead className="text-left text-ink-500 bg-surface-sunken">
                      <tr>
                        <th className="py-2 px-3 font-medium">Date</th>
                        <th className="py-2 px-3 font-medium">Source</th>
                        <th className="py-2 px-3 font-medium text-right">
                          Commission
                        </th>
                        <th className="py-2 px-3 font-medium text-right">
                          Rate
                        </th>
                        <th className="py-2 px-3 font-medium text-right">
                          Earned
                        </th>
                        <th className="py-2 px-3 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-subtle">
                      {detail.earnings.map((e) => (
                        <tr key={e._id} className="align-top">
                          <td className="py-2 px-3 text-ink-700 whitespace-nowrap">
                            {relativeTime(e.createdAt)}
                          </td>
                          <td className="py-2 px-3">
                            <Badge
                              tone={
                                e.sourceType === "plan" ? "info" : "success"
                              }
                            >
                              {e.sourceType}
                            </Badge>
                          </td>
                          <td className="py-2 px-3 text-right text-ink-700">
                            {ghs(e.commissionGHS)}
                          </td>
                          <td className="py-2 px-3 text-right text-ink-500">
                            {e.ratePct}%
                          </td>
                          <td className="py-2 px-3 text-right font-semibold text-emerald-700">
                            {ghs(e.amountGHS)}
                          </td>
                          <td className="py-2 px-3">
                            {e.status === "reversed" ? (
                              <Badge tone="danger">
                                <AlertCircle className="w-3 h-3 mr-1" />
                                Reversed
                              </Badge>
                            ) : e.status === "withdrawn" ? (
                              <Badge tone="success">Withdrawn</Badge>
                            ) : e.status === "scheduled" ? (
                              <Badge tone="info">
                                <Clock3 className="w-3 h-3 mr-1" />
                                Scheduled
                              </Badge>
                            ) : (
                              <Badge tone="warning">Pending</Badge>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-line-subtle">
              <p className="text-[11px] text-ink-500">
                Revoking stops future earnings. Existing earnings are not
                reversed automatically.
              </p>
              <div className="flex items-center gap-2">
                <Button variant="secondary" onClick={onClose}>
                  Close
                </Button>
                {detail.status !== "revoked" && (
                  <button
                    type="button"
                    disabled={revoking}
                    onClick={onRevoke}
                    className="inline-flex items-center gap-1 h-9 px-3 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-50"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    {revoking ? "Revoking…" : "Revoke referral"}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ================================================================
   Tiny cells / helpers
   ================================================================ */

function TotalPill({ label, value, tone }) {
  const toneCls =
    tone === "emerald"
      ? "text-emerald-700"
      : tone === "amber"
      ? "text-amber-700"
      : tone === "sky"
      ? "text-sky-700"
      : tone === "rose"
      ? "text-rose-700"
      : "text-ink-700";
  return (
    <div className="rounded-lg bg-white border border-line-subtle p-2">
      <p className="text-[10px] uppercase tracking-wide text-ink-500">
        {label}
      </p>
      <p className={`text-sm font-semibold ${toneCls}`}>{ghs(value)}</p>
    </div>
  );
}

function StatCell({ label, value, tone }) {
  const toneCls =
    tone === "emerald"
      ? "text-emerald-700"
      : tone === "rose"
      ? "text-rose-700"
      : "text-ink-900";
  return (
    <div className="rounded-lg border border-line-subtle p-2">
      <p className="text-[10px] uppercase tracking-wide text-ink-500">
        {label}
      </p>
      <p className={`text-sm font-semibold ${toneCls}`}>{value}</p>
    </div>
  );
}

function shortDate(ts) {
  if (!ts) return "—";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GH", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
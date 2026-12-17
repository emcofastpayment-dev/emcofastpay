// frontend/src/pages/admin/StoreApprovals.jsx
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  ExternalLink,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import {
  adminListStores,
  adminApproveStore,
  adminRejectStore,
} from "../../lib/store";

const TABS = [
  { id: "pending", label: "Pending" },
  { id: "approved", label: "Approved" },
  { id: "rejected", label: "Rejected" },
  { id: "all", label: "All" },
];

function badgeForStatus(status) {
  if (status === "approved")
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
        <CheckCircle2 className="w-3 h-3" /> Approved
      </span>
    );
  if (status === "rejected")
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
        <XCircle className="w-3 h-3" /> Rejected
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
      <Clock className="w-3 h-3" /> Pending
    </span>
  );
}

export default function StoreApprovals() {
  const [tab, setTab] = useState("pending");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const res = await adminListStores({ status: tab, q, limit: 200 });
      setRows(res.stores);
      setTotal(res.total);
    } catch (e) {
      setError(e.message || "Could not load stores");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  async function onSearch(e) {
    e.preventDefault();
    load();
  }

  async function handleApprove(store) {
    if (!store?._id) return;
    setBusyId(store._id);
    setError("");
    try {
      await adminApproveStore(store._id);
      await load();
    } catch (e) {
      setError(e.message || "Approval failed");
    } finally {
      setBusyId(null);
    }
  }

  function openReject(store) {
    setRejectTarget(store);
    setRejectReason("");
    setRejectError("");
  }

  async function submitReject() {
    if (!rejectTarget?._id) return;
    const reason = rejectReason.trim();
    if (reason.length < 10) {
      setRejectError("Please write at least 10 characters.");
      return;
    }
    setBusyId(rejectTarget._id);
    setError("");
    setRejectError("");
    try {
      await adminRejectStore(rejectTarget._id, reason);
      setRejectTarget(null);
      await load();
    } catch (e) {
      setRejectError(e.message || "Rejection failed");
    } finally {
      setBusyId(null);
    }
  }

  const emptyCopy = useMemo(() => {
    if (loading) return "Loading stores…";
    if (tab === "pending") return "No stores are waiting for review. Great job!";
    if (tab === "approved") return "No approved stores yet.";
    if (tab === "rejected") return "No rejected stores.";
    return "No stores match this filter.";
  }, [loading, tab]);

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-semibold text-ink-900">
            Store Approvals
          </h1>
          <p className="text-sm text-ink-500 mt-1">
            Review seller submissions before they appear on public pages.
          </p>
        </div>
        <button
          onClick={load}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-line-subtle bg-white text-sm text-ink-700 hover:bg-surface-sunken"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap border-b border-line-subtle pb-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`h-8 px-3 rounded-full text-xs font-medium transition ${
              tab === t.id
                ? "bg-ink-900 text-white"
                : "bg-white border border-line-subtle text-ink-700 hover:bg-surface-sunken"
            }`}
          >
            {t.label}
          </button>
        ))}
        <form onSubmit={onSearch} className="ml-auto flex items-center gap-1.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-ink-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search name or slug"
              className="h-8 pl-8 pr-2 w-48 sm:w-64 rounded-lg border border-line-subtle bg-white text-xs focus:outline-none focus:ring-2 focus:ring-brand-200"
            />
          </div>
          <button
            type="submit"
            className="h-8 px-3 rounded-lg bg-ink-900 text-white text-xs"
          >
            Search
          </button>
        </form>
      </div>

      {error && (
        <div className="text-sm rounded-lg border border-rose-200 bg-rose-50 text-rose-700 px-3 py-2 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="text-xs text-ink-500">
        {total} {total === 1 ? "store" : "stores"} in this view
      </div>

      {rows.length === 0 ? (
        <div className="text-sm text-ink-500 bg-white border border-line-subtle rounded-xl p-6 text-center">
          {emptyCopy}
        </div>
      ) : (
        <div className="space-y-2">
          {rows.map((s) => {
            const seller = s.sellerId || {};
            const sellerLabel =
              typeof seller === "object"
                ? seller.fullName || seller.email || "Unknown seller"
                : "Unknown seller";
            return (
              <div
                key={s._id}
                className="bg-white border border-line-subtle rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-lg bg-surface-sunken overflow-hidden flex-shrink-0">
                    {s.avatarUrl ? (
                      <img src={s.avatarUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full grid place-items-center text-ink-400 text-xs font-semibold">
                        {String(s.shopName || "?").slice(0, 1)}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm text-ink-900 truncate">
                        {s.shopName}
                      </span>
                      {badgeForStatus(s.status)}
                    </div>
                    <div className="text-[11px] text-ink-500 truncate">
                      {sellerLabel} · {s.slug}
                    </div>
                    {s.status === "rejected" && s.rejectionReason && (
                      <div className="text-[11px] text-rose-700 mt-1 line-clamp-2">
                        Reason: {s.rejectionReason}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap sm:flex-shrink-0">
                  <Link
                    to={`/admin/stores/${s.slug}/preview`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-line-subtle text-xs text-ink-700 hover:bg-surface-sunken"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> View
                  </Link>
                  {s.status !== "approved" && (
                    <button
                      onClick={() => handleApprove(s)}
                      disabled={busyId === s._id}
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-emerald-600 text-white text-xs hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {busyId === s._id ? "Approving…" : "Approve"}
                    </button>
                  )}
                  {s.status !== "rejected" && (
                    <button
                      onClick={() => openReject(s)}
                      disabled={busyId === s._id}
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-rose-600 text-white text-xs hover:bg-rose-700 disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 grid place-items-center p-3"
          onClick={() => setRejectTarget(null)}
        >
          <div
            className="bg-white w-full max-w-md rounded-xl p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display font-semibold text-ink-900 text-base">
              Reject "{rejectTarget.shopName}"
            </h3>
            <p className="text-xs text-ink-500 mt-1">
              Give a clear reason so the seller knows what to fix.
            </p>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              rows={4}
              className="mt-3 w-full rounded-lg border border-line-subtle text-sm p-2 focus:outline-none focus:ring-2 focus:ring-brand-200"
              placeholder="e.g. Product images are missing prices and the WhatsApp number looks invalid."
            />
            {rejectError && (
              <div className="text-xs text-rose-700 mt-1">{rejectError}</div>
            )}
            <div className="flex items-center justify-end gap-2 mt-3">
              <button
                onClick={() => setRejectTarget(null)}
                className="h-9 px-3 rounded-lg border border-line-subtle text-sm text-ink-700 hover:bg-surface-sunken"
              >
                Cancel
              </button>
              <button
                onClick={submitReject}
                disabled={busyId === rejectTarget._id}
                className="h-9 px-3 rounded-lg bg-rose-600 text-white text-sm hover:bg-rose-700 disabled:opacity-50"
              >
                {busyId === rejectTarget._id ? "Rejecting…" : "Reject"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
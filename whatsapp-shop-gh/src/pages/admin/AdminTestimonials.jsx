// src/pages/admin/AdminTestimonials.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  MessageSquareQuote,
  Loader2,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  Clock3,
  XCircle,
  Search,
  Check,
  X,
  RotateCcw,
  Star,
  Store,
  User as UserIcon,
  BadgeCheck,
  Crown,
} from "lucide-react";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Toast from "../../components/ui/Toast";
import EmptyState from "../../components/ui/EmptyState";
import Modal from "../../components/ui/Modal";
import {
  adminListTestimonials,
  adminApproveTestimonial,
  adminRejectTestimonial,
  adminResetTestimonial,
  adminSetTestimonialFeaturedOrder,
} from "../../lib/store";
import { relativeTime } from "../../lib/format";

const TABS = [
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
  { key: "", label: "All" },
];

export default function AdminTestimonials() {
  const [tab, setTab] = useState("pending");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const [rows, setRows] = useState([]);
  const [counts, setCounts] = useState({ pending: 0, approved: 0, rejected: 0 });
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState({ msg: "", type: "success" });

  const [busyId, setBusyId] = useState("");
  const [rejectModal, setRejectModal] = useState(null); // { id, name, quote }
  const [rejectReason, setRejectReason] = useState("");
  const [rejecting, setRejecting] = useState(false);

  const load = useCallback(
    async (nextTab = tab, nextQuery = query, nextPage = page) => {
      setLoading(true);
      setError("");
      try {
        const res = await adminListTestimonials({
          status: nextTab || undefined,
          q: nextQuery.trim() || undefined,
          page: nextPage,
          limit: 50,
        });
        setRows(res.testimonials || []);
        setCounts(
          res.counts || { pending: 0, approved: 0, rejected: 0 }
        );
        setTotal(res.total || 0);
      } catch (err) {
        setError(err?.message || "Could not load testimonials.");
      } finally {
        setLoading(false);
      }
    },
    [tab, query, page]
  );

  useEffect(() => {
    load(tab, query, page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, page]);

  function changeTab(next) {
    setTab(next);
    setPage(1);
  }

  function submitSearch(e) {
    e.preventDefault();
    setPage(1);
    load(tab, query, 1);
  }

  async function handleApprove(row) {
    setBusyId(row._id);
    try {
      await adminApproveTestimonial(row._id, {});
      setToast({ msg: "Approved — live on homepage.", type: "success" });
      await load();
    } catch (err) {
      setToast({ msg: err?.message || "Could not approve.", type: "error" });
    } finally {
      setBusyId("");
    }
  }

  function openReject(row) {
    setRejectModal(row);
    setRejectReason("");
  }

  async function submitReject() {
    if (!rejectModal) return;
    const reason = rejectReason.trim();
    if (reason.length < 5) {
      setToast({
        msg: "Please give a reason (at least 5 characters).",
        type: "error",
      });
      return;
    }
    setRejecting(true);
    try {
      await adminRejectTestimonial(rejectModal._id, reason);
      setRejectModal(null);
      setToast({ msg: "Rejected — author will see your note.", type: "success" });
      await load();
    } catch (err) {
      setToast({ msg: err?.message || "Could not reject.", type: "error" });
    } finally {
      setRejecting(false);
    }
  }

  async function handleReset(row) {
    setBusyId(row._id);
    try {
      await adminResetTestimonial(row._id);
      setToast({ msg: "Moved back to review.", type: "success" });
      await load();
    } catch (err) {
      setToast({ msg: err?.message || "Could not reset.", type: "error" });
    } finally {
      setBusyId("");
    }
  }

  async function handleFeaturedOrder(row, value) {
    setBusyId(row._id);
    try {
      await adminSetTestimonialFeaturedOrder(row._id, Number(value) || 0);
      setToast({ msg: "Featured order updated.", type: "success" });
      await load();
    } catch (err) {
      setToast({
        msg: err?.message || "Could not update featured order.",
        type: "error",
      });
    } finally {
      setBusyId("");
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / 50));

  const tabCount = useMemo(
    () =>
      tab === "pending"
        ? counts.pending
        : tab === "approved"
        ? counts.approved
        : tab === "rejected"
        ? counts.rejected
        : counts.pending + counts.approved + counts.rejected,
    [tab, counts]
  );

  return (
    <div className="space-y-4">
      <Toast
        message={toast.msg}
        type={toast.type}
        onClose={() => setToast({ msg: "" })}
      />

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-display font-semibold text-ink-900">
            Testimonials
          </h1>
          <p className="text-xs sm:text-sm text-ink-500 mt-0.5 max-w-lg leading-relaxed">
            Review and approve seller + ambassador testimonials. Approved ones
            show on the homepage.
          </p>
        </div>
        <button
          type="button"
          onClick={() => load()}
          className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-line-strong bg-white text-[12px] font-medium text-ink-700 hover:bg-surface-sunken transition"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {/* Counts strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <CountTile
          icon={Clock3}
          label="Pending"
          value={counts.pending}
          tone="amber"
        />
        <CountTile
          icon={CheckCircle2}
          label="Approved"
          value={counts.approved}
          tone="emerald"
        />
        <CountTile
          icon={XCircle}
          label="Rejected"
          value={counts.rejected}
          tone="red"
        />
        <CountTile
          icon={MessageSquareQuote}
          label="Total"
          value={counts.pending + counts.approved + counts.rejected}
          tone="ink"
        />
      </div>

      {/* Tabs + search */}
      <Card className="overflow-hidden">
        <div className="px-3 sm:px-4 border-b border-line-subtle flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-0.5 -mb-px">
            {TABS.map((t) => {
              const active = tab === t.key;
              const count =
                t.key === "pending"
                  ? counts.pending
                  : t.key === "approved"
                  ? counts.approved
                  : t.key === "rejected"
                  ? counts.rejected
                  : counts.pending + counts.approved + counts.rejected;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => changeTab(t.key)}
                  className={`inline-flex items-center gap-1.5 h-10 px-3 text-[12.5px] font-medium border-b-2 transition ${
                    active
                      ? "border-ink-900 text-ink-900"
                      : "border-transparent text-ink-500 hover:text-ink-900"
                  }`}
                >
                  {t.label}
                  {count > 0 && (
                    <span
                      className={`inline-flex items-center h-4 px-1 rounded-full text-[10px] font-semibold ${
                        active
                          ? "bg-ink-900 text-white"
                          : "bg-surface-sunken text-ink-600"
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <form
            onSubmit={submitSearch}
            className="relative py-2"
            role="search"
          >
            <Search className="w-3.5 h-3.5 text-ink-400 absolute left-2.5 top-1/2 -translate-y-1/2 mt-1" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, email, text…"
              className="h-8 w-52 pl-8 pr-2.5 rounded-md border border-line-strong bg-white text-[12px] text-ink-900 placeholder:text-ink-400 outline-none focus:border-ink-900"
            />
          </form>
        </div>

        {/* List */}
        {loading ? (
          <div className="p-16 grid place-items-center">
            <Loader2 className="w-5 h-5 animate-spin text-ink-400" />
            <p className="mt-2 text-[12px] text-ink-500">
              Loading testimonials…
            </p>
          </div>
        ) : error ? (
          <div className="p-6">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-medium text-ink-900">
                  Could not load testimonials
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
        ) : rows.length === 0 ? (
          <EmptyState
            icon={MessageSquareQuote}
            title={
              tab === "pending"
                ? "Nothing waiting for review"
                : tab === "approved"
                ? "No approved testimonials yet"
                : tab === "rejected"
                ? "No rejected testimonials"
                : "No testimonials yet"
            }
            body={
              tab === "pending"
                ? "When a seller or ambassador submits a testimonial, it appears here for review."
                : "Switch tabs to see other submissions."
            }
          />
        ) : (
          <ul className="divide-y divide-line-subtle">
            {rows.map((row) => (
              <li key={row._id} className="p-4">
                <TestimonialRow
                  row={row}
                  busy={busyId === row._id}
                  onApprove={() => handleApprove(row)}
                  onReject={() => openReject(row)}
                  onReset={() => handleReset(row)}
                  onFeaturedOrder={(v) => handleFeaturedOrder(row, v)}
                />
              </li>
            ))}
          </ul>
        )}

        {/* Pagination */}
        {total > 50 && (
          <div className="px-4 py-3 border-t border-line-subtle flex items-center justify-between text-[11.5px] text-ink-500">
            <span>
              Page {page} of {totalPages} · {tabCount} in this tab
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-7 px-2 rounded-md border border-line-strong bg-white text-ink-700 hover:bg-surface-sunken disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="h-7 px-2 rounded-md border border-line-strong bg-white text-ink-700 hover:bg-surface-sunken disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </Card>

      {/* Reject modal */}
      <Modal
        open={!!rejectModal}
        onClose={() => {
          if (!rejecting) {
            setRejectModal(null);
            setRejectReason("");
          }
        }}
        title="Reject this testimonial?"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setRejectModal(null);
                setRejectReason("");
              }}
              disabled={rejecting}
            >
              Cancel
            </Button>
            <Button
              onClick={submitReject}
              disabled={rejecting}
              className="!bg-red-600 hover:!bg-red-700"
            >
              {rejecting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <X className="w-3.5 h-3.5" />
              )}
              Reject
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {rejectModal && (
            <div className="rounded-md border border-line-subtle bg-surface-base p-3 text-[12px] text-ink-700 leading-relaxed">
              <p className="font-medium text-ink-900 mb-1">
                {rejectModal.authorName}
              </p>
              <p className="text-ink-600">{rejectModal.quote}</p>
            </div>
          )}
          <div>
            <label
              htmlFor="reject-reason"
              className="block text-[12px] font-medium text-ink-700 mb-1"
            >
              Reason (shown to the author)
            </label>
            <textarea
              id="reject-reason"
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Example: Could not verify the store name — please confirm this is your store."
              className="w-full rounded-md border border-line-subtle bg-white px-3 py-2 text-[13px] text-ink-900 placeholder:text-ink-400 outline-none focus:border-ink-900 focus:ring-1 focus:ring-ink-900/10 resize-none"
              disabled={rejecting}
            />
            <p className="text-[11px] text-ink-400 mt-1">
              At least 5 characters. The author sees this verbatim on their
              Testimonials page.
            </p>
          </div>
        </div>
      </Modal>
    </div>
  );
}

/* ================================================================
   Sub-components
   ================================================================ */

function TestimonialRow({
  row,
  busy,
  onApprove,
  onReject,
  onReset,
  onFeaturedOrder,
}) {
  const [featured, setFeatured] = useState(String(row.featuredOrder || 0));

  const roleIcon =
    row.authorRole === "ambassador" ? Crown : Store;

  return (
    <div className="flex items-start gap-3">
      <div className="w-9 h-9 rounded-full bg-ink-900 text-white grid place-items-center text-[12px] font-semibold shrink-0">
        {(row.authorName || "U").charAt(0).toUpperCase()}
      </div>

      <div className="min-w-0 flex-1">
        {/* Author + status line */}
        <div className="flex items-center gap-2 flex-wrap">
          <p className="text-[13px] font-medium text-ink-900 truncate">
            {row.authorName}
          </p>
          <span className="inline-flex items-center gap-1 text-[10.5px] text-ink-500">
            {row.authorRole === "ambassador" ? (
              <>
                <Crown className="w-3 h-3" /> Ambassador
              </>
            ) : (
              <>
                <Store className="w-3 h-3" /> Seller
              </>
            )}
          </span>
          {row.authorRole === "seller" && row.storeName && (
            <span className="inline-flex items-center gap-1 text-[10.5px] text-brand-700">
              <BadgeCheck className="w-3 h-3" /> {row.storeName}
            </span>
          )}
          <StatusPill status={row.status} />
          {row.featuredOrder > 0 && (
            <span className="inline-flex items-center gap-1 text-[10.5px] text-amber-700">
              <Star className="w-3 h-3" /> Pinned #{row.featuredOrder}
            </span>
          )}
        </div>

        {/* Quote */}
        <p className="mt-2 text-[12.5px] text-ink-700 leading-relaxed">
          {row.quote}
        </p>

        {/* Meta */}
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-400">
          <span>{row.authorEmail}</span>
          <span className="w-1 h-1 rounded-full bg-line-strong" />
          <span>
            Submitted {relativeTime(row.submittedAt || row.createdAt)}
          </span>
          {row.reviewedAt && (
            <>
              <span className="w-1 h-1 rounded-full bg-line-strong" />
              <span>Reviewed {relativeTime(row.reviewedAt)}</span>
            </>
          )}
          {row.editCount > 0 && (
            <>
              <span className="w-1 h-1 rounded-full bg-line-strong" />
              <span>
                Edited {row.editCount} time{row.editCount === 1 ? "" : "s"}
              </span>
            </>
          )}
        </div>

        {row.status === "rejected" && row.rejectionReason && (
          <div className="mt-2 rounded-md border border-red-200 bg-red-50 p-2 text-[11.5px] text-red-800 leading-relaxed">
            <strong>Reason:</strong> {row.rejectionReason}
          </div>
        )}

        {/* Actions */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {row.status !== "approved" && (
            <button
              type="button"
              onClick={onApprove}
              disabled={busy}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-emerald-600 text-white text-[12px] font-semibold hover:bg-emerald-700 transition disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Check className="w-3.5 h-3.5" />
              )}
              Approve
            </button>
          )}
          {row.status !== "rejected" && (
            <button
              type="button"
              onClick={onReject}
              disabled={busy}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-red-200 text-[12px] font-medium text-red-700 hover:bg-red-50 transition disabled:opacity-50"
            >
              <X className="w-3.5 h-3.5" />
              Reject
            </button>
          )}
          {row.status !== "pending" && (
            <button
              type="button"
              onClick={onReset}
              disabled={busy}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-line-strong bg-white text-[12px] font-medium text-ink-700 hover:bg-surface-sunken transition disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset to review
            </button>
          )}

          {/* Featured order input — only meaningful once approved,
              but allowed at any status so admin can pre-pin. */}
          <div className="inline-flex items-center gap-1 ml-auto">
            <label
              htmlFor={`feat-${row._id}`}
              className="text-[11px] text-ink-500"
            >
              Pin #
            </label>
            <input
              id={`feat-${row._id}`}
              type="number"
              min={0}
              step={1}
              value={featured}
              onChange={(e) => setFeatured(e.target.value)}
              onBlur={() => {
                const next = Number(featured) || 0;
                if (next !== (row.featuredOrder || 0)) {
                  onFeaturedOrder(next);
                }
              }}
              disabled={busy}
              className="h-7 w-14 px-2 rounded-md border border-line-strong bg-white text-[11.5px] text-ink-900 tabular-nums outline-none focus:border-ink-900"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function StatusPill({ status }) {
  if (status === "approved") {
    return (
      <Badge tone="success">
        <CheckCircle2 className="w-3 h-3 mr-0.5" /> Live
      </Badge>
    );
  }
  if (status === "rejected") {
    return (
      <Badge tone="danger">
        <XCircle className="w-3 h-3 mr-0.5" /> Rejected
      </Badge>
    );
  }
  return (
    <Badge tone="warning">
      <Clock3 className="w-3 h-3 mr-0.5" /> Pending
    </Badge>
  );
}

function CountTile({ icon: Icon, label, value, tone = "ink" }) {
  const colorCls =
    tone === "amber"
      ? "bg-amber-50 text-amber-700"
      : tone === "emerald"
      ? "bg-emerald-50 text-emerald-700"
      : tone === "red"
      ? "bg-red-50 text-red-600"
      : "bg-surface-sunken text-ink-600";
  return (
    <div className="rounded-md border border-line-subtle bg-white p-3 flex items-center gap-2">
      <div className={`w-8 h-8 rounded-md grid place-items-center shrink-0 ${colorCls}`}>
        <Icon className="w-4 h-4" />
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-500 leading-tight">
          {label}
        </p>
        <p className="text-[17px] font-display font-semibold text-ink-900 tabular-nums leading-none mt-0.5">
          {value}
        </p>
      </div>
    </div>
  );
}
// src/pages/seller/Testimonials.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  MessageSquareQuote,
  Loader2,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  Clock3,
  XCircle,
  Save,
  Trash2,
  Store,
  Info,
  ArrowRight,
} from "lucide-react";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Toast from "../../components/ui/Toast";
import Modal from "../../components/ui/Modal";
import {
  getMyTestimonial,
  submitTestimonial,
  updateMyTestimonial,
  deleteMyTestimonial,
  listStoresBySeller,
} from "../../lib/store";
import { ghs, relativeTime } from "../../lib/format";

const MIN_QUOTE = 20;
const MAX_QUOTE = 600;

const inputBase =
  "w-full rounded-md border border-line-subtle bg-white px-3 py-2 text-[13px] text-ink-900 placeholder:text-ink-400 outline-none transition focus:border-ink-900 focus:ring-1 focus:ring-ink-900/10 resize-none";

export default function SellerTestimonials() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState({ msg: "", type: "success" });

  const [mine, setMine] = useState(null); // null = hasn't submitted yet
  const [quote, setQuote] = useState("");
  const [storeSlug, setStoreSlug] = useState("");
  const [stores, setStores] = useState([]);

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [t, s] = await Promise.all([
        getMyTestimonial().catch(() => null),
        listStoresBySeller().catch(() => []),
      ]);
      setMine(t || null);
      setStores(Array.isArray(s) ? s : []);
      if (t) {
        setQuote(t.quote || "");
        setStoreSlug(t.storeSlug || "");
      }
    } catch (err) {
      setError(err?.message || "Could not load your testimonial.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const trimmed = quote.trim();
  const tooShort = trimmed.length > 0 && trimmed.length < MIN_QUOTE;
  const tooLong = trimmed.length > MAX_QUOTE;
  const canSubmit = trimmed.length >= MIN_QUOTE && !tooLong;

  const status = mine?.status || null;
  const hasActive = status === "pending" || status === "approved";

  const storePickerEnabled = stores.length > 0;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    try {
      if (mine) {
        const res = await updateMyTestimonial({
          quote: trimmed,
          storeSlug: storeSlug || "",
        });
        setMine(res?.testimonial || mine);
        setToast({
          msg: res?.message || "Updated.",
          type: "success",
        });
      } else {
        const res = await submitTestimonial({
          quote: trimmed,
          storeSlug: storeSlug || "",
        });
        setMine(res?.testimonial || null);
        setToast({
          msg: res?.message || "Submitted. We'll review it within 48 hours.",
          type: "success",
        });
      }
    } catch (err) {
      setToast({
        msg: err?.message || "Could not save. Try again.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleWithdraw() {
    setDeleting(true);
    try {
      await deleteMyTestimonial();
      setMine(null);
      setQuote("");
      setStoreSlug("");
      setConfirmDelete(false);
      setToast({ msg: "Testimonial withdrawn.", type: "success" });
    } catch (err) {
      setToast({
        msg: err?.message || "Could not withdraw. Try again.",
        type: "error",
      });
    } finally {
      setDeleting(false);
    }
  }

  /* ---------------- render gates ---------------- */

  if (loading) {
    return (
      <div className="max-w-3xl">
        <Card className="p-16 grid place-items-center">
          <Loader2 className="w-5 h-5 animate-spin text-ink-400" />
          <p className="mt-2 text-[12px] text-ink-500">
            Loading your testimonial…
          </p>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-3xl">
        <Card className="p-6">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-[13px] font-medium text-ink-900">
                Could not load your testimonial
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
        </Card>
      </div>
    );
  }

  const statusBadge = mine ? <StatusBadge status={status} /> : null;

  return (
    <div className="max-w-3xl space-y-5">
      <Toast
        message={toast.msg}
        type={toast.type}
        onClose={() => setToast({ msg: "" })}
      />

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10.5px] font-medium uppercase tracking-wider text-brand-600 mb-1">
            Seller · Testimonial
          </p>
          <h1 className="text-[22px] sm:text-[24px] font-display font-semibold text-ink-900 leading-tight">
            Share your Emco story
          </h1>
          <p className="text-[13px] text-ink-500 mt-1 max-w-lg leading-relaxed">
            Tell other Ghanaian sellers how Emco changed the way you sell.
            Approved testimonials appear on the homepage — we review every
            submission within 48 hours.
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

      {/* Status card */}
      {mine && (
        <Card className="p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-md grid place-items-center shrink-0 ${
                status === "approved"
                  ? "bg-emerald-50 text-emerald-700"
                  : status === "rejected"
                  ? "bg-red-50 text-red-600"
                  : "bg-amber-50 text-amber-700"
              }`}
            >
              {status === "approved" ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : status === "rejected" ? (
                <XCircle className="w-4 h-4" />
              ) : (
                <Clock3 className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-[13px] font-medium text-ink-900">
                  {status === "approved"
                    ? "Your testimonial is live"
                    : status === "rejected"
                    ? "Your testimonial was rejected"
                    : "Your testimonial is in review"}
                </p>
                {statusBadge}
              </div>
              <p className="text-[12px] text-ink-500 mt-1 leading-relaxed">
                {status === "approved"
                  ? "Visible on the homepage to every visitor. Edit it anytime — changing the text sends it back for review."
                  : status === "rejected"
                  ? "Read the reason below, update your story, and resubmit. We'll review it again."
                  : "We review every submission within 48 hours. You'll see the status change here once we decide."}
              </p>

              {status === "rejected" && mine.rejectionReason && (
                <div className="mt-3 rounded-md border border-red-200 bg-red-50 p-3 text-[12px] text-red-800 leading-relaxed">
                  <strong className="block mb-0.5">Reason from admin:</strong>
                  {mine.rejectionReason}
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-400">
                <span>
                  Submitted {relativeTime(mine.submittedAt || mine.createdAt)}
                </span>
                {mine.reviewedAt && (
                  <>
                    <span className="w-1 h-1 rounded-full bg-line-strong" />
                    <span>
                      Reviewed {relativeTime(mine.reviewedAt)}
                    </span>
                  </>
                )}
                {mine.editCount > 0 && (
                  <>
                    <span className="w-1 h-1 rounded-full bg-line-strong" />
                    <span>
                      Edited {mine.editCount} time{mine.editCount === 1 ? "" : "s"}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Form */}
      <Card className="p-4 sm:p-5">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="quote"
              className="block text-[12px] font-medium text-ink-700 mb-1"
            >
              Your testimonial
            </label>
            <textarea
              id="quote"
              rows={6}
              value={quote}
              onChange={(e) => setQuote(e.target.value)}
              placeholder="Example: Before Emco, I was collecting payments by screenshot and chasing buyers every evening. Now my customers pay by MoMo on my store link and I see the money in my account the next working day. I've doubled my orders in three months."
              className={inputBase}
              disabled={saving}
            />
            <div className="mt-1 flex items-center justify-between text-[11px]">
              <span
                className={
                  tooShort || tooLong ? "text-red-700" : "text-ink-400"
                }
              >
                {tooShort
                  ? `Add ${MIN_QUOTE - trimmed.length} more characters`
                  : tooLong
                  ? `Remove ${trimmed.length - MAX_QUOTE} characters`
                  : `${trimmed.length} / ${MAX_QUOTE}`}
              </span>
              <span className="text-ink-400">
                Min {MIN_QUOTE} · Max {MAX_QUOTE}
              </span>
            </div>
          </div>

          {storePickerEnabled && (
            <div>
              <label
                htmlFor="storeSlug"
                className="block text-[12px] font-medium text-ink-700 mb-1"
              >
                Link to a store (optional)
              </label>
              <select
                id="storeSlug"
                value={storeSlug}
                onChange={(e) => setStoreSlug(e.target.value)}
                className="w-full h-10 rounded-md border border-line-subtle bg-white px-3 text-[13px] text-ink-900 outline-none focus:border-ink-900 focus:ring-1 focus:ring-ink-900/10"
                disabled={saving}
              >
                <option value="">No store — just my story</option>
                {stores.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.shopName}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-ink-400 mt-1 leading-relaxed">
                If you pick a store, the homepage links your story to it so
                visitors can shop. Sellers only.
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {hasActive && (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                disabled={deleting || saving}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-red-200 text-[12px] font-medium text-red-700 hover:bg-red-50 transition disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Withdraw
              </button>
            )}
            <button
              type="submit"
              disabled={!canSubmit || saving}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-md bg-ink-900 text-white text-[12.5px] font-semibold hover:bg-ink-800 transition disabled:opacity-50 disabled:cursor-not-allowed ml-auto"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              {saving
                ? "Saving…"
                : mine
                ? status === "rejected"
                  ? "Update & resubmit"
                  : "Save changes"
                : "Submit testimonial"}
            </button>
          </div>
        </form>
      </Card>

      {/* Info */}
      <Card className="p-4 bg-surface-sunken border-0">
        <h2 className="font-medium text-[13px] mb-2 flex items-center gap-2 text-ink-900">
          <Info className="w-4 h-4 text-ink-500" />
          How testimonials work
        </h2>
        <ul className="text-[12px] text-ink-600 space-y-1.5 list-disc list-inside leading-relaxed">
          <li>
            Submit once — we review every entry within 48 hours.
          </li>
          <li>
            Approved entries appear on the Emco homepage so other sellers see
            your story.
          </li>
          <li>
            If rejected, you'll see the reason here. Update your text and
            resubmit — it goes straight back into the review queue.
          </li>
          <li>
            You can withdraw your testimonial at any time. Withdrawing removes
            it from the homepage.
          </li>
          <li>
            Only one active testimonial per seller at a time.
          </li>
        </ul>
      </Card>

      {/* Confirm withdraw modal */}
      <Modal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Withdraw your testimonial?"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setConfirmDelete(false)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              onClick={handleWithdraw}
              disabled={deleting}
              className="!bg-red-600 hover:!bg-red-700"
            >
              {deleting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              Withdraw
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-700 leading-relaxed">
          {status === "approved"
            ? "This will remove your testimonial from the homepage. You can submit a new one later."
            : "This will delete your submission. You can submit a new one later."}
        </p>
      </Modal>
    </div>
  );
}

/* ================================================================
   Helpers
   ================================================================ */

function StatusBadge({ status }) {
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
      <Clock3 className="w-3 h-3 mr-0.5" /> In review
    </Badge>
  );
}
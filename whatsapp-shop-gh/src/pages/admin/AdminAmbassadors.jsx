// src/pages/admin/AdminAmbassadors.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  RefreshCw,
  Loader2,
  Check,
  X,
  Users,
  Eye,
  Ban,
  RotateCcw,
  AlertCircle,
} from "lucide-react";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Toast from "../../components/ui/Toast";
import DataTable from "../../components/ui/DataTable";
import EmptyState from "../../components/ui/EmptyState";
import {
  adminListAmbassadors,
  adminGetAmbassador,
  adminApproveAmbassador,
  adminRejectAmbassador,
  adminRevertAmbassador,
} from "../../lib/store";
import { ghs, relativeTime } from "../../lib/format";

/* ================================================================
   Social icons — all inline SVG, no external dependency.

   Why: `lucide-react` deep-tree social icons (Facebook, Instagram,
   Youtube, Twitter, MessageCircle, Video) are the ones that crash
   at runtime with:

     "The requested module ... does not provide an export named
      'Facebook'"

   whenever the Vite dependency cache (`node_modules/.vite/deps/`)
   is stale — e.g. after a lucide-react upgrade, an interrupted
   `npm install`, or a branch switch. Inlining them eliminates the
   dependency entirely. These components cannot throw.
   ================================================================ */

function FacebookIcon({ className }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  );
}

function InstagramIcon({ className }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function YoutubeIcon({ className }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
      <path d="m10 15 5-3-5-3z" />
    </svg>
  );
}

function TwitterIcon({ className }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
    </svg>
  );
}

function TikTokIcon({ className }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
    </svg>
  );
}

function MessageCircleIcon({ className }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
    </svg>
  );
}

const SOCIAL_MAP = [
  { key: "tiktok", icon: TikTokIcon, label: "TikTok" },
  { key: "instagram", icon: InstagramIcon, label: "Instagram" },
  { key: "youtube", icon: YoutubeIcon, label: "YouTube" },
  { key: "twitter", icon: TwitterIcon, label: "Twitter / X" },
  { key: "facebook", icon: FacebookIcon, label: "Facebook" },
  { key: "whatsapp", icon: MessageCircleIcon, label: "WhatsApp" },
];

/* ================================================================
   Main page
   ================================================================ */

export default function AdminAmbassadors() {
  const [tab, setTab] = useState("pending"); // "pending" | "approved" | "all"
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState({ msg: "", type: "success" });

  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const status = tab === "all" ? "" : tab;
      const res = await adminListAmbassadors({
        status,
        q: search.trim(),
        limit: 200,
      });
      setRows(res.items);
    } catch (err) {
      setToast({
        msg: err.message || "Could not load ambassadors.",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [tab, search]);

  useEffect(() => {
    load();
  }, [load]);

  async function openDetail(id) {
    setSelectedId(id);
    setDetailLoading(true);
    setDetail(null);
    try {
      const res = await adminGetAmbassador(id);
      setDetail(res || null);
    } catch (err) {
      setToast({
        msg: err.message || "Could not load ambassador.",
        type: "error",
      });
    } finally {
      setDetailLoading(false);
    }
  }

  async function approve(id) {
    const note = window.prompt(
      "Optional approval note (shown only to admins):",
      ""
    );
    if (note === null) return;
    setBusy(true);
    try {
      await adminApproveAmbassador(id, { note });
      setToast({ msg: "Ambassador approved.", type: "success" });
      await load();
      if (selectedId === id) await openDetail(id);
    } catch (err) {
      setToast({ msg: err.message || "Could not approve.", type: "error" });
    } finally {
      setBusy(false);
    }
  }

  async function reject(id) {
    const reason = window.prompt(
      "Rejection reason (shown to applicant, at least 10 characters):",
      ""
    );
    if (reason === null) return;
    if (reason.trim().length < 10) {
      setToast({
        msg: "Reason must be at least 10 characters.",
        type: "error",
      });
      return;
    }
    setBusy(true);
    try {
      await adminRejectAmbassador(id, reason);
      setToast({ msg: "Application rejected.", type: "success" });
      await load();
      if (selectedId === id) await openDetail(id);
    } catch (err) {
      setToast({ msg: err.message || "Could not reject.", type: "error" });
    } finally {
      setBusy(false);
    }
  }

  async function revert(id) {
    setBusy(true);
    try {
      await adminRevertAmbassador(id);
      setToast({ msg: "Moved back to pending.", type: "success" });
      await load();
      if (selectedId === id) await openDetail(id);
    } catch (err) {
      setToast({ msg: err.message || "Could not revert.", type: "error" });
    } finally {
      setBusy(false);
    }
  }

  const cols = useMemo(
    () => [
      {
        key: "name",
        label: "Ambassador",
        render: (r) => (
          <div>
            <p className="text-sm font-medium text-ink-900 truncate">
              {r.fullName || "—"}
            </p>
            <p className="text-[11px] text-ink-500 truncate">{r.email}</p>
            <p className="text-[10px] text-ink-400 font-mono mt-0.5">
              {r.referralCode || "—"}
            </p>
          </div>
        ),
      },
      {
        key: "location",
        label: "Location",
        render: (r) => (
          <span className="text-xs text-ink-600">
            {[r.city, r.region].filter(Boolean).join(", ") || "—"}
          </span>
        ),
      },
      {
        key: "socials",
        label: "Socials",
        render: (r) => {
          const s = r.ambassadorSocials || {};
          const count = Object.values(s).filter(Boolean).length;
          return <span className="text-xs text-ink-600">{count} linked</span>;
        },
      },
      {
        key: "status",
        label: "Status",
        render: (r) =>
          r.ambassadorStatus === "approved" ? (
            <Badge tone="success">Approved</Badge>
          ) : r.ambassadorStatus === "rejected" ? (
            <Badge tone="danger">Rejected</Badge>
          ) : (
            <Badge tone="warning">Pending</Badge>
          ),
      },
      {
        key: "applied",
        label: "Applied",
        render: (r) => (
          <span className="text-xs text-ink-500">
            {relativeTime(r.ambassadorAppliedAt || r.createdAt)}
          </span>
        ),
      },
      {
        key: "earnings",
        label: "Earned",
        align: "right",
        render: (r) => (
          <span className="text-sm font-semibold text-emerald-700">
            {ghs(r.earnedTotal || 0)}
          </span>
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
              onClick={() => openDetail(r._id)}
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-line-strong text-[11px] font-medium hover:bg-surface-sunken"
            >
              <Eye className="w-3.5 h-3.5" /> View
            </button>
            {r.ambassadorStatus === "pending" && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => approve(r._id)}
                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-emerald-600 text-white text-[11px] font-medium hover:bg-emerald-700 disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" /> Approve
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => reject(r._id)}
                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-rose-200 text-rose-700 text-[11px] font-medium hover:bg-rose-50 disabled:opacity-50"
                >
                  <Ban className="w-3.5 h-3.5" /> Reject
                </button>
              </>
            )}
          </div>
        ),
      },
    ],
    [busy]
  );

  return (
    <div className="space-y-5">
      <Toast
        message={toast.msg}
        type={toast.type}
        onClose={() => setToast({ msg: "" })}
      />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-semibold">Ambassadors</h1>
          <p className="text-sm text-ink-500 mt-0.5">
            Approve applications and manage the Emco Ambassador Program.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, code…"
              className="h-9 w-64 pl-8 pr-3 rounded-lg border border-line-strong bg-white text-sm"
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

      <div className="inline-flex rounded-lg border border-line-strong overflow-hidden">
        {[
          { k: "pending", l: "Pending" },
          { k: "approved", l: "Approved" },
          { k: "all", l: "All" },
        ].map(({ k, l }) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`px-3 h-9 text-xs font-medium ${
              tab === k
                ? "bg-brand-600 text-white"
                : "bg-white text-ink-700 hover:bg-surface-sunken"
            }`}
          >
            {l}
          </button>
        ))}
      </div>

      <Card>
        {loading ? (
          <div className="p-16 text-center">
            <Loader2 className="w-6 h-6 animate-spin text-brand-600 mx-auto" />
            <p className="mt-3 text-sm text-ink-500">Loading…</p>
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No ambassadors"
            body="When applications come in, they'll appear here for approval."
          />
        ) : (
          <DataTable columns={cols} rows={rows} />
        )}
      </Card>

      {selectedId && (
        <AmbassadorDetailModal
          loading={detailLoading}
          detail={detail}
          busy={busy}
          onClose={() => {
            setSelectedId(null);
            setDetail(null);
          }}
          onApprove={() => approve(selectedId)}
          onReject={() => reject(selectedId)}
          onRevert={() => revert(selectedId)}
        />
      )}
    </div>
  );
}

/* ================================================================
   Detail modal
   ================================================================ */

function AmbassadorDetailModal({
  loading,
  detail,
  busy,
  onClose,
  onApprove,
  onReject,
  onRevert,
}) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const a = detail?.ambassador || {};
  const socials = a.ambassadorSocials || {};

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center p-3 sm:p-6 bg-ink-900/60 backdrop-blur-sm"
      onMouseDown={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white shadow-modal"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between p-4 border-b border-line-subtle bg-white/95 backdrop-blur">
          <div>
            <p className="text-xs text-ink-500">Ambassador</p>
            <p className="text-sm font-semibold text-ink-900">
              {a.fullName || "—"}
            </p>
            <p className="text-[11px] text-ink-500">{a.email}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg grid place-items-center hover:bg-surface-sunken"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div className="p-10 text-center">
            <Loader2 className="w-6 h-6 animate-spin text-brand-600 mx-auto" />
          </div>
        ) : !detail ? (
          <EmptyState icon={AlertCircle} title="Could not load" />
        ) : (
          <div className="p-5 space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <Cell
                label="Status"
                value={
                  a.ambassadorStatus === "approved"
                    ? "Approved"
                    : a.ambassadorStatus === "rejected"
                    ? "Rejected"
                    : "Pending"
                }
                tone={
                  a.ambassadorStatus === "approved"
                    ? "emerald"
                    : a.ambassadorStatus === "rejected"
                    ? "rose"
                    : "amber"
                }
              />
              <Cell label="Code" value={a.referralCode || "—"} mono />
              <Cell
                label="Referrals"
                value={String(detail.referees?.length || 0)}
              />
              <Cell
                label="Earned"
                value={ghs(
                  (detail.earnings || [])
                    .filter((e) => e.status !== "reversed")
                    .reduce((s, e) => s + Number(e.amountGHS || 0), 0)
                )}
                tone="emerald"
              />
            </div>

            <Section title="Contact">
              <p className="text-sm text-ink-700">
                {a.phone} · {[a.city, a.region].filter(Boolean).join(", ")}
              </p>
              <p className="text-[11px] text-ink-500 mt-1">
                Applied {relativeTime(a.ambassadorAppliedAt || a.createdAt)}
              </p>
            </Section>

            <Section title="Socials">
              <div className="space-y-1.5">
                {SOCIAL_MAP.filter(({ key }) => socials[key]).map(
                  ({ key, icon: Icon, label }) => (
                    <div
                      key={key}
                      className="flex items-center gap-2 text-sm text-ink-700"
                    >
                      <Icon className="w-4 h-4 text-ink-400" />
                      <span className="text-xs text-ink-500 w-24">
                        {label}
                      </span>
                      <span className="truncate">{socials[key]}</span>
                    </div>
                  )
                )}
              </div>
              <p className="text-[11px] text-ink-500 mt-2">
                Audience: <strong>{a.ambassadorAudience || "—"}</strong>
              </p>
            </Section>

            {a.ambassadorPitch && (
              <Section title="Pitch">
                <p className="text-sm text-ink-700 leading-relaxed whitespace-pre-wrap">
                  {a.ambassadorPitch}
                </p>
              </Section>
            )}

            {a.ambassadorRejectionReason && (
              <Section title="Rejection reason">
                <p className="text-sm text-rose-700 leading-relaxed">
                  {a.ambassadorRejectionReason}
                </p>
              </Section>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-line-subtle">
              <Button variant="secondary" onClick={onClose}>
                Close
              </Button>
              {a.ambassadorStatus === "pending" && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onApprove}
                    className="inline-flex items-center gap-1 h-9 px-3 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" /> Approve
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onReject}
                    className="inline-flex items-center gap-1 h-9 px-3 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-50"
                  >
                    <Ban className="w-3.5 h-3.5" /> Reject
                  </button>
                </>
              )}
              {a.ambassadorStatus !== "pending" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={onRevert}
                  className="inline-flex items-center gap-1 h-9 px-3 rounded-lg border border-line-strong text-xs font-medium hover:bg-surface-sunken"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Move back to pending
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wide font-semibold text-ink-500 mb-1">
        {title}
      </p>
      {children}
    </div>
  );
}

function Cell({ label, value, tone, mono }) {
  const cls =
    tone === "emerald"
      ? "text-emerald-700"
      : tone === "amber"
      ? "text-amber-700"
      : tone === "rose"
      ? "text-rose-700"
      : "text-ink-900";
  return (
    <div className="rounded-lg border border-line-subtle p-2">
      <p className="text-[10px] uppercase tracking-wide text-ink-500">
        {label}
      </p>
      <p className={`text-sm font-semibold ${cls} ${mono ? "font-mono" : ""}`}>
        {value}
      </p>
    </div>
  );
}
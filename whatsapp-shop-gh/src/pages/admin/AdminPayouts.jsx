// src/pages/admin/AdminPayouts.jsx
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Wallet,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  RefreshCw,
  Search,
  X,
  Banknote,
  ArrowRight,
  Loader2,
  Trash2,
  Zap,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  PlayCircle,
  ExternalLink,
  Hourglass,
  RotateCcw,
  Ban,
} from "lucide-react";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Toast from "../../components/ui/Toast";
import {
  adminPayoutSellers,
  adminApprovePayoutSeller,
  adminRevokePayoutSeller,
  adminWithdrawForSeller,
  adminPaystackBalance,
  adminDeletePayoutSeller,
  adminPayoutMismatches,
  adminPayoutSweepNow,
  adminPayoutPendingTransfers,
  adminForceResetPayout,
} from "../../lib/store";
import { ghs, relativeTime } from "../../lib/format";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "pending", label: "Awaiting review" },
  { id: "approved", label: "Approved" },
];

const LOW_BALANCE_THRESHOLD_GHS = 50;
const AUTO_REFRESH_MS = 30_000;

export default function AdminPayouts() {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [sellers, setSellers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [balance, setBalance] = useState(null);
  const [issues, setIssues] = useState(null);
  const [pendingTransfers, setPendingTransfers] = useState([]);
  const [issuesOpen, setIssuesOpen] = useState(false);
  const [sweeping, setSweeping] = useState(false);
  const [toast, setToast] = useState({ msg: "", type: "success" });
  const [busyId, setBusyId] = useState("");
  const [withdrawFor, setWithdrawFor] = useState(null);
  const [forceResetFor, setForceResetFor] = useState(null);
  const autoRef = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [rows, bal, iss, transfers] = await Promise.all([
        adminPayoutSellers({ status: filter, q: search.trim() }),
        adminPaystackBalance().catch(() => null),
        adminPayoutMismatches().catch(() => null),
        adminPayoutPendingTransfers().catch(() => ({ transfers: [] })),
      ]);
      setSellers(rows);
      setBalance(bal);
      setIssues(iss);
      setPendingTransfers(
        Array.isArray(transfers?.transfers) ? transfers.transfers : []
      );
    } catch (err) {
      setToast({ msg: err.message || "Could not load payouts.", type: "error" });
    } finally {
      setLoading(false);
    }
  }, [filter, search]);

  useEffect(() => {
    load();
  }, [load]);

  /* Auto-refresh while there are issues or in-flight transfers */
  const issueCount = useMemo(() => {
    if (!issues) return 0;
    return (
      (issues.failed?.length || 0) +
      (issues.heldTooLong?.length || 0) +
      (issues.staleAccrued?.length || 0) +
      (issues.stuckReleasing?.length || 0) +
      (issues.pendingTooLong?.length || 0)
    );
  }, [issues]);

  useEffect(() => {
    const shouldPoll = issueCount > 0 || pendingTransfers.length > 0;
    if (!shouldPoll) {
      if (autoRef.current) {
        clearInterval(autoRef.current);
        autoRef.current = null;
      }
      return;
    }
    if (autoRef.current) return;
    autoRef.current = setInterval(() => {
      load();
    }, AUTO_REFRESH_MS);
    return () => {
      if (autoRef.current) {
        clearInterval(autoRef.current);
        autoRef.current = null;
      }
    };
  }, [issueCount, pendingTransfers.length, load]);

  useEffect(() => {
    return () => {
      if (autoRef.current) clearInterval(autoRef.current);
    };
  }, []);

  const totals = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let split = 0;
    let owed = 0;
    for (const s of sellers) {
      if (s.payoutMode === "split") split += 1;
      else if (s.payoutApproved) approved += 1;
      else pending += 1;
      owed += Number(s.pendingPayoutGHS || 0);
    }
    return { pending, approved, split, owed };
  }, [sellers]);

  async function approve(seller, forceApprove = false) {
    setBusyId(seller._id);
    try {
      await adminApprovePayoutSeller(seller._id, {
        forceApprove,
        note: forceApprove ? "Manually approved by admin" : "",
      });
      setToast({
        msg: `Payouts enabled for ${seller.fullName || seller.email}.`,
        type: "success",
      });
      await load();
    } catch (err) {
      if (err.status === 409 && !forceApprove) {
        const ok = window.confirm(
          `${err.message}\n\nDo you want to approve anyway? The seller will be able to withdraw immediately.`
        );
        if (ok) return approve(seller, true);
      }
      setToast({ msg: err.message || "Could not approve.", type: "error" });
    } finally {
      setBusyId("");
    }
  }

  async function revoke(seller) {
    const isSplit = seller.payoutMode === "split";
    const reason = window.prompt(
      `Revoke payouts for ${seller.fullName || seller.email}?` +
        (isSplit
          ? "\n\nThis seller is currently on automatic (split) payouts. Revoking will switch NEW orders back to manual withdrawal; existing split settlements already in flight will still complete."
          : "") +
        "\n\nReason (visible to admins only):"
    );
    if (reason === null) return;
    setBusyId(seller._id);
    try {
      await adminRevokePayoutSeller(seller._id, reason);
      setToast({ msg: "Payouts revoked.", type: "success" });
      await load();
    } catch (err) {
      setToast({ msg: err.message || "Could not revoke.", type: "error" });
    } finally {
      setBusyId("");
    }
  }

  async function deletePayout(seller, force = false) {
    if (!force) {
      const confirmed = window.confirm(
        `Delete payout account for ${seller.fullName || seller.email}?\n\n` +
          `This will deactivate their transfer recipient on Paystack and clear their MoMo details. ` +
          `Their outstanding balance (${ghs(seller.pendingPayoutGHS || 0)}) will be preserved, ` +
          `but they will need to set up a new MoMo account to withdraw it.\n\n` +
          `This action cannot be undone.`
      );
      if (!confirmed) return;
    }

    const reason = window.prompt(
      "Reason for deletion (optional, visible to admins only):"
    );
    if (reason === null) return;

    setBusyId(seller._id);
    try {
      const res = await adminDeletePayoutSeller(seller._id, reason, force);
      setToast({
        msg: res.message || "Payout account deleted.",
        type: "success",
      });
      await load();
    } catch (err) {
      if (err.status === 409 && !force) {
        const ok = window.confirm(
          `${err.message}\n\nDelete anyway? In-flight split settlements may bounce.`
        );
        if (ok) return deletePayout(seller, true);
      }
      setToast({ msg: err.message || "Could not delete.", type: "error" });
    } finally {
      setBusyId("");
    }
  }

  async function sweepNow() {
    setSweeping(true);
    try {
      const res = await adminPayoutSweepNow();
      setToast({
        msg: `Sweep complete — ${res.flushedSellers} seller${
          res.flushedSellers === 1 ? "" : "s"
        } flushed, ${res.reconciled || 0} reconciled, ${
          res.autoConfirmed
        } auto-confirmed.`,
        type: "success",
      });
      await load();
    } catch (err) {
      setToast({ msg: err.message || "Sweep failed.", type: "error" });
    } finally {
      setSweeping(false);
    }
  }

  async function forceReset({ orderId, targetStatus, note }) {
    try {
      const res = await adminForceResetPayout(orderId, {
        targetStatus,
        note,
      });
      setToast({
        msg:
          res?.restoredToBucketGHS > 0
            ? `Order reset — GHS ${Number(
                res.restoredToBucketGHS
              ).toFixed(2)} restored to seller's bucket.`
            : "Order payout reset.",
        type: "success",
      });
      setForceResetFor(null);
      await load();
    } catch (err) {
      setToast({
        msg: err.message || "Could not reset order.",
        type: "error",
      });
    }
  }

  return (
    <div className="space-y-5">
      <Toast
        message={toast.msg}
        type={toast.type}
        onClose={() => setToast({ msg: "" })}
      />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-semibold">Payouts</h1>
          <p className="text-sm text-ink-500 mt-0.5">
            Approve seller MoMo accounts, resolve payout issues, and send money.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {balance && (
            <div
              className={`text-xs px-3 py-1.5 rounded-lg border ${
                balance.availableGHS < LOW_BALANCE_THRESHOLD_GHS
                  ? "bg-rose-50 border-rose-200 text-rose-800"
                  : "bg-emerald-50 border-emerald-200 text-emerald-800"
              }`}
              title={`Total balance: ${ghs(balance.balanceGHS)} · Available now: ${ghs(balance.availableGHS)}`}
            >
              Available: <strong>{ghs(balance.availableGHS)}</strong>
              {balance.availableGHS < LOW_BALANCE_THRESHOLD_GHS && (
                <span className="ml-1">· top up to cover transfers</span>
              )}
            </div>
          )}
          <button
            onClick={sweepNow}
            disabled={sweeping}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-line-strong text-xs font-medium hover:bg-surface-sunken disabled:opacity-50"
            title="Flush any pending seller balances and reconcile stuck transfers"
          >
            {sweeping ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <PlayCircle className="w-3.5 h-3.5" />
            )}
            Run sweep
          </button>
          <button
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

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Summary label="Awaiting review" value={totals.pending} tone="amber" />
        <Summary
          label="Manual withdrawal"
          value={totals.approved}
          tone="emerald"
        />
        <Summary label="Auto-paid (split)" value={totals.split} tone="sky" />
        <Summary
          label="In-flight transfers"
          value={pendingTransfers.length}
          tone={pendingTransfers.length > 0 ? "amber" : "slate"}
        />
        <Summary label="Owed to sellers" value={ghs(totals.owed)} tone="slate" />
      </div>

      {pendingTransfers.length > 0 && (
        <Card className="p-4 border-amber-200 bg-amber-50">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg grid place-items-center bg-amber-100 text-amber-700 flex-shrink-0">
              <Hourglass className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-amber-900">
                {pendingTransfers.length} transfer
                {pendingTransfers.length === 1 ? "" : "s"} in flight
              </p>
              <p className="text-[11px] text-amber-800 mt-0.5">
                Paystack accepted these — awaiting confirmation. Auto-refreshing
                every {AUTO_REFRESH_MS / 1000}s.
              </p>
              <div className="mt-2 space-y-1.5">
                {pendingTransfers.slice(0, 6).map((t, i) => (
                  <div
                    key={`${t.transferCode || t.reference || i}`}
                    className="flex items-center justify-between gap-3 text-[11px] bg-white/70 rounded-md px-2.5 py-1.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-amber-900 font-medium truncate">
                        {t.sellerName || t.sellerEmail} ·{" "}
                        {ghs(t.amountGHS || 0)}
                      </p>
                      <p className="text-amber-700 font-mono text-[10px] truncate">
                        {t.transferCode || t.reference || "—"}
                      </p>
                    </div>
                    <span className="text-amber-700 shrink-0 text-[10px]">
                      {t.requestedAt ? relativeTime(t.requestedAt) : "just now"}
                    </span>
                  </div>
                ))}
                {pendingTransfers.length > 6 && (
                  <p className="text-[11px] text-amber-800">
                    +{pendingTransfers.length - 6} more
                  </p>
                )}
              </div>
            </div>
          </div>
        </Card>
      )}

      {issueCount > 0 && (
        <Card className="p-4 border-amber-200 bg-amber-50">
          <button
            type="button"
            onClick={() => setIssuesOpen((v) => !v)}
            className="w-full flex items-center gap-2 text-left"
          >
            <AlertTriangle className="w-4 h-4 text-amber-700 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-amber-900">
                {issueCount} payout issue{issueCount === 1 ? "" : "s"} need
                {issueCount === 1 ? "s" : ""} attention
              </p>
              <p className="text-[11px] text-amber-800 mt-0.5">
                Failed, stuck, or stale payouts. Click to review.
              </p>
            </div>
            {issuesOpen ? (
              <ChevronUp className="w-4 h-4 text-amber-700 flex-shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-amber-700 flex-shrink-0" />
            )}
          </button>
          {issuesOpen && (
            <div className="mt-3 space-y-3">
              {issues.failed?.length > 0 && (
                <IssueGroup
                  title="Failed payouts"
                  tone="rose"
                  rows={issues.failed}
                  onOpenSeller={(sellerId) => {
                    const s = sellers.find(
                      (x) => String(x._id) === String(sellerId)
                    );
                    if (s) setWithdrawFor(s);
                  }}
                  actions={(row) => (
                    <button
                      type="button"
                      onClick={() =>
                        setForceResetFor({
                          orderId: row.orderId,
                          paymentRef: row.paymentRef,
                          amountGHS: row.amountGHS,
                          paymentModel: row.paymentModel,
                        })
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 hover:underline flex-shrink-0"
                      title="Force-reset this payout"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset
                    </button>
                  )}
                />
              )}
              {issues.heldTooLong?.length > 0 && (
                <IssueGroup
                  title="Held too long (confirmed but never paid)"
                  tone="amber"
                  rows={issues.heldTooLong}
                />
              )}
              {issues.staleAccrued?.length > 0 && (
                <IssueGroup
                  title="Accrued >7 days (not flushed)"
                  tone="sky"
                  rows={issues.staleAccrued}
                />
              )}
              {issues.stuckReleasing?.length > 0 && (
                <IssueGroup
                  title="Stuck in releasing (webhook missed)"
                  tone="slate"
                  rows={issues.stuckReleasing}
                />
              )}
              {issues.pendingTooLong?.length > 0 && (
                <IssueGroup
                  title="Pending >1 hour — Paystack hasn't confirmed"
                  tone="amber"
                  rows={issues.pendingTooLong.map((p) => ({
                    orderId: p.transferCode || p.reference || p.sellerId,
                    paymentRef:
                      p.transferCode || p.reference || p.sellerEmail,
                    sellerId: p.sellerId,
                    amountGHS: p.amountGHS,
                    since: p.requestedAt,
                    paymentModel: "transfer",
                    reason: p.sellerEmail,
                  }))}
                />
              )}
            </div>
          )}
        </Card>
      )}

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <div className="flex bg-surface-sunken rounded-lg p-0.5">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition ${
                  filter === f.id
                    ? "bg-white shadow-sm text-ink-900"
                    : "text-ink-500 hover:text-ink-700"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, MoMo number…"
              className="w-full h-9 pl-8 pr-3 rounded-lg border border-line-strong text-sm bg-white focus:outline-none focus:border-brand-500"
            />
          </div>
        </div>

        {loading ? (
          <p className="py-10 text-center text-sm text-ink-500">
            Loading sellers…
          </p>
        ) : sellers.length === 0 ? (
          <div className="py-10 text-center">
            <Wallet className="w-8 h-8 text-ink-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-ink-900">
              No payout accounts yet
            </p>
            <p className="text-xs text-ink-500 mt-1">
              Sellers will appear here once they add their MoMo details.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-line-subtle">
            {sellers.map((s) => (
              <SellerRow
                key={s._id}
                seller={s}
                busy={busyId === s._id}
                onApprove={() => approve(s, false)}
                onRevoke={() => revoke(s)}
                onDelete={() => deletePayout(s)}
                onWithdraw={() => setWithdrawFor(s)}
              />
            ))}
          </div>
        )}
      </Card>

      {withdrawFor && (
        <WithdrawModal
          seller={withdrawFor}
          onClose={() => setWithdrawFor(null)}
          onDone={async (msg) => {
            setWithdrawFor(null);
            setToast({ msg, type: "success" });
            await load();
          }}
          onError={(msg) => setToast({ msg, type: "error" })}
        />
      )}

      {forceResetFor && (
        <ForceResetModal
          order={forceResetFor}
          onClose={() => setForceResetFor(null)}
          onSubmit={forceReset}
        />
      )}
    </div>
  );
}

function Summary({ label, value, tone }) {
  const tones = {
    amber: "bg-amber-50 border-amber-200 text-amber-900",
    emerald: "bg-emerald-50 border-emerald-200 text-emerald-900",
    sky: "bg-sky-50 border-sky-200 text-sky-900",
    slate: "bg-white border-line-subtle text-ink-900",
  };
  return (
    <div className={`rounded-xl border p-4 ${tones[tone] || tones.slate}`}>
      <p className="text-[11px] font-semibold uppercase tracking-wide opacity-80">
        {label}
      </p>
      <p className="mt-1 text-xl font-display font-semibold">{value}</p>
    </div>
  );
}

function IssueGroup({ title, tone, rows, onOpenSeller, actions }) {
  const toneClasses = {
    rose: "bg-rose-100 text-rose-800",
    amber: "bg-amber-100 text-amber-800",
    sky: "bg-sky-100 text-sky-800",
    slate: "bg-slate-100 text-slate-700",
  };
  return (
    <div className="rounded-lg bg-white border border-line-subtle">
      <div className="flex items-center gap-2 px-3 py-2 border-b border-line-subtle">
        <span
          className={`inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded ${
            toneClasses[tone] || toneClasses.slate
          }`}
        >
          {rows.length}
        </span>
        <p className="text-xs font-semibold text-ink-900">{title}</p>
      </div>
      <div className="divide-y divide-line-subtle">
        {rows.slice(0, 10).map((r, i) => (
          <div
            key={`${r.orderId || r.paymentRef || i}`}
            className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
          >
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[11px] text-ink-700 truncate">
                {r.paymentRef || r.orderId}
              </p>
              <p className="text-[10px] text-ink-500 mt-0.5">
                {r.paymentModel === "split"
                  ? "Split · "
                  : r.paymentModel === "transfer"
                  ? ""
                  : "Escrow · "}
                {ghs(r.amountGHS || 0)} ·{" "}
                {r.since ? `since ${relativeTime(r.since)}` : "—"}
                {r.reason ? ` · ${r.reason}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              {onOpenSeller && r.sellerId && (
                <button
                  type="button"
                  onClick={() => onOpenSeller(r.sellerId)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-600 hover:underline"
                >
                  <ExternalLink className="w-3 h-3" />
                  Seller
                </button>
              )}
              {actions && actions(r)}
            </div>
          </div>
        ))}
        {rows.length > 10 && (
          <div className="px-3 py-2 text-[11px] text-ink-500">
            +{rows.length - 10} more
          </div>
        )}
      </div>
    </div>
  );
}

function SellerRow({ seller, busy, onApprove, onRevoke, onDelete, onWithdraw }) {
  const verified = seller.paystackAccountVerified;
  const isSplit = seller.payoutMode === "split";
  const badge =
    seller.statusBadge ||
    (isSplit ? "split" : seller.payoutApproved ? "approved" : "unverified");

  // Backend renamed lastPayoutAt → lastSettledPayoutAt (confirmed only).
  // Fall back to the old field name for older backend deployments.
  const settledAt = seller.lastSettledPayoutAt || seller.lastPayoutAt || null;
  const pendingCount = Number(seller.pendingWithdrawalCount || 0);

  return (
    <div className="flex flex-wrap items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="text-sm font-medium text-ink-900 truncate">
            {seller.fullName || seller.email}
          </p>

          {badge === "split" && (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md">
              <Zap className="w-3 h-3" /> Auto-paid
            </span>
          )}
          {badge === "approved" && (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md">
              <ShieldCheck className="w-3 h-3" /> Approved
            </span>
          )}
          {badge === "pending" && (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-md">
              <AlertCircle className="w-3 h-3" /> Awaiting review
            </span>
          )}
          {badge === "unverified" && (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md">
              Not verified
            </span>
          )}

          {verified && badge !== "split" && (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-blue-100 text-blue-800 px-2 py-0.5 rounded-md">
              <CheckCircle2 className="w-3 h-3" /> Verified
            </span>
          )}

          {pendingCount > 0 && (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-md">
              <Hourglass className="w-3 h-3" /> {pendingCount} in flight
            </span>
          )}
        </div>
        <p className="text-[11px] text-ink-500 truncate mt-0.5">
          {seller.momoNetwork || "MoMo"} · {seller.momoNumber || "—"} ·{" "}
          {seller.momoAccountName || "—"}
        </p>
        <p className="text-[11px] text-ink-400">
          {isSplit ? (
            <>
              Automatic payouts via MoMo ·{" "}
              {seller.pendingPayoutGHS > 0
                ? `legacy balance ${ghs(seller.pendingPayoutGHS)}`
                : "no pending balance"}
            </>
          ) : (
            <>
              Balance: <strong>{ghs(seller.pendingPayoutGHS || 0)}</strong>
              {settledAt && <> · last settled {relativeTime(settledAt)}</>}
            </>
          )}
        </p>
      </div>

      <div className="flex items-center gap-2 flex-shrink-0">
        {isSplit ? (
          <>
            <button
              disabled={busy}
              onClick={onRevoke}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-medium border border-line-strong text-ink-700 hover:bg-surface-sunken disabled:opacity-50"
              title="Switch back to manual withdrawal for new orders"
            >
              Disable auto-pay
            </button>
            <button
              disabled={busy}
              onClick={onDelete}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-medium border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </>
        ) : seller.payoutApproved ? (
          <>
            <button
              disabled={busy || seller.pendingPayoutGHS <= 0}
              onClick={onWithdraw}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Banknote className="w-3.5 h-3.5" /> Withdraw
            </button>
            <button
              disabled={busy}
              onClick={onRevoke}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-medium border border-line-strong text-ink-700 hover:bg-surface-sunken disabled:opacity-50"
            >
              Revoke
            </button>
            <button
              disabled={busy}
              onClick={onDelete}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-medium border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </>
        ) : (
          <>
            <button
              disabled={busy}
              onClick={onApprove}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-semibold bg-ink-900 text-white hover:bg-ink-800 disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              Approve
            </button>
            <button
              disabled={busy}
              onClick={onDelete}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-medium border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function WithdrawModal({ seller, onClose, onDone, onError }) {
  const isSplit = seller.payoutMode === "split";
  const pendingCount = Number(seller.pendingWithdrawalCount || 0);
  const max = Number(seller.pendingPayoutGHS || 0);
  const [amount, setAmount] = useState(max.toFixed(2));
  const [busy, setBusy] = useState(false);

  async function submit() {
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0 || amt > max) {
      return onError(`Enter an amount between GHS 1 and ${ghs(max)}.`);
    }
    setBusy(true);
    try {
      const res = await adminWithdrawForSeller(seller._id, { amountGHS: amt });
      // Backend returns 202 Accepted with pending: true. The transfer
      // hasn't completed yet — Paystack's webhook will confirm.
      onDone(
        res.message ||
          `Payout initiated for ${seller.fullName || seller.email} — GHS ${Number(
            res.amountGHS || amt
          ).toFixed(2)}. Awaiting Paystack confirmation.`
      );
    } catch (err) {
      const reason = err?.reason || err?.body?.reason;
      if (reason === "platform_balance_low") {
        onError(
          "Platform Paystack balance is too low to cover this transfer. Top up first."
        );
      } else if (reason === "transfer_approval_required") {
        onError(
          "Paystack is asking for OTP confirmation. Approve it in the Paystack dashboard, or disable Transfer Approvals."
        );
      } else if (reason === "split_mode") {
        onError(
          "This seller is on automatic payouts — no manual withdrawal is needed."
        );
      } else {
        onError(err.message || "Could not withdraw.");
      }
    } finally {
      setBusy(false);
    }
  }

  if (isSplit) {
    return (
      <div className="fixed inset-0 bg-black/40 grid place-items-center z-50 p-4">
        <Card className="w-full max-w-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display font-semibold text-sm">
              Manual withdrawal
            </h3>
            <button
              onClick={onClose}
              className="p-1 rounded-md hover:bg-surface-sunken"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900 leading-relaxed">
            <p className="font-semibold flex items-center gap-1 mb-1">
              <Zap className="w-3.5 h-3.5" /> Automatic payouts enabled
            </p>
            <p>
              {seller.fullName || seller.email} is on split payouts. Their
              earnings are sent directly to their MoMo by Paystack after each
              order settles. There is nothing to withdraw manually.
            </p>
          </div>
          <div className="mt-4 flex justify-end">
            <Button variant="ghost" onClick={onClose}>
              Close
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/40 grid place-items-center z-50 p-4">
      <Card className="w-full max-w-sm p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-display font-semibold text-sm">
            Withdraw for seller
          </h3>
          <button
            onClick={onClose}
            className="p-1 rounded-md hover:bg-surface-sunken"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-ink-500 mb-3">
          Sending to <strong>{seller.fullName || seller.email}</strong>
          <br />
          {seller.momoNetwork} · {seller.momoNumber}
        </p>
        {pendingCount > 0 && (
          <div className="mb-3 rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-[11px] text-amber-800 leading-relaxed">
            <strong>Heads-up:</strong> this seller has {pendingCount} transfer
            {pendingCount === 1 ? "" : "s"} already in flight. Paystack usually
            confirms within a minute. Re-check before starting a second one.
          </div>
        )}
        <label className="block text-[12px] font-medium text-ink-700 mb-1">
          Amount (max {ghs(max)})
        </label>
        <input
          type="number"
          min="1"
          max={max}
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="w-full h-10 px-3 rounded-md border border-line-strong text-sm bg-white focus:outline-none focus:border-brand-500"
        />
        <p className="mt-2 text-[11px] text-ink-500 leading-relaxed">
          Paystack accepts the request immediately. The transfer confirms
          within a minute — this page auto-refreshes.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy}>
            {busy ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ArrowRight className="w-4 h-4" />
            )}
            {busy ? "Initiating…" : "Initiate payout"}
          </Button>
        </div>
      </Card>
    </div>
  );
}

function ForceResetModal({ order, onClose, onSubmit }) {
  const [targetStatus, setTargetStatus] = useState("accrued");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    try {
      await onSubmit({
        orderId: order.orderId,
        targetStatus,
        note: note.trim() || "Force-reset by admin",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 grid place-items-center z-50 p-4">
      <Card className="w-full max-w-sm p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-display font-semibold text-sm flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-amber-600" />
            Force-reset payout
          </h3>
          <button
            onClick={onClose}
            disabled={busy}
            className="p-1 rounded-md hover:bg-surface-sunken disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-lg bg-slate-50 border border-line-subtle p-3 text-xs mb-3">
          <p className="font-mono text-[11px] text-ink-700 break-all">
            {order.paymentRef || order.orderId}
          </p>
          <p className="mt-1 text-ink-500">
            Amount: <strong>{ghs(order.amountGHS || 0)}</strong>
            {order.paymentModel ? ` · ${order.paymentModel}` : ""}
          </p>
        </div>

        <p className="text-[11px] text-ink-600 mb-3 leading-relaxed">
          Use this only after confirming with Paystack that the transfer
          didn't complete. The order will be reset and the money handled as
          chosen below.
        </p>

        <div className="space-y-2 mb-3">
          <label
            className={`flex items-start gap-2 p-2.5 rounded-lg border cursor-pointer text-xs ${
              targetStatus === "accrued"
                ? "border-emerald-300 bg-emerald-50"
                : "border-line-subtle hover:bg-surface-base"
            }`}
          >
            <input
              type="radio"
              name="resetStatus"
              value="accrued"
              checked={targetStatus === "accrued"}
              onChange={(e) => setTargetStatus(e.target.value)}
              className="mt-0.5"
            />
            <div>
              <p className="font-medium text-ink-900">
                Restore to seller's bucket
              </p>
              <p className="text-[10px] text-ink-500 mt-0.5">
                Money is re-accrued and the next sweep retries the transfer.
              </p>
            </div>
          </label>
          <label
            className={`flex items-start gap-2 p-2.5 rounded-lg border cursor-pointer text-xs ${
              targetStatus === "failed"
                ? "border-rose-300 bg-rose-50"
                : "border-line-subtle hover:bg-surface-base"
            }`}
          >
            <input
              type="radio"
              name="resetStatus"
              value="failed"
              checked={targetStatus === "failed"}
              onChange={(e) => setTargetStatus(e.target.value)}
              className="mt-0.5"
            />
            <div>
              <p className="font-medium text-ink-900">Write off</p>
              <p className="text-[10px] text-ink-500 mt-0.5">
                Mark as permanently failed. No retry. Use only if the money
                is not owed.
              </p>
            </div>
          </label>
        </div>

        <label className="block text-[11px] font-medium text-ink-700 mb-1">
          Note (optional)
        </label>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Why is this being reset?"
          className="w-full h-9 px-3 rounded-md border border-line-strong text-xs bg-white focus:outline-none focus:border-brand-500"
        />

        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy}>
            {busy ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : targetStatus === "accrued" ? (
              <RotateCcw className="w-4 h-4" />
            ) : (
              <Ban className="w-4 h-4" />
            )}
            {busy
              ? "Resetting…"
              : targetStatus === "accrued"
              ? "Restore & retry"
              : "Write off"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
// src/pages/seller/Payouts.jsx
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Wallet,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Banknote,
  RefreshCw,
  Clock3,
  Receipt,
  ArrowRight,
  Info,
  Download,
  Loader2,
  X,
  Zap,
  Hourglass,
} from "lucide-react";
import { Link } from "react-router-dom";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import Toast from "../../components/ui/Toast";
import {
  currentUser,
  setupPayout,
  listOrdersBySeller,
  getPaymentHistory,
  getSellerPayoutBalance,
  withdrawSellerPayout,
  getSellerPayoutSettlements,
} from "../../lib/store";
import { MOMO_NETWORKS } from "../../lib/brand";
import { ghs, normalizeGhPhone, relativeTime } from "../../lib/format";

const MIN_TRANSFER_GHS = 1;

const BLOCKED_COPY = {
  no_balance: "You don't have any balance to withdraw yet.",
  below_minimum: "Your balance is below the minimum withdrawal amount.",
  no_momo: "Add your MoMo payout account below to start withdrawing.",
  pending_review:
    "Your payout account is still being reviewed. We'll email you as soon as it's approved — usually within a few hours.",
  not_approved:
    "Your payout account is still being reviewed. We'll email you as soon as it's approved — usually within a few hours.",
  no_recipient: "Add your MoMo payout account below to start withdrawing.",
  split_mode:
    "Your payouts are automatic. Earnings land in your MoMo as each order settles — no withdrawal is needed.",
  platform_balance_low:
    "Payouts are briefly paused while we reconcile. Please try again shortly.",
  transfer_approval_required:
    "Your payout is pending approval and will be sent automatically once approved.",
  error: "We couldn't check your balance right now. Please try again.",
};

export default function Payouts() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [planPayments, setPlanPayments] = useState([]);
  const [toast, setToast] = useState({ msg: "", type: "success" });
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    momoNetwork: "MTN",
    momoNumber: "",
    momoAccountName: "",
  });

  const [payoutBalance, setPayoutBalance] = useState({
    payoutMode: "escrow_transfer",
    pendingPayoutGHS: 0,
    minimumTransferGHS: MIN_TRANSFER_GHS,
    canWithdraw: false,
    canShowWithdrawButton: false,
    withdrawBlockedReason: "",
    platformHealthy: true,
    recipientSetup: false,
    pendingWithdrawals: [],
    breakdown: [],
    lastSettledPayoutAt: null,
    lastSettledPayoutAmountGHS: 0,
    lastSettledPayoutReference: "",
    lastPayoutAt: null,
    lastPayoutAmountGHS: 0,
    lastPayoutReference: "",
    withdrawalHistory: [],
    noticeCopy: "",
  });
  const [settlements, setSettlements] = useState([]);
  const [balanceLoading, setBalanceLoading] = useState(true);
  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);

  // Auto-refresh handle. When there are pending withdrawals or
  // releasing orders, we poll every 10s until they settle.
  const autoRefreshRef = useRef(null);
  const postWithdrawPollRef = useRef(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const u = await currentUser();
        if (!alive) return;
        if (!u) {
          window.location.href = "/login";
          return;
        }
        setUser(u);
        setForm({
          momoNetwork: u.momoNetwork || "MTN",
          momoNumber: u.momoNumber || "",
          momoAccountName: u.momoAccountName || "",
        });
      } finally {
        if (alive) setBooting(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    try {
      const rows = await listOrdersBySeller();
      setOrders(Array.isArray(rows) ? rows : []);
    } catch {
      setOrders([]);
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  const loadPlanPayments = useCallback(async () => {
    try {
      const rows = await getPaymentHistory();
      setPlanPayments(Array.isArray(rows) ? rows : []);
    } catch {
      setPlanPayments([]);
    }
  }, []);

  const loadPayoutBalance = useCallback(async () => {
    setBalanceLoading(true);
    try {
      const data = await getSellerPayoutBalance();
      setPayoutBalance((prev) => ({ ...prev, ...data }));

      if (data?.payoutMode === "split") {
        const rows = await getSellerPayoutSettlements();
        setSettlements(Array.isArray(rows) ? rows : []);
      } else {
        setSettlements([]);
      }
    } catch (err) {
      setToast({
        msg: err?.message || "Could not refresh balance.",
        type: "error",
      });
    } finally {
      setBalanceLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
    loadPlanPayments();
    loadPayoutBalance();
  }, [loadOrders, loadPlanPayments, loadPayoutBalance]);

  /* -------- Auto-refresh while transfers are pending -------- */
  const hasPendingWithdrawals =
    (payoutBalance.pendingWithdrawals || []).length > 0;
  const hasReleasingOrders = useMemo(
    () => orders.some((o) => o.payoutStatus === "releasing"),
    [orders]
  );

  useEffect(() => {
    if (!hasPendingWithdrawals && !hasReleasingOrders) {
      if (autoRefreshRef.current) {
        clearInterval(autoRefreshRef.current);
        autoRefreshRef.current = null;
      }
      return;
    }
    // Poll every 10s while any transfer is in flight. Stops as soon
    // as the webhook settles the state.
    if (autoRefreshRef.current) return;
    autoRefreshRef.current = setInterval(() => {
      loadPayoutBalance();
      loadOrders();
    }, 10_000);
    return () => {
      if (autoRefreshRef.current) {
        clearInterval(autoRefreshRef.current);
        autoRefreshRef.current = null;
      }
    };
  }, [hasPendingWithdrawals, hasReleasingOrders, loadPayoutBalance, loadOrders]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (autoRefreshRef.current) clearInterval(autoRefreshRef.current);
      if (postWithdrawPollRef.current)
        clearInterval(postWithdrawPollRef.current);
    };
  }, []);

  const stats = useMemo(() => {
    const paid = orders.filter((o) => o.paymentStatus === "paid");
    const released = paid.filter((o) => o.payoutStatus === "released");
    const releasing = paid.filter((o) => o.payoutStatus === "releasing");
    const accrued = paid.filter((o) => o.payoutStatus === "accrued");
    const held = paid.filter((o) => o.payoutStatus === "held");
    const failed = paid.filter((o) => o.payoutStatus === "failed");
    const sum = (list) =>
      list.reduce((s, o) => s + Number(o.sellerPayoutGHS || 0), 0);
    return {
      releasedTotal: sum(released),
      releasingTotal: sum(releasing),
      accruedTotal: sum(accrued),
      heldTotal: sum(held),
      failedTotal: sum(failed),
      releasedCount: released.length,
      releasingCount: releasing.length,
      accruedCount: accrued.length,
      heldCount: held.length,
    };
  }, [orders]);

  const releaseHistory = useMemo(() => {
    return orders
      .filter((o) => o.payoutStatus === "released" && o.payoutAt)
      .sort((a, b) => new Date(b.payoutAt) - new Date(a.payoutAt))
      .slice(0, 10);
  }, [orders]);

  const momoConfigured = !!user?.momoNumber;
  const accruedBalanceGHS = Number(payoutBalance.pendingPayoutGHS || 0);
  const accruedMinimumGHS = Number(
    payoutBalance.minimumTransferGHS || MIN_TRANSFER_GHS
  );
  const canWithdraw = !!payoutBalance.canWithdraw;
  const blockedReason = payoutBalance.withdrawBlockedReason || "";
  const payoutMode = payoutBalance.payoutMode || "escrow_transfer";
  const isSplitMode = payoutMode === "split";
  const platformHealthy = payoutBalance.platformHealthy !== false;

  const settledAt =
    payoutBalance.lastSettledPayoutAt || payoutBalance.lastPayoutAt || null;
  const settledAmount = Number(
    payoutBalance.lastSettledPayoutAmountGHS ??
      payoutBalance.lastPayoutAmountGHS ??
      0
  );
  const pendingList = payoutBalance.pendingWithdrawals || [];

  async function save(e) {
    e.preventDefault();
    setToast({ msg: "" });
    const p = normalizeGhPhone(form.momoNumber);
    if (!p) {
      return setToast({ msg: "Enter a valid Ghana MoMo number.", type: "error" });
    }
    if (!form.momoAccountName.trim()) {
      return setToast({
        msg: "Enter the name registered on your MoMo.",
        type: "error",
      });
    }
    const detailsChanged =
      form.momoNetwork !== (user?.momoNetwork || "") ||
      p !== (user?.momoNumber || "") ||
      form.momoAccountName.trim() !== (user?.momoAccountName || "");
    setSaving(true);
    try {
      await setupPayout({
        momoNetwork: form.momoNetwork,
        momoNumber: p,
        momoAccountName: form.momoAccountName.trim(),
      });
      const fresh = await currentUser();
      if (fresh) setUser(fresh);
      setToast({
        msg: detailsChanged
          ? "MoMo details updated. We'll re-review the new account before withdrawals unlock."
          : "Payout details saved.",
        type: "success",
      });
      await loadPayoutBalance();
    } catch (err) {
      setToast({
        msg: err.message || "Could not save payout details.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  function openWithdraw() {
    if (isSplitMode) {
      setToast({ msg: BLOCKED_COPY.split_mode, type: "success" });
      return;
    }
    if (!canWithdraw) {
      setToast({
        msg: BLOCKED_COPY[blockedReason] || "You can't withdraw right now.",
        type: "error",
      });
      return;
    }
    setWithdrawOpen(true);
  }

  async function doWithdraw(amountGHS) {
    setWithdrawing(true);
    try {
      const res = await withdrawSellerPayout(amountGHS);
      const transferredGHS = Number(res?.amountGHS || amountGHS || 0);
      setToast({
        msg:
          res?.message ||
          `GHS ${transferredGHS.toFixed(
            2
          )} is on its way to your MoMo. You'll get a confirmation SMS shortly.`,
        type: "success",
      });
      setWithdrawOpen(false);

      // Immediate refresh — see the pending state right away.
      await Promise.all([loadPayoutBalance(), loadOrders()]);

      // Then poll for up to 60s while the webhook is in flight.
      if (postWithdrawPollRef.current) {
        clearInterval(postWithdrawPollRef.current);
      }
      let ticks = 0;
      postWithdrawPollRef.current = setInterval(async () => {
        ticks += 1;
        await loadPayoutBalance();
        const stillPending =
          (payoutBalance.pendingWithdrawals || []).length > 0;
        if (!stillPending || ticks >= 12) {
          clearInterval(postWithdrawPollRef.current);
          postWithdrawPollRef.current = null;
        }
      }, 5_000);
    } catch (err) {
      const reason = err?.reason || "";
      const copy =
        BLOCKED_COPY[reason] ||
        err?.message ||
        "Could not withdraw. Please try again.";
      setToast({ msg: copy, type: "error" });
    } finally {
      setWithdrawing(false);
    }
  }

  if (booting) {
    return (
      <div className="max-w-2xl py-16 text-center text-sm text-ink-500">
        Loading your payout settings…
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="max-w-3xl space-y-5">
      <Toast
        message={toast.msg}
        type={toast.type || "success"}
        onClose={() => setToast({ msg: "" })}
      />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-semibold">Payouts</h1>
          <p className="text-sm text-ink-500 mt-0.5">
            Where your earnings land. Keep your MoMo details up to date.
          </p>
        </div>
        <Link
          to="/seller/orders"
          className="text-xs font-medium text-brand-600 hover:underline"
        >
          View orders →
        </Link>
      </div>

      {/* Status banner */}
      <Card
        className={`p-4 sm:p-5 ${
          isSplitMode
            ? "bg-emerald-50 border-emerald-200"
            : canWithdraw && platformHealthy
            ? "bg-emerald-50 border-emerald-200"
            : "bg-amber-50 border-amber-200"
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-9 h-9 rounded-lg grid place-items-center flex-shrink-0 ${
              isSplitMode || (canWithdraw && platformHealthy)
                ? "bg-emerald-100 text-emerald-700"
                : "bg-amber-100 text-amber-700"
            }`}
          >
            {isSplitMode ? (
              <Zap className="w-4 h-4" />
            ) : canWithdraw && platformHealthy ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <AlertCircle className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            {isSplitMode ? (
              <>
                <p className="text-sm font-semibold text-emerald-900">
                  Automatic payouts active
                </p>
                <p className="text-xs text-emerald-800 mt-0.5 leading-relaxed">
                  Your MoMo is set up. Each order's payout is sent to your
                  MoMo by us after the payment settles — no withdrawal
                  needed. You can still see all settlements below.
                </p>
              </>
            ) : canWithdraw && platformHealthy ? (
              <>
                <p className="text-sm font-semibold text-emerald-900">
                  Payout account ready
                </p>
                <p className="text-xs text-emerald-800 mt-0.5 leading-relaxed">
                  Your MoMo is set up and approved. Withdraw anytime — money lands
                  in your mobile money account.
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold text-amber-900">
                  {!platformHealthy
                    ? "Payouts are briefly paused"
                    : momoConfigured
                    ? "Your payout account is under review"
                    : "Add your MoMo to receive money"}
                </p>
                <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
                  {!platformHealthy
                    ? "We're reconciling our payment account. Withdrawals will resume shortly — your money is safe."
                    : momoConfigured
                    ? "We're verifying your MoMo details. This usually takes a few hours. We'll notify you as soon as withdrawals are enabled."
                    : "Enter your mobile money details below. Once verified, you can withdraw your earnings directly to your MoMo."}
                </p>
              </>
            )}
          </div>
        </div>
      </Card>

      {/* Balance / earnings card */}
      <Card
        className={`p-5 ${
          isSplitMode || (canWithdraw && platformHealthy)
            ? "bg-gradient-to-br from-emerald-50 to-white border-emerald-200"
            : "bg-white"
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-11 h-11 rounded-xl grid place-items-center flex-shrink-0 ${
                isSplitMode || (canWithdraw && platformHealthy)
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-surface-sunken text-ink-600"
              }`}
            >
              <Banknote className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">
                {isSplitMode
                  ? "Earnings (paid automatically)"
                  : "Available balance"}
              </p>
              <p className="mt-1 text-3xl font-display font-semibold text-ink-900">
                {balanceLoading ? "—" : ghs(accruedBalanceGHS)}
              </p>
              <p className="mt-1 text-[11px] text-ink-500 leading-relaxed">
                {payoutBalance.noticeCopy ||
                  (isSplitMode
                    ? "Sent directly to your MoMo as each order settles."
                    : canWithdraw
                    ? "Withdraw any amount, or all of it. Money lands in your MoMo."
                    : BLOCKED_COPY[blockedReason] ||
                      `The minimum withdrawal is ${ghs(accruedMinimumGHS)}.`)}
              </p>
              {settledAt && (
                <p className="mt-2 text-[10px] text-ink-400">
                  Last settled payout: {ghs(settledAmount)} on{" "}
                  {relativeTime(settledAt)}
                </p>
              )}
              {pendingList.length > 0 && (
                <p className="mt-1 text-[10px] text-amber-700 inline-flex items-center gap-1">
                  <Hourglass className="w-3 h-3" />
                  Processing: {ghs(
                    pendingList.reduce(
                      (s, p) => s + Number(p.amountGHS || 0),
                      0
                    )
                  )}{" "}
                  — SMS within minutes
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col items-end gap-2">
            {isSplitMode ? (
              <span className="inline-flex items-center gap-2 h-10 px-4 rounded-lg text-sm font-semibold bg-emerald-100 text-emerald-700">
                <Zap className="w-4 h-4" />
                Automatic
              </span>
            ) : (
              <button
                type="button"
                onClick={openWithdraw}
                disabled={withdrawing || !canWithdraw || !platformHealthy}
                className={`inline-flex items-center gap-2 h-10 px-4 rounded-lg text-sm font-semibold transition ${
                  canWithdraw && platformHealthy
                    ? "bg-emerald-600 text-white hover:bg-emerald-700"
                    : "bg-surface-sunken text-ink-400 cursor-not-allowed"
                }`}
              >
                {withdrawing ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                {withdrawing ? "Sending…" : "Withdraw"}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                loadPayoutBalance();
                loadOrders();
              }}
              className="inline-flex items-center gap-1 text-[11px] text-ink-500 hover:text-ink-700"
            >
              <RefreshCw
                className={`w-3 h-3 ${balanceLoading ? "animate-spin" : ""}`}
              />
              Refresh balance
            </button>
          </div>
        </div>

        {payoutBalance.breakdown?.length > 0 && (
          <div className="mt-4 pt-4 border-t border-line-subtle">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-500 mb-2">
              Your MoMo
            </p>
            <div className="space-y-1.5">
              {payoutBalance.breakdown.map((b, i) => (
                <div
                  key={`${b.network}-${b.accountNumber}-${i}`}
                  className="flex items-center justify-between gap-3 text-xs"
                >
                  <span className="text-ink-600 truncate">
                    {b.network || "MoMo"} · {b.accountNumber || "—"}
                    {b.accountName ? ` · ${b.accountName}` : ""}
                  </span>
                  <span className="font-semibold text-ink-900 shrink-0">
                    {ghs(b.amountGHS || 0)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>

      {/* Pending transfers — Paystack accepted, not yet confirmed */}
      {pendingList.length > 0 && (
        <Card className="p-4 sm:p-5 bg-amber-50 border-amber-200">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg grid place-items-center bg-amber-100 text-amber-700 flex-shrink-0">
              <Hourglass className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-amber-900">
                {pendingList.length === 1
                  ? "1 transfer in progress"
                  : `${pendingList.length} transfers in progress`}
              </p>
              <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
                Paystack is sending the money to your MoMo. You'll get a
                confirmation SMS from your network in the next few minutes.
              </p>
              <div className="mt-3 space-y-1.5">
                {pendingList.map((p, i) => (
                  <div
                    key={`${p.transferCode || p.reference || i}`}
                    className="flex items-center justify-between gap-3 text-xs bg-white/70 rounded-md px-2.5 py-1.5"
                  >
                    <span className="text-amber-900 truncate">
                      {ghs(p.amountGHS || 0)}
                      {p.initiatedBy === "admin" ? " · by admin" : ""}
                    </span>
                    <span className="text-amber-700 shrink-0 text-[11px]">
                      {p.requestedAt ? relativeTime(p.requestedAt) : "just now"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Card>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <StatCard
          icon={Banknote}
          label={isSplitMode ? "Paid out (auto)" : "Paid out"}
          value={ghs(stats.releasedTotal)}
          sub={`${stats.releasedCount} order${stats.releasedCount === 1 ? "" : "s"}`}
          tone="emerald"
        />
        <StatCard
          icon={Clock3}
          label={isSplitMode ? "Settling" : "In escrow"}
          value={ghs(
            isSplitMode
              ? stats.releasingTotal + stats.heldTotal
              : stats.releasingTotal + stats.accruedTotal + stats.heldTotal
          )}
          sub={
            stats.releasingCount > 0
              ? `${stats.releasingCount} releasing now`
              : `${stats.accruedCount + stats.heldCount} order${
                  stats.accruedCount + stats.heldCount === 1 ? "" : "s"
                } awaiting delivery`
          }
          tone="amber"
        />
      </div>

      {/* MoMo setup form */}
      <Card className="p-5">
        <div className="flex items-center gap-2 mb-4">
          <Wallet className="w-4 h-4 text-brand-600" />
          <h2 className="font-display font-semibold text-sm">
            {momoConfigured ? "Update MoMo details" : "Set up MoMo payout"}
          </h2>
        </div>
        <form onSubmit={save} className="space-y-4">
          <div>
            <label className="block text-[13px] font-medium text-ink-700 mb-1.5">
              MoMo network
            </label>
            <select
              value={form.momoNetwork}
              onChange={(e) =>
                setForm((f) => ({ ...f, momoNetwork: e.target.value }))
              }
              className="w-full h-10 px-3 rounded-md border border-line-strong text-sm bg-white focus:outline-none focus:border-brand-500"
            >
              {MOMO_NETWORKS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <Input
            label="MoMo number"
            value={form.momoNumber}
            onChange={(e) =>
              setForm((f) => ({ ...f, momoNumber: e.target.value }))
            }
            placeholder="0244123456"
            hint="Every payout will be sent to this number."
          />
          <Input
            label="Account holder name"
            value={form.momoAccountName}
            onChange={(e) =>
              setForm((f) => ({ ...f, momoAccountName: e.target.value }))
            }
            placeholder="The name registered on this MoMo"
            hint="Must exactly match the name registered on your MoMo."
          />
          {momoConfigured && (
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-[11px] text-amber-800 leading-relaxed">
              <strong>Heads-up:</strong> Changing your MoMo details will trigger a
              fresh review. Orders that have already been paid out stay on the
              old number; only future payouts go to the new one.
            </div>
          )}
          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>
              <Wallet className="w-4 h-4" />
              {saving
                ? "Saving…"
                : momoConfigured
                ? "Update MoMo details"
                : "Save payout details"}
            </Button>
          </div>
        </form>
      </Card>

      {/* Recent payouts / withdrawals */}
      <Card className="p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-brand-600" />
            <h2 className="font-display font-semibold text-sm">
              {isSplitMode ? "Recent payouts" : "Recent withdrawals"}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              loadPayoutBalance();
              loadOrders();
            }}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-line-strong text-[11px] font-medium text-ink-700 hover:bg-surface-sunken"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${
                balanceLoading ? "animate-spin" : ""
              }`}
            />
            Refresh
          </button>
        </div>

        {isSplitMode ? (
          settlements.length === 0 ? (
            <div className="py-8 text-center">
              <Banknote className="w-8 h-8 text-ink-300 mx-auto mb-2" />
              <p className="text-sm font-medium text-ink-900">
                No payouts yet
              </p>
              <p className="text-xs text-ink-500 mt-1 max-w-sm mx-auto">
                Your first payout will arrive in your MoMo the next business
                day after your first paid order settles.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-line-subtle">
              {settlements.slice(0, 10).map((s, i) => (
                <div
                  key={`${s.reference || i}-${s.at}`}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink-900">
                      Payout to MoMo
                    </p>
                    <p className="text-[11px] text-ink-500">
                      {s.at ? relativeTime(s.at) : "—"}
                      {s.destination ? ` · ${s.destination}` : ""}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p
                      className={`text-sm font-semibold ${
                        s.status === "success"
                          ? "text-emerald-700"
                          : s.status === "failed"
                          ? "text-rose-700"
                          : "text-amber-700"
                      }`}
                    >
                      +{ghs(s.amountGHS || 0)}
                    </p>
                    <p className="text-[10px] text-ink-400 capitalize">
                      {s.status || "pending"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : payoutBalance.withdrawalHistory.length === 0 ? (
          <div className="py-8 text-center">
            <Banknote className="w-8 h-8 text-ink-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-ink-900">No withdrawals yet</p>
            <p className="text-xs text-ink-500 mt-1 max-w-sm mx-auto">
              Once your balance is approved and above {ghs(MIN_TRANSFER_GHS)}, you
              can withdraw any amount. Every withdrawal shows up here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-line-subtle">
            {payoutBalance.withdrawalHistory.map((w, i) => {
              const status = w.status || "pending";
              const label =
                status === "success"
                  ? "Sent"
                  : status === "failed"
                  ? "Failed"
                  : "Processing";
              const dotCls =
                status === "success"
                  ? "bg-emerald-500"
                  : status === "failed"
                  ? "bg-rose-500"
                  : "bg-amber-500 animate-pulse";
              const textCls =
                status === "success"
                  ? "text-emerald-700"
                  : status === "failed"
                  ? "text-rose-700"
                  : "text-amber-700";
              return (
                <div
                  key={`${w.reference || i}-${w.requestedAt}`}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink-900 inline-flex items-center gap-2">
                      <span className={`w-1.5 h-1.5 rounded-full ${dotCls}`} />
                      Withdrawal to MoMo
                    </p>
                    <p className="text-[11px] text-ink-500">
                      {relativeTime(w.requestedAt)}
                      {w.initiatedBy === "admin" ? " · by admin" : ""}
                      {status === "failed" && w.error
                        ? ` · ${w.error}`
                        : ""}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className={`text-sm font-semibold ${textCls}`}>
                      −{ghs(w.amountGHS || 0)}
                    </p>
                    <p className={`text-[10px] ${textCls}`}>
                      {label}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {releaseHistory.length > 0 && (
        <Card className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <ShieldCheck className="w-4 h-4 text-brand-600" />
            <h2 className="font-display font-semibold text-sm">
              Released orders
            </h2>
          </div>
          <div className="divide-y divide-line-subtle">
            {releaseHistory.map((o) => (
              <div
                key={o._id || o.paymentRef}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink-900 truncate">
                    {o.productName || "Order"}
                  </p>
                  <p className="text-[11px] text-ink-500">
                    {relativeTime(o.payoutAt)}
                  </p>
                </div>
                <p className="text-sm font-semibold text-emerald-700 flex-shrink-0">
                  +{ghs(o.sellerPayoutGHS || 0)}
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {planPayments.length > 0 && (
        <Card className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <Receipt className="w-4 h-4 text-brand-600" />
            <h2 className="font-display font-semibold text-sm">Plan charges</h2>
          </div>
          <p className="text-[11px] text-ink-500 mb-3 leading-relaxed">
            What you've paid Emco for your seller plan. Separate from order money.
          </p>
          <div className="divide-y divide-line-subtle">
            {planPayments.slice(0, 5).map((p) => (
              <div
                key={p._id || p.reference}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink-900">
                    {p.planName || p.planId}
                  </p>
                  <p className="text-[11px] text-ink-500 truncate">
                    {p.reference ? `ref ${String(p.reference).slice(-8)}` : p.action}
                  </p>
                </div>
                <p className="text-sm font-semibold text-ink-900 flex-shrink-0">
                  −{ghs(p.amountGHS || 0)}
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card className="p-5 bg-surface-sunken border-0">
        <h2 className="font-medium mb-2 flex items-center gap-2">
          <Info className="w-4 h-4 text-ink-500" />
          How payouts work
        </h2>
        <ul className="text-sm text-ink-600 space-y-2 list-disc list-inside">
          <li>
            Buyers pay into escrow. Money is held until{" "}
            <strong>both you and the buyer</strong> confirm delivery.
          </li>
          {isSplitMode ? (
            <li>
              Once released, we send the money directly to your MoMo — usually
              the next business day. <strong>No withdrawal needed.</strong>
            </li>
          ) : (
            <li>
              Once released, it lands in your <strong>available balance</strong>.
              Withdraw any amount from {ghs(MIN_TRANSFER_GHS)} upward — the rest
              stays until you need it.
            </li>
          )}
          <li>
            When you withdraw, Paystack sends the money to your MoMo. You'll
            get a confirmation SMS from your network within a few minutes.
          </li>
          <li>
            If the buyer never confirms, our system auto-confirms after 7 days
            and releases the payout to you.
          </li>
          <li>
            Your commission rate (
            {((user.commissionRate || 0.05) * 100).toFixed(0)}%) is set by your
            plan. Upgrade to keep more of each sale.
          </li>
        </ul>
      </Card>

      {withdrawOpen && (
        <WithdrawModal
          max={accruedBalanceGHS}
          min={accruedMinimumGHS}
          busy={withdrawing}
          onClose={() => setWithdrawOpen(false)}
          onSubmit={(amt) => doWithdraw(amt)}
        />
      )}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, sub, tone }) {
  const tones = {
    emerald: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    slate: "bg-surface-sunken text-ink-600",
  };
  return (
    <div className="rounded-2xl border border-line-subtle bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">
          {label}
        </span>
        <span
          className={`w-8 h-8 rounded-lg grid place-items-center ${
            tones[tone] || tones.slate
          }`}
        >
          <Icon className="w-4 h-4" />
        </span>
      </div>
      <p className="mt-2 text-xl font-display font-semibold text-ink-900">{value}</p>
      <p className="mt-0.5 text-[11px] text-ink-500">{sub}</p>
    </div>
  );
}

function WithdrawModal({ max, min, busy, onClose, onSubmit }) {
  const [amount, setAmount] = useState(Number(max).toFixed(2));
  const numeric = Number(amount);
  const invalid =
    !Number.isFinite(numeric) || numeric < min || numeric > Number(max);

  function submit() {
    if (invalid) return;
    onSubmit(Number(numeric.toFixed(2)));
  }

  return (
    <div className="fixed inset-0 bg-black/40 grid place-items-center z-50 p-4">
      <Card className="w-full max-w-sm p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-display font-semibold text-sm">Withdraw to MoMo</h3>
          <button
            onClick={onClose}
            className="p-1 rounded-md hover:bg-surface-sunken"
            disabled={busy}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-ink-500 mb-3">
          Available: <strong>{ghs(Number(max))}</strong>
          <br />
          Minimum withdrawal: {ghs(min)}
        </p>
        <label className="block text-[12px] font-medium text-ink-700 mb-1">
          Amount
        </label>
        <input
          type="number"
          min={min}
          max={max}
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="w-full h-10 px-3 rounded-md border border-line-strong text-sm bg-white focus:outline-none focus:border-brand-500"
        />
        {invalid && (
          <p className="text-[11px] text-rose-700 mt-1">
            Enter an amount between {ghs(min)} and {ghs(Number(max))}.
          </p>
        )}
        <p className="mt-3 text-[11px] text-ink-500 leading-relaxed">
          You'll get a confirmation SMS from your network within a few minutes.
          The status below the button will update from "Processing" to "Sent"
          once Paystack confirms the transfer.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy || invalid}>
            {busy ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ArrowRight className="w-4 h-4" />
            )}
            {busy ? "Initiating…" : "Initiate withdrawal"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
// frontend/src/pages/seller/Plan.jsx
import { useEffect, useState } from "react";
import {
  Check,
  Crown,
  AlertCircle,
  ArrowRight,
  Clock,
  Shield,
  Smartphone,
  Lock,
  Sparkles,
  CreditCard,
  Receipt,
  XCircle,
  PlayCircle,
  PauseCircle,
  Info,
} from "lucide-react";
import { Link } from "react-router-dom";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Toast from "../../components/ui/Toast";
import Modal from "../../components/ui/Modal";
import {
  currentUser,
  initializePlan,
  verifyPlan,
  activateFreePlan,
  getPaymentHistory,
  setAutoRenew,
  isAutoRenewing,
} from "../../lib/store";
import {
  PRICING_PLANS,
  PAYSTACK_PUBLIC_KEY,
  BRAND,
  getPlan,
  commissionLabel,
  daysRemaining,
  effectivePlanId,
} from "../../lib/brand";
import { ghs } from "../../lib/format";

export default function SellerPlan() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [history, setHistory] = useState([]);

  const [toast, setToast] = useState({ msg: "", type: "success" });
  const [tick, setTick] = useState(0);
  const [pendingPlanId, setPendingPlanId] = useState(null);
  const [paying, setPaying] = useState(false);

  // Cancellation modals
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelNowOpen, setCancelNowOpen] = useState(false);
  const [cancelNowConfirm, setCancelNowConfirm] = useState("");
  const [downgradeOpen, setDowngradeOpen] = useState(false);

  /* -------- boot: load user + payments -------- */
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
        const h = await getPaymentHistory();
        if (!alive) return;
        setHistory(h || []);
        setBooting(false);
      } catch (err) {
        console.error("Plan boot error:", err);
        if (!alive) return;
        setBooting(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [tick]);

  /* Auto-refresh countdown every 60s */
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 60 * 1000);
    return () => clearInterval(id);
  }, []);

  function showToast(msg, type = "success") {
    setToast({ msg, type });
  }

  async function refreshUserAndHistory() {
    try {
      const u = await currentUser();
      if (u) setUser(u);
      const h = await getPaymentHistory();
      setHistory(h || []);
    } catch (err) {
      console.warn("refreshUserAndHistory failed:", err);
    }
  }

  if (booting) {
    return (
      <div className="w-full max-w-6xl mx-auto px-1 sm:px-0 py-16 text-center">
        <p className="text-sm text-ink-500">Loading plan…</p>
      </div>
    );
  }

  if (!user) return null;

  const currentPlanId = effectivePlanId(user);
  const currentPlan = getPlan(currentPlanId);
  const days = daysRemaining(user.planExpiresAt);
  const expired = days !== null && days <= 0;
  const expiringSoon = days !== null && days > 0 && days <= 3;
  const isFree = currentPlanId === "free";
  const autoRenewing = isAutoRenewing(user);
  const cancelled = !isFree && !expired && !autoRenewing;

  const lastPayment = history[0];

  function openPlan(planId) {
    if (planId === "free") {
      setDowngradeOpen(true);
      return;
    }
    setPendingPlanId(planId);
  }

  /* ---------------- PAY FOR A PLAN ----------------
     Flow:
       1. Backend creates the reference and the amount (initializePlan).
       2. Paystack iframe opens with that reference.
       3. Paystack callback (plain function) calls verifyPlan.
       4. Backend verifies with Paystack and activates the plan.
     The frontend never invents a reference and never records a payment.
  */
  async function payAndActivate() {
    const planId = pendingPlanId;
    if (!planId) return;
    const plan = getPlan(planId);
    if (!plan || plan.priceGHS <= 0) return;

    if (!window.PaystackPop) {
      showToast("Payment system unavailable. Refresh and try again.", "error");
      return;
    }

    setPaying(true);
    let initialized;
    try {
      initialized = await initializePlan(planId);
    } catch (err) {
      setPaying(false);
      showToast(err.message || "Could not start payment.", "error");
      return;
    }
    const reference = initialized?.reference;
    if (!reference) {
      setPaying(false);
      showToast("Backend did not return a payment reference.", "error");
      return;
    }

    const handler = window.PaystackPop.setup({
      key: PAYSTACK_PUBLIC_KEY,
      email: user.email,
      amount: Math.round(plan.priceGHS * 100),
      currency: "GHS",
      channels: ["mobile_money", "card"],
      ref: reference,
      metadata: {
        custom_fields: [
          {
            display_name: "Plan",
            variable_name: "plan",
            value: `${plan.name} · ${BRAND.name}`,
          },
          {
            display_name: "Seller",
            variable_name: "seller",
            value: user.email,
          },
        ],
      },
      // Paystack requires a PLAIN function — NOT async.
      callback: function (response) {
        (async () => {
          try {
            const result = await verifyPlan(response.reference);
            if (result?.user) {
              setUser(result.user);
            }
            const h = await getPaymentHistory();
            setHistory(h || []);
            setPendingPlanId(null);
            showToast(
              `${plan.name} plan activated${
                response.reference
                  ? ` (ref ${String(response.reference).slice(-8)})`
                  : ""
              }.`,
              "success"
            );
          } catch (err) {
            showToast(
              err.message || "Payment verified but activation failed.",
              "error"
            );
          } finally {
            setPaying(false);
          }
        })();
      },
      onClose: function () {
        setPaying(false);
        showToast("Payment window closed. Nothing was charged.", "error");
      },
    });
    handler.openIframe();
  }

  /* ---------------- CANCEL (auto-renew OFF) ---------------- */
  async function confirmCancelAutoRenew() {
    try {
      await setAutoRenew(user.email, false);
      setCancelOpen(false);
      showToast(
        `Auto-renewal cancelled. Your ${currentPlan.name} plan stays active until ${formatExpiry(
          user.planExpiresAt
        )}.`,
        "success"
      );
      await refreshUserAndHistory();
    } catch (e) {
      showToast(e.message || "Could not cancel. Try again.", "error");
    }
  }

  /* ---------------- RESUME (auto-renew back ON) ---------------- */
  async function resumeAutoRenew() {
    try {
      await setAutoRenew(user.email, true);
      showToast(
        "Auto-renewal resumed. We'll remind you before renewal.",
        "success"
      );
      await refreshUserAndHistory();
    } catch (e) {
      showToast(e.message || "Could not resume. Try again.", "error");
    }
  }

  /* ---------------- CANCEL NOW (immediate downgrade) ----------------
     Uses the backend /payments/activate-free endpoint so the plan
     change is written server-side, not by the browser.
  */
  async function confirmDowngrade() {
    try {
      await activateFreePlan();
    } catch (err) {
      showToast(err.message || "Could not switch to Free plan.", "error");
      return;
    }
    try {
      await setAutoRenew(user.email, false);
    } catch {
      /* best-effort */
    }
    setDowngradeOpen(false);
    setCancelNowOpen(false);
    setCancelNowConfirm("");
    showToast(
      "Switched to Free plan. Commission is now 5% per sale. Unused days are non-refundable.",
      "success"
    );
    await refreshUserAndHistory();
  }

  return (
    <div className="w-full max-w-6xl mx-auto space-y-5 sm:space-y-6 px-1 sm:px-0">
      <Toast
        message={toast.msg}
        type={toast.type}
        onClose={() => setToast({ msg: "" })}
      />

      {/* ============ HEADER ============ */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-display font-semibold text-ink-900">
            Plan & commission
          </h1>
          <p className="text-xs sm:text-sm text-ink-500 mt-0.5 leading-relaxed">
            Your plan controls your commission rate and store limits. Extend,
            change, or cancel any time.
          </p>
        </div>
        <Link to="/seller/payments" className="sm:flex-shrink-0">
          <Button variant="secondary" size="sm" className="w-full sm:w-auto">
            <Receipt className="w-4 h-4" />
            Payment history
          </Button>
        </Link>
      </div>

      {/* ============ CURRENT PLAN BANNER ============ */}
      <Card
        className={`p-4 sm:p-5 relative overflow-hidden ${
          isFree
            ? "bg-white"
            : expired
            ? "bg-red-50 border-red-200"
            : cancelled
            ? "bg-amber-50 border-amber-200"
            : "bg-ink-900 text-white border-ink-900"
        }`}
      >
        {!isFree && !expired && !cancelled && (
          <div className="absolute inset-0 opacity-20 pointer-events-none">
            <div className="absolute -top-24 -right-24 w-64 h-64 bg-brand-500 rounded-full blur-[80px]" />
          </div>
        )}

        <div className="relative">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3 sm:gap-4 min-w-0">
              <div
                className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl grid place-items-center flex-shrink-0 ${
                  isFree
                    ? "bg-brand-50 text-brand-600"
                    : expired
                    ? "bg-red-100 text-red-600"
                    : cancelled
                    ? "bg-amber-100 text-amber-700"
                    : "bg-white/15 text-white"
                }`}
              >
                {isFree ? (
                  <Sparkles className="w-4 h-4 sm:w-5 sm:h-5" />
                ) : expired ? (
                  <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5" />
                ) : cancelled ? (
                  <PauseCircle className="w-4 h-4 sm:w-5 sm:h-5" />
                ) : (
                  <Crown className="w-4 h-4 sm:w-5 sm:h-5" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className={`text-[10px] uppercase tracking-wider font-medium ${
                    isFree
                      ? "text-ink-500"
                      : expired
                      ? "text-red-600"
                      : cancelled
                      ? "text-amber-700"
                      : "text-white/60"
                  }`}
                >
                  {cancelled ? "Plan cancelled" : "Your current plan"}
                </p>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2
                    className={`font-display font-semibold text-lg sm:text-xl ${
                      isFree
                        ? "text-ink-900"
                        : expired
                        ? "text-red-900"
                        : cancelled
                        ? "text-amber-900"
                        : "text-white"
                    }`}
                  >
                    {currentPlan.name}
                  </h2>
                  <span
                    className={`text-[10px] sm:text-[11px] font-medium px-2 h-5 rounded-full inline-flex items-center ${
                      isFree
                        ? "bg-surface-sunken text-ink-700"
                        : expired
                        ? "bg-red-100 text-red-700"
                        : cancelled
                        ? "bg-amber-100 text-amber-800"
                        : "bg-white/15 text-white"
                    }`}
                  >
                    {commissionLabel(currentPlanId)}
                  </span>
                </div>
                {!isFree && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] sm:text-xs">
                    <span
                      className={
                        expired
                          ? "text-red-700"
                          : cancelled
                          ? "text-amber-800"
                          : "text-white/70"
                      }
                    >
                      {expired ? (
                        <>Expired {formatExpiry(user.planExpiresAt)}</>
                      ) : cancelled ? (
                        <>
                          Active until{" "}
                          <strong>{formatExpiry(user.planExpiresAt)}</strong> ·
                          won't renew
                        </>
                      ) : (
                        <>
                          <Clock className="w-3 h-3 inline mr-1" />
                          Expires in {formatCountdown(days)} ·{" "}
                          {formatExpiry(user.planExpiresAt)}
                        </>
                      )}
                    </span>
                  </div>
                )}
                {isFree && (
                  <p className="text-[11px] sm:text-xs text-ink-500 mt-1.5 leading-relaxed">
                    No monthly fee. 5% commission per sale. Upgrade anytime to
                    keep more of every sale.
                  </p>
                )}
              </div>
            </div>

            {!isFree && (
              <div className="flex items-center gap-2 flex-shrink-0 w-full sm:w-auto">
                {cancelled ? (
                  <Button
                    onClick={resumeAutoRenew}
                    variant="secondary"
                    size="sm"
                    className="w-full sm:w-auto"
                  >
                    <PlayCircle className="w-3.5 h-3.5" />
                    Resume plan
                  </Button>
                ) : (
                  <Button
                    onClick={() => setPendingPlanId(currentPlanId)}
                    variant={expired ? "primary" : "secondary"}
                    size="sm"
                    className="w-full sm:w-auto"
                  >
                    {expired ? "Renew now" : "Extend plan"}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            )}
          </div>

          {(expired || expiringSoon) && !cancelled && (
            <div
              className={`mt-3 sm:mt-4 rounded-lg p-2.5 sm:p-3 text-[11px] sm:text-xs leading-relaxed ${
                expired
                  ? "bg-white/80 border border-red-200 text-red-800"
                  : "bg-white/10 border border-white/15 text-white/80"
              }`}
            >
              {expired
                ? `Your ${currentPlan.name} plan has expired. You're now on the Free plan rate (5% commission). Renew to return to ${(
                    currentPlan.commission * 100
                  ).toFixed(0)}%.`
                : `Your ${currentPlan.name} plan expires in ${formatCountdown(
                    days
                  )}. Extend before ${formatExpiry(
                    user.planExpiresAt
                  )} to keep ${(
                    currentPlan.commission * 100
                  ).toFixed(0)}% commission without interruption.`}
            </div>
          )}

          {cancelled && (
            <div className="mt-3 sm:mt-4 rounded-lg p-2.5 sm:p-3 text-[11px] sm:text-xs leading-relaxed bg-white border border-amber-200 text-amber-900">
              <strong>Heads-up:</strong> auto-renewal is off. Your{" "}
              {currentPlan.name} benefits stay active until{" "}
              <strong>{formatExpiry(user.planExpiresAt)}</strong>, then your
              account drops to Free (5% commission). No refund is issued for
              unused days. You can resume or renew any time before expiry.
            </div>
          )}
        </div>
      </Card>

      {/* ============ CANCELLATION & RENEWAL CARD ============ */}
      {!isFree && (
        <Card className="p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-surface-sunken text-ink-700 grid place-items-center flex-shrink-0">
              <PauseCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="font-display font-semibold text-ink-900 text-sm">
                Cancellation & renewal
              </h2>
              <p className="text-[11px] sm:text-xs text-ink-500 mt-0.5 mb-3 leading-relaxed">
                Two ways to stop your plan. We recommend the first — you keep
                every day you've paid for.
              </p>

              <div className="space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 p-3 rounded-lg border border-line-subtle bg-surface-base">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-medium text-ink-900 flex items-center gap-1.5 flex-wrap">
                      Cancel auto-renewal{" "}
                      <span className="text-[9px] sm:text-[10px] font-semibold bg-brand-50 text-brand-700 border border-brand-200 px-1.5 h-4 rounded-full inline-flex items-center">
                        RECOMMENDED
                      </span>
                    </p>
                    <p className="text-[11px] text-ink-600 mt-0.5 leading-relaxed">
                      Keep your {currentPlan.name} benefits until{" "}
                      <strong>{formatExpiry(user.planExpiresAt)}</strong>, then
                      drop to Free. No refund needed, no days lost.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setCancelOpen(true)}
                    disabled={cancelled || expired}
                    className="w-full sm:w-auto sm:flex-shrink-0"
                  >
                    <PauseCircle className="w-3.5 h-3.5" />
                    {cancelled ? "Already cancelled" : "Cancel renewal"}
                  </Button>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 p-3 rounded-lg border border-red-200 bg-red-50">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-medium text-red-800">
                      Switch to Free now
                    </p>
                    <p className="text-[11px] text-red-700 mt-0.5 leading-relaxed">
                      Ends your plan immediately. Commission goes to 5% per
                      sale. Remaining days are forfeited — no refund.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setCancelNowOpen(true)}
                    className="!border-red-300 !text-red-700 hover:!bg-red-100 w-full sm:w-auto sm:flex-shrink-0"
                    disabled={expired}
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    End now
                  </Button>
                </div>
              </div>

              {!cancelled && !expired && (
                <p className="mt-3 text-[11px] text-ink-500 leading-relaxed">
                  <Info className="w-3 h-3 inline mr-1 text-ink-400" />
                  If you do nothing, your plan will automatically renew at
                  expiry. You'll get a reminder 3 days before.
                </p>
              )}
            </div>
          </div>
        </Card>
      )}

      {/* ============ LAST PAYMENT STRIP ============ */}
      {lastPayment && (
        <Card className="p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-brand-50 text-brand-600 grid place-items-center flex-shrink-0">
              <Receipt className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium text-ink-900">
                Last payment: {ghs(lastPayment.amountGHS)}
              </p>
              <p className="text-[11px] text-ink-500 truncate">
                {lastPayment.planName} ·{" "}
                {formatExpiry(lastPayment.paidAt || lastPayment.createdAt)}
                {lastPayment.reference
                  ? ` · ref ${lastPayment.reference.slice(-8)}`
                  : ""}
              </p>
            </div>
          </div>
          <Link to="/seller/payments" className="sm:flex-shrink-0">
            <Button variant="secondary" size="sm" className="w-full sm:w-auto">
              View all payments
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </Card>
      )}

      {/* ============ PLAN GRID ============ */}
      <div>
        <div className="mb-3 sm:mb-4">
          <h2 className="font-display font-semibold text-base sm:text-lg text-ink-900">
            {isFree
              ? "Upgrade to keep more of every sale"
              : "Change or extend your plan"}
          </h2>
          <p className="text-[11px] sm:text-sm text-ink-500 mt-0.5 leading-relaxed">
            Lower commission means you keep more of each sale. Extending the
            same plan stacks time on top of your current expiry.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
          {PRICING_PLANS.map((p) => (
            <PlanTile
              key={p.id}
              plan={p}
              isCurrent={p.id === currentPlanId && !expired}
              expired={expired && p.id === currentPlanId}
              cancelled={cancelled && p.id === currentPlanId}
              onSelect={() => openPlan(p.id)}
            />
          ))}
        </div>
      </div>

      {/* ============ INFO STRIP ============ */}
      <Card className="p-4 sm:p-5 bg-surface-base">
        <h3 className="font-display font-semibold text-sm text-ink-900 mb-3">
          What every plan includes
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 text-[11px] sm:text-xs text-ink-700">
          {[
            "Professional storefront with cover, avatar, and socials",
            "MoMo, Telecel, AirtelTigo, and card payments",
            "Delivery options at checkout",
            "Funds settle straight to your MoMo — we never hold it",
          ].map((f) => (
            <div key={f} className="flex items-start gap-2">
              <Check className="w-3.5 h-3.5 text-brand-600 mt-0.5 flex-shrink-0" />
              <span className="leading-relaxed">{f}</span>
            </div>
          ))}
        </div>
      </Card>

      {/* ============ PAY MODAL ============ */}
      <ConfirmPlanModal
        open={!!pendingPlanId}
        planId={pendingPlanId}
        onClose={() => !paying && setPendingPlanId(null)}
        onPay={payAndActivate}
        paying={paying}
        currentPlanId={currentPlanId}
        user={user}
        expired={expired}
      />

      {/* ============ CANCEL AUTO-RENEW MODAL ============ */}
      <Modal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="Cancel auto-renewal?"
        footer={
          <div className="flex flex-col-reverse sm:flex-row gap-2 w-full">
            <Button
              variant="secondary"
              onClick={() => setCancelOpen(false)}
              className="w-full sm:w-auto"
            >
              Keep auto-renew
            </Button>
            <Button
              onClick={confirmCancelAutoRenew}
              className="w-full sm:w-auto"
            >
              Yes, cancel renewal
            </Button>
          </div>
        }
      >
        <div className="space-y-3 text-xs sm:text-sm text-ink-700">
          <p className="leading-relaxed">
            Your <strong>{currentPlan.name}</strong> plan stays active until{" "}
            <strong>{formatExpiry(user.planExpiresAt)}</strong>. After that, your
            account drops to <strong>Free</strong> (5% commission) automatically.
          </p>
          <div className="rounded-lg bg-surface-base border border-line-subtle p-3 text-[11px] sm:text-xs space-y-1.5">
            <p className="flex items-start gap-2">
              <Check className="w-3.5 h-3.5 text-brand-600 mt-0.5 flex-shrink-0" />
              <span>You keep every day you've paid for — nothing is lost.</span>
            </p>
            <p className="flex items-start gap-2">
              <Check className="w-3.5 h-3.5 text-brand-600 mt-0.5 flex-shrink-0" />
              <span>Your stores and products stay exactly as they are.</span>
            </p>
            <p className="flex items-start gap-2">
              <AlertCircle className="w-3.5 h-3.5 text-amber-600 mt-0.5 flex-shrink-0" />
              <span>
                You can resume any time before expiry — no penalty.
              </span>
            </p>
          </div>
          <p className="text-[11px] text-ink-500 leading-relaxed">
            You can still use your current plan's features until expiry. No
            refund is issued for unused days.
          </p>
        </div>
      </Modal>

      {/* ============ CANCEL NOW MODAL ============ */}
      <Modal
        open={cancelNowOpen}
        onClose={() => {
          setCancelNowOpen(false);
          setCancelNowConfirm("");
        }}
        title="Switch to Free immediately?"
        footer={
          <div className="flex flex-col-reverse sm:flex-row gap-2 w-full">
            <Button
              variant="secondary"
              onClick={() => {
                setCancelNowOpen(false);
                setCancelNowConfirm("");
              }}
              className="w-full sm:w-auto"
            >
              Keep my plan
            </Button>
            <Button
              onClick={confirmDowngrade}
              className="!bg-red-600 hover:!bg-red-700 w-full sm:w-auto"
              disabled={cancelNowConfirm !== "CANCEL"}
            >
              <XCircle className="w-3.5 h-3.5" />
              End plan now
            </Button>
          </div>
        }
      >
        <div className="space-y-3 text-xs sm:text-sm text-ink-700">
          <p className="leading-relaxed">
            This ends your <strong>{currentPlan.name}</strong> plan{" "}
            <strong>immediately</strong>. You will lose:
          </p>
          <ul className="text-[11px] sm:text-xs space-y-1.5 list-disc pl-5">
            <li>
              Commission goes from{" "}
              {(currentPlan.commission * 100).toFixed(0)}% back to 5% per sale.
            </li>
            <li>
              Stores above the Free limit are hidden from buyers, not deleted.
            </li>
            <li>
              Remaining days ({days !== null ? formatCountdown(days) : "—"}) are
              forfeited — no refund.
            </li>
          </ul>
          <div className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 sm:p-3 text-[11px] text-amber-800 leading-relaxed">
            <strong>Cheaper alternative:</strong> cancel auto-renewal instead.
            You keep your plan until {formatExpiry(user.planExpiresAt)} at no
            extra cost.
          </div>
          <div>
            <label className="block text-[11px] sm:text-xs font-medium text-ink-700 mb-1">
              Type <span className="font-mono text-red-700">CANCEL</span> to
              confirm
            </label>
            <input
              value={cancelNowConfirm}
              onChange={(e) => setCancelNowConfirm(e.target.value.toUpperCase())}
              placeholder="CANCEL"
              className="w-full h-9 px-3 rounded-lg border border-line-subtle bg-white text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-red-500/30"
            />
          </div>
        </div>
      </Modal>

      {/* ============ DOWNGRADE (grid) MODAL ============ */}
      <Modal
        open={downgradeOpen}
        onClose={() => setDowngradeOpen(false)}
        title="Switch to Free plan?"
        footer={
          <div className="flex flex-col-reverse sm:flex-row gap-2 w-full">
            <Button
              variant="secondary"
              onClick={() => setDowngradeOpen(false)}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button onClick={confirmDowngrade} className="w-full sm:w-auto">
              Yes, switch to Free
            </Button>
          </div>
        }
      >
        <div className="space-y-3 text-xs sm:text-sm text-ink-700">
          <p className="leading-relaxed">You'll immediately switch to the Free plan:</p>
          <ul className="space-y-1.5 text-[11px] sm:text-xs">
            <li className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
              <span>
                Commission goes from {(currentPlan.commission * 100).toFixed(0)}
                % back to 5% per sale.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
              <span>
                Stores above the Free limit are hidden from buyers, not deleted.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
              <span>You won't be refunded for unused days on your plan.</span>
            </li>
          </ul>
          <p className="text-[11px] text-ink-500 leading-relaxed">
            You can upgrade again anytime.
          </p>
        </div>
      </Modal>
    </div>
  );
}

/* ================================================================
   PlanTile — unchanged
   ================================================================ */

function PlanTile({ plan, isCurrent, expired, cancelled, onSelect }) {
  const dark = plan.highlight;
  const isFree = plan.id === "free";

  return (
    <div
      className={`relative flex flex-col p-3.5 sm:p-4 rounded-2xl border transition ${
        isCurrent
          ? cancelled
            ? "border-amber-400 ring-2 ring-amber-400/20 bg-white"
            : "border-brand-500 ring-2 ring-brand-500/20 bg-white"
          : dark
          ? "border-ink-900 bg-ink-900 text-white"
          : "border-line-subtle bg-white hover:border-brand-200"
      }`}
    >
      {isCurrent && !cancelled && (
        <span className="absolute -top-2.5 left-3 text-[9px] sm:text-[10px] font-semibold bg-brand-500 text-white px-2 h-5 rounded-full inline-flex items-center">
          CURRENT PLAN
        </span>
      )}
      {isCurrent && cancelled && (
        <span className="absolute -top-2.5 left-3 text-[9px] sm:text-[10px] font-semibold bg-amber-500 text-white px-2 h-5 rounded-full inline-flex items-center">
          CANCELLED
        </span>
      )}
      {expired && (
        <span className="absolute -top-2.5 left-3 text-[9px] sm:text-[10px] font-semibold bg-red-500 text-white px-2 h-5 rounded-full inline-flex items-center">
          EXPIRED — RENEW
        </span>
      )}
      {!isCurrent && !expired && plan.badge && (
        <span
          className={`absolute -top-2.5 left-3 text-[9px] sm:text-[10px] font-semibold px-2 h-5 rounded-full inline-flex items-center ${
            dark
              ? "bg-brand-500 text-white"
              : "bg-amber-100 text-amber-800 border border-amber-200"
          }`}
        >
          {plan.badge}
        </span>
      )}

      <div className="mt-1">
        <div className="flex items-center justify-between mb-1">
          <h3
            className={`font-display font-semibold text-sm sm:text-base ${
              dark ? "text-white" : "text-ink-900"
            }`}
          >
            {plan.name}
          </h3>
          {isFree ? (
            <Sparkles
              className={`w-4 h-4 ${dark ? "text-white/60" : "text-ink-400"}`}
            />
          ) : (
            <Crown
              className={`w-4 h-4 ${
                dark ? "text-brand-300" : "text-brand-500"
              }`}
            />
          )}
        </div>

        <div className="flex items-baseline gap-1 mb-1">
          <span
            className={`font-display font-semibold text-xl sm:text-2xl ${
              dark ? "text-white" : "text-ink-900"
            }`}
          >
            GHS {plan.priceGHS}
          </span>
          <span
            className={`text-[10px] sm:text-[11px] ${
              dark ? "text-white/60" : "text-ink-500"
            }`}
          >
            /{plan.interval}
          </span>
        </div>

        <p
          className={`text-[11px] sm:text-xs mb-3 leading-relaxed ${
            dark ? "text-white/70" : "text-ink-500"
          }`}
        >
          {commissionLabel(plan.id)} ·{" "}
          {plan.stores === Infinity ? "unlimited" : plan.stores} store
          {plan.stores === 1 ? "" : "s"} ·{" "}
          {plan.products === Infinity
            ? "unlimited products"
            : `${plan.products} products`}
        </p>
      </div>

      <ul
        className={`space-y-1.5 text-[11px] sm:text-xs mb-4 ${
          dark ? "text-white/80" : "text-ink-700"
        }`}
      >
        {plan.features.slice(0, 3).map((f) => (
          <li key={f} className="flex items-start gap-1.5 sm:gap-2">
            <Check
              className={`w-3.5 h-3.5 mt-0.5 flex-shrink-0 ${
                dark ? "text-brand-400" : "text-brand-600"
              }`}
            />
            <span className="leading-snug">{f}</span>
          </li>
        ))}
      </ul>

      <button
        onClick={onSelect}
        className={`mt-auto w-full h-9 rounded-lg text-[11px] sm:text-xs font-semibold transition inline-flex items-center justify-center gap-1.5 ${
          isCurrent
            ? "bg-brand-500 hover:bg-brand-600 text-white"
            : dark
            ? "bg-brand-500 hover:bg-brand-600 text-white"
            : isFree
            ? "bg-ink-900 hover:bg-ink-800 text-white"
            : "border border-line-strong hover:bg-surface-sunken text-ink-900"
        }`}
      >
        {isCurrent ? (
          <>
            {cancelled ? "Resume this plan" : "Extend this plan"}
            <ArrowRight className="w-3.5 h-3.5" />
          </>
        ) : expired && plan.id === "free" ? (
          <>Renew as Free</>
        ) : (
          <>
            Choose {plan.name}
            <ArrowRight className="w-3.5 h-3.5" />
          </>
        )}
      </button>
    </div>
  );
}

/* ================================================================
   ConfirmPlanModal — unchanged
   ================================================================ */

function ConfirmPlanModal({
  open,
  planId,
  onClose,
  onPay,
  paying,
  currentPlanId,
  user,
  expired,
}) {
  if (!planId) return null;

  const plan = getPlan(planId);
  const currentPlan = getPlan(currentPlanId);
  const isFreePlan = plan.id === "free";
  const isSamePlan = currentPlanId === planId && !expired;
  const isRenewal = isSamePlan;
  const isUpgrade =
    !isRenewal && !expired && plan.priceGHS > currentPlan.priceGHS;
  const isSwitch = !isRenewal && currentPlanId !== "free" && !expired;

  const baseTime =
    isSamePlan && user.planExpiresAt ? user.planExpiresAt : Date.now();
  const newExpiry = plan.durationDays
    ? baseTime + plan.durationDays * 24 * 60 * 60 * 1000
    : null;
  const stackingBonus =
    isSamePlan && user.planExpiresAt ? user.planExpiresAt - Date.now() : 0;

  const heading = isFreePlan
    ? "Switch to Free plan"
    : isRenewal
    ? `Extend your ${plan.name} plan`
    : isUpgrade
    ? `Upgrade to ${plan.name}`
    : `Switch to ${plan.name}`;

  return (
    <Modal open={open} onClose={onClose} title={heading}>
      <div className="space-y-4">
        <div className="bg-surface-base rounded-xl border border-line-subtle p-3 sm:p-4">
          <div className="flex items-start justify-between gap-3 mb-2">
            <div className="min-w-0">
              <p className="font-medium text-ink-900 text-sm">
                {plan.name} plan
              </p>
              <p className="text-[11px] sm:text-xs text-ink-500 mt-0.5">
                {commissionLabel(plan.id)} ·{" "}
                {plan.stores === Infinity ? "unlimited" : plan.stores} store
                {plan.stores === 1 ? "" : "s"}
              </p>
            </div>
            <div className="text-right flex-shrink-0">
              <p className="font-display font-semibold text-base sm:text-lg text-ink-900">
                {ghs(plan.priceGHS)}
              </p>
              <p className="text-[10px] sm:text-[11px] text-ink-500">
                per {plan.interval}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-start gap-2 text-[11px] sm:text-xs text-ink-700">
          <Clock className="w-4 h-4 text-brand-600 flex-shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="leading-relaxed">
              {isRenewal ? "New expiry: " : "Expires: "}
              <strong className="text-ink-900">
                {formatExpiry(newExpiry)}
              </strong>
            </p>
            {stackingBonus > 0 && (
              <p className="text-[10px] sm:text-[11px] text-ink-500 mt-0.5 leading-relaxed">
                Includes{" "}
                {formatCountdown(stackingBonus / (24 * 60 * 60 * 1000))}{" "}
                remaining on your current plan — time stacks.
              </p>
            )}
            {isSwitch && user.planExpiresAt > Date.now() && (
              <p className="text-[10px] sm:text-[11px] text-amber-700 mt-0.5 leading-relaxed">
                Switching plans starts fresh from today. Remaining time on{" "}
                {currentPlan.name} is forfeited.
              </p>
            )}
          </div>
        </div>

        <div className="bg-surface-base rounded-xl border border-line-subtle p-3 space-y-2">
          <div className="flex items-start gap-2 text-[11px] sm:text-xs text-ink-700">
            <Smartphone className="w-3.5 h-3.5 text-brand-600 flex-shrink-0 mt-0.5" />
            <span className="leading-relaxed">
              MTN MoMo, Telecel Cash, AirtelTigo, or card
            </span>
          </div>
          <div className="flex items-start gap-2 text-[11px] sm:text-xs text-ink-700">
            <Lock className="w-3.5 h-3.5 text-brand-600 flex-shrink-0 mt-0.5" />
            <span className="leading-relaxed">
              Secure payment · your card details stay private
            </span>
          </div>
          <div className="flex items-start gap-2 text-[11px] sm:text-xs text-ink-700">
            <Shield className="w-3.5 h-3.5 text-brand-600 flex-shrink-0 mt-0.5" />
            <span className="leading-relaxed">
              Commission deducted per sale, separate from this fee
            </span>
          </div>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5 sm:p-3 text-[10px] sm:text-[11px] text-amber-800 leading-relaxed">
          <strong>Note:</strong> Your new plan and commission rate apply
          immediately after payment. The {ghs(plan.priceGHS)} covers your next{" "}
          {plan.interval}. Commission ({plan.commission * 100}%) is deducted per
          sale.
        </div>

        <div className="flex flex-col-reverse sm:flex-row gap-2 pt-1">
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={paying}
            className="w-full sm:flex-1"
          >
            Cancel
          </Button>
          <Button
            onClick={onPay}
            disabled={paying}
            className="w-full sm:flex-1"
          >
            <CreditCard className="w-4 h-4" />
            {paying ? "Processing..." : `Pay ${ghs(plan.priceGHS)}`}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/* ================================================================
   Utilities — unchanged
   ================================================================ */

function formatCountdown(days) {
  if (days === null) return "—";
  if (days <= 0) return "expired";
  if (days < 1) {
    const hours = Math.floor(days * 24);
    const minutes = Math.floor((days * 24 - hours) * 60);
    if (hours === 0) return `${minutes}m`;
    return `${hours}h ${minutes}m`;
  }
  if (days < 30) {
    const d = Math.floor(days);
    const hours = Math.floor((days - d) * 24);
    return hours > 0 ? `${d}d ${hours}h` : `${d}d`;
  }
  const months = Math.floor(days / 30);
  const remainder = Math.floor(days % 30);
  return remainder > 0 ? `${months}mo ${remainder}d` : `${months}mo`;
}

function formatExpiry(ts) {
  if (!ts) return "—";
  return new Date(ts).toLocaleDateString("en-GH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "numeric",
  });
}
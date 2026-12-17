// src/pages/seller/Onboarding.jsx
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Check,
  AlertCircle,
  Lock,
  Shield,
  CreditCard,
  ArrowRight,
  Sparkles,
  Smartphone,
  ArrowLeft,
  ArrowUpRight,
} from "lucide-react";
import Button from "../../components/ui/Button";
import {
  currentUser,
  initializePlan,
  verifyPlan,
  activateFreePlan,
  setAutoRenew,
  logout,
} from "../../lib/store";
import {
  ONBOARDING_PLANS,
  PAYSTACK_PUBLIC_KEY,
  BRAND,
} from "../../lib/brand";
import { ghs } from "../../lib/format";

const STEPS = ["Choose plan", "Confirm & pay", "Access"];

export default function Onboarding() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [step, setStep] = useState(1);
  const [selected, setSelected] = useState(null);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState("");
  const [paying, setPaying] = useState(false);
  const [paymentRef, setPaymentRef] = useState(null);

  /* ---------------- LOAD USER ---------------- */

  useEffect(() => {
    let alive = true;
    (async () => {
      const u = await currentUser();
      if (!alive) return;
      if (!u) {
        navigate("/login", { replace: true });
        return;
      }
      if (u.plan && u.plan !== "pending") {
        navigate("/seller", { replace: true });
        return;
      }
      setUser(u);
      setBooting(false);
    })();
    return () => {
      alive = false;
    };
  }, [navigate]);

  if (booting) {
    return (
      <div className="min-h-[100dvh] grid place-items-center bg-surface-base">
        <p className="text-[11px] text-ink-400">Loading…</p>
      </div>
    );
  }

  if (!user) return null;
  if (user.plan && user.plan !== "pending") return null;

  const plan = selected
    ? ONBOARDING_PLANS.find((p) => p.id === selected)
    : null;
  const isFree = plan?.id === "free";
  const isPaid = plan && !isFree;

  const freePlan = ONBOARDING_PLANS.find((p) => p.id === "free");
  const freeCommission = freePlan?.commission ?? 0.05;

  /* ---------------- NAVIGATION ---------------- */

  function goToConfirm() {
    setError("");
    if (!selected) return setError("Choose a plan to continue.");
    if (isFree && !accepted)
      return setError(
        "Please read and accept the Free-plan terms to continue."
      );
    setStep(2);
  }

  function back() {
    setError("");
    setStep(1);
  }

  /* ---------------- FREE PLAN ---------------- */

  async function handleActivateFreePlan() {
    setError("");
    if (!accepted)
      return setError("You must accept the Free-plan terms to continue.");

    setPaying(true);
    try {
      const result = await activateFreePlan();
      if (result?.user) setUser(result.user);
      setPaying(false);
      setStep(3);
      setTimeout(() => navigate("/seller", { replace: true }), 1400);
    } catch (err) {
      setPaying(false);
      setError(
        err.message || "Could not activate Free plan. Please try again."
      );
    }
  }

  /* ---------------- PAID PLAN ---------------- */

  async function payForPaidPlan() {
    setError("");
    if (!window.PaystackPop) {
      return setError(
        "Payment system unavailable. Check your internet and refresh."
      );
    }
    if (!plan) return setError("Choose a plan to continue.");

    setPaying(true);
    let initialized;
    try {
      initialized = await initializePlan(plan.id);
    } catch (err) {
      setPaying(false);
      return setError(err.message || "Could not start payment.");
    }

    const reference = initialized?.reference;
    if (!reference) {
      setPaying(false);
      return setError("Backend did not return a payment reference.");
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
          {
            display_name: "Action",
            variable_name: "action",
            value: "initial",
          },
        ],
      },
      // Paystack REQUIRES a plain function — NOT async.
      callback: function (response) {
        setPaymentRef(response.reference);
        (async () => {
          try {
            const result = await verifyPlan(response.reference);
            if (result?.user) setUser(result.user);
            try {
              await setAutoRenew(user.email, true);
            } catch {
              /* best-effort */
            }
            setPaying(false);
            setStep(3);
            setTimeout(() => navigate("/seller", { replace: true }), 1400);
          } catch (err) {
            setPaying(false);
            setError(
              err.message ||
                "Payment succeeded but activation failed. Contact support."
            );
          }
        })();
      },
      onClose: function () {
        setPaying(false);
        setError("Payment was closed before completion. Try again when ready.");
      },
    });
    handler.openIframe();
  }

  /* ---------------- SIGN OUT ---------------- */

  function signOut() {
    logout();
    navigate("/login", { replace: true });
  }

  /* ---------------- RENDER ---------------- */

  return (
    <div className="min-h-[100dvh] bg-surface-base">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 sm:py-10 md:py-14">
        {/* ==========================================================
            HEADER — left-aligned, same rhythm as RegisterSeller.
            ========================================================== */}
        <div className="mb-5">
          <p className="text-[10.5px] font-medium uppercase tracking-wider text-brand-600 mb-1.5">
            Seller onboarding
          </p>
          <h1 className="text-[22px] sm:text-2xl font-semibold tracking-tight text-ink-900 leading-tight">
            Choose how you want to sell
          </h1>
          <p className="mt-1 text-[12.5px] text-ink-500 leading-relaxed">
            You can change or cancel your plan later from your dashboard.
          </p>
        </div>

        {/* ==========================================================
            STEP INDICATOR — 1px progress bar, matching the rest of
            the site.
            ========================================================== */}
        <div className="mb-5">
          <div className="flex items-baseline justify-between mb-1.5">
            {STEPS.map((label, i) => {
              const n = i + 1;
              const active = step >= n;
              const done = step > n;
              return (
                <div key={label} className="flex items-baseline gap-1.5">
                  <span
                    className={`text-[10.5px] font-medium tabular-nums transition ${
                      active ? "text-ink-900" : "text-ink-400"
                    }`}
                  >
                    {done ? (
                      <Check className="inline h-3 w-3 -mt-px" />
                    ) : (
                      String(n).padStart(2, "0")
                    )}
                  </span>
                  <span
                    className={`text-[10.5px] transition ${
                      active ? "text-ink-700 font-medium" : "text-ink-400"
                    }`}
                  >
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="h-px w-full bg-line-subtle relative">
            <div
              className="h-px bg-ink-900 transition-all duration-300"
              style={{
                width: `${((step - 1) / (STEPS.length - 1)) * 100}%`,
              }}
            />
          </div>
        </div>

        {/* ==========================================================
            ERROR
            ========================================================== */}
        {error && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3.5 py-2 text-[12px] text-red-800"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span className="leading-relaxed">{error}</span>
          </div>
        )}

        {/* ==========================================================
            STEP 1 — CHOOSE PLAN
            ========================================================== */}
        {step === 1 && (
          <>
            <p className="text-[12px] text-ink-500 leading-relaxed mb-4">
              Not sure which plan fits how you sell? Start{" "}
              <strong className="text-ink-900">Free</strong> to open your store
              today — no card needed. You can upgrade to a paid plan anytime
              and keep all your products and customers. Your commission drops
              as you upgrade:{" "}
              <strong className="text-ink-900">
                5% → 4% → 3% → 2% → 1%
              </strong>
              .
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 mb-5">
              {ONBOARDING_PLANS.map((p) => {
                const active = selected === p.id;
                const commissionPct = Math.round(p.commission * 100);

                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelected(p.id)}
                    className={`relative text-left p-4 rounded-md border bg-white flex flex-col transition ${
                      active
                        ? "border-ink-900"
                        : "border-line-subtle hover:border-line-strong"
                    }`}
                  >
                    {p.badge && (
                      <span className="mb-2 inline-flex items-center h-5 px-2 rounded-sm text-[9.5px] font-semibold tracking-wide bg-amber-50 text-amber-700 border border-amber-200 self-start">
                        {p.badge}
                      </span>
                    )}

                    <div className="flex items-center justify-between mb-1">
                      <h3 className="font-display font-semibold text-ink-900 text-[13px]">
                        {p.name}
                      </h3>
                      {active && (
                        <Check className="w-3.5 h-3.5 text-ink-900 shrink-0" />
                      )}
                    </div>

                    <div className="flex items-baseline gap-1 mb-1 flex-wrap">
                      <span className="font-display font-semibold text-xl text-ink-900 tabular-nums">
                        GHS {p.priceGHS}
                      </span>
                      <span className="text-[10.5px] text-ink-500">
                        {p.id === "free"
                          ? "forever"
                          : `/ ${
                              p.durationDays === 1
                                ? "day"
                                : p.durationDays === 7
                                ? "week"
                                : p.durationDays === 30
                                ? "month"
                                : "year"
                            }`}
                      </span>
                    </div>

                    <p className="text-[11px] text-ink-500 mb-2.5 leading-relaxed">
                      {p.description}
                    </p>

                    <ul className="space-y-1 text-[11px] text-ink-700 mb-2.5">
                      <li className="flex items-center gap-1.5">
                        <Check className="w-3 h-3 text-brand-600 shrink-0" />
                        <span>
                          {p.stores === Infinity ? "unlimited" : p.stores}{" "}
                          store{p.stores === 1 ? "" : "s"} ·{" "}
                          {p.products === Infinity
                            ? "unlimited products"
                            : `${p.products} products`}
                        </span>
                      </li>
                      <li className="flex items-center gap-1.5">
                        <Check className="w-3 h-3 text-brand-600 shrink-0" />
                        <span>
                          <strong>{commissionPct}%</strong> commission per sale
                        </span>
                      </li>
                    </ul>

                    {commissionPct === 1 && (
                      <p className="text-[10px] font-medium text-brand-600 mt-auto">
                        Lowest commission — best long-term value
                      </p>
                    )}
                    {commissionPct === 5 && (
                      <p className="text-[10px] font-medium text-ink-500 mt-auto">
                        Start here — upgrade anytime
                      </p>
                    )}
                  </button>
                );
              })}
            </div>

            {isFree && (
              <div className="rounded-md border border-line-subtle bg-white p-4 mb-4">
                <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-500 mb-2">
                  Free-plan terms
                </p>
                <div className="text-[11.5px] text-ink-600 leading-relaxed space-y-2 max-h-44 overflow-y-auto pr-2">
                  <p>
                    <strong className="text-ink-900">1. Commission.</strong>{" "}
                    {BRAND.name} deducts 5% of every successful sale. The
                    remaining 95% settles to your registered MoMo.
                  </p>
                  <p>
                    <strong className="text-ink-900">2. Settlement.</strong>{" "}
                    Payouts follow the standard Ghana settlement schedule. We
                    don't hold your money.
                  </p>
                  <p>
                    <strong className="text-ink-900">3. Delivery.</strong> If a
                    buyer selects delivery at checkout, you are responsible for
                    fulfilling and delivering the order. {BRAND.name} is not a
                    courier.
                  </p>
                  <p>
                    <strong className="text-ink-900">4. Public listing.</strong>{" "}
                    Your store and products are publicly visible on{" "}
                    {BRAND.name} and shareable via direct link.
                  </p>
                  <p>
                    <strong className="text-ink-900">5. Compliance.</strong>{" "}
                    You are responsible for product legality and taxes on your
                    income.
                  </p>
                </div>
                <label className="flex items-start gap-2 mt-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={accepted}
                    onChange={(e) => setAccepted(e.target.checked)}
                    className="mt-0.5 h-3.5 w-3.5 rounded border-line-strong text-ink-900 focus:ring-1 focus:ring-ink-900/10"
                  />
                  <span className="text-[11.5px] text-ink-700 leading-relaxed">
                    I have read and accept the terms above, including the 5%
                    commission per sale.
                  </span>
                </label>
              </div>
            )}

            <Button
              onClick={goToConfirm}
              className="w-full h-10 rounded-md bg-ink-900 hover:bg-ink-800 text-white text-[13px] font-semibold"
              disabled={!selected}
            >
              Continue <ArrowRight className="w-3.5 h-3.5" />
            </Button>

            <p className="text-[10.5px] text-ink-400 mt-3 leading-relaxed">
              You'll be charged in Ghana Cedis. No refund after the chosen
              period begins.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-ink-500">
              <a
                href={`https://wa.me/${BRAND.supportWhatsApp}`}
                target="_blank"
                rel="noreferrer"
                className="hover:text-ink-900 hover:underline inline-flex items-center gap-1"
              >
                Need help choosing? Chat with us
                <ArrowUpRight className="w-3 h-3" />
              </a>
              <span className="w-1 h-1 rounded-full bg-line-strong" />
              <button
                type="button"
                onClick={signOut}
                className="hover:text-ink-900 hover:underline text-left"
              >
                Not ready yet? Sign out
              </button>
            </div>
          </>
        )}

        {/* ==========================================================
            STEP 2 — CONFIRM & PAY
            ========================================================== */}
        {step === 2 && plan && (
          <div className="rounded-md border border-line-subtle bg-white p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3 mb-4 pb-4 border-b border-line-subtle">
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wider text-ink-500 mb-0.5">
                  You're subscribing to
                </p>
                <h2 className="font-display font-semibold text-[15px] text-ink-900">
                  {plan.name} plan
                </h2>
                <p className="text-[11px] text-ink-500 mt-0.5 leading-relaxed">
                  <strong className="text-ink-900">
                    {Math.round(plan.commission * 100)}% commission
                  </strong>{" "}
                  per sale
                  {plan.durationDays
                    ? ` · renews after ${plan.durationDays} day${
                        plan.durationDays > 1 ? "s" : ""
                      }`
                    : " · no monthly fee"}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="font-display font-semibold text-xl text-ink-900 tabular-nums">
                  {ghs(plan.priceGHS)}
                </p>
                <p className="text-[10.5px] text-ink-500">
                  {isFree ? "forever" : "first cycle"}
                </p>
              </div>
            </div>

            {isPaid && (
              <div className="mb-4 border-l-2 border-brand-500 pl-3">
                <p className="text-[11.5px] font-semibold text-brand-700">
                  You save{" "}
                  {Math.round((freeCommission - plan.commission) * 100)}% on
                  every sale
                </p>
                <p className="text-[10.5px] text-ink-500 mt-0.5 leading-relaxed">
                  On GHS 100 of sales, you keep{" "}
                  <strong className="text-ink-900">
                    GHS {Math.round((1 - plan.commission) * 100)}
                  </strong>{" "}
                  instead of GHS{" "}
                  {Math.round((1 - freeCommission) * 100)} on Free.
                </p>
              </div>
            )}

            <ul className="space-y-1.5 mb-4">
              {plan.features.map((f) => (
                <li
                  key={f}
                  className="flex items-start gap-2 text-[11.5px]"
                >
                  <Check className="w-3.5 h-3.5 text-brand-600 mt-0.5 shrink-0" />
                  <span className="text-ink-700 leading-relaxed">{f}</span>
                </li>
              ))}
            </ul>

            {isPaid && (
              <ul className="mb-3 space-y-1.5">
                <li className="flex items-start gap-2 text-[11px] text-ink-500">
                  <Smartphone className="w-3 h-3 text-ink-400 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">
                    Pay with MTN MoMo, Telecel Cash, AirtelTigo, or card
                  </span>
                </li>
                <li className="flex items-start gap-2 text-[11px] text-ink-500">
                  <Lock className="w-3 h-3 text-ink-400 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">
                    Secure payment. Your card details stay private.
                  </span>
                </li>
                <li className="flex items-start gap-2 text-[11px] text-ink-500">
                  <Shield className="w-3 h-3 text-ink-400 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">
                    Cancel auto-renewal anytime from your dashboard — you keep
                    every day you've paid for.
                  </span>
                </li>
              </ul>
            )}

            {isPaid && (
              <div className="mb-4 border-l-2 border-amber-400 pl-3 text-[10.5px] text-ink-600 leading-relaxed">
                <strong className="text-ink-900">Note:</strong> Your
                subscription starts immediately after payment. The{" "}
                {ghs(plan.priceGHS)} covers your first{" "}
                {plan.durationDays === 1
                  ? "day"
                  : plan.durationDays === 7
                  ? "week"
                  : plan.durationDays === 30
                  ? "month"
                  : "year"}
                . Commission ({Math.round(plan.commission * 100)}%) is deducted
                per sale, separately from this fee.
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row gap-2">
              <Button
                variant="secondary"
                onClick={back}
                disabled={paying}
                className="w-full sm:flex-1 h-10 rounded-md border border-line-strong bg-white text-[13px] font-medium text-ink-700 hover:bg-surface-sunken"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </Button>
              {isFree ? (
                <Button
                  onClick={handleActivateFreePlan}
                  className="w-full sm:flex-1 h-10 rounded-md bg-ink-900 hover:bg-ink-800 text-white text-[13px] font-semibold"
                  disabled={paying}
                >
                  {paying ? "Activating…" : "Activate Free plan"}
                </Button>
              ) : (
                <Button
                  onClick={payForPaidPlan}
                  disabled={paying}
                  className="w-full sm:flex-1 h-10 rounded-md bg-ink-900 hover:bg-ink-800 text-white text-[13px] font-semibold"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  {paying ? "Processing…" : `Pay ${ghs(plan.priceGHS)}`}
                </Button>
              )}
            </div>

            <p className="text-[10px] text-ink-400 mt-3 leading-relaxed">
              By continuing you agree to the{" "}
              <span className="font-medium text-ink-600">
                {Math.round(plan.commission * 100)}% commission
              </span>{" "}
              per successful sale and to{" "}
              <span className="font-medium text-ink-600">{BRAND.name}</span>'s
              terms.
            </p>
          </div>
        )}

        {/* ==========================================================
            STEP 3 — SUCCESS
            ========================================================== */}
        {step === 3 && plan && (
          <div className="rounded-md border border-line-subtle bg-white p-6">
            <div className="w-10 h-10 rounded-md bg-brand-50 text-brand-600 grid place-items-center mb-3">
              <Check className="w-4 h-4" />
            </div>
            <p className="text-[10.5px] font-medium uppercase tracking-wider text-brand-600 mb-1.5">
              You're in
            </p>
            <h2 className="text-[18px] font-semibold tracking-tight text-ink-900 mb-1.5">
              Welcome to {BRAND.name}
            </h2>
            <p className="text-[12px] text-ink-500 mb-4 leading-relaxed max-w-md">
              {isFree
                ? "Your Free plan is active. We're opening your dashboard now."
                : `Payment received${
                    paymentRef ? ` (ref ${paymentRef.slice(-8)})` : ""
                  }. Your ${plan.name} plan is active — ${Math.round(
                    plan.commission * 100
                  )}% commission per sale.`}
            </p>

            <div className="inline-flex items-center gap-2 text-[11px] text-ink-500 mb-4">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-500" />
              Redirecting to your dashboard…
            </div>

            <div className="border-t border-line-subtle pt-3">
              <button
                type="button"
                onClick={() => navigate("/seller", { replace: true })}
                className="text-[11.5px] font-medium text-ink-900 hover:underline"
              >
                Go to dashboard now
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
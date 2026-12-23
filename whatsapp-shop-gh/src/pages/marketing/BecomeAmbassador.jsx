// src/pages/marketing/BecomeAmbassador.jsx
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Sparkles,
  ArrowRight,
  CheckCircle2,
  TrendingUp,
  Users,
  Video,
  ShieldCheck,
  Wallet,
  Smartphone,
  Crown,
  Quote,
  BadgeCheck,
  Clock,
  Star,
  Pause,
  Play,
} from "lucide-react";
import { BRAND, PRICING_PLANS } from "../../lib/brand";

/* ================================================================
   Content — derived from the real plan catalogue.

   `PRICING_PLANS` (frontend/src/lib/brand.js) is the single source
   of truth for plan prices. It is kept in sync with
   backend/lib/plans.js — the backend wins on price, but the
   marketing copy here has to display the same numbers or users
   will see one thing on the site and be charged another.

   Ambassador share = 50% of every plan. The rounding is deliberately
   to the nearest cedi (0.01 GHS) — ambassadors are paid out at that
   precision via Paystack, so we show exactly what they'll get.
   ================================================================ */

const AMBASSADOR_SHARE = 0.5;

const EARNING_TABLE = PRICING_PLANS.filter((p) => p.priceGHS > 0).map((p) => {
  const ambassadorGHS = Number((p.priceGHS * AMBASSADOR_SHARE).toFixed(2));
  const emcoGHS = Number((p.priceGHS - ambassadorGHS).toFixed(2));
  return {
    planId: p.id,
    planName: p.name,
    planPriceGHS: p.priceGHS,
    interval: p.interval,
    ambassadorGHS,
    emcoGHS,
  };
});

const SAMPLE_PLANS = EARNING_TABLE.map((r) => ({
  id: r.planId,
  name: r.planName,
  priceGHS: r.planPriceGHS,
  ambassadorGHS: r.ambassadorGHS,
}));

/* ================================================================
   Ambassador image rail.

   These are the three 9:16 portraits dropped into /public as
   Ambassador1.png, Ambassador2.png, Ambassador3.png.

   The captions are deliberately understated and editorial — they
   read like a magazine photo caption, not an AI badge. Keep them
   short and human.
   ================================================================ */
const AMBASSADOR_SLIDES = [
  {
    src: "/Ambassador1.png",
    alt: "Emco ambassador portrait",
    caption: "Comfortable in a suit. Confident on camera.",
    meta: "Emco Ambassador · Accra",
  },
  {
    src: "/Ambassador2.png",
    alt: "Emco ambassador portrait",
    caption: "Classic, understated, always on time.",
    meta: "Emco Ambassador · Kumasi",
  },
  {
    src: "/Ambassador3.png",
    alt: "Emco ambassador portrait",
    caption: "A face your followers already trust.",
    meta: "Emco Ambassador · Takoradi",
  },
];

const STEPS = [
  {
    n: 1,
    icon: Video,
    title: "Apply with your socials",
    body: "Tell us where you post and share your handles. We review every application personally — usually within 48 hours.",
  },
  {
    n: 2,
    icon: BadgeCheck,
    title: "Get approved, get your code",
    body: "Once approved, you get a unique Emco code (AMB…). Share it with your followers.",
  },
  {
    n: 3,
    icon: Smartphone,
    title: "Followers sign up with it",
    body: "Every seller who joins Emco with your code is permanently linked to you. Every plan they buy earns you 50%.",
  },
  {
    n: 4,
    icon: Wallet,
    title: "Get paid to your MoMo",
    body: "Withdraw anytime above GHS 20. Payouts arrive within 24 hours (T+1 settlement).",
  },
];

/* ----------------------------------------------------------------
   AmbassadorCarousel

   A quiet crossfade carousel. No glassmorphism, no floating glow
   orbs, no animated gradients — the images are the hero. The only
   motion is a 700ms crossfade and a thin progress line at the
   bottom that fills over the slide duration. Pauses on hover,
   respects prefers-reduced-motion, and is fully keyboard
   accessible via the dot controls.
   ---------------------------------------------------------------- */
function AmbassadorCarousel() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const timerRef = useRef(null);

  const SLIDE_MS = 5500;
  const count = AMBASSADOR_SLIDES.length;

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);

  useEffect(() => {
    if (paused || reducedMotion) return;
    timerRef.current = window.setTimeout(() => {
      setIndex((i) => (i + 1) % count);
    }, SLIDE_MS);
    return () => window.clearTimeout(timerRef.current);
  }, [index, paused, reducedMotion, count]);

  const goTo = (i) => setIndex(((i % count) + count) % count);
  const next = () => goTo(index + 1);
  const prev = () => goTo(index - 1);

  return (
    <div
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      aria-roledescription="carousel"
      aria-label="Emco ambassadors"
    >
      {/* 9:16 frame — the aspect ratio is enforced by padding-top
          so the portrait never gets cropped by a fixed height. */}
      <div className="relative w-full max-w-[340px] mx-auto">
        <div
          className="relative w-full overflow-hidden rounded-md border border-white/10 bg-ink-800"
          style={{ aspectRatio: "9 / 16" }}
        >
          {AMBASSADOR_SLIDES.map((slide, i) => (
            <img
              key={slide.src}
              src={slide.src}
              alt={slide.alt}
              loading={i === 0 ? "eager" : "lazy"}
              decoding="async"
              draggable={false}
              className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ease-out ${
                i === index ? "opacity-100" : "opacity-0"
              }`}
            />
          ))}

          {/* Very light bottom scrim so the caption stays readable
              on any portrait. Kept subtle — no heavy gradient. */}
          <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/55 to-transparent pointer-events-none" />

          {/* Editorial caption */}
          <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4">
            <p className="text-[10px] uppercase tracking-[0.14em] text-white/60 mb-1">
              {AMBASSADOR_SLIDES[index].meta}
            </p>
            <p className="text-[12.5px] sm:text-[13px] text-white leading-snug max-w-[90%]">
              {AMBASSADOR_SLIDES[index].caption}
            </p>
          </div>

          {/* Thin progress line at the very bottom */}
          <div className="absolute inset-x-0 bottom-0 h-[2px] bg-white/15">
            <div
              key={index}
              className="h-full bg-white/70 origin-left"
              style={{
                animation: reducedMotion
                  ? "none"
                  : `ambassadorProgress ${SLIDE_MS}ms linear forwards`,
                animationPlayState: paused ? "paused" : "running",
              }}
            />
          </div>
        </div>

        {/* Prev / Next — small, quiet, only visible on hover (desktop)
            and always visible on touch. */}
        <div className="absolute inset-y-0 left-0 right-0 flex items-center justify-between px-1.5 pointer-events-none">
          <button
            type="button"
            onClick={prev}
            aria-label="Previous ambassador"
            className="pointer-events-auto w-8 h-8 rounded-full bg-black/35 hover:bg-black/55 text-white/90 grid place-items-center backdrop-blur-sm transition opacity-0 group-hover:opacity-100 focus:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
          >
            <ArrowRight className="w-3.5 h-3.5 rotate-180" />
          </button>
          <button
            type="button"
            onClick={next}
            aria-label="Next ambassador"
            className="pointer-events-auto w-8 h-8 rounded-full bg-black/35 hover:bg-black/55 text-white/90 grid place-items-center backdrop-blur-sm transition opacity-0 group-hover:opacity-100 focus:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
          >
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Dot controls + play/pause — sits outside the frame so it
          doesn't compete with the portrait. */}
      <div className="mt-3 flex items-center justify-center gap-2">
        {AMBASSADOR_SLIDES.map((slide, i) => (
          <button
            key={slide.src}
            type="button"
            onClick={() => goTo(i)}
            aria-label={`Show ambassador ${i + 1} of ${count}`}
            aria-current={i === index}
            className={`h-1 rounded-full transition-all ${
              i === index
                ? "w-5 bg-white/80"
                : "w-1.5 bg-white/30 hover:bg-white/50"
            }`}
          />
        ))}

        {!reducedMotion && (
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Resume slideshow" : "Pause slideshow"}
            className="ml-1.5 w-5 h-5 grid place-items-center text-white/45 hover:text-white/80 transition"
          >
            {paused ? (
              <Play className="w-2.5 h-2.5" />
            ) : (
              <Pause className="w-2.5 h-2.5" />
            )}
          </button>
        )}
      </div>

      {/* Local keyframes for the progress bar. Scoped by name so it
          doesn't leak into other pages. */}
      <style>{`
        @keyframes ambassadorProgress {
          from { transform: scaleX(0); }
          to   { transform: scaleX(1); }
        }
        @media (prefers-reduced-motion: reduce) {
          .ambassador-progress { animation: none !important; }
        }
      `}</style>
    </div>
  );
}

export default function BecomeAmbassador() {
  const [sampleId, setSampleId] = useState(
    SAMPLE_PLANS[Math.min(2, SAMPLE_PLANS.length - 1)]?.id ||
      SAMPLE_PLANS[0]?.id
  );
  const sample =
    SAMPLE_PLANS.find((p) => p.id === sampleId) || SAMPLE_PLANS[0];

  const SAMPLE_SIGNUPS = 15;
  const sampleTotal = Number((sample.ambassadorGHS * SAMPLE_SIGNUPS).toFixed(2));

  return (
    <div className="bg-surface-base">
      {/* ============================================================
          HERO
          Split layout: copy on the left, ambassador portrait rail on
          the right. On mobile the rail stacks below the CTA so the
          headline still leads. The dark surface signals "premium",
          and the portrait rail gives the page a human face.
          ============================================================ */}
      <section className="relative overflow-hidden bg-ink-900 text-white">
        <div className="absolute inset-0 opacity-20 pointer-events-none">
          <div className="absolute -top-40 -left-32 w-[440px] h-[440px] rounded-full bg-emerald-500 blur-[130px]" />
          <div className="absolute bottom-0 right-0 w-[440px] h-[440px] rounded-full bg-amber-500 blur-[130px]" />
        </div>

        <div className="relative max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16 xl:py-20">
          <div className="grid lg:grid-cols-[1.15fr_0.85fr] gap-10 xl:gap-14 items-center">
            {/* Copy column */}
            <div>
              <div className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full bg-white/10 text-[10.5px] font-medium mb-4">
                <Sparkles className="w-3 h-3 text-amber-300" />
                Emco Ambassador Program · 50% plan revenue share
              </div>
              <h1 className="text-3xl sm:text-4xl md:text-5xl xl:text-[52px] font-display font-semibold tracking-[-0.02em] leading-[1.04] mb-4 max-w-2xl">
                Turn your audience into{" "}
                <span className="italic text-amber-300">real income.</span>
              </h1>
              <p className="text-[13px] sm:text-sm xl:text-[15px] text-white/75 max-w-xl leading-relaxed mb-6">
                If you run a TikTok, Instagram, YouTube, or WhatsApp channel in
                Ghana, you can earn{" "}
                <strong className="text-white">50% of every Emco plan</strong>{" "}
                your followers buy with your code. No upfront cost, no quotas.
                Just your influence, paid fairly.
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <Link
                  to="/ambassador/register"
                  className="h-10 sm:h-11 xl:h-12 px-4 sm:px-5 xl:px-6 rounded-md bg-white text-ink-900 font-semibold text-[13px] xl:text-sm inline-flex items-center justify-center gap-2 hover:bg-surface-sunken transition"
                >
                  Apply as an ambassador <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  to="/login?redirect=/ambassador"
                  className="h-10 sm:h-11 xl:h-12 px-4 sm:px-5 xl:px-6 rounded-md border border-white/25 hover:bg-white/5 text-white font-medium text-[13px] xl:text-sm inline-flex items-center justify-center gap-2 transition"
                >
                  Already approved? Log in
                </Link>
              </div>

              {/* Compact proof-row instead of four rounded pill boxes */}
              <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] xl:text-xs text-white/70">
                {[
                  "50% of every plan",
                  "24-hour MoMo payout",
                  "Admin-approved codes",
                  "90-day attribution window",
                ].map((label, i) => (
                  <span key={label} className="inline-flex items-center gap-2">
                    {i > 0 && (
                      <span className="w-1 h-1 rounded-full bg-white/25 -ml-2 mr-1" />
                    )}
                    <span>{label}</span>
                  </span>
                ))}
              </div>
            </div>

            {/* Portrait rail — only shown at sm+ so mobile keeps the
                headline + CTA above the fold. */}
            <div className="hidden sm:block group">
              <AmbassadorCarousel />
            </div>
          </div>

          {/* Mobile-only portrait rail, below the fold */}
          <div className="sm:hidden mt-10 group">
            <AmbassadorCarousel />
          </div>
        </div>
      </section>

      {/* ============================================================
          EARNINGS TABLE
          Left-aligned heading. The table sits inside a simple framed
          panel, not a rounded-card float. Real numbers from
          PRICING_PLANS.
          ============================================================ */}
      <section className="border-b border-line-subtle bg-white">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="max-w-2xl mb-6 md:mb-8">
            <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
              What you earn per plan
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-2 leading-[1.06]">
              Simple. 50% of every plan.{" "}
              <span className="italic">Forever.</span>
            </h2>
            <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed">
              When a seller signs up with your code and buys a plan, you get
              half the plan value. Emco keeps the other half to run the
              platform.
            </p>
          </div>

          <div className="overflow-hidden rounded-md border border-line-subtle">
            <div className="overflow-x-auto">
              <table className="w-full text-[12px] sm:text-[13px]">
                <thead className="bg-surface-sunken text-ink-500">
                  <tr>
                    <th className="text-left px-4 py-2.5 font-medium">
                      Plan purchased
                    </th>
                    <th className="text-right px-4 py-2.5 font-medium">
                      You earn (50%)
                    </th>
                    <th className="text-right px-4 py-2.5 font-medium hidden sm:table-cell">
                      Emco keeps (50%)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle bg-white">
                  {EARNING_TABLE.map((row) => (
                    <tr key={row.planId}>
                      <td className="px-4 py-2.5 text-ink-900">
                        <span className="font-medium">{row.planName}</span>
                        <span className="text-ink-400 ml-1.5">
                          · GHS {row.planPriceGHS}/{row.interval}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-emerald-700 tabular-nums">
                        GHS {row.ambassadorGHS.toFixed(2)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-ink-500 tabular-nums hidden sm:table-cell">
                        GHS {row.emcoGHS.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <p className="text-[11px] xl:text-[11.5px] text-ink-400 mt-3 leading-relaxed">
            You earn on every plan a referred seller buys during their{" "}
            <strong className="text-ink-600">90-day attribution window</strong>
            . After 90 days, new activity stops counting — but every cedi
            already earned stays in your balance.
          </p>
        </div>
      </section>

      {/* ============================================================
          HOW IT WORKS
          Numbered squares connected by a line on lg+. That line is
          the "human" detail — it shows sequence without labelling
          every step.
          ============================================================ */}
      <section className="border-b border-line-subtle bg-surface-base">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="max-w-2xl mb-6 md:mb-8">
            <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
              How it works
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 leading-[1.06]">
              Four steps from application to payout.
            </h2>
          </div>

          <div className="relative">
            {/* Connector line — only visible on lg+ */}
            <div className="hidden lg:block absolute top-6 left-6 right-6 h-px bg-line-subtle" />

            <div className="relative grid sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
              {STEPS.map(({ n, icon: Icon, title, body }) => (
                <div key={n} className="relative">
                  <div className="w-12 h-12 rounded-md bg-white border border-line-subtle grid place-items-center mb-3 relative z-10">
                    <span className="text-[13px] font-semibold text-brand-600">
                      {String(n).padStart(2, "0")}
                    </span>
                  </div>
                  <Icon className="w-4 h-4 text-ink-400 mb-2" />
                  <h3 className="font-display font-semibold text-ink-900 text-[13px] xl:text-sm mb-1">
                    {title}
                  </h3>
                  <p className="text-[12px] xl:text-[12.5px] text-ink-500 leading-relaxed">
                    {body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          WHY EMCO + live sample
          Asymmetric grid [1.1fr_0.9fr] — the copy column is wider
          than the calculator. Breaks template symmetry.
          ============================================================ */}
      <section className="border-b border-line-subtle bg-white">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="grid md:grid-cols-[1.1fr_0.9fr] gap-8 md:gap-10 xl:gap-14 items-start">
            <div>
              <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
                Why Emco
              </p>
              <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-3 leading-[1.06]">
                Real payments. Real growth. Real payouts.
              </h2>
              <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed mb-5">
                {BRAND.name} isn't a side project. Sellers are already earning,
                buyers are already shopping, and the payment system is live.
                When you recommend Emco, you're recommending something that
                actually works.
              </p>
              <ul className="space-y-2">
                {[
                  "Payments go through Paystack — safe, verified, and trusted across Ghana.",
                  "Sellers get paid straight to their MoMo within 24 hours.",
                  "Ambassadors get their own share of every plan, forever.",
                  "You can withdraw your ambassador balance anytime above GHS 20.",
                ].map((t) => (
                  <li
                    key={t}
                    className="flex items-start gap-2 text-[12px] xl:text-[13px] text-ink-700"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-brand-600 mt-0.5 shrink-0" />
                    <span className="leading-relaxed">{t}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-md border border-line-subtle bg-surface-base p-3 sm:p-4">
              {/* Live sample calculator — same idea as the Home page,
                  but rendered like a receipt here so the two pages
                  feel like different surfaces rather than clones. */}
              <div className="rounded-sm bg-white border border-line-subtle p-3.5">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    <Crown className="w-3 h-3 text-brand-600" />
                    <p className="text-[10px] uppercase tracking-wider text-ink-500 font-semibold">
                      Sample month
                    </p>
                  </div>
                  <p className="text-[10px] text-ink-400">
                    {SAMPLE_SIGNUPS} signups
                  </p>
                </div>

                <div className="flex gap-1 mb-3 overflow-x-auto pb-1">
                  {SAMPLE_PLANS.map((p) => {
                    const active = p.id === sampleId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSampleId(p.id)}
                        className={`flex-shrink-0 inline-flex items-center gap-1 h-6 px-2 rounded-sm text-[10px] font-medium transition border ${
                          active
                            ? "bg-ink-900 text-white border-ink-900"
                            : "bg-white text-ink-600 border-line-subtle hover:border-line-strong"
                        }`}
                      >
                        {p.name}
                        <span
                          className={
                            active ? "text-white/60" : "text-ink-400"
                          }
                        >
                          · GHS {p.priceGHS}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <p className="font-display font-semibold text-2xl sm:text-3xl text-ink-900 tabular-nums leading-none">
                  GHS {sampleTotal.toLocaleString("en-GH")}
                </p>
                <p className="text-[11px] xl:text-[11.5px] text-ink-500 mt-1.5 leading-relaxed">
                  {SAMPLE_SIGNUPS} followers join and buy a{" "}
                  <strong className="text-ink-900">{sample.name}</strong> plan
                  at GHS {sample.priceGHS} — you keep{" "}
                  <strong className="text-emerald-700">
                    GHS {sample.ambassadorGHS.toFixed(2)}
                  </strong>{" "}
                  each.
                </p>

                <div className="mt-3 space-y-1 border-t border-line-subtle pt-2.5">
                  {[
                    {
                      label: `${SAMPLE_SIGNUPS} ${sample.name} plans`,
                      value: `GHS ${(sample.priceGHS * SAMPLE_SIGNUPS).toLocaleString("en-GH")}`,
                    },
                    {
                      label: "You earn (50%)",
                      value: `+GHS ${sampleTotal.toLocaleString("en-GH")}`,
                    },
                    {
                      label: "Emco keeps (50%)",
                      value: `GHS ${(
                        sample.priceGHS * SAMPLE_SIGNUPS - sampleTotal
                      ).toLocaleString("en-GH")}`,
                    },
                  ].map((r) => (
                    <div
                      key={r.label}
                      className="flex items-center justify-between text-[11px] xl:text-[11.5px]"
                    >
                      <span className="text-ink-500">{r.label}</span>
                      <span className="font-medium text-ink-900 tabular-nums">
                        {r.value}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-3 rounded-sm bg-surface-base px-2.5 py-1.5 text-[10.5px] leading-relaxed text-ink-500">
                  Paid straight to your MoMo within 24 hours of a withdrawal.
                </div>
              </div>

              <div className="mt-2.5 rounded-sm bg-white border border-line-subtle p-3">
                <div className="flex items-center gap-1.5 mb-1">
                  <Star className="w-3 h-3 text-amber-500" />
                  <p className="text-[10px] uppercase tracking-wider text-ink-500 font-semibold">
                    Your followers win too
                  </p>
                </div>
                <p className="text-[11.5px] xl:text-[12px] text-ink-600 leading-relaxed">
                  They get a professional storefront with real MoMo payouts,
                  and a commission as low as <strong>1%</strong> on Yearly.
                  Everyone grows.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          FAQ
          Flat separators, not floating cards. Same pattern as
          Stripe, Linear, and Notion docs sites.
          ============================================================ */}
      <section className="border-b border-line-subtle bg-surface-base">
        <div className="max-w-3xl xl:max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="max-w-2xl mb-6">
            <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
              FAQ
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 leading-[1.06]">
              Questions, answered.
            </h2>
          </div>
          <div className="border-t border-line-subtle">
            {[
              {
                q: "Do I need a big following to apply?",
                a: "We look at engagement, not just follower count. An engaged 2k audience can be stronger than an inactive 50k. Tell us your numbers honestly — we review every application individually.",
              },
              {
                q: "How long does approval take?",
                a: "Usually within 48 hours. You'll be able to log in immediately after applying, and your dashboard will show 'Under review' until we approve.",
              },
              {
                q: "When do I get paid?",
                a: "You can withdraw from your ambassador balance whenever it's at least GHS 20. Payouts are released within 24 hours via MoMo (T+1 settlement, matching Paystack's schedule).",
              },
              {
                q: "What if a seller I referred cancels their plan?",
                a: "If the underlying plan payment is refunded, the corresponding commission is reversed from your balance. Everything else stays.",
              },
              {
                q: "Do I earn on orders too?",
                a: "Ambassadors earn 50% of plan revenue only. Sellers who refer other sellers also earn 1% of platform commission on their referees' orders — that's a separate program for sellers.",
              },
              {
                q: "Can I be an ambassador and a seller?",
                a: "Yes, but they're separate roles on Emco. If you want to sell AND promote, sign up as a seller first, then apply as an ambassador with a different email. Each role has its own dashboard and earnings.",
              },
            ].map((item) => (
              <details
                key={item.q}
                className="group border-b border-line-subtle py-3.5"
              >
                <summary className="cursor-pointer text-[13px] xl:text-sm font-medium text-ink-900 flex items-center justify-between gap-3 list-none">
                  <span>{item.q}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-ink-400 transition-transform group-open:rotate-90 shrink-0" />
                </summary>
                <p className="mt-2 text-[12px] xl:text-[12.5px] text-ink-600 leading-relaxed max-w-2xl">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================
          FINAL CTA
          This is the only centred section on the page. It's a full
          stop at the end of the sentence.
          ============================================================ */}
      <section className="relative overflow-hidden bg-ink-900 text-white">
        <div className="absolute inset-0 opacity-15 pointer-events-none">
          <div className="absolute top-0 left-1/3 w-72 sm:w-96 h-72 sm:h-96 bg-brand-500 rounded-full blur-[110px]" />
          <div className="absolute bottom-0 right-1/3 w-72 sm:w-96 h-72 sm:h-96 bg-amber-500 rounded-full blur-[110px]" />
        </div>
        <div className="relative max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16 xl:py-20 text-center">
          <Quote className="w-7 h-7 sm:w-8 sm:h-8 text-white/25 mx-auto mb-4" />
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-display font-semibold tracking-tight mb-2.5 leading-[1.06]">
            Your followers are already selling.
          </h2>
          <p className="text-[13px] sm:text-sm xl:text-[15px] text-white/70 mb-5 max-w-md mx-auto leading-relaxed">
            Help them do it on Emco, and take 50% of every plan they buy. No
            upfront cost, no quotas, no lock-in.
          </p>
          <Link
            to="/ambassador/register"
            className="h-10 sm:h-11 xl:h-12 px-5 xl:px-6 rounded-md bg-white text-ink-900 font-semibold text-[13px] xl:text-sm inline-flex items-center justify-center gap-2 hover:bg-surface-sunken transition"
          >
            Apply now <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <p className="text-[10.5px] text-white/40 mt-4">
            Free to apply · 48-hour review · No upfront cost
          </p>
        </div>
      </section>
    </div>
  );
}
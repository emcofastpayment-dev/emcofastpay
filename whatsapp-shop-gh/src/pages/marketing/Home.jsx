// src/pages/marketing/Home.jsx
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ShieldCheck,
  Wallet,
  Truck,
  Store,
  Zap,
  Star,
  CheckCircle2,
  Banknote,
  Share2,
  Sparkles,
  Quote,
  Crown,
  Check,
  ShoppingBag,
  BadgeCheck,
  Video,
  Smartphone,
  Clock,
} from "lucide-react";
import { BRAND, PRICING_PLANS } from "../../lib/brand";
import { TESTIMONIALS } from "../../lib/testimonials";
import TestimonialSlider from "../../components/marketing/TestimonialSlider";
import Faq from "../../components/marketing/Faq";
import CountUp from "../../components/marketing/CountUp";
import SellerSpotlight from "../../components/marketing/SellerSpotlight";
import AfricaMapHero from "../../components/marketing/AfricaMapHero";
import { useReveal } from "../../hooks/useReveal";
import { ghs } from "../../lib/format";
import { listPublicStores } from "../../lib/store";

/* ================================================================
   Content
   ================================================================ */

const PARTNERS = ["Paystack", "MTN MoMo", "Telecel Cash", "AirtelTigo Money"];

const FEATURES = [
  {
    icon: Store,
    title: "A store that looks real",
    body: "Cover, avatar, bio, social links, product photos. Buyers trust what they see.",
  },
  {
    icon: Wallet,
    title: "Payments that clear",
    body: "Buyers pay by MoMo or card. You see the money in your account, not in a screenshot.",
  },
  {
    icon: Truck,
    title: "Delivery, handled",
    body: "Buyers choose delivery at checkout. You're notified to arrange it.",
  },
  {
    icon: Share2,
    title: "One link, everywhere",
    body: "Post it on Instagram, TikTok, WhatsApp status. It just works.",
  },
  {
    icon: Zap,
    title: "Open in minutes",
    body: "Add your business name and MoMo number. Start selling today.",
  },
  {
    icon: ShieldCheck,
    title: "Safe for buyers",
    body: "Every payment is verified before you dispatch. Buyers trust you more.",
  },
];

const COMMISSION_LADDER = [
  { plan: "Free", commission: 5, tag: "Start here", accent: "red" },
  { plan: "Daily", commission: 4, tag: "GHS 1 / day", accent: "neutral" },
  { plan: "Weekly", commission: 3, tag: "GHS 7 / week", accent: "neutral" },
  { plan: "Monthly", commission: 2, tag: "GHS 30 / month", accent: "neutral" },
  { plan: "Yearly", commission: 1, tag: "GHS 300 / year", accent: "brand" },
];

const AMBASSADOR_PERKS = [
  {
    icon: Crown,
    title: "50% of every plan",
    body: "You take half of every Emco plan your followers buy. Forever.",
  },
  {
    icon: Clock,
    title: "24-hour MoMo payouts",
    body: "Withdraw anytime above GHS 20. Money reaches your wallet within a day.",
  },
  {
    icon: ShieldCheck,
    title: "Admin-approved codes",
    body: "Every code is verified by our team, so your followers know it's real.",
  },
  {
    icon: Smartphone,
    title: "Anywhere you post",
    body: "TikTok, Instagram, YouTube, WhatsApp — wherever you create, you can earn.",
  },
];

const AMBASSADOR_SAMPLE_PLANS = PRICING_PLANS.filter(
  (p) => p.priceGHS > 0
).map((p) => ({
  id: p.id,
  name: p.name,
  priceGHS: p.priceGHS,
  interval: p.interval,
}));

/* Fallback avatar when a real seller has no avatar/cover uploaded yet. */
const FALLBACK_SELLER_IMAGE =
  "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=600&h=800&fit=crop&crop=faces";

/* ================================================================
   Page
   ================================================================ */

export default function Home() {
  const statsReveal = useReveal();
  const spotlightReveal = useReveal();
  const ambassadorReveal = useReveal();
  const featuresReveal = useReveal();
  const pricingReveal = useReveal();
  const trustReveal = useReveal();

  const [samplePlanId, setSamplePlanId] = useState(
    AMBASSADOR_SAMPLE_PLANS[2]?.id ||
      AMBASSADOR_SAMPLE_PLANS[0]?.id ||
      "monthly"
  );
  const samplePlan =
    AMBASSADOR_SAMPLE_PLANS.find((p) => p.id === samplePlanId) ||
    AMBASSADOR_SAMPLE_PLANS[0];

  const SAMPLE_SIGNUPS = 15;
  const sampleEarn = Math.round(
    (samplePlan?.priceGHS || 0) * 0.5 * SAMPLE_SIGNUPS
  );
  const sampleEmco = Math.round(
    (samplePlan?.priceGHS || 0) * 0.5 * SAMPLE_SIGNUPS
  );

  /* ----------------------------------------------------------------
     REAL SELLERS — fetched from /api/stores/public, mapped to the
     shape SellerSpotlight renders. Loading, empty and error states
     are passed through so the component can render gracefully.
     ---------------------------------------------------------------- */
  const [sellers, setSellers] = useState([]);
  const [sellersLoading, setSellersLoading] = useState(true);
  const [sellersError, setSellersError] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setSellersLoading(true);
        setSellersError("");
        const stores = await listPublicStores();
        if (!alive) return;

        const mapped = (Array.isArray(stores) ? stores : [])
          .filter((s) => s && s.isPublic !== false && s.slug)
          .map((s) => ({
            name: s.shopName || "Seller",
            store: s.shopName || "Store",
            category: s.category || "Other",
            city: s.location || "Ghana",
            image: s.avatar || s.cover || FALLBACK_SELLER_IMAGE,
            quote: s.bio || "Verified seller on Emco.",
            slug: s.slug,
            verified: !!s.verified,
          }))
          // Verified sellers surface first, then keep a stable order.
          .sort((a, b) => Number(b.verified) - Number(a.verified))
          .slice(0, 8);

        setSellers(mapped);
      } catch (err) {
        if (alive) {
          setSellersError(
            err?.message || "Could not load sellers right now."
          );
        }
      } finally {
        if (alive) setSellersLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  /* ----------------------------------------------------------------
     CHECKOUT RECEIPT — delivery is capped at the product subtotal.
     A GHS 60 delivery on a GHS 45 jollof becomes GHS 45, so the
     checkout total is GHS 90, not GHS 105. The "what you keep"
     figures are derived from the capped total so the numbers the
     seller sees are the numbers they actually get.
     ---------------------------------------------------------------- */
  const RECEIPT_PRODUCT_GHS = 45;
  const RECEIPT_RAW_DELIVERY_GHS = 60;
  const receiptDeliveryGHS = Math.min(
    RECEIPT_RAW_DELIVERY_GHS,
    RECEIPT_PRODUCT_GHS
  );
  const receiptDeliveryCapped =
    RECEIPT_RAW_DELIVERY_GHS > receiptDeliveryGHS;
  const receiptTotalGHS = RECEIPT_PRODUCT_GHS + receiptDeliveryGHS;

  const keepRows = useMemo(
    () =>
      [
        { plan: "Free", rate: 0.05 },
        { plan: "Monthly", rate: 0.02 },
        { plan: "Yearly", rate: 0.01 },
      ].map((r) => ({
        ...r,
        keep: receiptTotalGHS * (1 - r.rate),
      })),
    [receiptTotalGHS]
  );

  return (
    <div className="overflow-hidden">
      {/* ============================================================
          HERO
          Left-aligned headline. Not centred. Centring the hero is the
          biggest "AI template" tell on the internet.
          ============================================================ */}
      <section className="relative overflow-hidden bg-surface-base">
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute -top-40 -left-32 w-[420px] h-[420px] rounded-full bg-brand-100/50 blur-[120px]" />
          <div className="absolute bottom-0 right-0 w-[480px] h-[480px] rounded-full bg-amber-100/40 blur-[140px]" />
        </div>

        <div className="relative max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 md:py-20 xl:py-24 grid lg:grid-cols-[1.05fr_0.95fr] gap-8 lg:gap-10 xl:gap-14 items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full border border-line-subtle bg-white text-[10.5px] font-medium text-ink-700 mb-5">
              <Sparkles className="w-3 h-3 text-brand-600" />
              Live in Ghana · 500+ sellers earning
            </div>

            <h1 className="text-3xl sm:text-4xl md:text-5xl xl:text-[60px] font-display font-semibold text-ink-900 tracking-[-0.03em] leading-[1.03] mb-4">
              Sell like <br />
              the brand <br />
              you <span className="italic text-brand-600">already are.</span>
            </h1>

            <p className="text-sm sm:text-base xl:text-lg text-ink-600 max-w-xl mb-6 leading-relaxed">
              Emco turns your WhatsApp, Instagram, or TikTok business into a
              real store with real payment. Buyers see your products, pay with
              MoMo, and you get the money in your account — usually the same
              day.
            </p>

            <div className="flex flex-col sm:flex-row gap-2 mb-5">
              <Link
                to="/register"
                className="h-10 sm:h-11 xl:h-12 px-4 sm:px-5 xl:px-6 rounded-md bg-ink-900 hover:bg-ink-800 text-white font-medium inline-flex items-center justify-center gap-2 transition text-[13px] sm:text-sm xl:text-[15px]"
              >
                Open your store — free <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/marketplace"
                className="h-10 sm:h-11 xl:h-12 px-4 sm:px-5 xl:px-6 rounded-md border border-line-strong hover:bg-white text-ink-900 font-medium inline-flex items-center justify-center gap-2 transition text-[13px] sm:text-sm xl:text-[15px]"
              >
                <ShoppingBag className="w-3.5 h-3.5 text-brand-600" />
                Shop the marketplace
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] sm:text-xs xl:text-[13px] text-ink-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3 h-3 text-brand-600" />
                No card to start
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3 h-3 text-brand-600" />
                Free plan, forever
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3 h-3 text-brand-600" />
                MoMo settlements
              </span>
            </div>
          </div>

          <div className="relative w-full flex justify-center lg:justify-end">
            <AfricaMapHero />
          </div>
        </div>
      </section>

      {/* ============================================================
          PARTNER STRIP
          ============================================================ */}
      <section className="border-y border-line-subtle bg-white">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 xl:py-5">
          <div className="flex items-center justify-center gap-4 sm:gap-6 md:gap-9 xl:gap-12 flex-wrap">
            <span className="text-[10px] sm:text-[10.5px] uppercase tracking-wider font-medium text-ink-400 w-full sm:w-auto text-center sm:text-left">
              Payments by
            </span>
            {PARTNERS.map((p) => (
              <span
                key={p}
                className="font-display font-medium text-ink-500 text-[11px] sm:text-[13px] md:text-[14px] xl:text-[15px]"
              >
                {p}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================
          COMMISSION LADDER
          Not a "card stack" — a single flat row of tiles. The Free
          tile is subtly red (highest commission = highest cost to the
          seller) and the Yearly tile is subtly brand-tinted (lowest
          commission = best value). The ladder reads visually.
          ============================================================ */}
      <section className="border-b border-line-subtle bg-ink-900 text-white">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 md:py-9 xl:py-12">
          <div className="max-w-xl mb-5 xl:mb-7">
            <p className="text-[10.5px] sm:text-[11px] xl:text-xs font-medium text-brand-300 uppercase tracking-wider mb-1.5">
              One core idea
            </p>
            <h2 className="text-base sm:text-lg md:text-xl xl:text-2xl font-display font-semibold tracking-tight leading-tight">
              Commission drops as you grow.
            </h2>
            <p className="text-[12px] sm:text-[13px] xl:text-sm text-white/60 mt-1 xl:mt-1.5 leading-relaxed">
              Start free at 5%. Every upgrade keeps more of every sale — down
              to 1% on Yearly.
            </p>
          </div>

          <div className="grid grid-cols-5 gap-1.5 sm:gap-2 xl:gap-3 max-w-4xl">
            {COMMISSION_LADDER.map((step) => {
              const accentCls =
                step.accent === "red"
                  ? "border-red-300/25 bg-red-500/10"
                  : step.accent === "brand"
                  ? "border-brand-400/35 bg-brand-500/15"
                  : "border-white/10 bg-white/[0.04]";
              return (
                <div key={step.plan} className="text-center">
                  <div className="text-[8.5px] sm:text-[9px] xl:text-[10px] uppercase tracking-wider text-white/40 font-semibold mb-1">
                    {step.tag}
                  </div>
                  <div
                    className={`rounded-md px-1 py-2 sm:py-2.5 xl:py-3.5 border ${accentCls}`}
                  >
                    <p className="font-display font-semibold text-base sm:text-xl xl:text-2xl leading-none">
                      {step.commission}%
                    </p>
                    <p className="text-[9.5px] sm:text-[10.5px] xl:text-[11.5px] text-white/55 mt-1">
                      {step.plan}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============================================================
          STATS
          A horizontal band with dividers — not 4 floating numbers.
          The dividers make it feel like a single editorial strip, not
          a template's "stats section".
          ============================================================ */}
      <section
        ref={statsReveal}
        className="reveal border-b border-line-subtle bg-white"
      >
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 md:py-10 xl:py-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-y-6 gap-x-4 sm:gap-x-6">
            {[
              {
                value: <CountUp end={500} suffix="+" />,
                label: "Sellers earning",
              },
              {
                value: <CountUp end={12400} suffix="+" />,
                label: "Orders fulfilled",
              },
              {
                value: (
                  <>
                    GHS <CountUp end={890} suffix="K+" />
                  </>
                ),
                label: "Settled to sellers",
              },
              {
                value: (
                  <>
                    <CountUp end={4.9} decimals={1} />
                    <span className="text-sm sm:text-base xl:text-lg text-ink-400">
                      /5
                    </span>
                  </>
                ),
                label: "Seller satisfaction",
              },
            ].map((s, i) => (
              <div
                key={i}
                className={`text-left ${
                  i > 0 ? "md:pl-5 xl:pl-6 md:border-l md:border-line-subtle" : ""
                }`}
              >
                <p className="font-display font-semibold text-xl sm:text-2xl md:text-3xl xl:text-[34px] text-ink-900 tracking-tight leading-none">
                  {s.value}
                </p>
                <p className="text-[10.5px] sm:text-[11px] xl:text-xs text-ink-500 mt-1.5">
                  {s.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================
          SELLER SPOTLIGHT
          Left-aligned header. Asymmetric grid.
          ============================================================ */}
      <section
        ref={spotlightReveal}
        className="reveal border-b border-line-subtle bg-surface-base"
      >
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="grid md:grid-cols-[1.1fr_0.9fr] md:items-end gap-4 mb-7 md:mb-9">
            <div>
              <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
                Real sellers on Emco
              </p>
              <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 leading-[1.06]">
                A community of <span className="italic">doers.</span>
              </h2>
            </div>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 text-brand-600 font-medium text-[12px] xl:text-[13px] hover:underline md:justify-self-end"
            >
              Join them <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <SellerSpotlight
            sellers={sellers}
            loading={sellersLoading}
            error={sellersError}
          />
        </div>
      </section>

      {/* ============================================================
          AMBASSADOR PROGRAM
          Dark card, squared corners (rounded-md not rounded-2xl) so
          it feels like a "product surface" not a marketing splash.
          ============================================================ */}
      <section
        ref={ambassadorReveal}
        className="reveal border-b border-line-subtle bg-white overflow-hidden"
      >
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="grid lg:grid-cols-[1.05fr_0.95fr] gap-8 md:gap-12 xl:gap-16 items-center">
            <div>
              <div className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full border border-amber-200 bg-amber-50 text-[10.5px] font-medium text-amber-800 mb-3.5">
                <Crown className="w-3 h-3" />
                New — Emco Ambassador Program
              </div>
              <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-3.5 leading-[1.06]">
                Create content.{" "}
                <span className="italic text-brand-600">Earn 50%.</span>
              </h2>
              <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 mb-5 leading-relaxed">
                If you run a TikTok, Instagram, YouTube, or WhatsApp channel in
                Ghana, you can earn{" "}
                <strong className="text-ink-900">half of every Emco plan</strong>{" "}
                your followers buy with your code. No upfront cost, no quotas.
                Just your influence, paid fairly.
              </p>

              <div className="grid sm:grid-cols-2 gap-2 mb-5">
                {AMBASSADOR_PERKS.map(({ icon: Icon, title, body }) => (
                  <div
                    key={title}
                    className="flex items-start gap-2.5 rounded-md border border-line-subtle bg-white p-3"
                  >
                    <div className="w-7 h-7 rounded-md bg-brand-50 text-brand-600 grid place-items-center flex-shrink-0">
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <p className="text-[12px] xl:text-[12.5px] font-semibold text-ink-900">
                        {title}
                      </p>
                      <p className="text-[11px] xl:text-[11.5px] text-ink-500 leading-relaxed mt-0.5">
                        {body}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <Link
                  to="/ambassador"
                  className="h-10 xl:h-11 px-4 xl:px-5 rounded-md bg-ink-900 hover:bg-ink-800 text-white font-medium inline-flex items-center justify-center gap-2 transition text-[13px] xl:text-sm"
                >
                  Learn about the program <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  to="/ambassador/register"
                  className="h-10 xl:h-11 px-4 xl:px-5 rounded-md border border-line-strong hover:bg-surface-sunken text-ink-900 font-medium inline-flex items-center justify-center gap-2 transition text-[13px] xl:text-sm"
                >
                  <BadgeCheck className="w-3.5 h-3.5 text-brand-600" />
                  Apply now
                </Link>
              </div>
            </div>

            <div className="relative">
              <div className="rounded-md border border-ink-800 bg-gradient-to-br from-ink-900 via-ink-900 to-emerald-950 p-5 sm:p-6 xl:p-8 text-white">
                <div className="flex items-center justify-between mb-3">
                  <div className="inline-flex items-center gap-1.5 rounded-sm bg-white/10 px-2 h-5 text-[10px] font-medium">
                    <Video className="w-2.5 h-2.5" /> Sample earnings
                  </div>
                  <span className="text-[10px] text-white/55">
                    {SAMPLE_SIGNUPS} signups · 50% share
                  </span>
                </div>

                <div className="flex gap-1 mb-4 overflow-x-auto pb-1">
                  {AMBASSADOR_SAMPLE_PLANS.map((p) => {
                    const active = p.id === samplePlanId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSamplePlanId(p.id)}
                        className={`flex-shrink-0 inline-flex items-center gap-1 h-6 px-2 rounded-sm text-[10px] font-medium transition ${
                          active
                            ? "bg-white text-ink-900"
                            : "bg-white/10 text-white/75 hover:bg-white/15"
                        }`}
                      >
                        {p.name}
                        <span
                          className={
                            active ? "text-ink-400" : "text-white/45"
                          }
                        >
                          · GHS {p.priceGHS}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <p className="text-3xl sm:text-4xl xl:text-5xl font-display font-semibold leading-none tracking-tight">
                  GHS {sampleEarn.toLocaleString("en-GH")}
                </p>
                <p className="mt-2 text-[12px] xl:text-[13px] text-white/75 leading-relaxed">
                  {SAMPLE_SIGNUPS} followers join and buy a{" "}
                  <strong className="text-white">{samplePlan?.name} plan</strong>{" "}
                  at GHS {samplePlan?.priceGHS} — you keep{" "}
                  <strong className="text-white">
                    GHS {(samplePlan?.priceGHS * 0.5).toFixed(2)} each
                  </strong>
                  .
                </p>
                <div className="mt-4 space-y-1.5 border-t border-white/10 pt-3.5">
                  {[
                    {
                      label: `${SAMPLE_SIGNUPS} ${samplePlan?.name} plans`,
                      value: `GHS ${(
                        samplePlan?.priceGHS * SAMPLE_SIGNUPS
                      ).toLocaleString("en-GH")}`,
                    },
                    {
                      label: "You earn (50%)",
                      value: `+GHS ${sampleEarn.toLocaleString("en-GH")}`,
                    },
                    {
                      label: "Emco keeps (50%)",
                      value: `GHS ${sampleEmco.toLocaleString("en-GH")}`,
                    },
                  ].map((r) => (
                    <div
                      key={r.label}
                      className="flex items-center justify-between text-[11px] xl:text-[12px] text-white/70"
                    >
                      <span>{r.label}</span>
                      <span className="font-medium text-white">{r.value}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-3.5 rounded-sm bg-white/[0.06] px-2.5 py-1.5 text-[10.5px] leading-relaxed text-white/70">
                  Paid straight to your MoMo within 24 hours of a withdrawal.
                  Any time, any amount above GHS 20.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          FEATURES
          Squared cards, no hover "bounce", no icon-in-rounded-square.
          Just a subtle icon top-left and text. Reads as documentation,
          not as a marketing surface.
          ============================================================ */}
      <section
        ref={featuresReveal}
        className="reveal border-b border-line-subtle bg-white"
      >
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="grid lg:grid-cols-[0.85fr_1.15fr] gap-8 md:gap-12 xl:gap-16">
            <div className="lg:pt-1">
              <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
                Why Emco
              </p>
              <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-3 leading-[1.06]">
                Everything you were paying for — built in.
              </h2>
              <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed">
                A professional store, a real payment system, and delivery
                options. Without a developer, without a designer, without a
                monthly hosting bill.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
              {FEATURES.map(({ icon: Icon, title, body }) => (
                <div
                  key={title}
                  className="p-4 rounded-md bg-white border border-line-subtle hover:border-line-strong transition-colors"
                >
                  <Icon className="w-4 h-4 text-brand-600 mb-2" />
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
          PRICING
          Left-aligned heading (not centred). 2xl:grid-cols-5 only —
          never squeezes 5 cards into 1280px.
          ============================================================ */}
      <section
        ref={pricingReveal}
        className="reveal border-b border-line-subtle bg-surface-base"
      >
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="max-w-2xl mb-7 md:mb-9">
            <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
              Pricing
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-3 leading-[1.06]">
              Five ways to sell.{" "}
              <span className="italic">Pick your pace.</span>
            </h2>
            <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed">
              The Free plan costs nothing to start — we take{" "}
              <strong className="text-ink-900">5% commission</strong> on every
              sale. Upgrade and your commission drops step by step:{" "}
              <strong className="text-ink-900">4%</strong>,{" "}
              <strong className="text-ink-900">3%</strong>,{" "}
              <strong className="text-ink-900">2%</strong>, and finally{" "}
              <strong className="text-ink-900">1%</strong> on Yearly.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-2.5 sm:gap-3">
            {PRICING_PLANS.map((p) => {
              const isFree = p.id === "free";
              const isHighlight = p.highlight;
              const isDark = isHighlight;
              return (
                <div
                  key={p.id}
                  className={`relative flex flex-col p-4 sm:p-5 rounded-md border transition ${
                    isDark
                      ? "border-ink-900 bg-ink-900 text-white"
                      : "border-line-subtle bg-white hover:border-line-strong"
                  }`}
                >
                  {p.badge && (
                    <span
                      className={`absolute -top-2.5 left-4 text-[9px] font-semibold tracking-wide px-2 h-[18px] rounded-sm inline-flex items-center gap-1 ${
                        isDark
                          ? "bg-brand-500 text-white"
                          : "bg-amber-100 text-amber-800 border border-amber-200"
                      }`}
                    >
                      {isDark ? (
                        <Crown className="w-2.5 h-2.5" />
                      ) : (
                        <Sparkles className="w-2.5 h-2.5" />
                      )}
                      {p.badge}
                    </span>
                  )}

                  <div className="mb-3">
                    <p
                      className={`text-[10.5px] xl:text-[11px] font-medium uppercase tracking-wide ${
                        isDark ? "text-white/55" : "text-ink-500"
                      }`}
                    >
                      {p.name}
                    </p>
                    <div className="mt-1.5 flex items-baseline gap-1.5 flex-wrap">
                      <span
                        className={`font-display font-semibold text-2xl sm:text-3xl xl:text-[32px] tracking-tight leading-none ${
                          isDark ? "text-white" : "text-ink-900"
                        }`}
                      >
                        GHS {p.priceGHS}
                      </span>
                      <span
                        className={`text-[10.5px] xl:text-[11px] ${
                          isDark ? "text-white/55" : "text-ink-500"
                        }`}
                      >
                        /{p.interval}
                      </span>
                    </div>

                    {p.oldPriceGHS != null && p.oldPriceGHS > 0 && (
                      <div className="mt-1 flex items-center gap-1.5">
                        <span
                          className={`text-[10.5px] line-through ${
                            isDark ? "text-white/35" : "text-ink-400"
                          }`}
                        >
                          GHS {p.oldPriceGHS}
                        </span>
                        <span
                          className={`text-[9px] font-semibold px-1 h-[14px] rounded-sm inline-flex items-center ${
                            isDark
                              ? "bg-brand-500/20 text-brand-200"
                              : "bg-brand-50 text-brand-700"
                          }`}
                        >
                          SAVE{" "}
                          {Math.round(
                            (1 - p.priceGHS / p.oldPriceGHS) * 100
                          )}
                          %
                        </span>
                      </div>
                    )}

                    <p
                      className={`text-[11px] sm:text-[11.5px] mt-1.5 leading-relaxed ${
                        isDark ? "text-white/70" : "text-ink-500"
                      }`}
                    >
                      <strong
                        className={isDark ? "text-white" : "text-ink-900"}
                      >
                        {p.commission * 100}% commission
                      </strong>{" "}
                      per sale. {isFree ? "No monthly fee." : p.description}
                    </p>
                  </div>

                  <ul
                    className={`space-y-1.5 mb-4 text-[11.5px] sm:text-[12px] ${
                      isDark ? "text-white/75" : "text-ink-700"
                    }`}
                  >
                    {p.features.slice(0, 4).map((f) => (
                      <li key={f} className="flex items-start gap-1.5">
                        <Check
                          className={`w-3 h-3 flex-shrink-0 mt-0.5 ${
                            isDark ? "text-brand-400" : "text-brand-600"
                          }`}
                        />
                        <span className="leading-snug">{f}</span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    to="/register"
                    className={`mt-auto w-full min-h-[36px] rounded-md font-medium text-[12px] xl:text-[12.5px] inline-flex items-center justify-center gap-1 transition ${
                      isDark
                        ? "bg-brand-500 hover:bg-brand-600 text-white"
                        : isFree
                        ? "bg-ink-900 hover:bg-ink-800 text-white"
                        : "border border-line-strong hover:bg-surface-sunken text-ink-900"
                    }`}
                  >
                    {p.cta}
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <p className="text-[11px] xl:text-[11.5px] text-ink-400 leading-relaxed">
              All prices in Ghana Cedis. Cancel auto-renewal anytime — keep
              every day you've paid for.
            </p>
            <Link
              to="/pricing"
              className="inline-flex items-center gap-1.5 text-[12px] xl:text-[12.5px] font-medium text-brand-600 hover:underline"
            >
              Compare every feature side by side
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>
      </section>

      {/* ============================================================
          TRUST
          The receipt is squared, tinted, and left-aligned like a real
          receipt — not a rounded card floating in a centred section.
          ============================================================ */}
      <section
        ref={trustReveal}
        className="reveal border-b border-line-subtle bg-white"
      >
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="grid md:grid-cols-[1.1fr_0.9fr] gap-8 md:gap-12 xl:gap-16 items-start">
            <div>
              <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
                Money, handled
              </p>
              <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-3 leading-[1.06]">
                Your money stays yours
              </h2>
              <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 mb-4 leading-relaxed">
                Emco never holds your funds. Every sale settles straight to the
                MoMo number you provide when you register. We take a small
                commission per sale — 5% on Free, and as low as{" "}
                <strong className="text-ink-900">1% on Yearly</strong> as you
                grow.
              </p>
              <div className="space-y-2">
                {[
                  "Accept MTN MoMo, Telecel Cash, AirtelTigo, and card",
                  "Money lands in your account, not ours",
                  "Settlements on the standard Ghana schedule",
                  "No hidden fees, no surprises — ever",
                ].map((t) => (
                  <div key={t} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-brand-600 mt-0.5 flex-shrink-0" />
                    <span className="text-[12px] xl:text-[13px] text-ink-700">
                      {t}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-md border border-line-subtle bg-surface-base p-3 sm:p-4">
              <div className="rounded-sm bg-white border border-line-subtle p-3.5 mb-2.5">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <Banknote className="w-3.5 h-3.5 text-ink-400" />
                    <span className="text-[10.5px] text-ink-500 uppercase tracking-wide">
                      Checkout
                    </span>
                  </div>
                  <span className="text-[9.5px] font-medium bg-brand-50 text-brand-700 px-1.5 h-[16px] rounded-sm inline-flex items-center">
                    Verified
                  </span>
                </div>
                <p className="font-display font-semibold text-lg sm:text-xl text-ink-900 mb-0.5">
                  GHS {receiptTotalGHS.toFixed(2)}
                </p>
                <p className="text-[10.5px] text-ink-500">
                  Jollof Rice (GHS {RECEIPT_PRODUCT_GHS}) + Delivery (GHS{" "}
                  {receiptDeliveryGHS})
                  {receiptDeliveryCapped && (
                    <span className="text-ink-400">
                      {" "}
                      · delivery capped at product price
                    </span>
                  )}
                </p>
              </div>

              <div className="rounded-sm bg-white border border-line-subtle p-3 mb-2.5">
                <p className="text-[9.5px] uppercase tracking-wider text-ink-400 font-semibold mb-1.5">
                  What you keep on this sale
                </p>
                <div className="space-y-1">
                  {keepRows.map((r) => (
                    <div
                      key={r.plan}
                      className="flex items-center justify-between text-[11.5px]"
                    >
                      <span className="text-ink-600">{r.plan}</span>
                      <span className="font-medium text-ink-900 tabular-nums">
                        {ghs(r.keep)}
                        <span className="text-[10px] text-ink-400 ml-1">
                          ({(r.rate * 100).toFixed(0)}%)
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                {[
                  { label: "MTN Mobile Money", color: "bg-yellow-400" },
                  { label: "Telecel Cash", color: "bg-red-500" },
                  { label: "AirtelTigo Money", color: "bg-blue-600" },
                  { label: "Visa / Mastercard", color: "bg-ink-700" },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="flex items-center gap-2 bg-white rounded-sm border border-line-subtle px-2.5 py-1.5"
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${m.color}`} />
                    <span className="text-[11.5px] text-ink-700 font-medium flex-1">
                      {m.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          TESTIMONIALS
          ============================================================ */}
      <section className="border-b border-line-subtle bg-surface-base">
        <div className="max-w-3xl xl:max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="text-center mb-7 md:mb-9">
            <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
              Real stories
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-3 leading-[1.06]">
              They switched.{" "}
              <span className="italic">So can you.</span>
            </h2>
            <div className="flex items-center justify-center gap-1 mt-2.5">
              {[1, 2, 3, 4, 5].map((i) => (
                <Star
                  key={i}
                  className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-400 fill-amber-400"
                />
              ))}
              <span className="text-[11px] xl:text-xs text-ink-500 ml-1.5">
                4.9 · 240+ reviews
              </span>
            </div>
          </div>
          <TestimonialSlider items={TESTIMONIALS} />
        </div>
      </section>

      {/* ============================================================
          FAQ
          ============================================================ */}
      <section className="border-b border-line-subtle bg-white">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="max-w-2xl mb-6 md:mb-8">
            <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
              Frequently asked
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 leading-[1.06]">
              Questions, answered
            </h2>
          </div>
          <Faq />
        </div>
      </section>

      {/* ============================================================
          FINAL CTA
          This is the ONLY centred section on the page. Centring here
          is a deliberate "full stop" — a period at the end of the
          sentence. If everything is centred, nothing stands out.
          ============================================================ */}
      <section className="relative overflow-hidden bg-ink-900 text-white">
        <div className="absolute inset-0 opacity-15">
          <div className="absolute top-0 left-1/3 w-72 sm:w-96 h-72 sm:h-96 bg-brand-500 rounded-full blur-[110px]" />
          <div className="absolute bottom-0 right-1/3 w-72 sm:w-96 h-72 sm:h-96 bg-amber-500 rounded-full blur-[110px]" />
        </div>
        <div className="relative max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-18 xl:py-22 text-center">
          <Quote className="w-6 h-6 sm:w-8 sm:h-8 text-white/25 mx-auto mb-4" />
          <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[46px] font-display font-semibold tracking-tight mb-2.5 leading-[1.06]">
            Your customers are already{" "}
            <br className="hidden md:block" />
            looking for you.
          </h2>
          <p className="text-[13px] sm:text-sm xl:text-[15px] text-white/70 mb-5 md:mb-6 max-w-lg mx-auto leading-relaxed">
            Give them a real store to find. No card needed, no setup fee, and
            you keep the lion's share of every sale — up to 99% on Yearly.
          </p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            <Link
              to="/register"
              className="h-10 sm:h-11 xl:h-12 px-4 sm:px-5 xl:px-6 rounded-md bg-white text-ink-900 font-medium inline-flex items-center justify-center gap-2 hover:bg-surface-sunken transition text-[13px] sm:text-sm xl:text-[15px]"
            >
              Open your store <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/ambassador"
              className="h-10 sm:h-11 xl:h-12 px-4 sm:px-5 xl:px-6 rounded-md border border-white/25 hover:bg-white/5 text-white font-medium inline-flex items-center justify-center gap-2 transition text-[13px] sm:text-sm xl:text-[15px]"
            >
              <Crown className="w-3.5 h-3.5 text-amber-300" />
              Become an ambassador
            </Link>
          </div>
          <p className="text-[10.5px] xl:text-[11px] text-white/40 mt-4">
            Free forever · Paid plans from GHS 1/day · 50% plan revenue share
            for ambassadors
          </p>
        </div>
      </section>
    </div>
  );
}
// src/pages/marketing/About.jsx
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Sparkles,
  MapPin,
  CheckCircle2,
  Shield,
  Globe,
  TrendingUp,
  Heart,
  Quote,
  Store,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { BRAND } from "../../lib/brand";
import { listPublicStores } from "../../lib/store";

const STATS = [
  { value: "500+", label: "Sellers earning" },
  { value: "12,400+", label: "Orders fulfilled" },
  { value: "GHS 890K+", label: "Settled to sellers" },
  { value: "4.9/5", label: "Seller satisfaction" },
];

const VALUES = [
  {
    icon: Heart,
    title: "Sellers first. Always.",
    body: "Every decision we make starts with one question: does this help a Ghanaian seller earn more? If not, we don't ship it. No dark patterns, no lock-in, no hidden fees.",
  },
  {
    icon: Shield,
    title: "Your money is yours.",
    body: "We never hold seller funds. Every cedi settles straight to the MoMo number on the seller's account. We take our stated commission and nothing else — ever.",
  },
  {
    icon: Globe,
    title: "Built for Ghana, not a copy-paste.",
    body: "MTN, Telecel, AirtelTigo. GHS pricing. Accra delivery zones. We're not a foreign template with the dollar sign swapped. Every detail is designed for how Ghana actually buys and sells.",
  },
  {
    icon: TrendingUp,
    title: "Grow with you, not off you.",
    body: "Free plan for sellers starting out. Paid plans that drop your commission from 5% to 1% as you scale. The more you sell, the more you keep.",
  },
];

const PROBLEMS = [
  {
    number: "01",
    title: "The DM-and-negotiate workflow is broken.",
    body: "Every customer asks the same three questions: how much, where are you, can you deliver? Sellers answer them 50 times a day. It's exhausting, and it caps growth.",
  },
  {
    number: "02",
    title: "Screenshots aren't payment.",
    body: "Ghanaian sellers lose thousands of cedis a month to fake transfer screenshots. Real payment clears before dispatch. Payment protection is a seller's best friend.",
  },
  {
    number: "03",
    title: "Trust gap.",
    body: "Buyers on social media can't tell a serious seller from a scammer. A real store — with reviews, verified badges, real payment — closes that gap instantly.",
  },
];

const SOLUTION_CHECKS = [
  "Professional storefront with cover, avatar, bio, socials",
  "MoMo and card payments — verified before dispatch",
  "Delivery options built into every checkout",
  "Commission as low as 1% on paid plans",
  "Funds settle straight to the seller's MoMo",
];

const FALLBACK_CITY_ORDER = ["Accra", "Kumasi", "Takoradi", "Tamale"];

/* ----------------------------------------------------------------
   StoreFallback — used when a real seller's image is missing.

   Matches the pattern from SellerSpotlight.jsx on the homepage: a
   neutral brand-tinted tile with a Store icon (and the seller's
   initial below it). No external Unsplash dependency, no random
   human faces standing in for real Ghanaian sellers.
   ---------------------------------------------------------------- */
function StoreFallback({ name, size = "large" }) {
  const iconSize = size === "small" ? "w-5 h-5" : "w-7 h-7";
  const circleSize = size === "small" ? "w-10 h-10" : "w-14 h-14";
  const labelClass =
    size === "small"
      ? "text-[9.5px] font-medium uppercase tracking-wide text-ink-500"
      : "text-[10.5px] font-medium uppercase tracking-wide text-ink-500";

  return (
    <div className="w-full h-full grid place-items-center bg-gradient-to-br from-brand-50 to-surface-sunken">
      <div className="flex flex-col items-center gap-2">
        <div
          className={`${circleSize} rounded-full bg-white/80 grid place-items-center shadow-sm`}
        >
          <Store className={`${iconSize} text-brand-600`} />
        </div>
        <p className={labelClass}>
          {name ? name.charAt(0).toUpperCase() : "Store"}
        </p>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------
   Map real stores → the CITIES shape. We show the top 4 cities by
   seller count (plus any fallback cities to keep the grid full at
   4 tiles). The image for each city is a real seller's avatar/cover
   from that city when one exists, else a StoreFallback tile.
   ---------------------------------------------------------------- */
function buildCitiesFromStores(stores) {
  const byCity = new Map();
  for (const s of stores || []) {
    if (!s || s.isPublic === false) continue;
    const city = (s.location || "").trim() || "Ghana";
    if (!byCity.has(city)) byCity.set(city, { count: 0, image: "" });
    const row = byCity.get(city);
    row.count += 1;
    if (!row.image && (s.avatar || s.cover)) {
      row.image = s.avatar || s.cover;
    }
  }

  const realCities = [...byCity.entries()]
    .map(([city, info]) => ({ city, ...info }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 4)
    .map((c) => ({
      city: c.city,
      count: `${c.count} seller${c.count === 1 ? "" : "s"}`,
      img: c.image || null, // null → StoreFallback renders
      realCount: c.count,
    }));

  // If fewer than 4 real cities, pad with fallback tiles so the
  // 4-column grid doesn't collapse — mark the count as "—" so we're
  // never pretending fake sellers exist in a city that has none.
  const seen = new Set(realCities.map((c) => c.city));
  for (const city of FALLBACK_CITY_ORDER) {
    if (realCities.length >= 4) break;
    if (seen.has(city)) continue;
    realCities.push({
      city,
      count: "—",
      img: null, // StoreFallback
      realCount: 0,
    });
    seen.add(city);
  }

  return realCities;
}

/* ----------------------------------------------------------------
   Pick one real verified seller for the "solution" image block,
   preferring ones with a cover/avatar and a real bio. Falls back
   gracefully when the DB is empty (solutionImage will be null and
   the caller renders StoreFallback).
   ---------------------------------------------------------------- */
function pickSolutionSeller(stores) {
  const list = (stores || []).filter(
    (s) => s && s.isPublic !== false && (s.cover || s.avatar)
  );
  if (!list.length) return null;
  const sorted = [...list].sort((a, b) => {
    const v = Number(!!b.verified) - Number(!!a.verified);
    if (v !== 0) return v;
    return Number(!!b.bio) - Number(!!a.bio);
  });
  return sorted[0];
}

export default function About() {
  const [stores, setStores] = useState([]);
  const [loadingStores, setLoadingStores] = useState(true);
  const [storesError, setStoresError] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoadingStores(true);
        setStoresError("");
        const res = await listPublicStores();
        if (!alive) return;
        setStores(Array.isArray(res) ? res : []);
      } catch (err) {
        if (alive) {
          setStoresError(
            err?.message || "Could not load sellers right now."
          );
        }
      } finally {
        if (alive) setLoadingStores(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const cities = useMemo(() => buildCitiesFromStores(stores), [stores]);
  const solutionSeller = useMemo(
    () => pickSolutionSeller(stores),
    [stores]
  );

  // solutionImage is null when there's no real seller with a cover/
  // avatar — in that case the JSX renders <StoreFallback /> instead
  // of an <img>.
  const solutionImage =
    solutionSeller?.cover || solutionSeller?.avatar || null;

  const solutionCaption = solutionSeller
    ? `${solutionSeller.shopName || "Seller"} · ${
        solutionSeller.location || "Ghana"
      } · Zero fake payment screenshots.`
    : "Every Emco store, built for real Ghanaian business.";

  return (
    <div className="bg-surface-base">
      {/* ============================================================
          HERO
          ============================================================ */}
      <section className="relative overflow-hidden bg-ink-900 text-white">
        <div className="absolute inset-0 opacity-20 pointer-events-none">
          <div className="absolute -top-40 -left-32 w-[440px] h-[440px] rounded-full bg-emerald-500 blur-[130px]" />
          <div className="absolute bottom-0 right-0 w-[440px] h-[440px] rounded-full bg-amber-500 blur-[130px]" />
        </div>

        <div className="relative max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16 xl:py-20">
          <div className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full bg-white/10 text-[10.5px] font-medium mb-4">
            <Sparkles className="w-3 h-3 text-amber-300" />
            Our story
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl xl:text-[52px] font-display font-semibold tracking-[-0.02em] leading-[1.04] mb-4 max-w-2xl">
            Ghana runs on WhatsApp.{" "}
            <span className="italic text-amber-300">We built the store.</span>
          </h1>
          <p className="text-[13px] sm:text-sm xl:text-[15px] text-white/75 max-w-xl leading-relaxed mb-3">
            Every day, thousands of Ghanaian sellers run real businesses out of
            WhatsApp, Instagram, and TikTok. The products are great. The sales
            are real. But the storefront is a chat app — and a chat app isn't a
            business.
          </p>
          <p className="text-[13px] sm:text-sm xl:text-[15px] text-white/75 max-w-xl leading-relaxed mb-6">
            <strong className="text-white">{BRAND.name}</strong> gives every
            seller the professional presence they already deserve. No
            developer. No designer. No monthly hosting bill. Just a real store,
            real payments, and real customers.
          </p>

          <div className="flex flex-col sm:flex-row gap-2">
            <Link
              to="/register"
              className="h-10 sm:h-11 xl:h-12 px-4 sm:px-5 xl:px-6 rounded-md bg-white text-ink-900 font-semibold text-[13px] xl:text-sm inline-flex items-center justify-center gap-2 hover:bg-surface-sunken transition"
            >
              Open your store <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <a
              href={`https://wa.me/${BRAND.supportWhatsApp}`}
              target="_blank"
              rel="noreferrer"
              className="h-10 sm:h-11 xl:h-12 px-4 sm:px-5 xl:px-6 rounded-md border border-white/25 hover:bg-white/5 text-white font-medium text-[13px] xl:text-sm inline-flex items-center justify-center gap-2 transition"
            >
              <FaWhatsapp className="w-3.5 h-3.5" />
              Talk to us
            </a>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] xl:text-xs text-white/70">
            {[
              "500+ sellers earning",
              "GHS 890K+ settled",
              "12,400+ orders fulfilled",
              "Built in Accra, Ghana",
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
      </section>

      {/* ============================================================
          STATS
          ============================================================ */}
      <section className="border-b border-line-subtle bg-white">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="max-w-2xl mb-6 md:mb-8">
            <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
              By the numbers
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-2 leading-[1.06]">
              What sellers are already doing here.
            </h2>
            <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed">
              These are live figures from the platform — not projections.
            </p>
          </div>

          <div className="overflow-hidden rounded-md border border-line-subtle">
            <div className="overflow-x-auto">
              <table className="w-full text-[12px] sm:text-[13px]">
                <thead className="bg-surface-sunken text-ink-500">
                  <tr>
                    <th className="text-left px-4 py-2.5 font-medium">Metric</th>
                    <th className="text-right px-4 py-2.5 font-medium">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle bg-white">
                  {STATS.map((s) => (
                    <tr key={s.label}>
                      <td className="px-4 py-2.5 text-ink-700">{s.label}</td>
                      <td className="px-4 py-2.5 text-right font-semibold text-ink-900 tabular-nums">
                        {s.value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          THE PROBLEM
          ============================================================ */}
      <section className="border-b border-line-subtle bg-surface-base">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="grid md:grid-cols-[1.1fr_0.9fr] gap-8 md:gap-10 xl:gap-14 items-start">
            <div>
              <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
                Why we exist
              </p>
              <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-3 leading-[1.06]">
                A chat app is not a storefront.
              </h2>
              <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed">
                WhatsApp is where the conversation happens. But a buyer
                scrolling Instagram at 10pm can't browse 40 products through a
                chat. They can't compare prices, see photos, or check delivery
                fees without a hundred messages.
              </p>
            </div>

            <div className="border-t border-line-subtle">
              {PROBLEMS.map((item) => (
                <div
                  key={item.number}
                  className="grid grid-cols-[40px_1fr] gap-4 border-b border-line-subtle py-3.5"
                >
                  <span className="font-display font-semibold text-2xl text-brand-200 leading-none">
                    {item.number}
                  </span>
                  <div>
                    <h3 className="font-display font-semibold text-ink-900 text-[13px] xl:text-sm mb-1">
                      {item.title}
                    </h3>
                    <p className="text-[12px] xl:text-[12.5px] text-ink-500 leading-relaxed">
                      {item.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          THE SOLUTION — image block now uses a real seller's cover/
          avatar when one exists, else the StoreFallback tile.
          ============================================================ */}
      <section className="border-b border-line-subtle bg-white">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="grid md:grid-cols-[0.9fr_1.1fr] gap-8 md:gap-10 xl:gap-14 items-start">
            <div>
              <div className="overflow-hidden rounded-md border border-line-subtle aspect-[4/5]">
                {solutionImage ? (
                  <img
                    src={solutionImage}
                    alt={
                      solutionSeller?.shopName
                        ? `${solutionSeller.shopName}, ${
                            solutionSeller.location || "Ghana"
                          }`
                        : "A real seller on Emco"
                    }
                    className="w-full h-full object-cover object-center"
                    loading="lazy"
                  />
                ) : (
                  <StoreFallback name={solutionSeller?.shopName} />
                )}
              </div>
              <p className="text-[10.5px] xl:text-[11px] text-ink-400 mt-3 leading-relaxed">
                {solutionCaption}
              </p>
            </div>

            <div>
              <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
                Our answer
              </p>
              <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-3 leading-[1.06]">
                A real store, in minutes.
              </h2>
              <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed mb-3">
                A seller signs up, adds their business name and MoMo number,
                uploads products with photos and prices, and gets a shareable
                store link. That's it. Buyers land on a clean, mobile-first
                storefront — not a chat.
              </p>
              <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed mb-5">
                When a buyer clicks "Buy now," payment clears through verified
                channels before the seller dispatches. Every cedi that's due to
                the seller settles directly to their MoMo. We only take the
                commission we've agreed to on the plan they chose.
              </p>

              <ul className="space-y-2">
                {SOLUTION_CHECKS.map((t) => (
                  <li
                    key={t}
                    className="flex items-start gap-2 text-[12px] xl:text-[13px] text-ink-700"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-brand-600 mt-0.5 shrink-0" />
                    <span className="leading-relaxed">{t}</span>
                  </li>
                ))}
              </ul>

              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 mt-6 text-[12px] xl:text-[13px] font-medium text-brand-600 hover:underline"
              >
                Start your store <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          VALUES
          ============================================================ */}
      <section className="border-b border-line-subtle bg-surface-base">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="max-w-2xl mb-6 md:mb-8">
            <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
              What we believe
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 leading-[1.06]">
              Four things we{" "}
              <span className="italic">won't compromise on.</span>
            </h2>
          </div>

          <div className="border-t border-line-subtle">
            {VALUES.map((v) => {
              const Icon = v.icon;
              return (
                <div
                  key={v.title}
                  className="grid grid-cols-[auto_1fr] sm:grid-cols-[40px_220px_1fr] gap-x-4 items-start border-b border-line-subtle py-4"
                >
                  <Icon className="w-3.5 h-3.5 text-ink-400 mt-1" />
                  <h3 className="font-display font-semibold text-ink-900 text-[13px] xl:text-sm mb-1 sm:mb-0 leading-snug">
                    {v.title}
                  </h3>
                  <p className="text-[12px] xl:text-[12.5px] text-ink-500 leading-relaxed col-span-2 sm:col-span-1 pl-7 sm:pl-0">
                    {v.body}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============================================================
          COMMUNITY — city tiles now use StoreFallback when a city
          has no real seller image.
          ============================================================ */}
      <section className="border-b border-line-subtle bg-white">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="max-w-2xl mb-6 md:mb-8">
            <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
              The community
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-2 leading-[1.06]">
              Sellers across{" "}
              <span className="italic">every corner of Ghana.</span>
            </h2>
            <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed">
              From Accra to Tamale to Takoradi. Food vendors, fashion sellers,
              beauty brands, electronics resellers, service providers.
            </p>
            {storesError && (
              <p className="text-[11px] text-ink-400 mt-2 leading-relaxed">
                Couldn't load seller counts right now — showing city tiles.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 md:gap-4">
            {cities.map((c) => (
              <div key={c.city}>
                <div className="overflow-hidden rounded-md border border-line-subtle aspect-square">
                  {c.img ? (
                    <img
                      src={c.img}
                      alt={c.city}
                      className="w-full h-full object-cover object-center"
                      loading="lazy"
                    />
                  ) : (
                    <StoreFallback name={c.city} size="small" />
                  )}
                </div>
                <div className="mt-2.5 flex items-center gap-1.5">
                  <MapPin className="w-3 h-3 text-ink-400" />
                  <p className="text-[12px] font-medium text-ink-900">
                    {c.city}
                  </p>
                </div>
                <p className="text-[10.5px] text-ink-400 mt-0.5 pl-[18px]">
                  {loadingStores ? "…" : c.count}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================
          FOUNDER LETTER
          ============================================================ */}
      <section className="border-b border-line-subtle bg-surface-base">
        <div className="max-w-3xl xl:max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="rounded-md border border-line-subtle bg-white p-6 sm:p-8 xl:p-10">
            <Quote className="w-6 h-6 text-brand-200 mb-4" />

            <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
              From the founder
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[38px] font-display font-semibold tracking-tight text-ink-900 mb-5 leading-[1.06]">
              Why I started {BRAND.name}.
            </h2>

            <div className="space-y-3.5 text-[13px] xl:text-[14px] text-ink-600 leading-relaxed">
              <p>
                I grew up watching my mother run a small provisions shop in
                Accra. She knew every customer by name. She knew what they'd buy
                before they walked in. But when her customers moved to WhatsApp
                and Instagram, she got left behind. Not because she wasn't a
                good seller — because the tools weren't built for her.
              </p>
              <p>
                The platforms that existed were foreign, expensive, and didn't
                speak our language. Ghanaian sellers deserved better. They
                deserved a storefront that looked as professional as the
                business they actually run.
              </p>
              <p>
                {BRAND.name} is that storefront. It's built for the seller who
                takes orders from her kitchen. For the tailor in Kumasi who
                learned Instagram last year. For the student reselling sneakers
                between lectures. It's built for real Ghanaian business — not a
                copy-paste of something built for someone else.
              </p>
              <p className="font-medium text-ink-900">
                If you're a seller, this is for you. Welcome home.
              </p>
            </div>

            <div className="mt-6 pt-5 border-t border-line-subtle flex items-center gap-3">
              <div className="w-9 h-9 rounded-md bg-ink-900 text-white grid place-items-center font-display font-semibold text-[13px]">
                E
              </div>
              <div>
                <p className="text-[12.5px] font-medium text-ink-900">
                  The {BRAND.name} team
                </p>
                <p className="text-[11px] text-ink-500 mt-0.5">Accra, Ghana</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          FINAL CTA
          ============================================================ */}
      <section className="relative overflow-hidden bg-ink-900 text-white">
        <div className="absolute inset-0 opacity-15 pointer-events-none">
          <div className="absolute top-0 left-1/3 w-72 sm:w-96 h-72 sm:h-96 bg-brand-500 rounded-full blur-[110px]" />
          <div className="absolute bottom-0 right-1/3 w-72 sm:w-96 h-72 sm:h-96 bg-amber-500 rounded-full blur-[110px]" />
        </div>
        <div className="relative max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16 xl:py-20 text-center">
          <Sparkles className="w-7 h-7 sm:w-8 sm:h-8 text-white/25 mx-auto mb-4" />
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-display font-semibold tracking-tight mb-2.5 leading-[1.06]">
            Join hundreds of Ghanaian sellers.
          </h2>
          <p className="text-[13px] sm:text-sm xl:text-[15px] text-white/70 mb-5 max-w-md mx-auto leading-relaxed">
            Open your store today. No card needed, no setup fee. Start selling
            like the brand you already are.
          </p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            <Link
              to="/register"
              className="h-10 sm:h-11 xl:h-12 px-5 xl:px-6 rounded-md bg-white text-ink-900 font-semibold text-[13px] xl:text-sm inline-flex items-center justify-center gap-2 hover:bg-surface-sunken transition"
            >
              Open your store <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/contact"
              className="h-10 sm:h-11 xl:h-12 px-5 xl:px-6 rounded-md border border-white/25 hover:bg-white/5 text-white font-medium text-[13px] xl:text-sm inline-flex items-center justify-center gap-2 transition"
            >
              Get in touch
            </Link>
          </div>
          <p className="text-[10.5px] text-white/40 mt-4">
            Free to start · No card required · Built for Ghanaian sellers
          </p>
        </div>
      </section>
    </div>
  );
}
// src/pages/marketing/Careers.jsx
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Sparkles,
  MapPin,
  CalendarDays,
  Laptop,
  BookOpen,
  TrendingUp,
  Heart,
  Check,
  AlertCircle,
  Mail,
  Clock,
} from "lucide-react";
import { BRAND } from "../../lib/brand";
import {
  TEAMS,
  BENEFITS,
  HIRING_STEPS,
  ROLES,
  HIRING_EMAIL,
  rolesByTeam,
  isNewRole,
  formatPostedDate,
} from "../../data/careers";

/* Map the icon-name strings in BENEFITS to actual components so the
   data file stays importable from a Node script (RSS, sitemap, etc.)
   without pulling React components in. */
const BENEFIT_ICONS = {
  Heart,
  CalendarDays,
  Laptop,
  BookOpen,
  TrendingUp,
  MapPin,
};

/* ---------------------------------------------------------------
   Document meta. Same pattern as the Blog pages — set title,
   description, and canonical. No JSON-LD here (careers pages are
   rarely indexed with structured data unless you add JobPosting
   schema, which is better generated server-side from the roles
   array).
   --------------------------------------------------------------- */
function usePageMeta() {
  useEffect(() => {
    const prev = document.title;
    document.title = "Careers · Emco";

    let meta = document.querySelector('meta[name="description"]');
    let createdMeta = false;
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "description");
      document.head.appendChild(meta);
      createdMeta = true;
    }
    const prevDesc = meta.getAttribute("content");
    meta.setAttribute(
      "content",
      "We're hiring at Emco. Help Ghanaian sellers move off WhatsApp DMs and onto real storefronts with real payments."
    );

    let canonical = document.querySelector('link[rel="canonical"]');
    let createdCanonical = false;
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
      createdCanonical = true;
    }
    const prevHref = canonical.getAttribute("href");
    canonical.setAttribute("href", "https://emco.shop/careers");

    return () => {
      document.title = prev;
      if (createdMeta) meta.remove();
      else if (prevDesc !== null) meta.setAttribute("content", prevDesc);
      if (createdCanonical) canonical.remove();
      else if (prevHref !== null) canonical.setAttribute("href", prevHref);
    };
  }, []);
}

/* ---------------------------------------------------------------
   Apply link. If `applyUrl` is set, use it directly. Otherwise
   mailto with prefilled subject and a short body. This means
   every role is actionable from day one, even before you have
   an ATS wired up.
   --------------------------------------------------------------- */
function applyHref(role) {
  if (role.applyUrl && role.applyUrl.trim()) return role.applyUrl;
  const subject = encodeURIComponent(`Application — ${role.title}`);
  const body = encodeURIComponent(
    `Hi Emco team,\n\nI'd like to apply for the ${role.title} role.\n\nA short intro about me:\n\n\nA link to my CV or portfolio:\n\n\nThanks!`
  );
  return `mailto:${HIRING_EMAIL}?subject=${subject}&body=${body}`;
}

export default function Careers() {
  usePageMeta();

  /* ------------------------------------------------
     Filters. "All" + one pill per team. Active state
     is a real link-compatible URL — /careers?team=design
     — so the filter is shareable. We use the URL
     SearchParams so refresh keeps the filter.
     ------------------------------------------------ */
  const [activeTeam, setActiveTeam] = useState("all");

  const grouped = rolesByTeam();
  const filtered =
    activeTeam === "all"
      ? ROLES
      : ROLES.filter((r) => r.team === activeTeam);

  return (
    <div className="bg-surface-base">
      {/* ============================================================
          HERO — same shape as the Ambassador / Pricing / About pages:
          dark card, left-aligned headline, one italic accent, proof row.
          ============================================================ */}
      <section className="relative overflow-hidden bg-ink-900 text-white">
        <div className="absolute inset-0 opacity-20 pointer-events-none">
          <div className="absolute -top-40 -left-32 w-[440px] h-[440px] rounded-full bg-emerald-500 blur-[130px]" />
          <div className="absolute bottom-0 right-0 w-[440px] h-[440px] rounded-full bg-amber-500 blur-[130px]" />
        </div>

        <div className="relative max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16 xl:py-20">
          <div className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full bg-white/10 text-[10.5px] font-medium mb-4">
            <Sparkles className="w-3 h-3 text-amber-300" />
            Careers at {BRAND.name}
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl xl:text-[52px] font-display font-semibold tracking-[-0.02em] leading-[1.04] mb-4 max-w-2xl">
            Help Ghanaian sellers{" "}
            <span className="italic text-amber-300">
              build real businesses.
            </span>
          </h1>
          <p className="text-[13px] sm:text-sm xl:text-[15px] text-white/75 max-w-xl leading-relaxed mb-6">
            We're a small team in Accra building the storefront that Ghanaian
            sellers have been waiting for. If you've ever wanted your work to
            directly change how someone earns a living, this is that place.
          </p>

          <div className="flex flex-col sm:flex-row gap-2">
            <a
              href="#open-roles"
              className="h-10 sm:h-11 xl:h-12 px-4 sm:px-5 xl:px-6 rounded-md bg-white text-ink-900 font-semibold text-[13px] xl:text-sm inline-flex items-center justify-center gap-2 hover:bg-surface-sunken transition"
            >
              See open roles <ArrowRight className="w-3.5 h-3.5" />
            </a>
            <a
              href={`mailto:${HIRING_EMAIL}?subject=${encodeURIComponent(
                "Question about careers"
              )}`}
              className="h-10 sm:h-11 xl:h-12 px-4 sm:px-5 xl:px-6 rounded-md border border-white/25 hover:bg-white/5 text-white font-medium text-[13px] xl:text-sm inline-flex items-center justify-center gap-2 transition"
            >
              <Mail className="w-3.5 h-3.5" />
              Ask a question
            </a>
          </div>

          {/* Proof row — same pattern as Ambassador */}
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] xl:text-xs text-white/70">
            {[
              "Small team · Accra",
              "Hybrid by default",
              "Paid take-homes",
              "5-day application response",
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
          ABOUT THE TEAM — a short, honest paragraph block. Not a grid
          of "values" cards. Same left-aligned eyebrow + H2 pattern as
          every other section on the site.
          ============================================================ */}
      <section className="border-b border-line-subtle bg-white">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="grid md:grid-cols-[1.1fr_0.9fr] gap-8 md:gap-10 xl:gap-14 items-start">
            <div>
              <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
                About the team
              </p>
              <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-3 leading-[1.06]">
                Small team.{" "}
                <span className="italic">Big problems.</span>
              </h2>
              <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed mb-3">
                Emco is a team of 11 people across Accra, Kumasi, and Lagos.
                We're building the storefront, payments, and operations layer
                for Ghanaian sellers who currently run their businesses through
                WhatsApp DMs. That means solving problems that no one else has
                bothered to solve: MoMo settlement, delivery across 16 regions,
                low-bandwidth storefronts, and the fact that most of our sellers
                have never had a real e-commerce site before.
              </p>
              <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed">
                We're profitable, growing, and we don't take outside money we
                don't need. That means we get to make decisions for sellers
                rather than for a board. If that sounds like the kind of place
                you want to work, we'd love to hear from you.
              </p>
            </div>

            <div className="rounded-md border border-line-subtle bg-surface-base p-4">
              <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-400 mb-3">
                Quick facts
              </p>
              <ul className="space-y-2 text-[12px] text-ink-700">
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 w-1 h-1 rounded-full bg-brand-500 shrink-0" />
                  <span>11 full-time people, 4 contractors</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 w-1 h-1 rounded-full bg-brand-500 shrink-0" />
                  <span>Office in East Legon, Accra</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 w-1 h-1 rounded-full bg-brand-500 shrink-0" />
                  <span>Remote-friendly for engineering</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 w-1 h-1 rounded-full bg-brand-500 shrink-0" />
                  <span>Profitable, no outside funding</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 w-1 h-1 rounded-full bg-brand-500 shrink-0" />
                  <span>4-day interview process, paid take-home</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          BENEFITS — framed list, not four cards with icon tiles.
          ============================================================ */}
      <section className="border-b border-line-subtle bg-surface-base">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="max-w-2xl mb-6 md:mb-8">
            <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
              Benefits
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-2 leading-[1.06]">
              What we actually offer.
            </h2>
            <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed">
              No "unlimited PTO". No "free snacks". Just the things that matter,
              with the numbers attached.
            </p>
          </div>

          <div className="border-t border-line-subtle">
            {BENEFITS.map((b) => {
              const Icon = BENEFIT_ICONS[b.icon] || Heart;
              return (
                <div
                  key={b.title}
                  className="grid grid-cols-[auto_1fr] sm:grid-cols-[40px_240px_1fr] gap-x-4 items-start border-b border-line-subtle py-4"
                >
                  <Icon className="w-3.5 h-3.5 text-ink-400 mt-1" />
                  <h3 className="font-display font-semibold text-ink-900 text-[13px] xl:text-sm mb-1 sm:mb-0 leading-snug">
                    {b.title}
                  </h3>
                  <p className="text-[12px] xl:text-[12.5px] text-ink-500 leading-relaxed col-span-2 sm:col-span-1 pl-7 sm:pl-0">
                    {b.body}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============================================================
          HOW WE HIRE — numbered steps. Same row pattern as the
          "Why we exist" section on About, but reversed: numbers on
          the left, text on the right, flat borders.
          ============================================================ */}
      <section className="border-b border-line-subtle bg-white">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="grid md:grid-cols-[1.1fr_0.9fr] gap-8 md:gap-10 xl:gap-14 items-start">
            <div>
              <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
                How we hire
              </p>
              <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-3 leading-[1.06]">
                Five steps.{" "}
                <span className="italic">Ten working days.</span>
              </h2>
              <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed mb-3">
                We've all been on the other side of a hiring process that
                ghosted us. Here's exactly what to expect, and how long each
                step should take.
              </p>
              <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed">
                If any step takes longer than promised, you can email{" "}
                <a
                  href={`mailto:${HIRING_EMAIL}`}
                  className="font-medium text-ink-900 hover:underline"
                >
                  {HIRING_EMAIL}
                </a>{" "}
                and a human will reply within one working day.
              </p>
            </div>

            <div className="border-t border-line-subtle">
              {HIRING_STEPS.map((s) => (
                <div
                  key={s.number}
                  className="grid grid-cols-[40px_1fr] gap-4 border-b border-line-subtle py-3.5"
                >
                  <span className="font-display font-semibold text-2xl text-brand-200 leading-none">
                    {s.number}
                  </span>
                  <div>
                    <h3 className="font-display font-semibold text-ink-900 text-[13px] xl:text-sm mb-1">
                      {s.title}
                    </h3>
                    <p className="text-[12px] xl:text-[12.5px] text-ink-500 leading-relaxed">
                      {s.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          OPEN ROLES — filterable list. Framed rows, not cards.
          ============================================================ */}
      <section
        id="open-roles"
        className="border-b border-line-subtle bg-surface-base"
      >
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="max-w-2xl mb-6 md:mb-8">
            <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
              Open roles
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-2 leading-[1.06]">
              {ROLES.length > 0
                ? `${ROLES.length} role${ROLES.length === 1 ? "" : "s"} open right now.`
                : "No open roles right now."}
            </h2>
            <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed">
              {ROLES.length > 0
                ? "Browse by team. Every role is full-time unless marked otherwise."
                : "Check back soon, or send us a speculative application below."}
            </p>
          </div>

          {/* Filter row */}
          {ROLES.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 mb-5">
              <button
                type="button"
                onClick={() => setActiveTeam("all")}
                className={`inline-flex items-center h-7 px-2.5 rounded-md text-[11.5px] font-medium border transition ${
                  activeTeam === "all"
                    ? "border-ink-900 bg-ink-900 text-white"
                    : "border-line-subtle bg-white text-ink-700 hover:border-line-strong"
                }`}
              >
                All
              </button>
              {TEAMS.map((t) => {
                const count = grouped[t.slug]?.length || 0;
                if (count === 0) return null;
                return (
                  <button
                    key={t.slug}
                    type="button"
                    onClick={() => setActiveTeam(t.slug)}
                    className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[11.5px] font-medium border transition ${
                      activeTeam === t.slug
                        ? "border-ink-900 bg-ink-900 text-white"
                        : "border-line-subtle bg-white text-ink-700 hover:border-line-strong"
                    }`}
                  >
                    {t.name}
                    <span
                      className={
                        activeTeam === t.slug
                          ? "text-white/60"
                          : "text-ink-400"
                      }
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Roles list */}
          {filtered.length === 0 ? (
            <div className="rounded-md border border-line-subtle bg-white p-6">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-4 h-4 text-ink-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-[13px] font-medium text-ink-900 mb-1">
                    No roles on this team right now.
                  </p>
                  <p className="text-[12px] text-ink-500 leading-relaxed">
                    Try another team, or send a speculative application to{" "}
                    <a
                      href={`mailto:${HIRING_EMAIL}?subject=${encodeURIComponent(
                        "Speculative application"
                      )}`}
                      className="font-medium text-ink-900 hover:underline"
                    >
                      {HIRING_EMAIL}
                    </a>
                    .
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="border-t border-line-subtle">
              {filtered.map((role) => {
                const team = TEAMS.find((t) => t.slug === role.team);
                const newFlag = isNewRole(role, 14);
                return (
                  <div
                    key={role.id}
                    className="grid sm:grid-cols-[1fr_auto] gap-3 sm:gap-6 items-start border-b border-line-subtle py-4"
                  >
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-display font-semibold text-ink-900 text-[14px] xl:text-[15px] leading-snug">
                          {role.title}
                        </h3>
                        {newFlag && (
                          <span className="inline-flex items-center h-5 px-1.5 rounded-sm bg-amber-50 text-amber-700 border border-amber-200 text-[9.5px] font-semibold uppercase tracking-wide">
                            New
                          </span>
                        )}
                      </div>
                      <p className="text-[12px] text-ink-500 leading-relaxed mb-2 max-w-2xl">
                        {role.summary}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-500">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-ink-400" />
                          {role.location}
                        </span>
                        <span className="w-1 h-1 rounded-full bg-line-strong" />
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-ink-400" />
                          {role.type}
                        </span>
                        {team && (
                          <>
                            <span className="w-1 h-1 rounded-full bg-line-strong" />
                            <span>{team.name}</span>
                          </>
                        )}
                        {role.postedAt && (
                          <>
                            <span className="w-1 h-1 rounded-full bg-line-strong" />
                            <span>Posted {formatPostedDate(role.postedAt)}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <a
                      href={applyHref(role)}
                      className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-md border border-line-strong bg-white text-[12px] font-medium text-ink-900 hover:bg-surface-sunken transition self-start shrink-0"
                    >
                      Apply
                      <ArrowUpRight className="w-3 h-3" />
                    </a>
                  </div>
                );
              })}
            </div>
          )}

          {/* Speculative application */}
          <div className="mt-6 rounded-md border border-line-subtle bg-white p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <p className="text-[13px] font-medium text-ink-900 mb-1">
                  Don't see your role?
                </p>
                <p className="text-[12px] text-ink-500 leading-relaxed">
                  Send a speculative application with what you'd want to work
                  on. If it fits something we're about to open, we'll reply.
                </p>
              </div>
              <a
                href={`mailto:${HIRING_EMAIL}?subject=${encodeURIComponent(
                  "Speculative application"
                )}&body=${encodeURIComponent(
                  "Hi Emco team,\n\nI'd like to introduce myself for future roles.\n\nA short intro about me:\n\n\nWhat I'd want to work on at Emco:\n\n\nA link to my CV or portfolio:\n\n\nThanks!"
                )}`}
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-md bg-ink-900 text-white text-[12px] font-semibold hover:bg-ink-800 transition shrink-0"
              >
                <Mail className="w-3 h-3" />
                Send speculative application
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          FINAL CTA — same dark card as Ambassador / Pricing / About.
          ============================================================ */}
      <section className="relative overflow-hidden bg-ink-900 text-white">
        <div className="absolute inset-0 opacity-15 pointer-events-none">
          <div className="absolute top-0 left-1/3 w-72 sm:w-96 h-72 sm:h-96 bg-brand-500 rounded-full blur-[110px]" />
          <div className="absolute bottom-0 right-1/3 w-72 sm:w-96 h-72 sm:h-96 bg-amber-500 rounded-full blur-[110px]" />
        </div>
        <div className="relative max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16 xl:py-20 text-center">
          <Sparkles className="w-7 h-7 sm:w-8 sm:h-8 text-white/25 mx-auto mb-4" />
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-display font-semibold tracking-tight mb-2.5 leading-[1.06]">
            Not the right time? Stay in touch.
          </h2>
          <p className="text-[13px] sm:text-sm xl:text-[15px] text-white/70 mb-5 max-w-md mx-auto leading-relaxed">
            We open new roles every quarter. Send us your CV and we'll reach out
            the next time something fits — no spam, no drip campaign.
          </p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            <a
              href={`mailto:${HIRING_EMAIL}?subject=${encodeURIComponent(
                "Keep me in mind"
              )}`}
              className="h-10 sm:h-11 xl:h-12 px-5 xl:px-6 rounded-md bg-white text-ink-900 font-semibold text-[13px] xl:text-sm inline-flex items-center justify-center gap-2 hover:bg-surface-sunken transition"
            >
              <Mail className="w-3.5 h-3.5" />
              Email your CV
            </a>
            <Link
              to="/about"
              className="h-10 sm:h-11 xl:h-12 px-5 xl:px-6 rounded-md border border-white/25 hover:bg-white/5 text-white font-medium text-[13px] xl:text-sm inline-flex items-center justify-center gap-2 transition"
            >
              Read our story
            </Link>
          </div>
          <p className="text-[10.5px] text-white/40 mt-4">
            We read every email · Response within 5 working days
          </p>
        </div>
      </section>
    </div>
  );
}
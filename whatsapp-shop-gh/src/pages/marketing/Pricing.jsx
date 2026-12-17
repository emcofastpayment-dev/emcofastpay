// src/pages/marketing/Pricing.jsx
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Check,
  X,
  Sparkles,
  ShieldCheck,
  RefreshCw,
  BadgeCheck,
  ChevronDown,
} from "lucide-react";
import { PRICING_PLANS, BRAND } from "../../lib/brand";
import { ghs } from "../../lib/format";

/* ================================================================
   Content — mirrors PLANS in brand.js. Kept as plain data so the
   tables read like the Ambassador earnings table.
   ================================================================ */

const COMPARISON_ROWS = [
  { label: "Monthly fee",         free: "GHS 0",    daily: "GHS 1/day",   weekly: "GHS 7/week",  monthly: "GHS 30/month", yearly: "GHS 300/year" },
  { label: "Commission per sale", free: "5%",       daily: "4%",          weekly: "3%",          monthly: "2%",           yearly: "1%" },
  { label: "Stores",              free: "1",        daily: "1",           weekly: "3",           monthly: "10",           yearly: "10" },
  { label: "Products per store",  free: "20",       daily: "20",          weekly: "50",          monthly: "Unlimited",    yearly: "Unlimited" },
  { label: "Public store link",             free: true,  daily: true,  weekly: true,  monthly: true,  yearly: true },
  { label: "MoMo and card payments",        free: true,  daily: true,  weekly: true,  monthly: true,  yearly: true },
  { label: "Delivery at checkout",          free: true,  daily: true,  weekly: true,  monthly: true,  yearly: true },
  { label: "Order analytics",               free: false, daily: false, weekly: true,  monthly: true,  yearly: true },
  { label: "Priority support",              free: false, daily: false, weekly: true,  monthly: true,  yearly: true },
  { label: "Custom branding",               free: false, daily: false, weekly: false, monthly: "Coming soon", yearly: "Coming soon" },
  { label: "Dedicated account manager",     free: false, daily: false, weekly: false, monthly: false, yearly: true },
  { label: "Early access to new features",  free: false, daily: false, weekly: false, monthly: false, yearly: true },
];

const BREAK_EVEN = [
  { plan: "Daily",   fee: 1,   from: 0.05, to: 0.04, cadence: "day"   },
  { plan: "Weekly",  fee: 7,   from: 0.05, to: 0.03, cadence: "week"  },
  { plan: "Monthly", fee: 30,  from: 0.05, to: 0.02, cadence: "month" },
  { plan: "Yearly",  fee: 300, from: 0.05, to: 0.01, cadence: "year"  },
];

const FIT_ROWS = [
  { plan: "Free",    when: "Just getting started",          body: "5% commission, no monthly fee. Upgrade the day you outgrow it." },
  { plan: "Daily",   when: "Testing a big sale day",        body: "GHS 1/day drops you to 4%. Pays for itself at GHS 100/day." },
  { plan: "Weekly",  when: "Selling most weeks",            body: "GHS 7/week cuts you to 3% and gives you 3 stores." },
  { plan: "Monthly", when: "Selling every day",             body: "GHS 30/month drops you to 2% and unlocks 10 stores." },
  { plan: "Yearly",  when: "Running a real business",       body: "GHS 300/year locks in 1% commission for a full year." },
];

const PRICING_FAQ = [
  { q: "How does the commission actually work?",      a: "When a buyer pays through your Emco store, we keep the stated commission (5%, 4%, 3%, 2%, or 1% depending on your plan) and settle the rest straight to your MoMo. We never hold the full amount." },
  { q: "What's the cheapest way to start?",           a: "Start on Free. You pay 5% only when you sell — no card needed. Upgrade to Daily (GHS 1, 4%) the day you want to test a big sale, or jump straight to Weekly, Monthly, or Yearly once your volume makes the lower commission pay for itself." },
  { q: "Can I switch or cancel plans whenever I want?", a: "Yes. You can upgrade at any time and the new commission applies immediately. To stop a plan, cancel auto-renewal — you keep every day you've already paid for, and your account drops to Free at expiry. You can resume in one tap before expiry. If you prefer to end a plan immediately, you can do that too from your dashboard." },
  { q: "Do you charge per transaction on top of the plan fee?", a: "No. The only fee is the commission stated on your plan. There are no hidden transaction fees, no setup fees, and no monthly minimums." },
  { q: "How do I know which plan pays for itself?",   a: "Look at the break-even table on this page. It shows exactly how much you need to sell per period for a paid plan to cost less than staying on Free. If your numbers are below the break-even, stay Free — it's designed for that." },
  { q: "Can I get a refund if I don't like a paid plan?", a: "Yes — paid plans come with a 7-day money-back guarantee from the day you subscribe. After 7 days, subscriptions are non-refundable but you can cancel anytime and keep every day you've already paid for." },
];

export default function Pricing() {
  return (
    <div className="bg-surface-base">
      {/* ============================================================
          HERO
          Dark card, left-aligned headline, one glow. Matches the
          Ambassador hero exactly — same type scale, same proof row.
          ============================================================ */}
      <section className="relative overflow-hidden bg-ink-900 text-white">
        <div className="absolute inset-0 opacity-20 pointer-events-none">
          <div className="absolute -top-40 -left-32 w-[440px] h-[440px] rounded-full bg-emerald-500 blur-[130px]" />
          <div className="absolute bottom-0 right-0 w-[440px] h-[440px] rounded-full bg-amber-500 blur-[130px]" />
        </div>

        <div className="relative max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16 xl:py-20">
          <div className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full bg-white/10 text-[10.5px] font-medium mb-4">
            <Sparkles className="w-3 h-3 text-amber-300" />
            Pricing · 5% → 4% → 3% → 2% → 1% as you grow
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl xl:text-[52px] font-display font-semibold tracking-[-0.02em] leading-[1.04] mb-4 max-w-2xl">
            Pay for the plan.{" "}
            <span className="italic text-amber-300">Keep the sales.</span>
          </h1>
          <p className="text-[13px] sm:text-sm xl:text-[15px] text-white/75 max-w-xl leading-relaxed mb-6">
            Start free. Pay commission only when you make a sale. Upgrade when
            your volume makes the lower rate pay for itself —{" "}
            <strong className="text-white">
              5% → 4% → 3% → 2% → 1%
            </strong>{" "}
            as you grow.
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <Link
              to="/register"
              className="h-10 sm:h-11 xl:h-12 px-4 sm:px-5 xl:px-6 rounded-md bg-white text-ink-900 font-semibold text-[13px] xl:text-sm inline-flex items-center justify-center gap-2 hover:bg-surface-sunken transition"
            >
              Start free <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/login"
              className="h-10 sm:h-11 xl:h-12 px-4 sm:px-5 xl:px-6 rounded-md border border-white/25 hover:bg-white/5 text-white font-medium text-[13px] xl:text-sm inline-flex items-center justify-center gap-2 transition"
            >
              Already selling? Log in
            </Link>
          </div>

          {/* Compact proof-row — same pattern as Ambassador */}
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] xl:text-xs text-white/70">
            {[
              "Money settles straight to MoMo",
              "Cancel or switch anytime",
              "7-day money-back guarantee",
              "No hidden fees beyond commission",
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
          PLAN CARDS
          Framed panels, rounded-md, no shadows, no scale transforms.
          The highlighted plan is a filled panel, not a floating card.
          ============================================================ */}
      <section className="border-b border-line-subtle bg-white">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="max-w-2xl mb-6 md:mb-8">
            <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
              Choose a plan
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-2 leading-[1.06]">
              Five plans. One commission rate each.{" "}
              <span className="italic">No surprises.</span>
            </h2>
            <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed">
              Every plan is the same product — you're just choosing how much
              you pay per sale. Higher plan, lower commission. That's it.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
            {PRICING_PLANS.map((p) => {
              const isFree = p.id === "free";
              const isHighlight = p.highlight;
              const isDark = isHighlight;
              return (
                <div
                  key={p.id}
                  className={`relative flex flex-col p-4 sm:p-5 rounded-md border ${
                    isDark
                      ? "border-ink-900 bg-ink-900 text-white"
                      : "border-line-subtle bg-white"
                  }`}
                >
                  {p.badge && (
                    <span
                      className={`mb-2 inline-flex items-center gap-1 h-5 px-2 rounded-sm text-[10px] font-semibold tracking-wide ${
                        isDark
                          ? "bg-white/15 text-white"
                          : "bg-amber-50 text-amber-700 border border-amber-200"
                      }`}
                    >
                      {p.badge}
                    </span>
                  )}

                  <p
                    className={`text-[10px] uppercase tracking-wider font-semibold mb-1 ${
                      isDark ? "text-white/60" : "text-ink-500"
                    }`}
                  >
                    {p.name}
                  </p>

                  <div className="flex items-baseline gap-1.5 flex-wrap mb-0.5">
                    <span
                      className={`font-display font-semibold text-2xl sm:text-3xl tabular-nums leading-none ${
                        isDark ? "text-white" : "text-ink-900"
                      }`}
                    >
                      GHS {p.priceGHS}
                    </span>
                    <span
                      className={`text-[11px] ${
                        isDark ? "text-white/60" : "text-ink-500"
                      }`}
                    >
                      /{p.interval}
                    </span>
                  </div>

                  {p.oldPriceGHS != null && p.oldPriceGHS > 0 && (
                    <div className="flex items-center gap-1.5 mb-2">
                      <span
                        className={`text-[11px] line-through ${
                          isDark ? "text-white/40" : "text-ink-400"
                        }`}
                      >
                        GHS {p.oldPriceGHS}
                      </span>
                      <span
                        className={`text-[10px] font-semibold ${
                          isDark ? "text-brand-300" : "text-brand-700"
                        }`}
                      >
                        Save {Math.round((1 - p.priceGHS / p.oldPriceGHS) * 100)}%
                      </span>
                    </div>
                  )}

                  <p
                    className={`text-[11.5px] leading-relaxed mb-3 ${
                      isDark ? "text-white/70" : "text-ink-500"
                    }`}
                  >
                    <strong className={isDark ? "text-white" : "text-ink-900"}>
                      {p.commission * 100}% commission
                    </strong>{" "}
                    per sale.{" "}
                    {isFree ? "No monthly fee." : p.description}
                  </p>

                  <ul
                    className={`space-y-1.5 mb-4 text-[11.5px] ${
                      isDark ? "text-white/80" : "text-ink-700"
                    }`}
                  >
                    {p.features.map((f) => (
                      <li key={f} className="flex items-start gap-1.5">
                        <Check
                          className={`w-3 h-3 flex-shrink-0 mt-0.5 ${
                            isDark ? "text-brand-300" : "text-brand-600"
                          }`}
                        />
                        <span className="leading-snug">{f}</span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    to="/register"
                    className={`mt-auto w-full h-9 rounded-md font-medium text-[12px] inline-flex items-center justify-center gap-1.5 transition ${
                      isDark
                        ? "bg-white text-ink-900 hover:bg-surface-sunken"
                        : isFree
                        ? "bg-ink-900 text-white hover:bg-ink-800"
                        : "border border-line-strong hover:bg-surface-sunken text-ink-900"
                    }`}
                  >
                    {p.cta} <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              );
            })}
          </div>

          <p className="text-[11px] xl:text-[11.5px] text-ink-400 mt-4 leading-relaxed max-w-2xl">
            All prices in Ghana Cedis. Cancel auto-renewal anytime and keep
            every day you've paid for. No hidden charges beyond the stated
            commission per sale.
          </p>
        </div>
      </section>

      {/* ============================================================
          COMMISSION MATH
          Flat framed panel with a plain bar, not a card stack.
          ============================================================ */}
      <section className="border-b border-line-subtle bg-surface-base">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="max-w-2xl mb-6 md:mb-8">
            <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
              The math
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-2 leading-[1.06]">
              What you keep on a GHS 100 sale.
            </h2>
            <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed">
              The commission is the only fee. No hidden transaction costs.
            </p>
          </div>

          <div className="rounded-md border border-line-subtle overflow-hidden bg-white">
            <div className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_1fr_auto] px-4 py-2.5 bg-surface-sunken border-b border-line-subtle text-[10.5px] font-medium text-ink-500 uppercase tracking-wide">
              <span>Plan</span>
              <span className="hidden sm:block">Share on GHS 100</span>
              <span className="text-right">You keep</span>
            </div>
            {PRICING_PLANS.map((p) => {
              const commissionPct = Math.round(p.commission * 100);
              const kept = 100 - commissionPct;
              return (
                <div
                  key={p.id}
                  className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_1fr_auto] px-4 py-2.5 border-b border-line-subtle last:border-0 items-center gap-3"
                >
                  <div>
                    <p className="text-[12px] sm:text-[13px] font-medium text-ink-900">
                      {p.name}
                    </p>
                    <p className="text-[10.5px] text-ink-400">
                      {commissionPct}% commission
                    </p>
                  </div>
                  <div className="hidden sm:block">
                    <div className="h-1.5 rounded-full bg-surface-sunken overflow-hidden flex">
                      <div
                        className={
                          commissionPct >= 5
                            ? "bg-red-400"
                            : commissionPct >= 3
                            ? "bg-amber-400"
                            : "bg-brand-500"
                        }
                        style={{ width: `${commissionPct}%` }}
                      />
                      <div
                        className="bg-brand-200"
                        style={{ width: `${kept}%` }}
                      />
                    </div>
                  </div>
                  <p className="text-right text-[12px] sm:text-[13px] font-semibold text-ink-900 tabular-nums">
                    GHS {kept}.00
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============================================================
          BREAK-EVEN
          Same framed-panel table pattern as the Ambassador earnings
          table. No mobile stacking cards — one scrollable table.
          ============================================================ */}
      <section className="border-b border-line-subtle bg-white">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="max-w-2xl mb-6 md:mb-8">
            <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
              Break even
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-2 leading-[1.06]">
              Which plan pays for itself.
            </h2>
            <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed">
              Sell above these numbers and the paid plan costs less than
              staying on Free. Below them, stay Free — it's designed for that.
            </p>
          </div>

          <div className="overflow-hidden rounded-md border border-line-subtle">
            <div className="overflow-x-auto">
              <table className="w-full text-[12px] sm:text-[13px]">
                <thead className="bg-surface-sunken text-ink-500">
                  <tr>
                    <th className="text-left px-4 py-2.5 font-medium">Plan</th>
                    <th className="text-right px-4 py-2.5 font-medium">Fee</th>
                    <th className="text-right px-4 py-2.5 font-medium hidden sm:table-cell">
                      Commission drop
                    </th>
                    <th className="text-right px-4 py-2.5 font-medium">
                      Break-even
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle bg-white">
                  {BREAK_EVEN.map((row) => {
                    const delta = row.from - row.to;
                    const breakEven = row.fee / delta;
                    return (
                      <tr key={row.plan}>
                        <td className="px-4 py-2.5 text-ink-900 font-medium">
                          {row.plan}
                        </td>
                        <td className="px-4 py-2.5 text-right text-ink-500 tabular-nums">
                          GHS {row.fee}/{row.cadence}
                        </td>
                        <td className="px-4 py-2.5 text-right text-ink-500 tabular-nums hidden sm:table-cell">
                          {(row.from * 100).toFixed(0)}% →{" "}
                          {(row.to * 100).toFixed(0)}%
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold text-emerald-700 tabular-nums">
                          {ghs(Math.ceil(breakEven))} / {row.cadence}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <p className="text-[11px] xl:text-[11.5px] text-ink-400 mt-3 leading-relaxed max-w-2xl">
            Break-even is the sales volume where the plan fee equals the money
            you save from the lower commission. Above it, the paid plan is
            cheaper than Free.
          </p>
        </div>
      </section>

      {/* ============================================================
          FULL COMPARISON
          One framed table. On mobile it scrolls horizontally — same
          pattern as the earnings table, not an accordion.
          ============================================================ */}
      <section className="border-b border-line-subtle bg-surface-base">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="max-w-2xl mb-6 md:mb-8">
            <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
              Compare
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 leading-[1.06]">
              Every feature, every plan.
            </h2>
          </div>

          <div className="overflow-hidden rounded-md border border-line-subtle">
            <div className="overflow-x-auto">
              <table className="w-full text-[12px] sm:text-[13px] min-w-[640px]">
                <thead className="bg-surface-sunken text-ink-500">
                  <tr>
                    <th className="text-left px-4 py-2.5 font-medium">
                      Feature
                    </th>
                    {PRICING_PLANS.map((p) => (
                      <th
                        key={p.id}
                        className="text-center px-4 py-2.5 font-medium whitespace-nowrap"
                      >
                        {p.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle bg-white">
                  {COMPARISON_ROWS.map((r) => (
                    <tr key={r.label}>
                      <td className="px-4 py-2.5 text-ink-700">{r.label}</td>
                      {PRICING_PLANS.map((p) => (
                        <td
                          key={p.id}
                          className="px-4 py-2.5 text-center text-ink-700 tabular-nums"
                        >
                          <Cell v={r[p.id]} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          FIND YOUR FIT
          Flat list with dividers, not icon-tile cards.
          ============================================================ */}
      <section className="border-b border-line-subtle bg-white">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="max-w-2xl mb-6 md:mb-8">
            <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
              Not sure?
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-2 leading-[1.06]">
              Find your fit in five seconds.
            </h2>
            <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed">
              One obvious match for how you sell right now.
            </p>
          </div>

          <div className="border-t border-line-subtle">
            {FIT_ROWS.map((r) => (
              <div
                key={r.plan}
                className="grid grid-cols-1 sm:grid-cols-[140px_1fr_auto] gap-2 sm:gap-6 items-baseline border-b border-line-subtle py-3.5"
              >
                <span className="text-[12px] font-semibold text-ink-900">
                  {r.plan}
                </span>
                <div>
                  <p className="text-[12px] xl:text-[12.5px] text-ink-900 font-medium mb-0.5">
                    {r.when}
                  </p>
                  <p className="text-[11.5px] xl:text-[12px] text-ink-500 leading-relaxed">
                    {r.body}
                  </p>
                </div>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 text-[11.5px] xl:text-xs font-medium text-brand-600 hover:underline sm:text-right"
                >
                  Get {r.plan} <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================
          FAQ — flat <details> separators, same as Ambassador.
          ============================================================ */}
      <section className="border-b border-line-subtle bg-surface-base">
        <div className="max-w-3xl xl:max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="max-w-2xl mb-6">
            <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
              Pricing questions
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 leading-[1.06]">
              Questions, answered.
            </h2>
          </div>
          <div className="border-t border-line-subtle">
            {PRICING_FAQ.map((item) => (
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
          FINAL CTA — same dark card, same centred-quote pattern as
          the Ambassador page's final section.
          ============================================================ */}
      <section className="relative overflow-hidden bg-ink-900 text-white">
        <div className="absolute inset-0 opacity-15 pointer-events-none">
          <div className="absolute top-0 left-1/3 w-72 sm:w-96 h-72 sm:h-96 bg-brand-500 rounded-full blur-[110px]" />
          <div className="absolute bottom-0 right-1/3 w-72 sm:w-96 h-72 sm:h-96 bg-amber-500 rounded-full blur-[110px]" />
        </div>
        <div className="relative max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16 xl:py-20 text-center">
          <Sparkles className="w-7 h-7 sm:w-8 sm:h-8 text-white/25 mx-auto mb-4" />
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-display font-semibold tracking-tight mb-2.5 leading-[1.06]">
            Start free. Pay only when you sell.
          </h2>
          <p className="text-[13px] sm:text-sm xl:text-[15px] text-white/70 mb-5 max-w-md mx-auto leading-relaxed">
            No card. No monthly minimums. Upgrade when the commissions start
            adding up.
          </p>
          <Link
            to="/register"
            className="h-10 sm:h-11 xl:h-12 px-5 xl:px-6 rounded-md bg-white text-ink-900 font-semibold text-[13px] xl:text-sm inline-flex items-center justify-center gap-2 hover:bg-surface-sunken transition"
          >
            Start free <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <p className="text-[10.5px] text-white/40 mt-4">
            Free to start · No card required · 7-day money-back on paid plans
          </p>
        </div>
      </section>
    </div>
  );
}

/* ================================================================
   Cell renderer — unchanged behaviour, smaller icons to match the
   table's 12px type scale.
   ================================================================ */
function Cell({ v }) {
  if (v === true)
    return (
      <Check
        className="w-3.5 h-3.5 text-brand-600 inline"
        aria-label="Included"
      />
    );
  if (v === false)
    return (
      <X className="w-3.5 h-3.5 text-ink-300 inline" aria-label="Not included" />
    );
  return <span>{v}</span>;
}
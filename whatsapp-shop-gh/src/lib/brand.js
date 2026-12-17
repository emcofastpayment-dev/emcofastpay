// src/lib/brand.js
// ─────────────────────────────────────────────────────────────────
// DISPLAY LAYER ONLY.
//
// The authoritative plan catalogue lives in backend/lib/plans.js.
// The backend decides the price, the commission, and the duration
// that Paystack actually charges. This file is used for rendering
// cards, labels, and copy.
//
// If you change a price or commission here, change it in
// backend/lib/plans.js too. If they disagree, the frontend shows
// one thing and the backend charges another — the backend wins, and
// you find out from an angry seller.
// ─────────────────────────────────────────────────────────────────

export const BRAND = {
  name: "Emco",
  tagline: "The professional marketplace for Ghanaian sellers.",
  supportEmail: "support@emco.com",
  supportWhatsApp: "233593137757",
  // Commission is NOT here. It lives per-plan below, and the
  // backend is the source of truth. Do not add a global default.
};

/* ------------------------------------------------------------------ *
 *  PLANS — display copy
 *  Each plan carries:
 *    priceGHS     — one-time fee per cycle (0 for Free)
 *    durationDays — cycle length in days (null for Free)
 *    commission   — decimal, applied per sale (0.04 = 4%)
 *    stores       — max stores on this plan
 *    products     — max products per store (Infinity allowed)
 *    interval     — display label for the fee
 *    oldPriceGHS  — strikethrough reference price (null if none)
 * ------------------------------------------------------------------ */

export const PLANS = {
  free: {
    id: "free",
    name: "Free",
    priceGHS: 0,
    oldPriceGHS: null,
    interval: "forever",
    durationDays: null,
    commission: 0.05,
    stores: 1,
    products: 20,
    badge: null,
    highlight: false,
    description: "Start selling today. 5% commission per sale.",
    features: [
      "1 store · 20 products",
      "Professional storefront",
      "MoMo and card payments",
      "Delivery at checkout",
      "5% commission per sale",
    ],
    cta: "Start free",
  },

  daily: {
    id: "daily",
    name: "Daily",
    priceGHS: 1,
    oldPriceGHS: 3,
    interval: "day",
    durationDays: 1,
    commission: 0.04,
    stores: 1,
    products: 20,
    badge: null,
    highlight: false,
    description: "Try Emco with almost no commitment.",
    features: [
      "1 store · 20 products",
      "4% commission per sale",
      "Full storefront + payments",
      "Delivery at checkout",
      "Standard support",
    ],
    cta: "Get Daily",
  },

  weekly: {
    id: "weekly",
    name: "Weekly",
    priceGHS: 7,
    oldPriceGHS: 20,
    interval: "week",
    durationDays: 7,
    commission: 0.03,
    stores: 3,
    products: 50,
    badge: null,
    highlight: false,
    description: "For sellers with regular weekly orders.",
    features: [
      "3 stores · 50 products",
      "3% commission per sale",
      "Priority chat support",
      "Delivery at checkout",
    ],
    cta: "Get Weekly",
  },

  monthly: {
    id: "monthly",
    name: "Monthly",
    priceGHS: 30,
    oldPriceGHS: 50,
    interval: "month",
    durationDays: 30,
    commission: 0.02,
    stores: 10,
    products: Infinity,
    badge: "MOST POPULAR",
    highlight: true,
    description: "The sweet spot for active sellers.",
    features: [
      "10 stores · unlimited products",
      "2% commission per sale",
      "Priority support",
      "Custom branding (coming soon)",
    ],
    cta: "Get Monthly",
  },

  yearly: {
    id: "yearly",
    name: "Yearly",
    priceGHS: 300,
    oldPriceGHS: 360,
    interval: "year",
    durationDays: 365,
    commission: 0.01,
    stores: 10,
    products: Infinity,
    badge: "BEST VALUE",
    highlight: false,
    description: "Best value. Lowest commission, biggest savings.",
    features: [
      "10 stores · unlimited products",
      "1% commission per sale",
      "Dedicated account manager",
      "Early access to new features",
    ],
    cta: "Get Yearly",
  },
};

/* Ordered list — the sequence matters for marketing grids and onboarding. */
export const PLAN_ORDER = ["free", "daily", "weekly", "monthly", "yearly"];

/* Array form — used by marketing pricing tables and onboarding grids. */
export const PRICING_PLANS = PLAN_ORDER.map((id) => PLANS[id]);

/* Alias so existing onboarding imports keep working unchanged. */
export const ONBOARDING_PLANS = PRICING_PLANS;

/* Paid plans only — used by the seller console upgrade picker. */
export const PAID_PLANS = PRICING_PLANS.filter((p) => p.priceGHS > 0);

/* ------------------------------------------------------------------ *
 *  Helpers
 * ------------------------------------------------------------------ */

export function getPlan(planId) {
  const p = PLANS[planId];
  if (!p) {
    if (typeof console !== "undefined") {
      console.warn(
        `[brand] getPlan: unknown plan id "${planId}", falling back to free.`
      );
    }
    return PLANS.free;
  }
  return p;
}

/** "5% commission per sale" / "1% commission per sale" */
export function commissionLabel(planId) {
  const p = getPlan(planId);
  const pct = Math.round(p.commission * 100);
  if (pct === 0) return "0% commission";
  return `${pct}% commission per sale`;
}

/** "GHS 30 / month" / "GHS 1 / day" / "Free" */
export function priceLabel(planId) {
  const p = getPlan(planId);
  if (p.priceGHS === 0) return "Free";
  return `GHS ${p.priceGHS} / ${p.interval}`;
}

/** "Monthly plan" / "Free plan" */
export function planLabel(planId) {
  return `${getPlan(planId).name} plan`;
}

/** Compute expiry timestamp from now, based on the plan's duration. */
export function computeExpiry(planId, from = Date.now()) {
  const p = getPlan(planId);
  if (!p.durationDays) return null;
  return from + p.durationDays * 24 * 60 * 60 * 1000;
}

/** Days remaining on a plan (fractional). */
export function daysRemaining(planExpiresAt) {
  if (!planExpiresAt) return null;
  return (planExpiresAt - Date.now()) / (24 * 60 * 60 * 1000);
}

/** True if the plan is currently expired (paid plan past its expiry). */
export function isPlanExpired(user) {
  if (!user || user.plan === "free" || !user.planExpiresAt) return false;
  return Date.now() > user.planExpiresAt;
}

/** Effective plan ID, accounting for expiry. */
export function effectivePlanId(user) {
  if (!user) return "free";
  if (isPlanExpired(user)) return "free";
  return user.plan && PLANS[user.plan] ? user.plan : "free";
}

/** True if the user's current paid plan is cancelled (auto-renew off). */
export function isPlanCancelled(user) {
  if (!user) return false;
  if (user.plan === "free" || user.plan === "pending") return false;
  return user.autoRenew === false;
}

/* ------------------------------------------------------------------ *
 *  Payment
 *  The public key is baked into the frontend build by Vite from .env.
 *  If VITE_PAYSTACK_PUBLIC_KEY is missing, this is "" and Paystack's
 *  setup() will throw "Invalid key" — which is what you want in dev,
 *  rather than silently charging against the wrong environment.
 * ------------------------------------------------------------------ */
export const PAYSTACK_PUBLIC_KEY =
  import.meta.env.VITE_PAYSTACK_PUBLIC_KEY || "";

/* ------------------------------------------------------------------ *
 *  Static option lists
 *
 *  STORE_CATEGORIES must stay in sync with CATEGORY_PROFILES in
 *  src/pages/buyer/Checkout.jsx. If a category exists here but not
 *  there, buyers of that category fall back to "other" at checkout.
 * ------------------------------------------------------------------ */
export const MOMO_NETWORKS = [
  { value: "MTN", label: "MTN Mobile Money" },
  { value: "Telecel", label: "Telecel Cash" },
  { value: "AirtelTigo", label: "AirtelTigo Money" },
];

export const STORE_CATEGORIES = [
  { value: "food", label: "Food & Beverage" },
  { value: "fashion", label: "Fashion & Apparel" },
  { value: "shoes", label: "Shoes & Bags" },
  { value: "electronics", label: "Electronics & Gadgets" },
  { value: "digital", label: "Digital Products" },
  { value: "beauty", label: "Beauty & Cosmetics" },
  { value: "health", label: "Health & Wellness" },
  { value: "home", label: "Home & Living" },
  { value: "baby", label: "Baby & Kids" },
  { value: "jewelry", label: "Jewelry & Accessories" },
  { value: "sports", label: "Sports & Fitness" },
  { value: "books", label: "Books & Stationery" },
  { value: "services", label: "Services" },
  { value: "medical", label: "Medical & Health Services" },
  { value: "education", label: "Education & Courses" },
  { value: "other", label: "Other" },
];

export const SOCIAL_NETWORKS = [
  { key: "whatsapp", label: "WhatsApp", placeholder: "233241234567" },
  { key: "instagram", label: "Instagram", placeholder: "amaskitchen" },
  { key: "tiktok", label: "TikTok", placeholder: "amaskitchen" },
  { key: "facebook", label: "Facebook", placeholder: "amaskitchen" },
  { key: "twitter", label: "X (Twitter)", placeholder: "amaskitchen" },
];
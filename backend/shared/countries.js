// shared/countries.js
// Single source of truth for supported countries, currencies, and
// per-country plan pricing. Used by backend (payment validation) and
// frontend (registration, onboarding, seller dashboard).

/* ------------------------------------------------------------------
 *  FX rates (approximate — used for admin reporting only).
 *  Actual charges are ALWAYS in the seller's local currency.
 *  1 GHS = X local units
 * ------------------------------------------------------------------ */
export const GHS_TO_LOCAL = {
  GHS: 1,
  NGN: 130,   // 1 GHS ≈ 130 NGN
  ZAR: 1.55,  // 1 GHS ≈ 1.55 ZAR
  KES: 10.5,  // 1 GHS ≈ 10.5 KES
  USD: 0.083, // 1 GHS ≈ 0.083 USD
  XOF: 50,    // 1 GHS ≈ 50 XOF (West Africa CFA)
  EGP: 4.0,   // 1 GHS ≈ 4.0 EGP
};

/* ------------------------------------------------------------------
 *  Plans (canonical pricing in GHS — local prices are derived)
 * ------------------------------------------------------------------ */
export const PLAN_PRICES_GHS = {
  free: 0,
  daily: 1,
  weekly: 7,
  monthly: 30,
  yearly: 300,
};

/* ------------------------------------------------------------------
 *  Countries
 *  Only Paystack-supported countries are marked `paystack: true`.
 *  Non-Paystack countries can still register but will be limited to
 *  the Free plan until Paystack support is added.
 * ------------------------------------------------------------------ */
export const COUNTRIES = [
  {
    code: "GH",
    name: "Ghana",
    currency: "GHS",
    dialCode: "+233",
    flag: "🇬🇭",
    paystack: true,
    region: "West Africa",
  },
  {
    code: "NG",
    name: "Nigeria",
    currency: "NGN",
    dialCode: "+234",
    flag: "🇳🇬",
    paystack: true,
    region: "West Africa",
  },
  {
    code: "ZA",
    name: "South Africa",
    currency: "ZAR",
    dialCode: "+27",
    flag: "🇿🇦",
    paystack: true,
    region: "Southern Africa",
  },
  {
    code: "KE",
    name: "Kenya",
    currency: "KES",
    dialCode: "+254",
    flag: "🇰🇪",
    paystack: true,
    region: "East Africa",
  },
  {
    code: "CI",
    name: "Côte d'Ivoire",
    currency: "XOF",
    dialCode: "+225",
    flag: "🇨🇮",
    paystack: false,
    region: "West Africa",
  },
  {
    code: "SN",
    name: "Senegal",
    currency: "XOF",
    dialCode: "+221",
    flag: "🇸🇳",
    paystack: false,
    region: "West Africa",
  },
  {
    code: "EG",
    name: "Egypt",
    currency: "EGP",
    dialCode: "+20",
    flag: "🇪🇬",
    paystack: false,
    region: "North Africa",
  },
  {
    code: "US",
    name: "United States",
    currency: "USD",
    dialCode: "+1",
    flag: "🇺🇸",
    paystack: true,
    region: "North America",
  },
  {
    code: "GB",
    name: "United Kingdom",
    currency: "GBP",
    dialCode: "+44",
    flag: "🇬🇧",
    paystack: false,
    region: "Europe",
  },
];

export const COUNTRY_MAP = Object.fromEntries(
  COUNTRIES.map((c) => [c.code, c])
);

/* Fallback if geolocation/country detection fails */
export const DEFAULT_COUNTRY = "GH";

/* ------------------------------------------------------------------
 *  Helpers
 * ------------------------------------------------------------------ */

export function getCountry(code) {
  return COUNTRY_MAP[String(code || "").toUpperCase()] || COUNTRY_MAP[DEFAULT_COUNTRY];
}

export function getCurrency(code) {
  return getCountry(code).currency;
}

/** Round local-currency price so it looks human (e.g. 130 NGN, not 129.83). */
export function roundLocalPrice(amount) {
  if (amount <= 0) return 0;
  if (amount < 10) return Math.round(amount);
  if (amount < 100) return Math.round(amount / 5) * 5;
  if (amount < 1000) return Math.round(amount / 10) * 10;
  return Math.round(amount / 50) * 50;
}

/** Convert a GHS amount to the target currency, rounded nicely. */
export function ghsToLocal(amountGHS, currency) {
  const rate = GHS_TO_LOCAL[currency] || 1;
  return roundLocalPrice(amountGHS * rate);
}

/** Convert a local amount back to GHS (for admin reports). */
export function localToGHS(amountLocal, currency) {
  const rate = GHS_TO_LOCAL[currency] || 1;
  return Math.round((amountLocal / rate) * 100) / 100;
}

/** Full plan catalog for a given country — prices in local currency. */
export function plansForCountry(countryCode) {
  const country = getCountry(countryCode);
  const currency = country.currency;
  return Object.entries(PLAN_PRICES_GHS).map(([id, priceGHS]) => ({
    id,
    priceGHS,
    priceLocal: ghsToLocal(priceGHS, currency),
    currency,
  }));
}

/** Format a local amount with the correct symbol. */
export function formatMoney(amount, currency) {
  const symbols = {
    GHS: "GH₵",
    NGN: "₦",
    ZAR: "R",
    KES: "KSh",
    USD: "$",
    GBP: "£",
    XOF: "CFA",
    EGP: "E£",
  };
  const sym = symbols[currency] || currency;
  const num =
    typeof amount === "number"
      ? amount.toLocaleString(undefined, {
          maximumFractionDigits: currency === "USD" || currency === "GBP" ? 2 : 0,
        })
      : amount;
  return `${sym} ${num}`;
}
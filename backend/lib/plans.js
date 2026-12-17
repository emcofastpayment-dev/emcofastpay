// backend/lib/plans.js
//
// Authoritative plan catalogue. The backend decides the price here.
// If this ever drifts from frontend/src/lib/brand.js, the backend wins
// and the frontend display will be wrong — keep them in sync when you
// change a price.

export const PLANS = {
  free: {
    id: "free",
    name: "Free",
    priceGHS: 0,
    durationDays: null,
    commission: 0.05,
    stores: 1,
    products: 20,
  },
  daily: {
    id: "daily",
    name: "Daily",
    priceGHS: 1,
    durationDays: 1,
    commission: 0.04,
    stores: 1,
    products: 20,
  },
  weekly: {
    id: "weekly",
    name: "Weekly",
    priceGHS: 7,
    durationDays: 7,
    commission: 0.03,
    stores: 3,
    products: 50,
  },
  monthly: {
    id: "monthly",
    name: "Monthly",
    priceGHS: 30,
    durationDays: 30,
    commission: 0.02,
    stores: 10,
    products: Infinity,
  },
  yearly: {
    id: "yearly",
    name: "Yearly",
    priceGHS: 300,
    durationDays: 365,
    commission: 0.01,
    stores: 10,
    products: Infinity,
  },
};

export function getPlan(planId) {
  return PLANS[planId] || null;
}

export function isPaidPlan(planId) {
  const p = PLANS[planId];
  return !!p && p.priceGHS > 0;
}
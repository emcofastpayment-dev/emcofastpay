// src/lib/paystackSplit.js
//
// Shared helpers for building printable product QR links that route
// buyers through Paystack and split revenue between Emco and the seller.
//
// The seller's commission rate is read from the same `sika_users_v3`
// localStorage entry that Checkout.jsx already uses, so there is no
// duplicate source of truth.

import { BRAND } from "./brand";

const USERS_KEY = "sika_users_v3";

/* ---------------------------------- */
/* Seller / commission lookups        */
/* ---------------------------------- */

export function findSellerById(sellerId) {
  if (!sellerId) return null;
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (!raw) return null;
    const users = JSON.parse(raw);
    return Object.values(users).find((u) => u.id === sellerId) || null;
  } catch {
    return null;
  }
}

export function sellerCommissionRate(seller) {
  const raw =
    seller?.commissionRate ??
    seller?.commission ??
    BRAND.commissionRate ??
    0.05;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0 || n > 1) return 0.05;
  return n;
}

/**
 * Paystack "split" values. Emco is the parent account; each seller gets
 * a subaccount. We build the split at checkout time from the seller's
 * commissionRate so a rate change instantly affects every new order.
 */
export function buildSplitPayload(seller, grossAmountGHS) {
  const sellerShare = Math.max(
    0,
    Math.min(1, 1 - sellerCommissionRate(seller))
  );
  return {
    type: "percentage",
    // Seller keeps (1 − commission). Emco's parent balance gets the rest.
    subaccount: seller?.paystackSubaccountCode || null,
    transaction_charge: Math.round(sellerShare * 100 * 100) / 100,
    bearer: "subaccount",
    // Also attach the numeric rate for audit trails
    commissionRate: sellerCommissionRate(seller),
    grossAmountGHS,
  };
}

/* ---------------------------------- */
/* URL builders                       */
/* ---------------------------------- */

/**
 * Build the checkout URL that a printed QR should encode.
 *   - Carries qty, size, colour if available
 *   - Tags the source so the order record and dashboard can show
 *     "Paid via printed QR"
 */
export function buildProductCheckoutUrl({
  storeSlug,
  productId,
  qty = 1,
  size = "",
  color = "",
  source = "print",
}) {
  if (!storeSlug || !productId) return "";
  const base =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "";
  const params = new URLSearchParams();
  params.set("qty", String(Math.max(1, Number(qty) || 1)));
  if (size) params.set("size", size);
  if (color) params.set("color", color);
  if (source) params.set("src", source);
  return `${base}/buy/${storeSlug}/${productId}?${params.toString()}`;
}

/**
 * Public URL pointing at the QR image service. The URL is embedded in
 * the print sheet; the QR itself decodes back to the checkout URL.
 */
export function qrImageUrl(checkoutUrl, size = 480) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=8&data=${encodeURIComponent(
    checkoutUrl
  )}`;
}

/**
 * Human-friendly GHS formatter that mirrors `ghs()` from lib/format
 * but stays self-contained so this module has zero UI dependencies.
 */
export function formatGHS(n) {
  const v = Number(n) || 0;
  try {
    return new Intl.NumberFormat("en-GH", {
      style: "currency",
      currency: "GHS",
      minimumFractionDigits: 2,
    }).format(v);
  } catch {
    return `GH₵${v.toFixed(2)}`;
  }
}
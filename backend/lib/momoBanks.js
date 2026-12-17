// backend/lib/momoBanks.js
//
// Paystack settlement bank codes for Ghana mobile money networks.
// Source: Paystack dashboard → Settings → Bank Codes → Ghana.
// Verify these against your Paystack dashboard before going live —
// Paystack occasionally renames a code.

export const MOMO_BANK_CODES = {
  MTN: "MTN",
  Telecel: "VOD", // Vodafone/Telecel — Paystack still uses VOD
  AirtelTigo: "ATL",
};

export function bankCodeFor(network) {
  return MOMO_BANK_CODES[String(network || "").trim()] || "";
}
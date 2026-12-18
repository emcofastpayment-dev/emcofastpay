// backend/lib/paystack.js
import axios from "axios";

const BASE = "https://api.paystack.co";
const SECRET = process.env.PAYSTACK_SECRET_KEY;

if (!SECRET) {
  console.warn("[paystack] PAYSTACK_SECRET_KEY is missing from .env");
}

const client = axios.create({
  baseURL: BASE,
  headers: {
    Authorization: `Bearer ${SECRET}`,
    "Content-Type": "application/json",
  },
  timeout: 15000,
});

/* ================================================================
   ACCOUNT VERIFICATION
   ================================================================
   Used by both seller and ambassador payout setup. Paystack
   resolves the account number against the network and returns the
   registered account name. A mismatch means a typo — we refuse the
   setup rather than send money to the wrong wallet.
   ================================================================ */
export async function verifyAccountNumber({ accountNumber, bankCode }) {
  if (!accountNumber || !bankCode) {
    const err = new Error(
      "verifyAccountNumber: accountNumber and bankCode are required"
    );
    err.status = 400;
    throw err;
  }
  const { data } = await client.get(
    `/bank/resolve?account_number=${encodeURIComponent(
      accountNumber
    )}&bank_code=${encodeURIComponent(bankCode)}`
  );
  if (!data?.status) {
    const err = new Error(
      data?.message || "Paystack account verification failed"
    );
    err.status = 400;
    throw err;
  }
  return data.data || {};
}

/* ================================================================
   TRANSACTIONS
   ================================================================ */

/**
 * Initialize a transaction.
 *
 * `subaccount` + `transactionChargePesewas` are used for the Split
 * Payment model: Paystack routes the seller's share directly to their
 * subaccount at settlement, and the flat `transaction_charge` goes to
 * the platform's main account. The platform never holds the seller's
 * money in that flow.
 */
export async function initializeTransaction({
  email,
  amountPesewas,
  reference,
  metadata = {},
  callbackUrl,
  channels = ["mobile_money", "card"],
  subaccount,
  transactionChargePesewas,
  bearer,
}) {
  const payload = {
    email,
    amount: amountPesewas,
    currency: "GHS",
    reference,
    metadata,
    channels,
    callback_url: callbackUrl,
  };

  if (subaccount) payload.subaccount = subaccount;
  if (
    typeof transactionChargePesewas === "number" &&
    transactionChargePesewas > 0
  ) {
    payload.transaction_charge = transactionChargePesewas;
  }
  if (bearer) payload.bearer = bearer;

  const { data } = await client.post("/transaction/initialize", payload);
  if (!data?.status) {
    throw new Error(data?.message || "Paystack initialize failed");
  }
  return data.data;
}

/**
 * Verify a transaction and return BOTH the transaction and a
 * normalized status. Does NOT throw on non-success — callers decide.
 *
 * Normalized statuses:
 *   "success"    → paid
 *   "pending"    → still processing (bank transfer, slow momo, etc.)
 *   "ongoing"    → same as pending
 *   "abandoned"  → user never finished authorization — DEFINITIVE
 *   "failed"     → charge failed — DEFINITIVE
 *   "reversed"   → refunded/reversed — DEFINITIVE
 *   "unknown"    → anything else
 *
 * Only "pending" / "ongoing" are retryable.
 */
export async function verifyTransactionDetailed(reference) {
  if (!reference) throw new Error("verifyTransaction: missing reference");
  const { data } = await client.get(
    `/transaction/verify/${encodeURIComponent(reference)}`
  );
  if (!data?.status) {
    throw new Error(data?.message || "Paystack verify failed");
  }
  const tx = data.data;
  const raw = String(tx.status || "").toLowerCase();

  const retryable = raw === "pending" || raw === "ongoing";
  const paid = raw === "success";

  return {
    tx,
    status: raw || "unknown",
    paid,
    retryable,
    abandoned: raw === "abandoned",
    failed: raw === "failed",
    reversed: raw === "reversed",
  };
}

/**
 * Strict verify — throws on non-success.
 */
export async function verifyTransaction(reference) {
  const result = await verifyTransactionDetailed(reference);
  if (!result.paid) {
    const err = new Error(
      `Payment not successful (status: ${result.status})`
    );
    err.status = 402;
    err.paystackStatus = result.status;
    err.retryable = result.retryable;
    throw err;
  }
  return result.tx;
}

/* ================================================================
   SUBACCOUNTS (Split Payment)
   ================================================================
   `hold` defaults to false on purpose. `hold: true` blocks the first
   settlement until you manually verify the subaccount in the Paystack
   dashboard, which is what caused the seller payouts to stay `pending`.
   Only pass `hold: true` if you explicitly want staged onboarding.
   ================================================================ */
export async function createSubaccount({
  businessName,
  bankCode,
  accountNumber,
  percentageCharge = 0,
  hold = false,
}) {
  if (!businessName || !bankCode || !accountNumber) {
    throw new Error(
      "createSubaccount: businessName, bankCode and accountNumber are required"
    );
  }
  const { data } = await client.post("/subaccount", {
    business_name: businessName,
    settlement_bank: bankCode,
    account_number: accountNumber,
    percentage_charge: percentageCharge,
    hold: !!hold,
  });
  if (!data?.status) {
    throw new Error(data?.message || "Paystack subaccount creation failed");
  }
  return data.data;
}

/**
 * Create a Paystack transfer recipient.
 *
 * Two use cases in Emco:
 *   1. Sellers on the escrow path — recipient is a MoMo account.
 *   2. Ambassadors — also a MoMo account (they're individuals, not
 *      businesses, so we use recipients instead of subaccounts).
 *
 * `type` defaults to "mobile_money" because both paths use MoMo
 * in Ghana. Pass "nuban" if you ever add a bank account.
 */
export async function createTransferRecipient({
  type = "mobile_money",
  name,
  accountNumber,
  bankCode,
  currency = "GHS",
}) {
  if (!name || !accountNumber || !bankCode) {
    throw new Error(
      "createTransferRecipient: name, accountNumber, bankCode are required"
    );
  }
  const { data } = await client.post("/transferrecipient", {
    type,
    name,
    account_number: accountNumber,
    bank_code: bankCode,
    currency,
  });
  if (!data?.status) {
    throw new Error(data?.message || "Paystack recipient creation failed");
  }
  return data.data;
}

export async function releaseSubaccountHold(subaccountCode) {
  if (!subaccountCode) {
    throw new Error("releaseSubaccountHold: missing subaccountCode");
  }
  const { data } = await client.put(
    `/subaccount/${encodeURIComponent(subaccountCode)}`,
    { hold: false }
  );
  if (!data?.status) {
    throw new Error(data?.message || "Paystack subaccount hold release failed");
  }
  return data.data;
}

/**
 * Reads the current state of a subaccount. Paystack does not expose a
 * "verify" API — verification happens in the Paystack dashboard or
 * automatically after the first successful settlement. This only
 * READS the state so the admin dashboard can display / gate.
 */
export async function getSubaccountStatus(subaccountCode) {
  if (!subaccountCode) {
    const err = new Error("getSubaccountStatus: missing subaccountCode");
    err.status = 400;
    throw err;
  }
  const { data } = await client.get(
    `/subaccount/${encodeURIComponent(subaccountCode)}`
  );
  if (!data?.status) {
    const err = new Error(
      data?.message || "Paystack subaccount fetch failed"
    );
    err.status = 502;
    throw err;
  }
  const sub = data.data || {};
  return {
    subaccountCode: sub.subaccount_code || subaccountCode,
    isVerified: !!sub.is_verified,
    accountNumber: sub.account_number || "",
    accountName: sub.account_name || "",
    settlementBank: sub.settlement_bank || "",
    active: sub.active !== false,
    percentageCharge: Number(sub.percentage_charge || 0),
  };
}

/* ================================================================
   TRANSFERS (escrow_transfer sellers + ambassadors)
   ================================================================ */

/**
 * Initiate a transfer from the platform's Paystack balance to a
 * transfer recipient. Used for `escrow_transfer` mode sellers AND
 * for ambassadors (both are individuals who receive referral payouts
 * via the same T+1 sweep).
 *
 * IMPORTANT: Paystack returns `status: "pending"` when it accepts
 * the transfer. The money has NOT moved yet at this point. The
 * final state (`success` / `failed` / `reversed`) arrives later via
 * the `transfer.success` / `transfer.failed` / `transfer.reversed`
 * webhooks. Never treat `pending` as success.
 */
export async function initiateTransfer({
  amountPesewas,
  recipientCode,
  reason,
  reference,
}) {
  if (!amountPesewas || !recipientCode || !reference) {
    throw new Error(
      "initiateTransfer: amountPesewas, recipientCode, reference are required"
    );
  }
  const { data } = await client.post("/transfer", {
    source: "balance",
    amount: amountPesewas,
    recipient: recipientCode,
    reason,
    reference,
    currency: "GHS",
  });
  if (!data?.status) {
    throw new Error(data?.message || "Paystack transfer failed");
  }
  return data.data;
}

/**
 * Thin wrapper kept for any existing call site that uses the
 * seller-specific name. Delegates to initiateTransfer.
 */
export async function initiateSellerTransfer({
  amountPesewas,
  recipientCode,
  reason,
  reference,
}) {
  return initiateTransfer({
    amountPesewas,
    recipientCode,
    reason,
    reference,
  });
}

/**
 * Fetch the current status of a transfer from Paystack.
 *
 * Two lookup modes:
 *   - by transfer_code: fetchTransferStatus({ transferCode: "TRF_..." })
 *   - by reference:     fetchTransferStatus({ reference: "payout_..." })
 *
 * Returns a normalized object so both the webhook recovery sweep and
 * the admin UI can call it without worrying about Paystack's raw shape:
 *
 *   {
 *     transferCode, reference, status: "success"|"pending"|"failed"|
 *       "reversed"|"abandoned"|"otp"|"unknown",
 *     amountGHS, recipientCode, transferredAt, reason,
 *     raw: { ...paystack's raw transfer object }
 *   }
 *
 * Throws if Paystack can't be reached or returns an error — callers
 * should treat that as "still unknown, retry later".
 */
export async function fetchTransferStatus({
  transferCode,
  reference,
} = {}) {
  if (!transferCode && !reference) {
    const err = new Error(
      "fetchTransferStatus: pass either transferCode or reference"
    );
    err.status = 400;
    throw err;
  }

  let data;
  if (transferCode) {
    // Paystack exposes individual transfer lookup by transfer_code.
    const res = await client.get(
      `/transfer/${encodeURIComponent(transferCode)}`
    );
    data = res.data;
  } else {
    // Lookup by reference — Paystack's /transfer list with `reference`
    // returns at most one entry for a unique reference. We filter on
    // the exact reference to be safe.
    const res = await client.get("/transfer", {
      params: { reference, perPage: 1 },
    });
    data = res.data;
    if (data?.status) {
      const rows = Array.isArray(data.data) ? data.data : [];
      const match = rows.find((r) => r.reference === reference);
      data = match
        ? { status: true, data: match }
        : { status: false, message: "Transfer not found for reference" };
    }
  }

  if (!data?.status) {
    const err = new Error(
      data?.message || "Paystack transfer lookup failed"
    );
    err.status = 502;
    throw err;
  }

  const t = data.data || {};
  const raw = String(t.status || "").toLowerCase();
  const normalized =
    raw === "success" || raw === "successful"
      ? "success"
      : raw === "pending"
      ? "pending"
      : raw === "failed"
      ? "failed"
      : raw === "reversed"
      ? "reversed"
      : raw === "abandoned"
      ? "abandoned"
      : raw === "otp"
      ? "otp"
      : "unknown";

  return {
    transferCode: t.transfer_code || t.id?.toString() || transferCode || "",
    reference: t.reference || reference || "",
    status: normalized,
    amountGHS: Number(t.amount || 0) / 100,
    recipientCode: t.recipient?.recipient_code || "",
    transferredAt: t.transferred_at || t.updated_at || null,
    reason: t.reason || t.failures?.message || t.failures || "",
    raw: t,
  };
}

/**
 * Deactivates a transfer recipient. The subaccount is NOT deleted —
 * that has to happen manually in the Paystack dashboard.
 */
export async function deactivateTransferRecipient(recipientCode) {
  if (!recipientCode) {
    const err = new Error(
      "deactivateTransferRecipient: missing recipientCode"
    );
    err.status = 400;
    throw err;
  }
  const { data } = await client.delete(
    `/transferrecipient/${encodeURIComponent(recipientCode)}`
  );
  if (!data?.status) {
    const err = new Error(
      data?.message || "Paystack recipient deactivation failed"
    );
    err.status = 502;
    throw err;
  }
  return data.data;
}

/* ================================================================
   BALANCE
   ================================================================
   Paystack's `/balance` returns an array of currency entries, each
   with BOTH `balance` (total) and `available` (spendable now). The
   `available` figure is what a transfer actually draws from.
   ================================================================ */

/**
 * Canonical balance reader. Returns both fields so callers can show
 * the right one and the pre-flight check can use `available`.
 */
export async function fetchBalance() {
  const { data } = await client.get("/balance");
  if (!data?.status) {
    const err = new Error(data?.message || "Paystack balance fetch failed");
    err.status = 502;
    throw err;
  }
  const rows = Array.isArray(data.data) ? data.data : [];
  const ghs = rows.find(
    (r) => String(r.currency).toUpperCase() === "GHS"
  );
  const balancePesewas = Number(ghs?.balance ?? 0);
  const availablePesewas = Number(ghs?.available ?? ghs?.balance ?? 0);
  return {
    currency: "GHS",
    balancePesewas,
    availablePesewas,
    balanceGHS: balancePesewas / 100,
    availableGHS: availablePesewas / 100,
  };
}

/**
 * Alias kept for the admin dashboard, which was written against the
 * old name. Same data, same shape as fetchBalance.
 */
export async function getPaystackBalance() {
  return fetchBalance();
}

/* ================================================================
   SETTLEMENTS (for split-mode sellers)
   ================================================================
   Paystack has two relevant feeds for a split-mode seller:

     GET /settlement          — payouts INTO a subaccount (T+1)
     GET /transfer            — transfers OUT of a subaccount to MoMo

   The dashboard's "Payouts" screen shows both, so we merge them here
   and filter by subaccount code. Used by the seller Payouts page to
   display "Paystack sent GHS X to your MoMo on date Y" without us
   having to maintain a parallel table in Mongo.
   ================================================================ */
export async function getSettlementHistory({
  subaccountCode,
  page = 1,
  perPage = 50,
} = {}) {
  if (!subaccountCode) {
    const err = new Error("getSettlementHistory: missing subaccountCode");
    err.status = 400;
    throw err;
  }

  const [settlements, transfers] = await Promise.all([
    client
      .get("/settlement", { params: { page, perPage } })
      .then((r) => (r.data?.status ? r.data.data : []))
      .catch(() => []),
    client
      .get("/transfer", { params: { page, perPage } })
      .then((r) => (r.data?.status ? r.data.data : []))
      .catch(() => []),
  ]);

  const fromSettlements = (Array.isArray(settlements) ? settlements : [])
    .filter((s) =>
      String(s.subaccount?.subaccount_code || s.subaccount || "") ===
      String(subaccountCode)
    )
    .map((s) => ({
      kind: "settlement",
      reference: s.reference || "",
      amountGHS: Number(s.amount || 0) / 100,
      status: String(s.status || "").toLowerCase(),
      at: s.settlement_date || s.created_at || null,
      destination: s.settlement_bank || "",
    }));

  const fromTransfers = (Array.isArray(transfers) ? transfers : [])
    .filter((t) => {
      const sub =
        t.subaccount?.subaccount_code || t.recipient?.details?.subaccount || "";
      return String(sub) === String(subaccountCode);
    })
    .map((t) => ({
      kind: "transfer",
      reference: t.reference || "",
      amountGHS: Number(t.amount || 0) / 100,
      status: String(t.status || "").toLowerCase(),
      at: t.transferred_at || t.created_at || null,
      destination: t.recipient?.details?.account_number || "",
    }));

  return [...fromSettlements, ...fromTransfers]
    .filter((r) => r.reference)
    .sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0));
}
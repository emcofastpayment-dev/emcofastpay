// backend/services/paystackService.js
import axios from "axios";

const api = axios.create({
  baseURL: "https://api.paystack.co",
  headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` },
});

/* ---------------------------------------------------------------
   Create a Paystack subaccount for a seller so split payments
   can credit their MoMo account directly.
   --------------------------------------------------------------- */
export async function createSubaccount(seller) {
  const res = await api.post("/subaccount", {
    business_name: seller.businessName || seller.fullName,
    settlement_bank: seller.momoNetwork || "MTN",
    account_number: seller.momoNumber,
    primary_contact_email: seller.email,
    primary_contact_name: seller.fullName,
    primary_contact_phone: seller.phone,
  });
  return res.data.data;
}

/* ---------------------------------------------------------------
   Initialize a split payment: the platform keeps `platformCommission`
   (in pesewas), the rest settles into the seller's subaccount.
   --------------------------------------------------------------- */
export async function initializeSplitPayment({
  email,
  amount,
  subaccountCode,
  platformCommission,
  reference,
  callbackUrl,
}) {
  const res = await api.post("/transaction/initialize", {
    email,
    amount,
    reference,
    callback_url: callbackUrl,
    subaccount: subaccountCode,
    transaction_charge: platformCommission,
    bearer: "account",
    currency: "GHS",
  });
  return res.data.data;
}

/* ---------------------------------------------------------------
   Verify a Paystack transaction by reference.
   --------------------------------------------------------------- */
export async function verifyTransaction(reference) {
  const res = await api.get(`/transaction/verify/${reference}`);
  return res.data.data;
}
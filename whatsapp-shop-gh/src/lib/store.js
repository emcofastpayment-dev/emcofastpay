// frontend/src/lib/store.js
import { api, setToken } from "./api";

let currentUserCache = null;
let _storesCache = null;
let _publicStoresCache = null;
let _publicStoresAt = 0;

const PUBLIC_STORES_TTL_MS = 60_000;

function clearAllCaches() {
  currentUserCache = null;
  _storesCache = null;
  _publicStoresCache = null;
  _publicStoresAt = 0;
  try {
    import("./socket").then((m) => m.disconnectSocket?.()).catch(() => {});
  } catch { /* ignore */ }
}

/* AUTH */
export async function login(email, password) {
  const { token, user } = await api.login(email, password);
  setToken(token);
  currentUserCache = user;
  try {
    localStorage.setItem("sikashop_user_id", user._id || user.id);
    localStorage.setItem("sikashop_user_role", user.role || "seller");
  } catch { /* ignore */ }
  return user;
}

export async function registerSeller(form) {
  const { token, user } = await api.register(form);
  setToken(token);
  currentUserCache = user;
  try {
    localStorage.setItem("sikashop_user_id", user._id || user.id);
    localStorage.setItem("sikashop_user_role", user.role || "seller");
  } catch { /* ignore */ }
  return user;
}

export function logout() {
  setToken(null);
  try {
    localStorage.removeItem("sikashop_user_id");
    localStorage.removeItem("sikashop_user_role");
  } catch { /* ignore */ }
  clearAllCaches();
}

export async function currentUser() {
  if (currentUserCache) return currentUserCache;
  try {
    const { user } = await api.me();
    currentUserCache = user;
    return user;
  } catch {
    return null;
  }
}

export async function updateUser(email, patch) {
  const { user } = await api.updateMe(patch);
  currentUserCache = user;
  return user;
}

export async function updateSellerProfile(email, patch) {
  return updateUser(email, patch);
}

export async function changePassword(email, currentPassword, newPassword) {
  return api.changePassword(currentPassword, newPassword);
}

export async function requestPasswordReset(email) {
  return api.requestPasswordReset(email);
}

export async function resetPassword(token, newPassword) {
  const res = await api.resetPassword(token, newPassword);
  if (res?.token) {
    setToken(res.token);
    if (res?.user) currentUserCache = res.user;
  }
  return res;
}

export async function deleteAccount() {
  await api.deleteAccount();
  logout();
}

export async function setAutoRenew(email, autoRenew) {
  const { user } = await api.setAutoRenew(autoRenew);
  currentUserCache = user;
  return user;
}

export function isAutoRenewing(user) {
  if (!user) return false;
  if (user.plan === "free" || user.plan === "pending") return false;
  return user.autoRenew !== false;
}


/* MAPPERS */
function uiProductToBackend(p) {
  return {
    _id: p.id && /^[a-f0-9]{24}$/i.test(p.id) ? p.id : undefined,
    name: p.name || "",
    priceGHS: Number(p.price) || 0,
    oldPriceGHS:
      Number(p.oldPrice) > Number(p.price) ? Number(p.oldPrice) : 0,
    stock:
      p.stock === "" || p.stock === null || p.stock === undefined
        ? null
        : Number(p.stock),
    imageUrl: p.image || "",
    galleryUrls: Array.isArray(p.gallery) ? p.gallery : [],
    description: p.description || "",
    sizes: p.sizes || [],
    colors: p.colors || [],
    variants: p.variants || [],
    fields: p.fields || {},
  };
}

function backendProductToUi(p) {
  return {
    id: String(p._id || p.id || ""),
    name: p.name || "",
    price: p.priceGHS ?? "",
    oldPrice: p.oldPriceGHS ?? "",
    description: p.description || "",
    image: p.imageUrl || null,
    gallery: Array.isArray(p.galleryUrls) ? [...p.galleryUrls] : [],
    stock:
      p.stock === null || p.stock === undefined ? "" : String(p.stock),
    sizes: p.sizes || [],
    colors: p.colors || [],
    variants: p.variants || [],
    fields: p.fields || {},
  };
}

function uiStoreToBackend(form) {
  return {
    shopName: form.shopName,
    bio: form.bio || "",
    description: form.bio || "",
    whatsapp: form.whatsapp,
    phone: form.phone || "",
    location: form.location || "",
    category: form.category || "fashion",
    deliveryFeeGHS: Number(form.deliveryFeeGHS) || 0,
    avatarUrl: form.avatar || "",
    coverUrl: form.cover || "",
    socials: form.socials || {},
    hours: form.hours || {},
    products: (form.products || []).map(uiProductToBackend),
  };
}

function backendStoreToUi(s) {
  return {
    id: String(s._id || ""),
    _id: String(s._id || ""),
    slug: s.slug,
    sellerId: s.sellerId,
    status: s.status || "pending",
    approvalRequestedAt: s.approvalRequestedAt || null,
    approvedAt: s.approvedAt || null,
    approvedBy: s.approvedBy || null,
    rejectedAt: s.rejectedAt || null,
    rejectedBy: s.rejectedBy || null,
    rejectionReason: s.rejectionReason || "",
    previewMode: !!s.previewMode,
    shopName: s.shopName,
    bio: s.bio || s.description || "",
    whatsapp: s.whatsapp || "",
    phone: s.phone || "",
    location: s.location || "",
    category: s.category || "fashion",
    deliveryFeeGHS: s.deliveryFeeGHS ?? 0,
    isPublic: s.isPublic !== false,
    verified: !!s.verified,
    avatar: s.avatarUrl || null,
    cover: s.coverUrl || null,
    socials: s.socials || {},
    hours: s.hours || {},
    products: (s.products || []).map(backendProductToUi),
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
  };
}

/* STORES */
export async function listStoresBySeller() {
  const stores = await api.listStores();
  const ui = Array.isArray(stores) ? stores.map(backendStoreToUi) : [];
  primeStoresCache(ui);
  return ui;
}

export async function listPublicStores(params = {}) {
  const now = Date.now();
  const useCache =
    _publicStoresCache &&
    now - _publicStoresAt < PUBLIC_STORES_TTL_MS &&
    Object.keys(params).length === 0;
  if (useCache) return _publicStoresCache;

  const raw = await api.listPublicStores(params);
  const ui = Array.isArray(raw) ? raw.map(backendStoreToUi) : [];
  _publicStoresCache = ui;
  _publicStoresAt = now;
  primeStoresCache(ui);
  return ui;
}

export async function loadPublicStoresStrict(params = {}) {
  const raw = await api.listPublicStores(params);
  if (!Array.isArray(raw)) {
    const err = new Error("Unexpected response from /stores/public");
    err.status = 500;
    throw err;
  }
  const ui = raw.map(backendStoreToUi);
  _publicStoresCache = ui;
  _publicStoresAt = Date.now();
  primeStoresCache(ui);
  return ui;
}

export function invalidatePublicStoresCache() {
  _publicStoresCache = null;
  _publicStoresAt = 0;
}

export async function getStore(slug) {
  const store = await api.getStore(slug);
  if (!store || typeof store !== "object") return null;
  const ui = backendStoreToUi(store);
  primeStoresCache([ui]);
  return ui;
}

export async function getStoreForAdminPreview(slug) {
  const store = await api.getStoreForAdminPreview(slug);
  if (!store || typeof store !== "object") return null;
  const ui = backendStoreToUi(store);
  primeStoresCache([ui]);
  return ui;
}

export async function getMyStore(slug) {
  const store = await api.getMyStore(slug);
  if (!store || typeof store !== "object") return null;
  const ui = backendStoreToUi(store);
  primeStoresCache([ui]);
  return ui;
}

export async function createStore(form) {
  const body = uiStoreToBackend(form);
  const store = await api.createStore(body);
  if (!store || typeof store !== "object") {
    throw new Error("createStore: backend returned no store");
  }
  const ui = backendStoreToUi(store);
  primeStoresCache([ui]);
  invalidatePublicStoresCache();
  return ui;
}

export async function updateStore(slug, patch) {
  const isVisibilityOnly =
    patch &&
    Object.keys(patch).length === 1 &&
    Object.prototype.hasOwnProperty.call(patch, "isPublic");

  if (isVisibilityOnly) {
    const result = await api.setStoreVisibility(slug, !!patch.isPublic);
    if (_storesCache) {
      _storesCache = _storesCache.map((s) =>
        s.slug === slug ? { ...s, isPublic: result.isPublic } : s
      );
    }
    invalidatePublicStoresCache();
    return result;
  }

  const body = uiStoreToBackend(patch);
  const store = await api.updateStore(slug, body);
  if (!store || typeof store !== "object") {
    throw new Error("updateStore: backend returned no store");
  }
  const ui = backendStoreToUi(store);
  primeStoresCache([ui]);
  invalidatePublicStoresCache();
  return ui;
}

export async function resubmitStore(slug) {
  const store = await api.resubmitStore(slug);
  const ui = backendStoreToUi(store);
  primeStoresCache([ui]);
  invalidatePublicStoresCache();
  return ui;
}

export async function addProduct(slug, product) {
  throw new Error(
    "addProduct is not supported by the backend. Use updateStore(slug, { products }) instead."
  );
}

export async function deleteStore(slug) {
  const result = await api.deleteStore(slug);
  if (_storesCache) _storesCache = _storesCache.filter((s) => s.slug !== slug);
  invalidatePublicStoresCache();
  return result;
}

export function primeStoresCache(stores) {
  if (!Array.isArray(stores)) return;
  if (!_storesCache) {
    _storesCache = [...stores];
    return;
  }
  const seen = new Set();
  const merged = [];
  for (const s of [...stores, ..._storesCache]) {
    const key = s.slug || s._id || s.id;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push(s);
  }
  _storesCache = merged;
}

export function findStore(arg1, arg2) {
  if (arg2 === undefined) {
    const key = arg1;
    if (key == null || !Array.isArray(_storesCache)) return null;
    return (
      _storesCache.find(
        (s) => s.slug === key || s._id === key || s.id === key
      ) || null
    );
  }
  const stores = arg1;
  const key = arg2;
  if (!Array.isArray(stores) || key == null) return null;
  return (
    stores.find(
      (s) => s.slug === key || s._id === key || s.id === key
    ) || null
  );
}

export async function loadStoreStrict(slug) {
  if (!slug) {
    const err = new Error("Store slug is required");
    err.status = 400;
    throw err;
  }
  const store = await api.getStore(slug);
  if (!store || typeof store !== "object") {
    const err = new Error("Store not found");
    err.status = 404;
    throw err;
  }
  const ui = backendStoreToUi(store);
  primeStoresCache([ui]);
  return ui;
}

export async function findStoreAsync(slug) {
  try {
    return await loadStoreStrict(slug);
  } catch {
    return null;
  }
}

/* MARKETPLACE */
function backendMarketplaceProductToUi(row) {
  return {
    id: String(row.productId || row._id || ""),
    name: row.name || "",
    price: row.priceGHS ?? "",
    oldPrice: row.oldPriceGHS ?? "",
    image: row.imageUrl || null,
    description: row.description || "",
    category: row.category || "other",
    stock: row.stock === null || row.stock === undefined ? "" : String(row.stock),
    storeSlug: row.storeSlug || "",
    storeName: row.storeName || "",
    storeAvatar: row.storeAvatarUrl || null,
    storeLocation: row.storeLocation || "",
    storeVerified: !!row.storeVerified,
    storeCategory: row.storeCategory || "other",
  };
}

export async function listMarketplaceProducts(params = {}) {
  const raw = await api.listMarketplaceProducts(params);
  const rows = Array.isArray(raw?.products) ? raw.products : [];
  return rows.map(backendMarketplaceProductToUi);
}

export async function getMarketplaceSummary() {
  const raw = await api.marketplaceSummary();
  return {
    sellers: raw?.sellers ?? 0,
    products: raw?.products ?? 0,
    categories: raw?.categories ?? [],
  };
}

export async function getMarketplaceProduct(slug, productId) {
  if (!slug) {
    const err = new Error("Store slug is required");
    err.status = 400;
    throw err;
  }
  if (!productId) {
    const err = new Error("Product id is required");
    err.status = 400;
    throw err;
  }
  const store = await getStore(slug);
  if (!store) {
    const err = new Error("Store not found");
    err.status = 404;
    throw err;
  }
  const product = (store.products || []).find(
    (p) => String(p.id) === String(productId)
  );
  if (!product) {
    const err = new Error("Product not found");
    err.status = 404;
    throw err;
  }
  const related = (store.products || [])
    .filter(
      (p) =>
        String(p.id) !== String(productId) &&
        (!product.category || p.category === product.category)
    )
    .slice(0, 6);

  return { store, product, related };
}

/* ----------------------------------------------------------------
   ORDERS
   ---------------------------------------------------------------- */

export async function initializeOrder(payload) {
  return api.initializeOrder(payload);
}

function normalizeVerifyResult(resOrError, httpStatus) {
  if (resOrError && resOrError.ok === true) {
    return {
      ok: true,
      order: resOrError.order || null,
      status: "paid",
      paystackStatus: "success",
      retryable: false,
      message: "",
    };
  }

  const err = resOrError instanceof Error ? resOrError : null;
  const body = err?.body || resOrError || {};
  const paystackStatus =
    body?.paystackStatus || body?.status || err?.paystackStatus || "unknown";
  const retryable =
    body?.retryable === true ||
    err?.retryable === true ||
    paystackStatus === "pending" ||
    paystackStatus === "ongoing";

  return {
    ok: false,
    order: body?.order || err?.order || null,
    status: paystackStatus,
    paystackStatus,
    retryable,
    message:
      body?.message || err?.message || "Payment not successful.",
    httpStatus: httpStatus || err?.status || 0,
  };
}

export async function verifyOrder(reference) {
  try {
    const res = await api.verifyOrder(reference);
    return normalizeVerifyResult(res);
  } catch (err) {
    return normalizeVerifyResult(err, err?.status);
  }
}

export async function fetchOrderByReference(reference) {
  if (!reference) return null;
  try {
    const { order } = await api.getOrderByReference(reference);
    return order || null;
  } catch {
    return null;
  }
}

export async function listOrdersBySeller() {
  const { orders } = await api.listOrders();
  return Array.isArray(orders) ? orders : [];
}

export async function updateOrderStatus(orderId, status, note = "") {
  if (!orderId) throw new Error("updateOrderStatus: orderId is required");
  const { order } = await api.updateOrderStatus(orderId, status, note);
  return order;
}

export async function buyerConfirmOrder(orderId, email) {
  if (!orderId || !email) {
    throw new Error("buyerConfirmOrder: orderId and email are required");
  }
  const { order } = await api.buyerConfirmOrder(orderId, email);
  return order;
}

export async function sellerConfirmOrder(orderId) {
  if (!orderId) throw new Error("sellerConfirmOrder: orderId is required");
  const { order } = await api.sellerConfirmOrder(orderId);
  return order;
}

export async function adminForceSettleOrder(orderId, note = "") {
  if (!orderId) throw new Error("adminForceSettleOrder: orderId is required");
  const { order } = await api.adminForceSettleOrder(orderId, note);
  return order;
}

export function readFrontendOrders() {
  try {
    const raw = localStorage.getItem("sika_orders_frontend_v1");
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function retryOrderPayment(id, email) {
  if (!id) throw new Error("retryOrderPayment: missing order id");
  const res = await api.retryOrderPayment(id, email);
  if (!res?.authorizationUrl) {
    const err = new Error("Backend did not return an authorization URL.");
    err.status = 502;
    err.body = res;
    throw err;
  }
  return {
    authorizationUrl: res.authorizationUrl,
    reference: res.reference || "",
    order: res.order || null,
  };
}

export function isPaymentRetryable(resultOrError) {
  if (!resultOrError) return false;
  if (resultOrError.ok === true) return false;
  if (resultOrError.retryable === true) return true;
  const st =
    resultOrError.paystackStatus ||
    resultOrError.status ||
    resultOrError?.body?.paystackStatus ||
    "";
  return st === "pending" || st === "ongoing";
}

export function paystackStatusLabel(status) {
  const s = String(status || "").toLowerCase();
  return (
    {
      success: "Payment confirmed",
      paid: "Payment confirmed",
      pending: "Payment still processing",
      ongoing: "Payment still processing",
      abandoned: "Payment abandoned",
      failed: "Payment failed",
      reversed: "Payment reversed",
      refunded: "Payment refunded",
      error: "Could not confirm payment",
      unknown: "Payment not confirmed",
    }[s] || "Payment not confirmed"
  );
}

/* ----------------------------------------------------------------
   SELLER — payout setup
   ---------------------------------------------------------------- */
export async function setupPayout(payload) {
  if (!payload?.momoNetwork || !payload?.momoNumber || !payload?.momoAccountName) {
    throw new Error("setupPayout: momoNetwork, momoNumber, momoAccountName are required");
  }
  const res = await api.setupPayout(payload);
  if (currentUserCache) {
    currentUserCache = {
      ...currentUserCache,
      momoNetwork: payload.momoNetwork,
      momoNumber: payload.momoNumber,
      momoAccountName: payload.momoAccountName,
      paystackSubaccountCode:
        res?.subaccountCode || currentUserCache.paystackSubaccountCode,
      paystackRecipientCode:
        res?.recipientCode || currentUserCache.paystackRecipientCode,
      payoutApproved: false,
      paystackAccountVerified: false,
      paystackAccountVerifiedAt: null,
    };
  }
  return res;
}

export async function updatePayoutSettings(payload) {
  const res = await api.updatePayoutSettings(payload);
  if (res?.user) {
    currentUserCache = res.user;
  } else if (currentUserCache && payload) {
    const identityChanged =
      (payload.momoNetwork &&
        payload.momoNetwork !== currentUserCache.momoNetwork) ||
      (payload.momoNumber &&
        payload.momoNumber !== currentUserCache.momoNumber) ||
      (payload.momoAccountName &&
        payload.momoAccountName !== currentUserCache.momoAccountName);
    if (identityChanged) {
      currentUserCache = {
        ...currentUserCache,
        ...payload,
        payoutApproved: false,
        paystackAccountVerified: false,
        paystackAccountVerifiedAt: null,
      };
    }
  }
  return res;
}

/* ----------------------------------------------------------------
   SELLER — payout balance / withdraw / settlements
   ---------------------------------------------------------------- */

export async function getSellerPayoutBalance() {
  const raw = await api.sellerPayoutBalance();
  const payoutMode = raw?.payoutMode === "split" ? "split" : "escrow_transfer";
  const canWithdraw = !!raw?.canWithdraw;
  const blockedReason = raw?.withdrawBlockedReason || "";
  const pendingGHS = Number(raw?.pendingPayoutGHS || 0);
  const minimumGHS = Number(raw?.minimumTransferGHS || 1);
  const platformHealthy = raw?.platformHealthy !== false;

  const noticeCopy =
    payoutMode === "split"
      ? "Your earnings are sent directly to your MoMo by us as each order settles. No withdrawal is needed."
      : blockedReason === "not_approved"
      ? "Your MoMo is set up and under review. Withdrawals unlock once we approve it."
      : blockedReason === "no_momo"
      ? "Add your MoMo details below to start receiving payouts."
      : blockedReason === "no_balance"
      ? "You don't have any balance to withdraw yet."
      : blockedReason === "below_minimum"
      ? `Your balance is below the GHS ${minimumGHS.toFixed(2)} minimum withdrawal.`
      : !platformHealthy
      ? "Payouts are briefly paused while we reconcile. Please try again shortly."
      : "You can withdraw any amount, or all of it. Money lands in your MoMo.";

  const settledAt = raw?.lastSettledPayoutAt || null;
  const settledAmount = Number(raw?.lastSettledPayoutAmountGHS || 0);
  const settledRef = raw?.lastSettledPayoutReference || "";

  return {
    payoutMode,
    pendingPayoutGHS: pendingGHS,
    minimumTransferGHS: minimumGHS,
    canWithdraw,
    canShowWithdrawButton: payoutMode !== "split" && canWithdraw,
    withdrawBlockedReason: blockedReason,
    platformHealthy,
    recipientSetup: !!raw?.recipientSetup,

    pendingWithdrawals: Array.isArray(raw?.pendingWithdrawals)
      ? raw.pendingWithdrawals
      : [],

    breakdown: Array.isArray(raw?.breakdown) ? raw.breakdown : [],

    lastSettledPayoutAt: settledAt,
    lastSettledPayoutAmountGHS: settledAmount,
    lastSettledPayoutReference: settledRef,

    lastPayoutAt: settledAt,
    lastPayoutAmountGHS: settledAmount,
    lastPayoutReference: settledRef,

    withdrawalHistory: Array.isArray(raw?.withdrawalHistory)
      ? raw.withdrawalHistory
      : [],
    noticeCopy,
  };
}

export async function withdrawSellerPayout(amountGHS) {
  return api.sellerPayoutWithdraw(amountGHS);
}

export async function getSellerPayoutSettlements() {
  try {
    const res = await api.sellerPayoutSettlements();
    const rows = Array.isArray(res?.settlements) ? res.settlements : [];
    return rows;
  } catch {
    return [];
  }
}

/* ----------------------------------------------------------------
   SELLER — REFERRALS
   ---------------------------------------------------------------- */

/**
 * Referral summary for the current user.
 *
 * Response:
 *   {
 *     code, link,
 *     totalReferrals, activeReferrals,
 *     earningsTotal, pendingTotal, withdrawnTotal, scheduledTotal,
 *     balanceGHS, minWithdrawGHS,
 *     rates: { orderRatePct, planRatePct },
 *     attributionWindowDays, payoutDelayHours,
 *   }
 *
 * Throws on failure so the page can distinguish "empty" from
 * "backend down" from "not logged in". Pages that want the old
 * swallow-to-null behaviour should catch locally.
 */
export async function getReferralSummary() {
  return api.referralSummary();
}

/**
 * Referees list — people who signed up via this user's code.
 *
 * Each row:
 *   {
 *     referralId, refereeId, refereeName, refereeEmail,
 *     refereeRole,
 *     signupLink, signupCode,      ← which link they used
 *     signupPlanId, signupPlanName, ← which plan they bought
 *     signedUpAt, status,
 *     attributionExpiresAt, totalEarnedGHS, earningCount,
 *   }
 *
 * Throws on failure.
 */
export async function listReferees() {
  const res = await api.referralReferees();
  return Array.isArray(res?.referees) ? res.referees : [];
}

/**
 * Earnings history — per-source commission credits.
 *
 * Each row:
 *   {
 *     _id, sourceType, sourceReference, sourceAmountGHS,
 *     commissionGHS, ratePct, amountGHS, status,
 *     withdrawRequestedAt, scheduledForAt, transferCode,
 *     withdrawnAt, withdrawalCode, reversedReason,
 *     createdAt, refereeName, refereeEmail,
 *   }
 *
 * Throws on failure.
 */
export async function listReferralEarnings(limit = 50) {
  const res = await api.referralEarnings(limit);
  return Array.isArray(res?.earnings) ? res.earnings : [];
}

/**
 * Request a referral withdrawal.
 *
 * T+1 flow: this schedules the payout for the next hourly sweep.
 * The response confirms the schedule; actual MoMo arrival happens
 * within ~24 hours. Backend returns 202 Accepted on success, so
 * this resolves normally — check `res.pending === true` (or the
 * presence of `res.scheduledForAt`) on the page to show a
 * "Scheduled — will arrive within 24h" state rather than "Done".
 *
 * Throws on failure — check err.reason:
 *   "no_balance" | "below_minimum" | "no_recipient" |
 *   "platform_balance_low" | "transfer_approval_required" | "error"
 */
export async function withdrawReferralEarnings(amountGHS) {
  return api.referralWithdraw(amountGHS);
}

/**
 * Legacy shim — kept so any page that still calls getReferralInfo
 * doesn't crash.
 */
export function getReferralInfo(email) {
  if (!currentUserCache?.referralCode) return null;
  const code = currentUserCache.referralCode;
  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "";
  return {
    code,
    link: `${origin}/register?ref=${code}`,
    signups: 0,
    earnedGHS: Number(currentUserCache.referralBalanceGHS || 0),
  };
}

/* PAYMENTS — plans */
export async function getPaymentHistory() {
  const { payments } = await api.listPayments();
  return payments;
}

export async function initializePlan(planId) {
  const res = await api.initializePlanPayment(planId);
  if (!res?.reference) {
    throw new Error("Backend did not return a payment reference.");
  }
  return res;
}

export async function verifyPlan(reference) {
  const res = await api.verifyPlanPayment(reference);
  if (res?.user) currentUserCache = res.user;
  return res;
}

export async function activateFreePlan() {
  const res = await api.activateFreePlan();
  if (res?.user) currentUserCache = res.user;
  return res;
}

export async function recordPlanPayment() {
  throw new Error(
    "recordPlanPayment is disabled. Use initializePlan + verifyPlan (or activateFreePlan) instead."
  );
}

export async function sumPayments(email) {
  try {
    const payments = await getPaymentHistory();
    return payments.reduce((s, p) => s + Number(p.amountGHS || 0), 0);
  } catch {
    return 0;
  }
}

/* GOALS */
const GOAL_DEFAULT = { orders: 10 };

export async function getSellerGoal(email) {
  if (!email) return GOAL_DEFAULT;
  try {
    const raw = localStorage.getItem(`seller_goal:${email}`);
    return raw ? { ...GOAL_DEFAULT, ...JSON.parse(raw) } : GOAL_DEFAULT;
  } catch {
    return GOAL_DEFAULT;
  }
}

export async function setSellerGoal(email, goal) {
  if (!email) return goal;
  try {
    localStorage.setItem(`seller_goal:${email}`, JSON.stringify(goal));
  } catch { /* best effort */ }
  return goal;
}

/* LOW STOCK */
export async function getLowStockProducts(sellerId, threshold = 3) {
  try {
    const stores = await listStoresBySeller();
    const out = [];
    for (const store of stores) {
      for (const p of store.products || []) {
        if ((p.stock ?? 0) <= threshold) {
          out.push({
            storeSlug: store.slug,
            storeName: store.shopName,
            productId: p._id || p.id,
            productName: p.name,
            stock: p.stock ?? 0,
          });
        }
      }
    }
    out.sort((a, b) => a.stock - b.stock);
    return out.slice(0, 10);
  } catch {
    return [];
  }
}

/* TOUR STATE */
export function getTourState(email) {
  if (!email) return {};
  try {
    const raw = localStorage.getItem(`tour:${email}`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function setTourState(email, patch) {
  if (!email) return patch;
  try {
    const prev = getTourState(email);
    const next = { ...prev, ...patch };
    localStorage.setItem(`tour:${email}`, JSON.stringify(next));
    return next;
  } catch {
    return patch;
  }
}

/* NOTIFICATIONS */
function notifKey(email) {
  return `notifications:${email}`;
}

export function getNotifications(email) {
  if (!email) return [];
  try {
    const raw = localStorage.getItem(notifKey(email));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function pushNotification(email, payload) {
  if (!email) return null;
  const list = getNotifications(email);
  const notif = {
    id: `n_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    title: payload.title || "Notification",
    body: payload.body || "",
    tone: payload.tone || "info",
    href: payload.href || null,
    createdAt: Date.now(),
    readAt: null,
  };
  const next = [notif, ...list].slice(0, 100);
  try {
    localStorage.setItem(notifKey(email), JSON.stringify(next));
  } catch { /* best effort */ }
  if (typeof window !== "undefined") {
    try {
      window.dispatchEvent(
        new CustomEvent("sikashop:notification", { detail: { email, ...notif } })
      );
    } catch { /* ignore */ }
  }
  return notif;
}

export function markNotificationsRead(email) {
  if (!email) return [];
  const list = getNotifications(email).map((n) => ({
    ...n,
    readAt: n.readAt || Date.now(),
  }));
  try {
    localStorage.setItem(notifKey(email), JSON.stringify(list));
  } catch { /* best effort */ }
  return list;
}

export function markNotificationRead(email, id) {
  if (!email || !id) return [];
  const list = getNotifications(email).map((n) =>
    n.id === id ? { ...n, readAt: n.readAt || Date.now() } : n
  );
  try {
    localStorage.setItem(notifKey(email), JSON.stringify(list));
  } catch { /* best effort */ }
  return list;
}

/* ADMIN */
export async function listStores() {
  const stores = await api.listStores();
  const ui = Array.isArray(stores) ? stores.map(backendStoreToUi) : [];
  primeStoresCache(ui);
  return ui;
}

export async function listOrders() {
  const { orders } = await api.listOrders();
  return orders;
}

export async function adminListUsers(params) {
  const res = await api.adminListUsers(params);
  return {
    users: Array.isArray(res.users) ? res.users : [],
    total: res.total ?? 0,
    page: res.page ?? 1,
    pages: res.pages ?? 1,
  };
}

export async function adminGetUser(id) {
  return api.adminGetUser(id);
}

export async function adminUpdateRole(id, role) {
  const { user } = await api.adminUpdateRole(id, role);
  return user;
}

export async function adminBlockUser(id, reason = "") {
  const { user } = await api.adminBlockUser(id, reason);
  return user;
}

export async function adminUnblockUser(id) {
  const { user } = await api.adminUnblockUser(id);
  return user;
}

export async function adminDeleteUser(id) {
  return api.adminDeleteUser(id);
}

export async function adminSetPlan(id, planId, durationDays, reason) {
  const res = await api.adminSetPlan(id, { planId, durationDays, reason });
  return res.user ?? res;
}

export async function adminStats() {
  return api.adminStats();
}

export async function adminPlans() {
  return api.adminPlans();
}

export async function adminRevenueSeries(days = 30) {
  return api.adminRevenueSeries(days);
}

export async function adminCommissions() {
  const res = await api.adminCommissions();
  return Array.isArray(res?.sellers) ? res.sellers : [];
}

export async function ensureAdmin() {
  return null;
}

/* ADMIN — STORE APPROVAL */
export async function adminListStores(params = {}) {
  const res = await api.adminListStores(params);
  return {
    stores: Array.isArray(res.stores) ? res.stores : [],
    total: res.total ?? 0,
    page: res.page ?? 1,
    pages: res.pages ?? 1,
  };
}

export async function adminApproveStore(id) {
  const { store } = await api.adminApproveStore(id);
  return store;
}

export async function adminRejectStore(id, reason) {
  const { store } = await api.adminRejectStore(id, reason);
  return store;
}

export async function adminPendingStoreCount() {
  const res = await api.adminPendingStoreCount();
  return res.count ?? 0;
}

/* ADMIN — PAYOUTS */
export async function adminPayoutSellers(params = {}) {
  const res = await api.adminListPayoutSellers(params);
  const sellers = Array.isArray(res.sellers) ? res.sellers : [];
  return sellers.map((s) => {
    const payoutMode =
      s.payoutMode === "split" ? "split" : "escrow_transfer";
    const payoutModeLabel =
      payoutMode === "split" ? "Auto-paid" : "Manual withdrawal";

    let statusBadge;
    if (payoutMode === "split") statusBadge = "split";
    else if (s.payoutApproved && s.paystackAccountVerified) statusBadge = "approved";
    else if (s.paystackAccountVerified) statusBadge = "pending";
    else statusBadge = "unverified";

    const settledAt =
      s.lastSettledPayoutAt || s.lastPayoutAt || null;
    const settledAmount = Number(
      s.lastSettledPayoutAmountGHS ?? s.lastPayoutAmountGHS ?? 0
    );

    return {
      ...s,
      payoutMode,
      payoutModeLabel,
      statusBadge,
      lastSettledPayoutAt: settledAt,
      lastSettledPayoutAmountGHS: settledAmount,
      pendingWithdrawalCount: Number(s.pendingWithdrawalCount || 0),
    };
  });
}

export async function adminApprovePayoutSeller(id, payload = {}) {
  return api.adminApprovePayoutSeller(id, payload);
}

export async function adminRevokePayoutSeller(id, reason = "") {
  return api.adminRevokePayoutSeller(id, reason);
}

export async function adminDeletePayoutSeller(id, reason = "", force = false) {
  return api.adminDeletePayoutSeller(id, reason, force);
}

export async function adminWithdrawForSeller(id, payload = {}) {
  return api.adminWithdrawForSeller(id, payload);
}

export async function adminPayoutBalance() {
  return api.adminPayoutBalance();
}

export async function adminPaystackBalance() {
  return api.adminPaystackBalance();
}

export async function adminPayoutMismatches() {
  return api.adminPayoutMismatches();
}

export async function adminPayoutPendingTransfers() {
  return api.adminPayoutPendingTransfers();
}

export async function adminPayoutSweepNow() {
  const result = await api.adminPayoutSweepNow();
  currentUserCache = null;
  return result;
}

export async function adminForceResetPayout(orderId, payload = {}) {
  return api.adminForceResetPayout(orderId, payload);
}

/* ADMIN — REFERRALS */

/**
 * List referrers with aggregated stats.
 *
 * Backend: GET /api/referrals/admin/referrers/list
 *
 * Each row:
 *   {
 *     _id, referrerName, referrerEmail, code,
 *     totalReferrals, activeReferrals,
 *     earningsTotal, pendingTotal, scheduledTotal,
 *     withdrawnTotal, reversedTotal, balanceGHS,
 *   }
 *
 * Throws on failure.
 */
export async function adminListReferrals(params = {}) {
  const res = await api.adminListReferrals(params);
  return {
    referrers: Array.isArray(res?.referrers) ? res.referrers : [],
    total: res?.total ?? 0,
  };
}

/**
 * Full earnings history for one referrer (user id).
 *
 * Backend: GET /api/referrals/admin/referrers/:userId/earnings
 *
 * Throws on failure.
 */
export async function adminGetReferralEarnings(userId, params = {}) {
  const res = await api.adminGetReferralEarnings(userId, params);
  return {
    referrer: res?.referrer || null,
    earnings: Array.isArray(res?.earnings) ? res.earnings : [],
  };
}

/**
 * Full detail for a single Referral row — referrer identity,
 * referee identity, signup link, signup plan, all earnings with
 * T+1 schedule + reversal history. Used by the admin detail drawer.
 *
 * Backend: GET /api/referrals/admin/:referralId
 *
 * The backend returns the nested shape:
 *   {
 *     referralId, status, signedUpAt, attributionExpiresAt,
 *     signupLink, signupCode, referrerCodeSnapshot,
 *     signupPlanId, signupPlanName,
 *     referrer: { _id, name, email, role, referralCode, plan },
 *     referee:  { _id, name, email, role, plan, createdAt },
 *     earnings: [ { ... } ],
 *     totals: { earnedGHS, reversedGHS, count },
 *   }
 *
 * For backwards compatibility with the old flat detail drawer, we
 * ALSO expose flat mirror fields (referrerName, referrerEmail,
 * refereeName, refereeEmail). New code should use the nested
 * `referrer` / `referee` objects.
 *
 * Throws on failure.
 */
export async function adminGetReferralDetail(referralId) {
  const res = await api.adminGetReferral(referralId);
  if (!res || typeof res !== "object") return null;
  return {
    ...res,
    referrerName: res.referrer?.name || "—",
    referrerEmail: res.referrer?.email || "—",
    refereeName: res.referee?.name || "—",
    refereeEmail: res.referee?.email || "—",
  };
}

/**
 * Admin: list all Referral rows (raw rows, not aggregated by referrer).
 *
 * Backend: GET /api/referrals/admin/list?status=&q=&referrerId=&page=&limit=
 *
 * The backend returns:
 *   { total, page, limit, items: [{ referralId, referrer: {...},
 *     referee: {...}, signupLink, signupPlanId, ... }] }
 *
 * This wrapper flattens each item to the shape the existing admin
 * table expects:
 *   {
 *     referralId,
 *     referrerName, referrerEmail, referrerId,
 *     refereeName, refereeEmail, refereeId,
 *     code, signupLink, signupPlanId, signupPlanName,
 *     status, signedUpAt, attributionExpiresAt,
 *   }
 *
 * It ALSO returns the raw `items` array on `res.items` for any
 * newer page that wants the nested shape.
 *
 * Returns { rows, items, total, page, limit }.
 * Throws on failure — do NOT swallow errors here, because the admin
 * page needs to distinguish "0 results" from "could not load".
 */
export async function adminListReferralRows(params = {}) {
  const res = await api.adminListReferralRows(params);

  /*
    `api.adminListReferralRows` (the api.js layer) now returns
    BOTH `{ total, page, limit, items, rows }`. `rows` is the
    flattened array; `items` is the raw nested array.

    The old api.js returned a bare array — if that's still what
    we got (e.g. because the api.js fix isn't deployed yet), we
    treat it as `rows` directly.
  */
  if (Array.isArray(res)) {
    return { rows: res, items: [], total: res.length, page: 1, limit: res.length };
  }

  const items = Array.isArray(res?.items) ? res.items : [];

  if (Array.isArray(res?.rows)) {
    return {
      rows: res.rows,
      items,
      total: res.total ?? res.rows.length,
      page: res.page ?? 1,
      limit: res.limit ?? res.rows.length,
    };
  }

  // Fallback: flatten items ourselves (in case api.js was updated
  // to return only `{ items }` without the `rows` mirror).
  const rows = items.map((r) => ({
    referralId: r.referralId,
    referrerId: r.referrer?._id || null,
    referrerName: r.referrer?.name || "—",
    referrerEmail: r.referrer?.email || "—",
    refereeId: r.referee?._id || null,
    refereeName: r.referee?.name || "—",
    refereeEmail: r.referee?.email || "—",
    code: r.code || "",
    signupLink: r.signupLink || "",
    signupPlanId: r.signupPlanId || null,
    signupPlanName: r.signupPlanName || "",
    status: r.status,
    signedUpAt: r.signedUpAt,
    attributionExpiresAt: r.attributionExpiresAt,
  }));

  return {
    rows,
    items,
    total: res?.total ?? rows.length,
    page: res?.page ?? 1,
    limit: res?.limit ?? rows.length,
  };
}

/**
 * Revoke a referral — the referee no longer credits the referrer.
 * Existing earnings are NOT reversed by this call.
 *
 * Backend: POST /api/referrals/admin/:referralId/revoke
 *
 * Throws on failure.
 */
export async function adminRevokeReferral(id, reason = "") {
  return api.adminRevokeReferral(id, reason);
}

/**
 * Manually trigger the T+1 referral payout sweep (ops/testing).
 *
 * Backend: POST /api/referrals/admin/sweep
 *   → sweepScheduledReferralPayouts() in lib/referrals.js
 *
 * Throws on failure.
 */
export async function adminRunReferralSweep() {
  return api.adminRunReferralSweep();
}

/* ADMIN — ORDERS */
export async function adminListOrders(params = {}) {
  const res = await api.adminListOrders(params);
  return {
    orders: Array.isArray(res.orders) ? res.orders : [],
    total: res.total ?? 0,
    page: res.page ?? 1,
    pages: res.pages ?? 1,
  };
}

export async function adminGetOrder(id) {
  return api.adminGetOrder(id);
}

/* ADMIN — HISTORY */
export async function adminHistory(params = {}) {
  const res = await api.adminHistory(params);
  return {
    entries: Array.isArray(res.entries) ? res.entries : [],
    total: res.total ?? 0,
    page: res.page ?? 1,
    pages: res.pages ?? 1,
  };
}

export async function adminDeleteHistoryEntry(id) {
  return api.adminDeleteHistoryEntry(id);
}

export async function adminClearHistory(before) {
  return api.adminClearHistory(before);
}

/* ----------------------------------------------------------------
   AMBASSADOR
   ---------------------------------------------------------------- */

export async function registerAmbassador(form) {
  const { token, user } = await api.registerAmbassador(form);
  setToken(token);
  currentUserCache = user;
  try {
    localStorage.setItem("sikashop_user_id", user._id || user.id);
    localStorage.setItem("sikashop_user_role", user.role || "ambassador");
  } catch { /* ignore */ }
  return user;
}

/**
 * Summary for the ambassador dashboard.
 *
 * Response:
 *   {
 *     status: "pending" | "approved" | "rejected",
 *     rejectionReason,
 *     appliedAt, approvedAt,
 *     code, link,
 *     totalReferrals, activeReferrals,
 *     earningsTotal, pendingTotal, withdrawnTotal, scheduledTotal,
 *     balanceGHS, minWithdrawGHS,
 *     rates: { orderRatePct: 0, planRatePct: 50 },
 *     attributionWindowDays, payoutDelayHours,
 *   }
 *
 * Throws on failure so the dashboard can show a real error banner.
 */
export async function getAmbassadorSummary() {
  return api.ambassadorSummary();
}

export async function listAmbassadorReferees() {
  const res = await api.ambassadorReferees();
  return Array.isArray(res?.referees) ? res.referees : [];
}

export async function listAmbassadorEarnings(limit = 50) {
  const res = await api.ambassadorEarnings(limit);
  return Array.isArray(res?.earnings) ? res.earnings : [];
}

export async function withdrawAmbassadorEarnings(amountGHS) {
  return api.ambassadorWithdraw(amountGHS);
}
export async function getAmbassadorAnalytics(days = 30) {
  return api.ambassadorAnalytics(days);
}

/* ----------------------------------------------------------------
   AMBASSADOR — payout setup (mirrors seller payout flow)
   ---------------------------------------------------------------- */

export async function setupAmbassadorPayout(payload) {
  if (!payload?.momoNetwork || !payload?.momoNumber || !payload?.momoAccountName) {
    throw new Error(
      "setupAmbassadorPayout: momoNetwork, momoNumber, momoAccountName are required"
    );
  }
  const res = await api.ambassadorSetupPayout(payload);
  if (currentUserCache) {
    currentUserCache = {
      ...currentUserCache,
      momoNetwork: payload.momoNetwork,
      momoNumber: payload.momoNumber,
      momoAccountName: payload.momoAccountName,
      paystackRecipientCode:
        res?.recipientCode || currentUserCache.paystackRecipientCode,
      paystackAccountVerified: !!res?.verifiedName,
      paystackAccountVerifiedAt: res?.verifiedName
        ? new Date().toISOString()
        : null,
    };
  }
  return res;
}

export async function updateAmbassadorPayout(payload) {
  const res = await api.ambassadorUpdatePayout(payload);
  if (res?.user) {
    currentUserCache = res.user;
  } else if (currentUserCache && payload) {
    const identityChanged =
      (payload.momoNetwork &&
        payload.momoNetwork !== currentUserCache.momoNetwork) ||
      (payload.momoNumber &&
        payload.momoNumber !== currentUserCache.momoNumber) ||
      (payload.momoAccountName &&
        payload.momoAccountName !== currentUserCache.momoAccountName);
    if (identityChanged) {
      currentUserCache = {
        ...currentUserCache,
        ...payload,
        paystackRecipientCode: "",
        paystackAccountVerified: false,
        paystackAccountVerifiedAt: null,
      };
    }
  }
  return res;
}

export async function getAmbassadorPayoutBalance() {
  const raw = await api.ambassadorPayoutBalance();
  const balance = Number(raw?.balanceGHS || 0);
  const minimum = Number(raw?.minimumWithdrawGHS || 20);
  const canWithdraw = !!raw?.canWithdraw;
  const blockedReason = raw?.withdrawBlockedReason || "";

  const noticeCopy =
    blockedReason === "not_approved"
      ? "Your ambassador application is still under review. Payouts unlock once approved."
      : blockedReason === "no_recipient"
      ? "Add your MoMo payout details below so we can send your 50% share."
      : blockedReason === "no_balance"
      ? "You don't have any referral balance yet."
      : blockedReason === "below_minimum"
      ? `Your balance is below the GHS ${minimum.toFixed(2)} minimum withdrawal.`
      : "You can withdraw any amount, or all of it. Money lands in your MoMo within 24 hours (T+1).";

  return {
    balanceGHS: balance,
    minimumWithdrawGHS: minimum,
    canWithdraw,
    withdrawBlockedReason: blockedReason,
    recipientSetup: !!raw?.recipientSetup,
    momoNetwork: raw?.momoNetwork || "",
    momoNumber: raw?.momoNumber || "",
    momoAccountName: raw?.momoAccountName || "",
    paystackAccountVerified: !!raw?.paystackAccountVerified,
    noticeCopy,
  };
}

/* Admin — ambassador management */

export async function adminListAmbassadors(params = {}) {
  const res = await api.adminListAmbassadors(params);
  return {
    items: Array.isArray(res?.items) ? res.items : [],
    total: res?.total ?? 0,
    page: res?.page ?? 1,
    limit: res?.limit ?? 0,
  };
}

export async function adminGetAmbassador(id) {
  return api.adminGetAmbassador(id);
}

export async function adminApproveAmbassador(id, payload = {}) {
  return api.adminApproveAmbassador(id, payload);
}

export async function adminRejectAmbassador(id, reason = "") {
  return api.adminRejectAmbassador(id, reason);
}

export async function adminRevertAmbassador(id, note = "") {
  return api.adminRevertAmbassador(id, note);
}

/* ----------------------------------------------------------------
   TESTIMONIALS
   ---------------------------------------------------------------- */

let _publicTestimonialsCache = null;
let _publicTestimonialsAt = 0;
const PUBLIC_TESTIMONIALS_TTL_MS = 60_000;

export function invalidatePublicTestimonialsCache() {
  _publicTestimonialsCache = null;
  _publicTestimonialsAt = 0;
}

export async function listPublicTestimonials(limit = 20) {
  const now = Date.now();
  if (
    _publicTestimonialsCache &&
    now - _publicTestimonialsAt < PUBLIC_TESTIMONIALS_TTL_MS &&
    limit === 20
  ) {
    return _publicTestimonialsCache;
  }
  const res = await api.listPublicTestimonials(limit);
  const rows = Array.isArray(res?.testimonials) ? res.testimonials : [];
  if (limit === 20) {
    _publicTestimonialsCache = rows;
    _publicTestimonialsAt = now;
  }
  return rows;
}

export async function getMyTestimonial() {
  const res = await api.myTestimonial();
  return res?.testimonial || null;
}

export async function submitTestimonial(payload) {
  const res = await api.submitTestimonial(payload);
  invalidatePublicTestimonialsCache();
  return res;
}

export async function updateMyTestimonial(payload) {
  const res = await api.updateMyTestimonial(payload);
  invalidatePublicTestimonialsCache();
  return res;
}

export async function deleteMyTestimonial() {
  const res = await api.deleteMyTestimonial();
  invalidatePublicTestimonialsCache();
  return res;
}

/* Admin — testimonials */

export async function adminListTestimonials(params = {}) {
  const res = await api.adminListTestimonials(params);
  return {
    testimonials: Array.isArray(res?.testimonials) ? res.testimonials : [],
    total: res?.total ?? 0,
    page: res?.page ?? 1,
    limit: res?.limit ?? 50,
    counts: res?.counts || { pending: 0, approved: 0, rejected: 0 },
  };
}

export async function adminPendingTestimonialCount() {
  const res = await api.adminPendingTestimonialCount();
  return Number(res?.count || 0);
}

export async function adminGetTestimonial(id) {
  const res = await api.adminGetTestimonial(id);
  return res?.testimonial || null;
}

export async function adminApproveTestimonial(id, payload = {}) {
  const res = await api.adminApproveTestimonial(id, payload);
  invalidatePublicTestimonialsCache();
  return res;
}

export async function adminRejectTestimonial(id, reason = "") {
  const res = await api.adminRejectTestimonial(id, reason);
  invalidatePublicTestimonialsCache();
  return res;
}

export async function adminResetTestimonial(id) {
  const res = await api.adminResetTestimonial(id);
  invalidatePublicTestimonialsCache();
  return res;
}

export async function adminSetTestimonialFeaturedOrder(id, featuredOrder) {
  const res = await api.adminSetTestimonialFeaturedOrder(id, featuredOrder);
  invalidatePublicTestimonialsCache();
  return res;
}
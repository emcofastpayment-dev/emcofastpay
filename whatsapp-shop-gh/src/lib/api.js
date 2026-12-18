// frontend/src/lib/api.js

/*
  API base URL resolution.

  Priority:
    1. `VITE_API_URL` — set in frontend/.env. Used in production and
       any environment where the frontend is served from a different
       origin than the backend.
    2. Same-origin `/api` — used in dev when the env var is missing.
       Works because vite.config.js proxies `/api` to the backend
       (see server.proxy in frontend/vite.config.js).

  This eliminates the "silently resolves to a relative URL" class
  of bug where a misread env var produces `fetch("/admin/referrals")`,
  which Vite serves as HTML instead of JSON, and the response parses
  as `{}` — looking like an empty result instead of an error.
*/
const ENV_BASE = import.meta.env.VITE_API_URL;

const BASE =
  (typeof ENV_BASE === "string" && ENV_BASE.trim().length > 0
    ? ENV_BASE.trim()
    : "/api"
  ).replace(/\/+$/, ""); // strip trailing slash

const TOKEN_KEY = "sikashop_token";

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

/**
 * Low-level fetch wrapper.
 *
 * Hardening vs. the previous version:
 *
 *  - Always sets `cache: "no-store"` on GET, so the browser never
 *    returns a `304 Not Modified` with an empty body. A 304 used to
 *    silently turn every list endpoint into `[]` or `{}` because
 *    `res.json()` on an empty body throws and is caught as `{}`.
 *
 *  - Adds `Cache-Control: no-cache` and `Pragma: no-cache` headers
 *    for compatibility with proxies that ignore the fetch option.
 *
 *  - If the backend returns 2xx but the body isn't JSON, throws a
 *    clear error instead of silently returning `{}`. That's how the
 *    "wait, why is my list empty?" bug was hiding.
 */
async function request(path, { method = "GET", body, auth = true } = {}) {
  const headers = {};
  const isForm = body instanceof FormData;
  if (!isForm) headers["Content-Type"] = "application/json";

  if (method === "GET") {
    headers["Cache-Control"] = "no-cache";
    headers["Pragma"] = "no-cache";
  }

  if (auth) {
    const t = getToken();
    if (t) headers.Authorization = `Bearer ${t}`;
  }

  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: isForm ? body : body ? JSON.stringify(body) : undefined,
      // Belt-and-braces: force the browser to bypass its HTTP cache.
      // Combined with the Cache-Control header above, this guarantees
      // a fresh 200 from the server, never a 304.
      cache: method === "GET" ? "no-store" : "default",
    });
  } catch (err) {
    const netErr = new Error(
      `Network error — could not reach API at ${BASE}. ${
        err?.message || ""
      }`.trim()
    );
    netErr.status = 0;
    throw netErr;
  }

  /*
    Read the body ONCE as text, then try to parse as JSON. This way:
      - A 200 with valid JSON → returns the parsed object (normal).
      - A 200 with HTML (misrouted request hitting the Vite dev
        server or a fallback route) → throws a clear error instead
        of silently returning `{}`.
      - A 204 / empty body → returns `{}` (not a silent success
        with garbage data).
  */
  const rawText = await res.text();
  let data = {};
  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch {
      if (res.ok) {
        const looksLikeHtml = /^\s*</.test(rawText);
        const err = new Error(
          looksLikeHtml
            ? `API returned HTML for ${path} — the request is likely ` +
              `hitting the frontend dev server instead of the backend. ` +
              `Check VITE_API_URL and vite.config.js proxy.`
            : `API returned non-JSON for ${path}: ${rawText.slice(0, 120)}`
        );
        err.status = res.status;
        err.path = path;
        err.body = rawText;
        throw err;
      }
      // Non-2xx with non-JSON body — fall through to the standard
      // error block below; it will use `data = {}` and build the
      // message from status code.
      data = {};
    }
  }

  if (!res.ok) {
    const message =
      data.message || data.error || `Request failed: ${res.status}`;
    const isBlockedMsg = /blocked/i.test(message);

    if (res.status === 401) {
      setToken(null);
      try {
        window.dispatchEvent(
          new CustomEvent("sikashop:unauthorized", { detail: { path } })
        );
      } catch { /* ignore */ }
    } else if (res.status === 403 && (data.isBlocked || isBlockedMsg)) {
      setToken(null);
      try {
        sessionStorage.setItem(
          "blockedNotice",
          message || "Your account has been blocked."
        );
      } catch { /* ignore */ }
      try {
        window.dispatchEvent(
          new CustomEvent("sikashop:blocked", { detail: { message, path } })
        );
      } catch { /* ignore */ }
    }

    const err = new Error(message);
    err.status = res.status;
    err.path = path;
    err.body = data;
    // Surfaced from backend error payloads so the UI can branch
    // without re-parsing err.body. Backends send:
    //   seller payout:   reason = split_mode | not_approved |
    //                    no_recipient | platform_balance_low |
    //                    transfer_approval_required | no_balance |
    //                    below_minimum | amount_exceeds_balance |
    //                    error
    //   referral payout: reason = no_balance | below_minimum |
    //                    no_recipient | platform_balance_low |
    //                    transfer_approval_required | error
    //   order verify:    paystackStatus = success | pending |
    //                    ongoing | abandoned | failed | reversed |
    //                    error | amount_mismatch
    err.reason = data.reason || "";
    err.paystackStatus = data.paystackStatus || "";
    err.retryable = !!data.retryable;
    err.isBlocked = !!data.isBlocked || isBlockedMsg;
    err.pending = !!data.pending;
    err.rejected = !!data.rejected;
    err.hidden = !!data.hidden;
    err.deprecated = !!data.deprecated; // 410 from removed routes
    err.inFlightSplitOrders = data.inFlightSplitOrders ?? null;
    err.canForce = !!data.canForce;
    err.canForceApprove = !!data.canForceApprove;
    throw err;
  }

  return data;
}

function stripStoreForbiddenFields(payload) {
  if (!payload || typeof payload !== "object") return payload;
  const out = { ...payload };
  delete out._id;
  delete out.id;
  delete out.sellerId;
  delete out.slug;
  delete out.createdAt;
  delete out.updatedAt;
  delete out.status;
  delete out.isPublic; // visibility must go through /visibility route
  delete out.approvalRequestedAt;
  delete out.approvedAt;
  delete out.approvedBy;
  delete out.rejectedAt;
  delete out.rejectedBy;
  delete out.rejectionReason;
  return out;
}

function assertSlug(slug, ctx) {
  if (!slug || typeof slug !== "string" || !slug.trim()) {
    throw new Error(
      `${ctx}: missing store slug (received ${JSON.stringify(slug)})`
    );
  }
  return encodeURIComponent(slug.trim());
}

function qs(params = {}) {
  return new URLSearchParams(
    Object.entries(params).filter(
      ([, v]) => v !== undefined && v !== null && v !== ""
    )
  ).toString();
}

export const api = {
  /* ----------------------------------------------------------------
     GENERIC SHORTHANDS

     Used by chatStore.js and any future helper that wants to hit an
     arbitrary path. The named endpoints below still use `request()`
     directly — these exist so small features can call /api/<anything>
     without adding a dedicated method every time.
     ---------------------------------------------------------------- */
  post: (path, body, opts = {}) =>
    request(path, { method: "POST", body, ...opts }),
  put: (path, body, opts = {}) =>
    request(path, { method: "PUT", body, ...opts }),
  patch: (path, body, opts = {}) =>
    request(path, { method: "PATCH", body, ...opts }),
  del: (path, opts = {}) =>
    request(path, { method: "DELETE", ...opts }),
  get: (path, opts = {}) =>
    request(path, { method: "GET", ...opts }),

  /* AUTH */
  register: (payload) =>
    request("/auth/register", { method: "POST", body: payload, auth: false }),
  login: (email, password) =>
    request("/auth/login", {
      method: "POST",
      body: { email, password },
      auth: false,
    }),
  me: () => request("/auth/me"),
  updateMe: (payload) => request("/auth/me", { method: "PUT", body: payload }),
  setAutoRenew: (autoRenew) =>
    request("/auth/auto-renew", { method: "PATCH", body: { autoRenew } }),
  changePassword: (currentPassword, newPassword) =>
    request("/auth/change-password", {
      method: "PUT",
      body: { currentPassword, newPassword },
    }),
  requestPasswordReset: (email) =>
    request("/auth/forgot-password", {
      method: "POST",
      body: { email },
      auth: false,
    }),
  resetPassword: (token, newPassword) =>
    request("/auth/reset-password", {
      method: "POST",
      body: { token, newPassword },
      auth: false,
    }),
  deleteAccount: () => request("/auth/me", { method: "DELETE" }),

  /* STORES */
  listPublicStores: (params = {}) => {
    const q = qs(params);
    return request(`/stores/public${q ? `?${q}` : ""}`, { auth: false });
  },
  listStores: () => request("/stores/mine"),
  getStore: (slug) =>
    request(`/stores/public/${assertSlug(slug, "getStore")}`, { auth: false }),
  getStoreForAdminPreview: (slug) =>
    request(
      `/stores/public/${assertSlug(slug, "getStoreForAdminPreview")}?preview=1`,
      { auth: true }
    ),
  getMyStore: (slug) =>
    request(`/stores/mine/${assertSlug(slug, "getMyStore")}`),
  createStore: (payload) =>
    request("/stores", {
      method: "POST",
      body: stripStoreForbiddenFields(payload),
    }),
  updateStore: (slug, payload) =>
    request(`/stores/${assertSlug(slug, "updateStore")}`, {
      method: "PATCH",
      body: stripStoreForbiddenFields(payload),
    }),
  setStoreVisibility: (slug, isPublic) =>
    request(`/stores/${assertSlug(slug, "setStoreVisibility")}/visibility`, {
      method: "PATCH",
      body: { isPublic: !!isPublic },
    }),
  resubmitStore: (slug) =>
    request(`/stores/${assertSlug(slug, "resubmitStore")}/resubmit`, {
      method: "POST",
    }),
  deleteStore: (slug) =>
    request(`/stores/${assertSlug(slug, "deleteStore")}`, { method: "DELETE" }),

  /* MARKETPLACE (public, read-only) */
  listMarketplaceProducts: (params = {}) => {
    const q = qs(params);
    return request(`/stores/marketplace/products${q ? `?${q}` : ""}`, {
      auth: false,
    });
  },
  marketplaceSummary: () =>
    request("/stores/marketplace/summary", { auth: false }),

  /* UPLOADS */
  uploadImage: (file, kind = "misc") => {
    if (!file) {
      const err = new Error("uploadImage: no file provided");
      err.status = 0;
      return Promise.reject(err);
    }
    const fd = new FormData();
    fd.append("kind", kind);
    fd.append("file", file);
    return request("/uploads/image", { method: "POST", body: fd });
  },

  /* ----------------------------------------------------------------
     LIVE CHAT — HTTP endpoints only.

     Real-time send + reactions go through Socket.IO (see
     lib/socket.js and the chat:* events in backend/socket.js). These
     three HTTP endpoints handle the non-realtime bits:
       - starting / resuming a conversation
       - uploading a file to attach to a message
       - the admin list + message history
     ---------------------------------------------------------------- */

  // Visitor starts or resumes a conversation.
  // Body: { visitorId, name, email, phone }
  // Returns { conversation, messages }.
  startChatConversation: (payload) =>
    request("/chat/conversations", {
      method: "POST",
      body: payload,
      auth: false,
    }),

  // Visitor uploads a file (image, video, audio, PDF, doc, txt).
  // multipart/form-data — field name "file".
  // Returns { url, name, type, size }.
  uploadChatFile: (file) => {
    if (!file) {
      const err = new Error("uploadChatFile: no file provided");
      err.status = 0;
      return Promise.reject(err);
    }
    const fd = new FormData();
    fd.append("file", file);
    return request("/chat/upload", { method: "POST", body: fd, auth: false });
  },

  // Admin — list open conversations (newest activity first).
  adminChatConversations: (limit = 50) =>
    request(`/chat/admin/conversations?limit=${limit}`),

  // Admin — full message history for one conversation.
  adminChatMessages: (conversationId) =>
    request(`/chat/admin/conversations/${conversationId}/messages`),

  /* ----------------------------------------------------------------
     ORDERS
     ---------------------------------------------------------------- */

  initializeOrder: (payload) =>
    request("/orders/initialize", {
      method: "POST",
      body: payload,
      auth: false,
    }),

  verifyOrder: (reference) =>
    request(`/orders/verify/${encodeURIComponent(reference)}`, {
      auth: false,
    }),

  getOrderByReference: (reference) =>
    request(`/orders/by-reference/${encodeURIComponent(reference)}`, {
      auth: false,
    }),

  listOrders: () => request("/orders"),

  updateOrderStatus: (id, status, note = "") =>
    request(`/orders/${id}/status`, { method: "PUT", body: { status, note } }),

  buyerConfirmOrder: (id, email) =>
    request(`/orders/${id}/buyer-confirm`, {
      method: "POST",
      body: { email },
      auth: false,
    }),

  sellerConfirmOrder: (id) =>
    request(`/orders/${id}/seller-confirm`, { method: "POST" }),

  adminForceSettleOrder: (id, note = "") =>
    request(`/orders/${id}/force-settle`, {
      method: "POST",
      body: { note },
    }),

  retryOrderPayment: (id, email) =>
    request(`/orders/${id}/retry`, {
      method: "POST",
      body: { email },
      auth: false,
    }),

  /* ----------------------------------------------------------------
     SELLER — payouts
     ---------------------------------------------------------------- */

  // Called once when a seller adds or changes their MoMo details.
  setupPayout: (payload) =>
    request("/seller/payout-setup", { method: "POST", body: payload }),

  // Updates the three MoMo text fields only.
  updatePayoutSettings: (payload) =>
    request("/seller/payout-settings", { method: "PUT", body: payload }),

  /**
   * Balance + mode for the seller Payouts page.
   *
   * Response:
   *   {
   *     payoutMode: "split" | "escrow_transfer",
   *     pendingPayoutGHS: number,       // legacy escrow bucket
   *     minimumTransferGHS: number,     // 1
   *     canWithdraw: boolean,
   *     withdrawBlockedReason: "" | "split_mode" | "no_balance" |
   *       "below_minimum" | "no_momo" | "pending_review" |
   *       "not_approved" | "no_recipient" | "platform_balance_low"
   *       | "error",
   *     platformHealthy: boolean,       // false → show "paused" banner
   *     recipientSetup: boolean,
   *
   *     // In-flight transfers — Paystack accepted, not yet confirmed
   *     pendingWithdrawals: [{
   *       amountGHS, requestedAt, transferCode, reference,
   *       initiatedBy: "seller" | "admin"
   *     }],
   *
   *     breakdown: [{ network, accountNumber, accountName,
   *                   amountGHS, orderRefs, lastAccruedAt }],
   *
   *     // Confirmed payouts — set by webhook only
   *     lastSettledPayoutAt,
   *     lastSettledPayoutAmountGHS,
   *     lastSettledPayoutReference,
   *
   *     // All history — status: "pending" | "success" | "failed"
   *     withdrawalHistory: [{
   *       amountGHS, requestedAt, completedAt, status,
   *       reference, transferCode, error,
   *       initiatedBy: "seller" | "admin"
   *     }],
   *   }
   */
  sellerPayoutBalance: () => request("/seller/payout/balance"),

  /**
   * Request a withdrawal (escrow sellers only).
   * Split-mode sellers get 403 with err.reason === "split_mode".
   * Amount omitted → withdraws the full bucket.
   *
   * Success is 202 Accepted, not 200 — Paystack has accepted the
   * transfer but hasn't confirmed it. Response:
   *   {
   *     ok: true,
   *     pending: true,
   *     message,
   *     amountGHS,
   *     transferCode,      // Paystack's TRF_...
   *     reference,         // our custom payout_...
   *     affectedOrders: number,
   *   }
   *
   * The transfer.success/failed webhook flips the state to
   * success/failed within seconds. Until then, show as "Processing".
   */
  sellerPayoutWithdraw: (amountGHS) => {
    const body = {};
    if (Number.isFinite(Number(amountGHS)) && Number(amountGHS) > 0) {
      body.amountGHS = Number(amountGHS);
    }
    return request("/seller/payout/withdraw", { method: "POST", body });
  },

  /**
   * Paystack settlement history for split-mode sellers.
   * Returns { settlements: [] } for escrow sellers (fallback: withdrawalHistory).
   *
   * Each settlement:
   *   { kind: "settlement" | "transfer",
   *     reference, amountGHS, status, at, destination }
   */
  sellerPayoutSettlements: () => request("/seller/payout/settlements"),

  /* ----------------------------------------------------------------
     SELLER — referrals

     Transparency contract — every response now carries enough info
     for the seller to see exactly which link each referee used and
     which plan they subscribed to. Payouts are T+1: a withdraw
     request schedules the transfer, and the hourly sweep releases
     it within ~24h.
     ---------------------------------------------------------------- */

  /**
   * Full referral summary for the seller dashboard.
   *
   * Response:
   *   {
   *     code, link,                    // link = full ?ref= URL
   *     totalReferrals, activeReferrals,
   *     earningsTotal, pendingTotal,
   *     withdrawnTotal, scheduledTotal,
   *     balanceGHS, minWithdrawGHS,
   *     rates: { orderRatePct, planRatePct },
   *     attributionWindowDays,
   *     payoutDelayHours,              // 24
   *   }
   */
  referralSummary: () => request("/referrals/summary"),

  /**
   * List of people who signed up via this user's code.
   *
   * Each row:
   *   {
   *     referralId, refereeId, refereeName, refereeEmail,
   *     refereeRole: "seller" | "admin",
   *
   *     // TRANSPARENCY: which link they used
   *     signupLink,       // "https://emco.app/register?ref=SIKA..."
   *     signupCode,       // "SIKA4B7X2K1P"
   *
   *     // TRANSPARENCY: which plan they bought
   *     signupPlanId,     // "free" | "daily" | "weekly" |
   *                       // "monthly" | "yearly" | null
   *     signupPlanName,   // "Monthly Pro", "Yearly Pro", ...
   *
   *     signedUpAt, status: "active" | "revoked",
   *     attributionExpiresAt,
   *     totalEarnedGHS, earningCount,
   *   }
   */
  referralReferees: () => request("/referrals/referees"),

  /**
   * Paginated earnings history for this referrer.
   *
   * Each row:
   *   {
   *     _id, sourceType: "order" | "plan" | "manual",
   *     sourceReference, sourceAmountGHS, commissionGHS, ratePct,
   *     amountGHS,
   *     status: "pending" | "scheduled" | "withdrawn" | "reversed",
   *
   *     // T+1 fields
   *     withdrawRequestedAt,   // when the seller pressed Withdraw
   *     scheduledForAt,        // when the sweep may pay
   *     transferCode,          // Paystack's TRF_... once paid
   *     withdrawnAt,           // when it landed
   *     withdrawalCode,        // matches transferCode on success
   *
   *     reversedReason, createdAt,
   *     refereeName, refereeEmail,
   *   }
   */
  referralEarnings: (limit = 50) =>
    request(`/referrals/earnings?limit=${limit}`),

  /**
   * Request a referral withdrawal.
   *
   * T+1 flow: this schedules the payout for the next hourly sweep.
   * The 24h window matches Paystack's settlement cadence, so the
   * platform never advances cash before it has the money.
   *
   * Body: { amountGHS? } — omitted → whole referral balance.
   * Minimum: GHS 20 (REFERRAL_MIN_WITHDRAW_GHS).
   *
   * Response (202 Accepted):
   *   {
   *     success: true,
   *     pending: true,
   *     amountGHS,
   *     scheduledForAt,
   *     message,   // "GHS X scheduled. It will reach your MoMo
   *                //  within 24 hours (T+1)."
   *   }
   *
   * Errors (err.reason):
   *   "no_balance" | "below_minimum" | "no_recipient" |
   *   "platform_balance_low" | "transfer_approval_required" | "error"
   */
  referralWithdraw: (amountGHS) => {
    const body = {};
    if (Number.isFinite(Number(amountGHS)) && Number(amountGHS) > 0) {
      body.amountGHS = Number(amountGHS);
    }
    return request("/referrals/withdraw", { method: "POST", body });
  },

  /* ----------------------------------------------------------------
     PAYMENTS — plans
     ---------------------------------------------------------------- */

  initializePlanPayment: (planId) =>
    request("/payments/initialize-plan", {
      method: "POST",
      body: { planId },
    }),
  verifyPlanPayment: (reference) =>
    request(`/payments/verify/${encodeURIComponent(reference)}`),
  activateFreePlan: () => request("/payments/activate-free", { method: "POST" }),

  listPayments: () => request("/payments"),

  // NOTE: /payments/record does not exist in the current backend
  // (payments.js). Kept here for compatibility with any older call
  // sites — it will 404. Use initializePlanPayment + verifyPlanPayment
  // instead. It will be removed in the next major release.
  recordPayment: (payload) =>
    request("/payments/record", { method: "POST", body: payload }),

  /* ADMIN */
  adminListUsers: (params = {}) => {
    const q = qs(params);
    return request(`/admin/users${q ? `?${q}` : ""}`);
  },
  adminGetUser: (id) => request(`/admin/users/${id}`),
  adminUpdateRole: (id, role) =>
    request(`/admin/users/${id}/role`, { method: "PATCH", body: { role } }),
  adminBlockUser: (id, reason) =>
    request(`/admin/users/${id}/block`, { method: "PATCH", body: { reason } }),
  adminUnblockUser: (id) =>
    request(`/admin/users/${id}/unblock`, { method: "PATCH" }),
  adminDeleteUser: (id) => request(`/admin/users/${id}`, { method: "DELETE" }),
  adminSetPlan: (id, payload) =>
    request(`/admin/users/${id}/plan`, { method: "PATCH", body: payload }),
  adminStats: () => request("/admin/stats"),
  adminPlans: () => request("/admin/plans"),
  adminRevenueSeries: (days = 30) =>
    request(`/admin/revenue/series?days=${days}`),

  // Per-seller commission aggregation (server-side). Response:
  //   { sellers: [{ _id, orders, commission, splitCommission,
  //                 escrowCommission, last, storeName }] }
  adminCommissions: () => request("/admin/commissions"),

  /* ADMIN — STORE APPROVAL */
  adminListStores: (params = {}) => {
    const q = qs(params);
    return request(`/admin/stores${q ? `?${q}` : ""}`);
  },
  adminApproveStore: (id) =>
    request(`/admin/stores/${id}/approve`, { method: "PATCH" }),
  adminRejectStore: (id, reason) =>
    request(`/admin/stores/${id}/reject`, {
      method: "PATCH",
      body: { reason },
    }),
  adminPendingStoreCount: () => request("/admin/stores/pending-count"),

  /* ADMIN — PAYOUTS */

  // Each seller in the response includes payoutMode
  // ("split" | "escrow_transfer") so the admin can render the right
  // controls. Filter by status = "all" | "approved" | "pending".
  adminListPayoutSellers: (params = {}) => {
    const q = qs(params);
    return request(`/admin/payouts/sellers${q ? `?${q}` : ""}`);
  },

  // payload: { note?, forceApprove? }
  // forceApprove lets an admin approve even if Paystack hasn't
  // verified the subaccount yet. Returns 409 with
  // { canForceApprove: true } if not verified.
  adminApprovePayoutSeller: (id, payload = {}) =>
    request(`/admin/payouts/sellers/${id}/approve`, {
      method: "POST",
      body: payload,
    }),

  adminRevokePayoutSeller: (id, reason = "") =>
    request(`/admin/payouts/sellers/${id}/revoke`, {
      method: "POST",
      body: { reason },
    }),

  // Backend refuses with 409 if the seller has split orders still
  // settling. Pass `force: true` to override.
  // Third arg kept optional so existing call sites still work.
  adminDeletePayoutSeller: (id, reason = "", force = false) =>
    request(`/admin/payouts/sellers/${id}/delete`, {
      method: "POST",
      body: { reason, force: !!force },
    }),

  /**
   * Admin-initiated payout for a seller.
   * payload: { amountGHS?, note? }
   * Refuses 403 { reason: "split_mode" } for split sellers.
   *
   * Success is 202 Accepted, not 200 — Paystack has accepted the
   * transfer but hasn't confirmed it. Response:
   *   {
   *     ok: true,
   *     pending: true,
   *     message,
   *     amountGHS,
   *     transferCode,
   *     reference,
   *     affectedOrders,
   *   }
   */
  adminWithdrawForSeller: (id, payload = {}) =>
    request(`/admin/payouts/sellers/${id}/withdraw`, {
      method: "POST",
      body: payload,
    }),

  // Returns { currency, balancePesewas, availablePesewas,
  //          balanceGHS, availableGHS }
  adminPayoutBalance: () => request("/admin/payouts/balance"),

  // Alias — same data, clearer name for balance-widget code.
  adminPaystackBalance: () => request("/admin/payouts/balance"),

  /**
   * Queue of payout problems:
   *   {
   *     failed: [{ orderId, paymentRef, sellerId, amountGHS,
   *                reason, since, paymentModel, transferCode }],
   *     heldTooLong: [...same shape],
   *     staleAccrued: [...same shape],
   *     stuckReleasing: [...same shape],
   *     pendingTooLong: [{ sellerId, sellerEmail, sellerName,
   *                        amountGHS, requestedAt, transferCode,
   *                        reference, initiatedBy }],
   *   }
   */
  adminPayoutMismatches: () => request("/admin/payouts/mismatches"),

  /**
   * All in-flight transfers across all sellers.
   * Response:
   *   {
   *     transfers: [{ sellerId, sellerEmail, sellerName,
   *                   amountGHS, requestedAt, transferCode,
   *                   reference, initiatedBy }],
   *     total: number,
   *   }
   */
  adminPayoutPendingTransfers: () =>
    request("/admin/payouts/pending-transfers"),

  /**
   * Trigger the order sweep on demand (after topping up the
   * platform Paystack balance, for example).
   * Returns { autoConfirmed, reconciled, flushedSellers }.
   */
  adminPayoutSweepNow: () =>
    request("/admin/payouts/sweep-now", { method: "POST" }),

  /**
   * Force-reset a stuck payout on a single order.
   *
   * payload: {
   *   note?: string,
   *   targetStatus?: "accrued" | "failed",   // default "accrued"
   * }
   *
   *   "accrued" → restores money to the seller's bucket and
   *               re-queues it for the next sweep
   *   "failed"  → writes off (do not retry)
   *
   * Refuses 409 with { canForce: true } for split orders currently
   * being settled — those need Paystack support, not a reset.
   */
  adminForceResetPayout: (orderId, payload = {}) =>
    request(`/admin/orders/${orderId}/force-reset-payout`, {
      method: "POST",
      body: payload,
    }),

  /* ADMIN — REFERRALS */

  /**
   * Raw Referral rows across all referrers.
   *
   * Backend route: GET /api/admin/referrals
   *   → delegates to adminListReferrals() in lib/referrals.js
   *
   * Query: { q?, status?, referrerId?, page?, limit? }
   *   q           matches referrer/referee name/email and the code
   *   status      "active" | "revoked" | "" (all)
   *   referrerId  filter to one referrer
   *   page        1-based
   *   limit       max 200
   *
   * Backend response:
   *   {
   *     total, page, limit,
   *     items: [{
   *       referralId, code, signupLink, status,
   *       signedUpAt, attributionExpiresAt,
   *       signupPlanId, signupPlanName,
   *       referrer: { _id, name, email, role, referralCode, plan },
   *       referee:  { _id, name, email, role, plan, createdAt },
   *     }]
   *   }
   *
   * For backwards compatibility with the old admin page (which
   * expected a flat array with referrerName / refereeName), this
   * helper flattens each item so existing components keep working.
   * New code should read data.items directly.
   */
  adminListReferralRows: async (params = {}) => {
    const q = qs(params);
    const res = await request(`/admin/referrals${q ? `?${q}` : ""}`);
    const items = Array.isArray(res.items) ? res.items : [];

    // Flattened array — matches the old shape so existing pages
    // don't need to change in the same release.
    const flattened = items.map((r) => ({
      referralId: r.referralId,
      referrerName: r.referrer?.name || "—",
      referrerEmail: r.referrer?.email || "—",
      referrerId: r.referrer?._id || null,
      refereeName: r.referee?.name || "—",
      refereeEmail: r.referee?.email || "—",
      refereeId: r.referee?._id || null,
      code: r.code || "",
      signupLink: r.signupLink || "",
      signupPlanId: r.signupPlanId || null,
      signupPlanName: r.signupPlanName || "",
      status: r.status,
      signedUpAt: r.signedUpAt,
      attributionExpiresAt: r.attributionExpiresAt,
    }));

    // Return BOTH shapes so callers can use whichever they want.
    return {
      total: res.total ?? flattened.length,
      page: res.page ?? 1,
      limit: res.limit ?? flattened.length,
      items: res.items || [],
      rows: flattened,
    };
  },

  /**
   * Full detail for one Referral row.
   *
   * Backend route: GET /api/admin/referrals/:referralId
   *   → delegates to adminGetReferralFull() in lib/referrals.js
   *
   * The response is exactly what adminGetReferralFull returns:
   *   {
   *     referralId, status, signedUpAt, attributionExpiresAt,
   *     signupLink, signupCode, referrerCodeSnapshot,
   *     signupPlanId, signupPlanName,
   *     referrer: { _id, name, email, role, referralCode, plan },
   *     referee:  { _id, name, email, role, plan, createdAt },
   *     earnings: [...], totals: { earnedGHS, reversedGHS, count },
   *   }
   */
  adminGetReferral: (id) => request(`/admin/referrals/${id}`),

  /**
   * Earnings attached to ONE referral row.
   *
   * Backend route: GET /api/admin/referrals/:referralId/earnings
   */
  adminGetReferralEarningsByReferral: (referralId, params = {}) => {
    const q = qs(params);
    return request(
      `/admin/referrals/${referralId}/earnings${q ? `?${q}` : ""}`
    );
  },

  /**
   * All earnings earned BY one referrer (user id).
   *
   * Backend route: GET /api/admin/referrals/referrer/:userId/earnings
   *
   * Use this when the admin UI is showing "all earnings for this
   * seller" (aggregate view). Use adminGetReferralEarningsByReferral
   * above when the UI is showing one specific referral's earnings.
   */
  adminGetReferralEarnings: (userId, params = {}) => {
    const q = qs(params);
    return request(
      `/admin/referrals/referrer/${userId}/earnings${q ? `?${q}` : ""}`
    );
  },

  /**
   * Revoke a referral row.
   *
   * Backend route: POST /api/admin/referrals/:referralId/revoke
   * Body: { reason }
   */
  adminRevokeReferral: (id, reason = "") =>
    request(`/admin/referrals/${id}/revoke`, {
      method: "POST",
      body: { reason },
    }),

  /**
   * Manually trigger the T+1 referral payout sweep.
   *
   * Backend route: POST /api/admin/payouts/sweep-now
   *   → runOrderSweep() in orders.js
   *     → sweepScheduledReferralPayouts() in lib/referrals.js
   *
   * Same endpoint as adminPayoutSweepNow() — kept here under a
   * referral-specific name for readability.
   */
  adminRunReferralSweep: () =>
    request("/admin/payouts/sweep-now", { method: "POST" }),

  /**
   * Referrer-aggregate view (one row per referrer with totals).
   *
   * There is no dedicated backend route for this anymore — the
   * canonical admin list is the referral-row list above. To build
   * the aggregate view, the frontend should call
   * adminListReferralRows and group by referrerId, OR use the
   * /api/admin/users endpoint (which already returns each user's
   * referralCode + balanceGHS).
   *
   * For backwards compatibility, this helper derives the aggregate
   * from adminListReferralRows so old pages keep working. New pages
   * should call adminListReferralRows directly and group client-side,
   * or use a dedicated endpoint if you add one later.
   */
  adminListReferrals: async (params = {}) => {
    const q = qs(params);
    const res = await request(`/admin/referrals${q ? `?${q}` : ""}`);

    // Backend now returns BOTH `items` (raw referral rows) and
    // `referrers` (pre-aggregated per-referrer rows with earnings
    // totals + balance). Prefer the server aggregate; fall back to
    // client-side grouping for older backends.
    if (Array.isArray(res?.referrers)) {
      return {
        referrers: res.referrers,
        total: res.total ?? res.referrers.length,
        items: Array.isArray(res.items) ? res.items : [],
        page: res.page ?? 1,
        limit: res.limit ?? res.referrers.length,
      };
    }

    // Fallback: group items client-side (older backend without
    // pre-aggregation — earnings totals will be 0).
    const items = Array.isArray(res?.items) ? res.items : [];
    const byReferrer = new Map();
    for (const r of items) {
      const id = String(r.referrer?._id || "");
      if (!id) continue;
      if (!byReferrer.has(id)) {
        byReferrer.set(id, {
          _id: r.referrer._id,
          referrerName: r.referrer.name || "—",
          referrerEmail: r.referrer.email || "—",
          code: r.referrer.referralCode || "",
          totalReferrals: 0,
          activeReferrals: 0,
          revokedReferrals: 0,
          earningsTotal: 0,
          scheduledTotal: 0,
          withdrawnTotal: 0,
          reversedTotal: 0,
          pendingTotal: 0,
          balanceGHS: 0,
        });
      }
      const row = byReferrer.get(id);
      row.totalReferrals += 1;
      if (r.status === "active") row.activeReferrals += 1;
      if (r.status === "revoked") row.revokedReferrals += 1;
    }
    return {
      referrers: [...byReferrer.values()],
      total: byReferrer.size,
      items,
      page: res.page ?? 1,
      limit: res.limit ?? items.length,
    };
  },

  /* ----------------------------------------------------------------
     TESTIMONIALS
     ---------------------------------------------------------------- */

  // Public — approved testimonials for the homepage
  listPublicTestimonials: (limit = 20) =>
    request(`/testimonials/public?limit=${limit}`, { auth: false }),

  // Author's own testimonial (any status)
  myTestimonial: () => request("/testimonials/mine"),

  // Create a new testimonial (pending until admin approves)
  submitTestimonial: (payload) =>
    request("/testimonials", { method: "POST", body: payload }),

  // Edit the author's testimonial — resets to pending when the text changes
  updateMyTestimonial: (payload) =>
    request("/testimonials/mine", { method: "PUT", body: payload }),

  // Withdraw the author's testimonial
  deleteMyTestimonial: () =>
    request("/testimonials/mine", { method: "DELETE" }),

  // Admin — list + counts
  adminListTestimonials: (params = {}) => {
    const q = qs(params);
    return request(`/testimonials/admin/list${q ? `?${q}` : ""}`);
  },
  adminPendingTestimonialCount: () =>
    request("/testimonials/admin/pending-count"),
  adminGetTestimonial: (id) =>
    request(`/testimonials/admin/${id}`),
  adminApproveTestimonial: (id, payload = {}) =>
    request(`/testimonials/admin/${id}/approve`, {
      method: "POST",
      body: payload,
    }),
  adminRejectTestimonial: (id, reason = "") =>
    request(`/testimonials/admin/${id}/reject`, {
      method: "POST",
      body: { reason },
    }),
  adminResetTestimonial: (id) =>
    request(`/testimonials/admin/${id}/reset`, { method: "POST" }),
  adminSetTestimonialFeaturedOrder: (id, featuredOrder) =>
    request(`/testimonials/admin/${id}/featured-order`, {
      method: "PATCH",
      body: { featuredOrder },
    }),

  /* ----------------------------------------------------------------
     AMBASSADOR
     ---------------------------------------------------------------- */

  // Public — no auth needed
  registerAmbassador: (payload) =>
    request("/ambassador/register", {
      method: "POST",
      body: payload,
      auth: false,
    }),

  // Authenticated ambassador self-service
  ambassadorSummary: () => request("/ambassador/me/summary"),
  ambassadorReferees: (limit = 50) =>
    request(`/ambassador/me/referees?limit=${limit}`),
  ambassadorEarnings: (limit = 50) =>
    request(`/ambassador/me/earnings?limit=${limit}`),
  ambassadorWithdraw: (amountGHS) => {
    const body = {};
    if (Number.isFinite(Number(amountGHS)) && Number(amountGHS) > 0) {
      body.amountGHS = Number(amountGHS);
    }
    return request("/ambassador/me/withdraw", { method: "POST", body });
  },

  // Ambassador payout setup — same flow as the seller payout setup,
  // but recipients are individuals (not subaccounts). The T+1 sweep
  // pays ambassadors via `initiateTransfer` just like escrow sellers.
  ambassadorSetupPayout: (payload) =>
    request("/ambassador/me/payout-setup", {
      method: "POST",
      body: payload,
    }),
  ambassadorUpdatePayout: (payload) =>
    request("/ambassador/me/payout-settings", {
      method: "PUT",
      body: payload,
    }),
  ambassadorPayoutBalance: () =>
    request("/ambassador/me/payout/balance"),
  ambassadorAnalytics: (days = 30) =>
    request(`/ambassador/me/analytics?days=${days}`),

  // Admin ambassador management
  adminListAmbassadors: (params = {}) => {
    const q = qs(params);
    return request(`/ambassador/admin/list${q ? `?${q}` : ""}`);
  },
  adminGetAmbassador: (id) => request(`/ambassador/admin/${id}`),
  adminApproveAmbassador: (id, payload = {}) =>
    request(`/ambassador/admin/${id}/approve`, { method: "POST", body: payload }),
  adminRejectAmbassador: (id, reason = "") =>
    request(`/ambassador/admin/${id}/reject`, {
      method: "POST",
      body: { reason },
    }),
  adminRevertAmbassador: (id, note = "") =>
    request(`/ambassador/admin/${id}/revert`, {
      method: "POST",
      body: { note },
    }),

  /* ADMIN — ORDERS */
  adminListOrders: (params = {}) => {
    const q = qs(params);
    return request(`/admin/orders${q ? `?${q}` : ""}`);
  },
  adminGetOrder: (id) => request(`/admin/orders/${id}`),

  /* ADMIN HISTORY */
  adminHistory: (params = {}) => {
    const q = qs(params);
    return request(`/admin/history${q ? `?${q}` : ""}`);
  },
  adminDeleteHistoryEntry: (id) =>
    request(`/admin/history/${id}`, { method: "DELETE" }),
  adminClearHistory: (before) => {
    const q = before ? `?before=${encodeURIComponent(before)}` : "";
    return request(`/admin/history${q}`, { method: "DELETE" });
  },
};

function wrapDebug(name, fn) {
  return async (...args) => {
    console.groupCollapsed(`[__debugApi] ${name}`, args);
    try {
      const out = await fn(...args);
      console.log("OK:", out);
      console.groupEnd();
      return out;
    } catch (err) {
      console.error("FAILED:", {
        message: err.message,
        status: err.status,
        path: err.path,
        reason: err.reason,
        pending: err.pending,
        body: err.body,
      });
      console.groupEnd();
      throw err;
    }
  };
}

export const __debugApi = {
  ping: wrapDebug("ping", () => fetch(`${BASE}/health`).then((r) => r.json())),
  me: wrapDebug("me", () => api.me()),
  listStores: wrapDebug("listStores", () => api.listStores()),
  listPublicStores: wrapDebug("listPublicStores", (p) => api.listPublicStores(p)),
  createStore: wrapDebug("createStore", (p) => api.createStore(p)),
  uploadImage: wrapDebug("uploadImage", (f, k) => api.uploadImage(f, k)),
  raw: wrapDebug("raw", (path, opts) => request(path, opts)),
};
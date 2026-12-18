// backend/routes/ambassador.js
import express from "express";
import mongoose from "mongoose";
import User from "../models/User.js";
import Referral from "../models/Referral.js";
import ReferralEarning from "../models/ReferralEarning.js";
import ActivityLog from "../models/ActivityLog.js";
import { signToken } from "../utils/token.js";
import { protect, adminOnly } from "../middleware/auth.js";
import {
  ensureReferralCode,
  getAmbassadorSummary,
  listReferees,
  listReferralEarnings,
  requestReferralWithdrawal,
  REFERRAL_MIN_WITHDRAW_GHS,
  REFERRAL_AMBASSADOR_PLAN_RATE,
} from "../lib/referrals.js";
import {
  createTransferRecipient,
  verifyAccountNumber,
} from "../lib/paystack.js";

const router = express.Router();

/* ================================================================
   PUBLIC — register as an ambassador
   ================================================================
   POST /api/ambassador/register
   Body:
   {
     fullName, email, phone, password,
     city, region,
     socials: { tiktok?, instagram?, youtube?, twitter?, facebook?, whatsapp? },
     audience: "10k-50k followers" (free text),
     pitch: "why you want to be an ambassador",
     momoNetwork, momoNumber, momoAccountName,   ← payout info
     marketingOptIn?: boolean,
   }

   Creates a User with role "ambassador" and status "pending".
   Returns { token, user, message } — the ambassador can log in
   immediately but sees the "under review" screen until approved.
*/
router.post("/register", async (req, res) => {
  try {
    const {
      fullName, email, phone, password,
      city, region,
      socials = {},
      audience, pitch,
      momoNetwork, momoNumber, momoAccountName,
      marketingOptIn,
    } = req.body || {};

    if (!fullName || !email || !phone || !password) {
      return res.status(400).json({ message: "Missing required fields" });
    }
    if (String(password).length < 8) {
      return res
        .status(400)
        .json({ message: "Password must be at least 8 characters" });
    }

    // Payout info is required — ambassadors receive 50% of plan
    // purchases straight to MoMo, so we must collect it at signup.
    if (!momoNetwork || !momoNumber || !momoAccountName) {
      return res.status(400).json({
        message:
          "Please add your MoMo payout details (network, number, and account name).",
      });
    }

    const exists = await User.findOne({ email: String(email).toLowerCase() });
    if (exists) {
      return res
        .status(409)
        .json({ message: "An account with this email already exists" });
    }

    const cleanMomo = String(momoNumber).replace(/\D/g, "");
    if (cleanMomo.length < 9) {
      return res
        .status(400)
        .json({ message: "Please enter a valid Ghana MoMo number." });
    }

    const ambassador = await User.create({
      fullName: String(fullName).trim(),
      email: String(email).toLowerCase().trim(),
      phone: String(phone).replace(/\D/g, ""),
      password,
      role: "ambassador",
      businessName: "",
      city: String(city || "").trim(),
      region: String(region || "").trim(),
      marketingOptIn: marketingOptIn !== false,

      // Payout info — same field names as sellers, so the shared
      // payout sweep can pay ambassadors without special-casing.
      momoNetwork: String(momoNetwork).trim(),
      momoNumber: cleanMomo,
      momoAccountName: String(momoAccountName).trim().slice(0, 200),

      // Lifecycle
      ambassadorStatus: "pending",
      ambassadorAppliedAt: new Date(),
      ambassadorSocials: {
        tiktok: String(socials.tiktok || "").trim(),
        instagram: String(socials.instagram || "").trim(),
        youtube: String(socials.youtube || "").trim(),
        twitter: String(socials.twitter || "").trim(),
        facebook: String(socials.facebook || "").trim(),
        whatsapp: String(socials.whatsapp || "").trim(),
      },
      ambassadorAudience: String(audience || "").trim().slice(0, 200),
      ambassadorPitch: String(pitch || "").trim().slice(0, 1000),

      // No referralCode yet — admin approval generates it.
      referralCode: "",
      plan: "free",
      planActivatedAt: new Date(),
    });

    const token = signToken(ambassador);
    return res.status(201).json({
      token,
      user: ambassador.toSafeJSON(),
      message:
        "Application received. We'll review it and email you once approved.",
    });
  } catch (err) {
    console.error("[ambassador/register]", err.message);
    return res.status(500).json({ message: err.message || "Registration failed" });
  }
});

/* ================================================================
   AUTHENTICATED — ambassador-only
   ================================================================ */

function ambassadorOnly(req, res, next) {
  if (req.user?.role !== "ambassador") {
    return res
      .status(403)
      .json({ message: "Ambassador access only", reason: "not_ambassador" });
  }
  next();
}

/* GET /api/ambassador/me/summary */
router.get("/me/summary", protect, ambassadorOnly, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: "User not found" });
    const summary = await getAmbassadorSummary(user);
    return res.json(summary);
  } catch (err) {
    console.error("[ambassador/me/summary]", err.message);
    return res.status(500).json({ message: "Could not load summary" });
  }
});

/* GET /api/ambassador/me/referees?limit= */
router.get("/me/referees", protect, ambassadorOnly, async (req, res) => {
  try {
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
    const referees = await listReferees(req.user._id, { limit });
    return res.json({ referees, total: referees.length });
  } catch (err) {
    console.error("[ambassador/me/referees]", err.message);
    return res.status(500).json({ message: "Could not load referees" });
  }
});

/* GET /api/ambassador/me/earnings?limit= */
router.get("/me/earnings", protect, ambassadorOnly, async (req, res) => {
  try {
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
    const earnings = await listReferralEarnings(req.user._id, { limit });
    return res.json({ earnings, total: earnings.length });
  } catch (err) {
    console.error("[ambassador/me/earnings]", err.message);
    return res.status(500).json({ message: "Could not load earnings" });
  }
});

/* ----------------------------------------------------------------
   AMBASSADOR — payout setup (mirrors the seller payout flow)
   ----------------------------------------------------------------
   POST /api/ambassador/me/payout-setup
   Body: { momoNetwork, momoNumber, momoAccountName }

   Creates a Paystack transfer recipient for the ambassador so the
   T+1 sweep can pay them. Ambassadors are individuals, not
   businesses — we do NOT create a subaccount (subaccounts require
   business KYC). Transfer recipients work for individuals.
   ---------------------------------------------------------------- */
router.post("/me/payout-setup", protect, ambassadorOnly, async (req, res) => {
  try {
    const { momoNetwork, momoNumber, momoAccountName } = req.body || {};
    if (!momoNetwork || !momoNumber || !momoAccountName) {
      return res.status(400).json({
        message: "momoNetwork, momoNumber and momoAccountName are required.",
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: "User not found" });

    const cleanMomo = String(momoNumber).replace(/\D/g, "");
    if (cleanMomo.length < 9) {
      return res
        .status(400)
        .json({ message: "Please enter a valid Ghana MoMo number." });
    }

    // Verify the account name with Paystack before creating the recipient.
    // This is the same safeguard sellers get — a typo in the account name
    // means the transfer fails and the payout is delayed.
    let verifiedName = "";
    try {
      const verification = await verifyAccountNumber({
        accountNumber: cleanMomo,
        bankCode: momoNetwork,
      });
      verifiedName = verification?.account_name || "";
    } catch (err) {
      console.warn(
        "[ambassador/payout-setup] verifyAccountNumber failed:",
        err?.response?.data?.message || err.message
      );
      return res.status(400).json({
        message:
          "We couldn't verify that MoMo number. Please double-check the number and network.",
      });
    }

    // Create a Paystack transfer recipient (individual, not subaccount).
    let recipientCode = user.paystackRecipientCode || "";
    if (!recipientCode) {
      try {
        const recipient = await createTransferRecipient({
          type: "mobile_money",
          name: String(momoAccountName).trim(),
          accountNumber: cleanMomo,
          bankCode: momoNetwork,
          currency: "GHS",
        });
        recipientCode = recipient?.recipient_code || recipient?.recipientCode || "";
      } catch (err) {
        console.error(
          "[ambassador/payout-setup] createTransferRecipient failed:",
          err?.response?.data?.message || err.message
        );
        return res.status(502).json({
          message: "Could not set up your payout account. Please try again.",
        });
      }
    }

    if (!recipientCode) {
      return res
        .status(502)
        .json({ message: "Payout setup failed — no recipient code returned." });
    }

    user.momoNetwork = String(momoNetwork).trim();
    user.momoNumber = cleanMomo;
    user.momoAccountName = String(momoAccountName).trim().slice(0, 200);
    user.paystackRecipientCode = recipientCode;
    user.paystackAccountVerified = !!verifiedName;
    user.paystackAccountVerifiedAt = verifiedName ? new Date() : null;
    user.paystackAccountName = verifiedName || user.momoAccountName;
    await user.save();

    return res.json({
      ok: true,
      recipientCode,
      verifiedName: verifiedName || null,
      momoNetwork: user.momoNetwork,
      momoNumber: user.momoNumber,
      momoAccountName: user.momoAccountName,
    });
  } catch (err) {
    console.error("[ambassador/me/payout-setup]", err.message);
    return res.status(500).json({ message: "Could not set up payout" });
  }
});

/* PUT /api/ambassador/me/payout-settings
   Update the three MoMo text fields. If the identity changed
   (network / number / name), the old Paystack recipient is
   invalidated and a new one is created on next use. */
router.put("/me/payout-settings", protect, ambassadorOnly, async (req, res) => {
  try {
    const { momoNetwork, momoNumber, momoAccountName } = req.body || {};
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: "User not found" });

    const identityChanged =
      (momoNetwork && momoNetwork !== user.momoNetwork) ||
      (momoNumber && String(momoNumber).replace(/\D/g, "") !== user.momoNumber) ||
      (momoAccountName && momoAccountName !== user.momoAccountName);

    if (momoNetwork) user.momoNetwork = String(momoNetwork).trim();
    if (momoNumber) user.momoNumber = String(momoNumber).replace(/\D/g, "");
    if (momoAccountName) user.momoAccountName = String(momoAccountName).trim().slice(0, 200);

    if (identityChanged) {
      // Force re-verification — recipient code from the old details
      // would send money to the wrong wallet.
      user.paystackRecipientCode = "";
      user.paystackAccountVerified = false;
      user.paystackAccountVerifiedAt = null;
    }

    await user.save();
    return res.json({
      ok: true,
      user: user.toSafeJSON(),
      needsRecipientReset: identityChanged,
    });
  } catch (err) {
    console.error("[ambassador/me/payout-settings]", err.message);
    return res.status(500).json({ message: "Could not update payout settings" });
  }
});

/* GET /api/ambassador/me/payout/balance */
router.get("/me/payout/balance", protect, ambassadorOnly, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: "User not found" });

    const balance = Number(user.referralBalanceGHS || 0);
    const hasRecipient = !!String(user.paystackRecipientCode || "").trim();
    const hasMomo =
      !!user.momoNetwork && !!user.momoNumber && !!user.momoAccountName;

    let canWithdraw = balance >= REFERRAL_MIN_WITHDRAW_GHS;
    let blockedReason = "";
    if (balance <= 0) {
      canWithdraw = false;
      blockedReason = "no_balance";
    } else if (balance < REFERRAL_MIN_WITHDRAW_GHS) {
      canWithdraw = false;
      blockedReason = "below_minimum";
    } else if (!hasRecipient) {
      canWithdraw = false;
      blockedReason = "no_recipient";
    } else if (user.ambassadorStatus !== "approved") {
      canWithdraw = false;
      blockedReason = "not_approved";
    }

    return res.json({
      balanceGHS: balance,
      minimumWithdrawGHS: REFERRAL_MIN_WITHDRAW_GHS,
      canWithdraw,
      withdrawBlockedReason: blockedReason,
      recipientSetup: hasRecipient,
      momoNetwork: user.momoNetwork || "",
      momoNumber: user.momoNumber || "",
      momoAccountName: user.momoAccountName || "",
      paystackAccountVerified: !!user.paystackAccountVerified,
    });
  } catch (err) {
    console.error("[ambassador/me/payout/balance]", err.message);
    return res.status(500).json({ message: "Could not load payout balance" });
  }
});

/* POST /api/ambassador/me/withdraw  { amountGHS? } */
router.post("/me/withdraw", protect, ambassadorOnly, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: "User not found" });

    if (user.ambassadorStatus !== "approved") {
      return res.status(403).json({
        message: "Your ambassador application is still under review.",
        reason: "not_approved",
      });
    }

    const result = await requestReferralWithdrawal(user, {
      amountGHS: req.body?.amountGHS,
    });

    if (!result.scheduled) {
      const httpStatus =
        result.reason === "below_minimum" ||
        result.reason === "amount_exceeds_balance" ||
        result.reason === "no_balance" ||
        result.reason === "no_recipient"
          ? 400
          : 502;
      return res.status(httpStatus).json({
        message: result.message || "Could not schedule withdrawal.",
        success: false,
        reason: result.reason,
        balanceGHS: result.balanceGHS,
        requestedGHS: result.requestedGHS,
        minimumGHS: REFERRAL_MIN_WITHDRAW_GHS,
      });
    }

    return res.status(202).json({
      success: true,
      pending: true,
      amountGHS: result.amountGHS,
      scheduledForAt: result.scheduledForAt,
      message: result.message,
    });
  } catch (err) {
    console.error("[ambassador/me/withdraw]", err.message);
    return res.status(500).json({ message: "Could not process withdrawal" });
  }
});

/* ================================================================
   ADMIN — ambassador management
   ================================================================ */

/* GET /api/ambassador/admin/list?status=&q=&page=&limit= */
router.get("/admin/list", protect, adminOnly, async (req, res) => {
  try {
    const { status = "", q = "", page = 1, limit = 100 } = req.query;
    const safeLimit = Math.min(200, Math.max(1, Number(limit) || 100));
    const safePage = Math.max(1, Number(page) || 1);
    const skip = (safePage - 1) * safeLimit;

    const filter = { role: "ambassador" };
    if (status && ["pending", "approved", "rejected"].includes(status)) {
      filter.ambassadorStatus = status;
    }
    if (q) {
      const rx = { $regex: q, $options: "i" };
      filter.$or = [
        { fullName: rx },
        { email: rx },
        { phone: rx },
        { city: rx },
        { region: rx },
        { referralCode: rx },
      ];
    }

    const [total, rows] = await Promise.all([
      User.countDocuments(filter),
      User.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(safeLimit)
        .select(
          "fullName email phone city region referralCode ambassadorStatus " +
            "ambassadorAppliedAt ambassadorApprovedAt ambassadorRejectedAt " +
            "ambassadorRejectionReason ambassadorSocials ambassadorAudience " +
            "ambassadorPitch referralBalanceGHS referralEarningsTotalGHS " +
            "referralWithdrawnTotalGHS isBlocked createdAt momoNetwork " +
            "momoNumber momoAccountName"
        )
        .lean(),
    ]);

    const ids = rows.map((r) => r._id);
    const earningsAgg = await ReferralEarning.aggregate([
      { $match: { referrerId: { $in: ids } } },
      {
        $group: {
          _id: "$referrerId",
          earnedTotal: {
            $sum: { $cond: [{ $ne: ["$status", "reversed"] }, "$amountGHS", 0] },
          },
          withdrawnTotal: {
            $sum: { $cond: [{ $eq: ["$status", "withdrawn"] }, "$amountGHS", 0] },
          },
          scheduledTotal: {
            $sum: { $cond: [{ $eq: ["$status", "scheduled"] }, "$amountGHS", 0] },
          },
          count: { $sum: 1 },
        },
      },
    ]);
    const earnMap = new Map(earningsAgg.map((e) => [String(e._id), e]));

    const referralsAgg = await Referral.aggregate([
      { $match: { referrerId: { $in: ids } } },
      {
        $group: {
          _id: "$referrerId",
          totalReferrals: { $sum: 1 },
          activeReferrals: {
            $sum: { $cond: [{ $eq: ["$status", "active"] }, 1, 0] },
          },
        },
      },
    ]);
    const refMap = new Map(referralsAgg.map((r) => [String(r._id), r]));

    const items = rows.map((u) => {
      const e = earnMap.get(String(u._id)) || {};
      const r = refMap.get(String(u._id)) || {};
      return {
        ...u,
        totalReferrals: Number(r.totalReferrals || 0),
        activeReferrals: Number(r.activeReferrals || 0),
        earnedTotal: Number(e.earnedTotal || 0),
        withdrawnTotal: Number(e.withdrawnTotal || 0),
        scheduledTotal: Number(e.scheduledTotal || 0),
        earningCount: Number(e.count || 0),
      };
    });

    return res.json({
      total,
      page: safePage,
      limit: safeLimit,
      items,
    });
  } catch (err) {
    console.error("[ambassador/admin/list]", err.message);
    return res.status(500).json({ message: "Could not load ambassadors" });
  }
});

/* GET /api/ambassador/admin/:id */
router.get("/admin/:id", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid ambassador id" });
    }
    const user = await User.findById(req.params.id)
      .select(
        "fullName email phone city region referralCode ambassadorStatus " +
          "ambassadorAppliedAt ambassadorApprovedAt ambassadorRejectedAt " +
          "ambassadorRejectionReason ambassadorSocials ambassadorAudience " +
          "ambassadorPitch ambassadorNote referralBalanceGHS " +
          "referralEarningsTotalGHS referralWithdrawnTotalGHS isBlocked createdAt " +
          "momoNetwork momoNumber momoAccountName paystackRecipientCode " +
          "paystackAccountVerified"
      )
      .lean();
    if (!user || user.role !== "ambassador") {
      return res.status(404).json({ message: "Ambassador not found" });
    }

    const [referees, earnings] = await Promise.all([
      listReferees(user._id, { limit: 100 }),
      listReferralEarnings(user._id, { limit: 200 }),
    ]);

    return res.json({ ambassador: user, referees, earnings });
  } catch (err) {
    console.error("[ambassador/admin/:id]", err.message);
    return res.status(500).json({ message: "Could not load ambassador" });
  }
});

/* POST /api/ambassador/admin/:id/approve  { note? } */
router.post("/admin/:id/approve", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid ambassador id" });
    }
    const user = await User.findById(req.params.id);
    if (!user || user.role !== "ambassador") {
      return res.status(404).json({ message: "Ambassador not found" });
    }
    if (user.ambassadorStatus === "approved") {
      return res.json({ ok: true, alreadyApproved: true, user });
    }

    user.ambassadorStatus = "approved";
    user.ambassadorApprovedAt = new Date();
    user.ambassadorApprovedBy = req.user._id;
    user.ambassadorRejectedAt = null;
    user.ambassadorRejectedBy = null;
    user.ambassadorRejectionReason = "";
    user.ambassadorNote = String(req.body?.note || "").slice(0, 500);
    await user.save();

    // Generate their referral code now that they're approved.
    await ensureReferralCode(user);

    await ActivityLog.create({
      action: "ambassador.approved",
      summary: `Approved ambassador ${user.fullName || user.email} — code ${user.referralCode}`,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorName: req.user.fullName || "",
      targetId: user._id,
      targetEmail: user.email,
      targetName: user.fullName || "",
      meta: { note: user.ambassadorNote, code: user.referralCode },
    }).catch((e) =>
      console.warn("[ambassador/approve] activity log failed:", e.message)
    );

    return res.json({
      ok: true,
      user: {
        _id: user._id,
        email: user.email,
        ambassadorStatus: user.ambassadorStatus,
        referralCode: user.referralCode,
        approvedAt: user.ambassadorApprovedAt,
      },
    });
  } catch (err) {
    console.error("[ambassador/admin/approve]", err.message);
    return res.status(500).json({ message: "Could not approve ambassador" });
  }
});

/* POST /api/ambassador/admin/:id/reject  { reason } */
router.post("/admin/:id/reject", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid ambassador id" });
    }
    const reason = String(req.body?.reason || "").trim();
    if (reason.length < 10) {
      return res.status(400).json({
        message: "Please give a clear reason (at least 10 characters).",
      });
    }

    const user = await User.findById(req.params.id);
    if (!user || user.role !== "ambassador") {
      return res.status(404).json({ message: "Ambassador not found" });
    }

    user.ambassadorStatus = "rejected";
    user.ambassadorRejectedAt = new Date();
    user.ambassadorRejectedBy = req.user._id;
    user.ambassadorRejectionReason = reason.slice(0, 500);
    user.referralCode = ""; // ensure no dangling code
    await user.save();

    await ActivityLog.create({
      action: "ambassador.rejected",
      summary: `Rejected ambassador ${user.fullName || user.email} — ${reason}`,
      actorId: req.user._id,
      actorEmail: req.user.email,
      actorName: req.user.fullName || "",
      targetId: user._id,
      targetEmail: user.email,
      targetName: user.fullName || "",
      meta: { reason },
    }).catch((e) =>
      console.warn("[ambassador/reject] activity log failed:", e.message)
    );

    return res.json({ ok: true });
  } catch (err) {
    console.error("[ambassador/admin/reject]", err.message);
    return res.status(500).json({ message: "Could not reject ambassador" });
  }
});

/* POST /api/ambassador/admin/:id/revert  { note? }
   Sends an approved/rejected ambassador back to pending so admin
   can re-review. Useful for handling mistakes or re-applications. */
router.post("/admin/:id/revert", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid ambassador id" });
    }
    const user = await User.findById(req.params.id);
    if (!user || user.role !== "ambassador") {
      return res.status(404).json({ message: "Ambassador not found" });
    }

    user.ambassadorStatus = "pending";
    user.ambassadorAppliedAt = new Date();
    user.ambassadorApprovedAt = null;
    user.ambassadorApprovedBy = null;
    user.ambassadorRejectedAt = null;
    user.ambassadorRejectedBy = null;
    user.ambassadorRejectionReason = "";
    user.ambassadorNote = String(req.body?.note || "").slice(0, 500);
    user.referralCode = ""; // force re-generation on next approval
    await user.save();

    return res.json({ ok: true });
  } catch (err) {
    console.error("[ambassador/admin/revert]", err.message);
    return res.status(500).json({ message: "Could not revert ambassador" });
  }
});

/* GET /api/ambassador/me/analytics?days=30
   Daily series for the Overview charts. Returns:
   {
     days: 30,
     signupsSeries: [{ date: "2026-12-18", count: 3 }, ...],
     earningsSeries: [{ date: "2026-12-18", plan: 1.2, order: 0, total: 1.2 }, ...],
     planMix: [{ name: "Daily", value: 4 }, ...],
     statusMix: [{ name: "pending", value: 2 }, ...],
   }
*/
router.get("/me/analytics", protect, ambassadorOnly, async (req, res) => {
  try {
    const days = Math.min(90, Math.max(7, Number(req.query.days) || 30));
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const ambassadorId = req.user._id;

    const [referrals, earnings] = await Promise.all([
      Referral.find({ referrerId: ambassadorId, signedUpAt: { $gte: since } })
        .select("signedUpAt status signupPlanId")
        .lean(),
      ReferralEarning.find({ referrerId: ambassadorId, createdAt: { $gte: since } })
        .select("createdAt amountGHS sourceType status")
        .lean(),
    ]);

    // Build a per-day bucket keyed by YYYY-MM-DD
    const dayKey = (d) => new Date(d).toISOString().slice(0, 10);
    const buckets = new Map();
    for (let i = 0; i < days; i++) {
      const d = new Date(Date.now() - (days - 1 - i) * 24 * 60 * 60 * 1000);
      const key = dayKey(d);
      buckets.set(key, {
        date: key,
        signups: 0,
        plan: 0,
        order: 0,
        total: 0,
      });
    }

    for (const r of referrals) {
      const k = dayKey(r.signedUpAt);
      if (buckets.has(k)) buckets.get(k).signups += 1;
    }
    for (const e of earnings) {
      if (e.status === "reversed") continue;
      const k = dayKey(e.createdAt);
      const b = buckets.get(k);
      if (!b) continue;
      const amt = Number(e.amountGHS || 0);
      b.total += amt;
      if (e.sourceType === "plan") b.plan += amt;
      else b.order += amt;
    }

    const series = [...buckets.values()];

    // Plan mix — count referrals by signupPlanId
    const planCounts = {};
    for (const r of referrals) {
      const id = r.signupPlanId || "free";
      planCounts[id] = (planCounts[id] || 0) + 1;
    }
    const PLAN_NAMES = {
      free: "Free",
      daily: "Daily",
      weekly: "Weekly",
      monthly: "Monthly",
      yearly: "Yearly",
    };
    const planMix = Object.entries(planCounts)
      .map(([id, value]) => ({ name: PLAN_NAMES[id] || id, value }))
      .sort((a, b) => b.value - a.value);

    // Status mix — active vs revoked
    const statusCounts = {};
    for (const r of referrals) {
      const s = r.status || "active";
      statusCounts[s] = (statusCounts[s] || 0) + 1;
    }
    const statusMix = Object.entries(statusCounts).map(([name, value]) => ({
      name: name === "active" ? "Active" : name === "revoked" ? "Revoked" : name,
      value,
    }));

    return res.json({
      days,
      signupsSeries: series.map((s) => ({ date: s.date, count: s.signups })),
      earningsSeries: series.map((s) => ({
        date: s.date,
        plan: Number(s.plan.toFixed(2)),
        order: Number(s.order.toFixed(2)),
        total: Number(s.total.toFixed(2)),
      })),
      planMix,
      statusMix,
    });
  } catch (err) {
    console.error("[ambassador/me/analytics]", err.message);
    return res.status(500).json({ message: "Could not load analytics" });
  }
});

export default router;
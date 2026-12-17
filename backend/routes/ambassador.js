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

    const exists = await User.findOne({ email: String(email).toLowerCase() });
    if (exists) {
      return res
        .status(409)
        .json({ message: "An account with this email already exists" });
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
            "referralWithdrawnTotalGHS isBlocked createdAt"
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
          "referralEarningsTotalGHS referralWithdrawnTotalGHS isBlocked createdAt"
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

    // Optional but useful: backfill their referralSource
    // attribution if they were referred by someone else as a
    // seller's referral when applying. Not required here —
    // ambassadors have their own flow.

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

export default router;
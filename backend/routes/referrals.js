// backend/routes/referrals.js
import express from "express";
import mongoose from "mongoose";
import User from "../models/User.js";
import Referral from "../models/Referral.js";
import ReferralEarning from "../models/ReferralEarning.js";
import { protect, adminOnly } from "../middleware/auth.js";
import {
  getReferralSummary,
  listReferees,
  listReferralEarnings,
  requestReferralWithdrawal,
  adminGetReferralFull,
  adminListReferrals,
  sweepScheduledReferralPayouts,
  REFERRAL_MIN_WITHDRAW_GHS,
} from "../lib/referrals.js";

const router = express.Router();

/* ================================================================
   SELLER ROUTES
   (unchanged from your current file — only the admin block moves)
   ================================================================ */

// GET /api/referrals/summary
router.get("/summary", protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: "User not found" });
    const summary = await getReferralSummary(user);
    return res.json(summary);
  } catch (err) {
    console.error("[routes/referrals/summary]", err.message);
    return res.status(500).json({ message: "Could not load referral summary" });
  }
});

// GET /api/referrals/referees?limit=
router.get("/referees", protect, async (req, res) => {
  try {
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
    const rows = await listReferees(req.user._id, { limit });
    return res.json({ referees: rows, total: rows.length });
  } catch (err) {
    console.error("[routes/referrals/referees]", err.message);
    return res.status(500).json({ message: "Could not load referees" });
  }
});

// GET /api/referrals/earnings?limit=
router.get("/earnings", protect, async (req, res) => {
  try {
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
    const rows = await listReferralEarnings(req.user._id, { limit });
    return res.json({ earnings: rows, total: rows.length });
  } catch (err) {
    console.error("[routes/referrals/earnings]", err.message);
    return res.status(500).json({ message: "Could not load earnings" });
  }
});

// POST /api/referrals/withdraw  { amountGHS? }
// T+1: schedules the payout; the sweep pays within 24h.
router.post("/withdraw", protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: "User not found" });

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
      message:
        result.message ||
        `GHS ${result.amountGHS.toFixed(
          2
        )} scheduled. It will reach your MoMo within 24 hours (T+1).`,
    });
  } catch (err) {
    console.error("[routes/referrals/withdraw]", err.message);
    return res.status(500).json({ message: "Could not process withdrawal" });
  }
});

/* ================================================================
   ADMIN ROUTES

   Route ordering rule: LITERAL paths must be registered BEFORE
   parameterized ones. Every route below starts with "/admin/" and
   the only parameterized route is "/admin/:id" — which is
   registered LAST. This prevents "/admin/sweep" or
   "/admin/referrers/list" from ever being shadowed by
   "/admin/:id" with :id="sweep".
   ================================================================ */

// GET /api/referrals/admin/list?status=&q=&referrerId=&page=&limit=
// Raw Referral rows — one per referee — with full transparency
// fields (signupLink, signupPlanId, signupPlanName).
//
// Delegates to adminListReferrals() in lib/referrals.js so the
// search/filter logic is shared with any other admin surface and
// the search runs BEFORE the limit() (not after).
router.get("/admin/list", protect, adminOnly, async (req, res) => {
  try {
    const result = await adminListReferrals({
      q: String(req.query.q || req.query.search || "").trim(),
      status: String(req.query.status || "").trim(),
      referrerId: String(req.query.referrerId || "").trim(),
      page: req.query.page,
      limit: req.query.limit,
    });
    return res.json(result);
  } catch (err) {
    console.error("[routes/referrals/admin/list]", err.message);
    return res.status(500).json({ message: "Could not load referrals" });
  }
});

// GET /api/referrals/admin/referrers/list?limit=&q=
// Aggregated-by-referrer summary (one row per referrer).
// Search is applied to the User query BEFORE the aggregation so
// filtering a large dataset doesn't silently miss referrers.
router.get(
  "/admin/referrers/list",
  protect,
  adminOnly,
  async (req, res) => {
    try {
      const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 100));
      const q = String(req.query.q || req.query.search || "").trim();

      /*
        Pre-resolve matching user ids when a search is present.
        This makes the search exhaustive, not "first N by total
        referrals, then filtered".
      */
      let referrerIdFilter = null;
      if (q) {
        const matchingUsers = await User.find({
          role: "seller",
          $or: [
            { fullName: { $regex: q, $options: "i" } },
            { email: { $regex: q, $options: "i" } },
            { businessName: { $regex: q, $options: "i" } },
            { referralCode: { $regex: q, $options: "i" } },
          ],
        })
          .select("_id")
          .lean();
        referrerIdFilter = matchingUsers.map((u) => u._id);
        if (referrerIdFilter.length === 0) {
          return res.json({ referrers: [], total: 0 });
        }
      }

      const match = {};
      if (referrerIdFilter) match.referrerId = { $in: referrerIdFilter };

      const referrers = await Referral.aggregate([
        { $match: match },
        {
          $group: {
            _id: "$referrerId",
            totalReferrals: { $sum: 1 },
            activeReferrals: {
              $sum: { $cond: [{ $eq: ["$status", "active"] }, 1, 0] },
            },
          },
        },
        { $sort: { totalReferrals: -1 } },
        { $limit: limit },
        {
          $lookup: {
            from: "users",
            localField: "_id",
            foreignField: "_id",
            as: "user",
          },
        },
        { $unwind: { path: "$user", preserveNullAndEmptyArrays: true } },
      ]);

      const ids = referrers.map((r) => r._id);

      const earningAgg = await ReferralEarning.aggregate([
        { $match: { referrerId: { $in: ids } } },
        {
          $group: {
            _id: "$referrerId",
            earningsTotal: {
              $sum: {
                $cond: [{ $ne: ["$status", "reversed"] }, "$amountGHS", 0],
              },
            },
            pendingTotal: {
              $sum: {
                $cond: [{ $eq: ["$status", "pending"] }, "$amountGHS", 0],
              },
            },
            scheduledTotal: {
              $sum: {
                $cond: [{ $eq: ["$status", "scheduled"] }, "$amountGHS", 0],
              },
            },
            withdrawnTotal: {
              $sum: {
                $cond: [{ $eq: ["$status", "withdrawn"] }, "$amountGHS", 0],
              },
            },
            reversedTotal: {
              $sum: {
                $cond: [{ $eq: ["$status", "reversed"] }, "$amountGHS", 0],
              },
            },
          },
        },
      ]);

      const earnMap = new Map(
        earningAgg.map((e) => [
          String(e._id),
          {
            earningsTotal: Number(e.earningsTotal || 0),
            pendingTotal: Number(e.pendingTotal || 0),
            scheduledTotal: Number(e.scheduledTotal || 0),
            withdrawnTotal: Number(e.withdrawnTotal || 0),
            reversedTotal: Number(e.reversedTotal || 0),
          },
        ])
      );

      const rows = referrers.map((r) => {
        const e = earnMap.get(String(r._id)) || {
          earningsTotal: 0,
          pendingTotal: 0,
          scheduledTotal: 0,
          withdrawnTotal: 0,
          reversedTotal: 0,
        };
        return {
          _id: r._id,
          referrerName:
            r.user?.businessName || r.user?.fullName || "—",
          referrerEmail: r.user?.email || "—",
          code: r.user?.referralCode || "",
          totalReferrals: r.totalReferrals,
          activeReferrals: r.activeReferrals,
          earningsTotal: e.earningsTotal,
          pendingTotal: e.pendingTotal,
          scheduledTotal: e.scheduledTotal,
          withdrawnTotal: e.withdrawnTotal,
          reversedTotal: e.reversedTotal,
          balanceGHS: Number(r.user?.referralBalanceGHS || 0),
        };
      });

      return res.json({ referrers: rows, total: rows.length });
    } catch (err) {
      console.error("[routes/referrals/admin/referrers]", err.message);
      return res.status(500).json({ message: "Could not load referrers" });
    }
  }
);

// GET /api/referrals/admin/referrers/:id/earnings?limit=
// Full earnings history for one referrer (user id).
router.get(
  "/admin/referrers/:id/earnings",
  protect,
  adminOnly,
  async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ message: "Invalid referrer id" });
      }

      const referrer = await User.findById(req.params.id).select(
        "fullName email businessName role referralCode plan referralBalanceGHS"
      );
      if (!referrer) {
        return res.status(404).json({ message: "Referrer not found" });
      }

      const limit = Math.min(
        500,
        Math.max(1, Number(req.query.limit) || 200)
      );
      const earnings = await ReferralEarning.find({
        referrerId: referrer._id,
      })
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();

      return res.json({
        referrer: {
          _id: referrer._id,
          name: referrer.businessName || referrer.fullName || "—",
          email: referrer.email,
          role: referrer.role,
          code: referrer.referralCode || "",
          plan: referrer.plan || "",
          balanceGHS: Number(referrer.referralBalanceGHS || 0),
        },
        earnings: earnings.map((e) => ({
          _id: e._id,
          sourceType: e.sourceType,
          sourceReference: e.sourceReference,
          sourceAmountGHS: Number(e.sourceAmountGHS || 0),
          commissionGHS: Number(e.commissionGHS || 0),
          ratePct: Number((e.rate || 0) * 100).toFixed(2),
          amountGHS: Number(e.amountGHS || 0),
          status: e.status,
          withdrawRequestedAt: e.withdrawRequestedAt,
          scheduledForAt: e.scheduledForAt,
          transferCode: e.transferCode,
          withdrawnAt: e.withdrawnAt,
          withdrawalCode: e.withdrawalCode,
          reversedReason: e.reversedReason || "",
          createdAt: e.createdAt,
        })),
      });
    } catch (err) {
      console.error("[routes/referrals/admin/referrer-earnings]", err.message);
      return res.status(500).json({ message: "Could not load earnings" });
    }
  }
);

// POST /api/referrals/admin/sweep
// Manual trigger for the T+1 referral payout sweep (ops/testing).
// Must come BEFORE /admin/:id — but /admin/:id is a GET, so no
// conflict here. Kept as POST so a mis-typed GET won't hit it.
router.post("/admin/sweep", protect, adminOnly, async (req, res) => {
  try {
    const results = await sweepScheduledReferralPayouts();
    return res.json({ processed: results.length, results });
  } catch (err) {
    console.error("[routes/referrals/admin/sweep]", err.message);
    return res.status(500).json({ message: "Sweep failed" });
  }
});

/*
  Route ordering: this parameterized route MUST be registered after
  every literal "/admin/..." route. All of the following are already
  registered above, so "/admin/list", "/admin/sweep",
  "/admin/referrers/list" and "/admin/referrers/:id/earnings" all
  match their own handlers first:

    GET  /admin/list
    GET  /admin/referrers/list
    GET  /admin/referrers/:id/earnings
    POST /admin/sweep

  Only then does "/admin/:id" become reachable — and only for paths
  that aren't any of the above.
*/

// GET /api/referrals/admin/:id
// Full detail for one Referral row.
router.get("/admin/:id", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid referral id" });
    }
    const full = await adminGetReferralFull(req.params.id);
    if (!full) return res.status(404).json({ message: "Referral not found" });
    return res.json(full);
  } catch (err) {
    console.error("[routes/referrals/admin/detail]", err.message);
    return res.status(500).json({ message: "Could not load referral" });
  }
});

// POST /api/referrals/admin/:id/revoke  { reason? }
router.post("/admin/:id/revoke", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid referral id" });
    }
    const referral = await Referral.findById(req.params.id);
    if (!referral) return res.status(404).json({ message: "Not found" });
    if (referral.status === "revoked") {
      return res.json({ success: true, alreadyRevoked: true });
    }
    referral.status = "revoked";
    referral.revokedAt = new Date();
    referral.revokedReason = String(req.body?.reason || "").slice(0, 500);
    await referral.save();
    return res.json({ success: true, referral });
  } catch (err) {
    console.error("[routes/referrals/admin/revoke]", err.message);
    return res.status(500).json({ message: "Could not revoke referral" });
  }
});

export default router;
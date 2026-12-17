// backend/routes/admin.js
import express from "express";
import mongoose from "mongoose";
import User from "../models/User.js";
import Store from "../models/Store.js";
import Order from "../models/Order.js";
import Payment from "../models/Payment.js";
import ActivityLog from "../models/ActivityLog.js";
import Referral from "../models/Referral.js";
import ReferralEarning from "../models/ReferralEarning.js";
import { protect, adminOnly } from "../middleware/auth.js";
import { kickUser, notifyAdmins } from "../socket.js";
import {
  getSubaccountStatus,
  getPaystackBalance,
  deactivateTransferRecipient,
} from "../lib/paystack.js";
import {
  tryFlushSellerPayout,
  getSellerPayoutMode,
} from "../lib/payouts.js";
import {
  listReferralEarnings,
  adminListReferrals,
  adminGetReferralFull,
} from "../lib/referrals.js";
import { runOrderSweep } from "./orders.js";

const router = express.Router();
router.use(protect, adminOnly);

/* ================================================================
   PLAN CATALOG
   ================================================================ */
const PLAN_CATALOG = [
  { id: "free", name: "Free", priceGHS: 0, durationDays: null, commission: 0.05, interval: "forever" },
  { id: "daily", name: "Daily", priceGHS: 5, durationDays: 1, commission: 0.04, interval: "day" },
  { id: "weekly", name: "Weekly", priceGHS: 30, durationDays: 7, commission: 0.03, interval: "week" },
  { id: "monthly", name: "Monthly", priceGHS: 120, durationDays: 30, commission: 0.02, interval: "month" },
  { id: "yearly", name: "Yearly", priceGHS: 1200, durationDays: 365, commission: 0.01, interval: "year" },
];

/* ================================================================
   Audit-log helper
   ================================================================ */
async function logActivity({ action, summary, actor, target, meta = {} }) {
  try {
    await ActivityLog.create({
      action,
      summary,
      actorId: actor?._id || null,
      actorEmail: actor?.email || "",
      actorName: actor?.fullName || "",
      targetId: target?._id || null,
      targetEmail: target?.email || "",
      targetName: target?.fullName || "",
      meta,
    });
  } catch (err) {
    console.error("Activity log failed:", err.message);
  }
}

/* ================================================================
   LIST USERS
   ================================================================ */
router.get("/users", async (req, res) => {
  try {
    const { q = "", role, status, plan, page = 1, limit = 100 } = req.query;

    const filter = {};
    if (q) {
      filter.$or = [
        { fullName: { $regex: q, $options: "i" } },
        { email: { $regex: q, $options: "i" } },
        { phone: { $regex: q, $options: "i" } },
        { businessName: { $regex: q, $options: "i" } },
      ];
    }
    if (role) filter.role = role;
    if (plan) filter.plan = plan;
    if (status === "blocked") filter.isBlocked = true;
    if (status === "active") filter.isBlocked = false;

    const safeLimit = Math.min(200, Math.max(1, Number(limit)));
    const safePage = Math.max(1, Number(page));
    const skip = (safePage - 1) * safeLimit;

    const [total, users] = await Promise.all([
      User.countDocuments(filter),
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(safeLimit).select("-password").lean(),
    ]);

    const ids = users.map((u) => u._id);
    const emails = users.map((u) => u.email);

    const [storeAgg, orderAgg, paymentAgg, lastOrderAgg] = await Promise.all([
      Store.aggregate([
        { $match: { sellerId: { $in: ids } } },
        { $group: { _id: "$sellerId", count: { $sum: 1 } } },
      ]),
      Order.aggregate([
        { $match: { sellerId: { $in: ids } } },
        {
          $group: {
            _id: "$sellerId",
            count: { $sum: 1 },
            volumeGHS: { $sum: "$totalGHS" },
            commissionGHS: { $sum: "$commissionGHS" },
            payoutGHS: { $sum: "$sellerPayoutGHS" },
            delivered: { $sum: { $cond: [{ $eq: ["$status", "delivered"] }, 1, 0] } },
            pending: { $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] } },
          },
        },
      ]),
      Payment.aggregate([
        { $match: { email: { $in: emails } } },
        {
          $group: {
            _id: "$email",
            totalPaidGHS: { $sum: "$amountGHS" },
            paymentCount: { $sum: 1 },
            lastPaymentAt: { $max: "$createdAt" },
            lastPlanId: { $last: "$planId" },
          },
        },
      ]),
      Order.aggregate([
        { $match: { sellerId: { $in: ids } } },
        { $sort: { createdAt: -1 } },
        { $group: { _id: "$sellerId", lastOrderAt: { $first: "$createdAt" } } },
      ]),
    ]);

    const storeMap = Object.fromEntries(storeAgg.map((r) => [r._id.toString(), r.count]));
    const orderMap = Object.fromEntries(orderAgg.map((r) => [r._id.toString(), r]));
    const payMap = Object.fromEntries(paymentAgg.map((r) => [r._id, r]));
    const lastOrderMap = Object.fromEntries(lastOrderAgg.map((r) => [r._id.toString(), r.lastOrderAt]));

    const enriched = users.map((u) => {
      const o = orderMap[u._id.toString()] || {};
      const p = payMap[u.email] || {};
      return {
        ...u,
        joinedAt: u.createdAt,
        storeCount: storeMap[u._id.toString()] || 0,
        orderCount: o.count || 0,
        orderVolumeGHS: o.volumeGHS || 0,
        commissionEarnedGHS: o.commissionGHS || 0,
        sellerPayoutGHS: o.payoutGHS || 0,
        deliveredOrders: o.delivered || 0,
        pendingOrders: o.pending || 0,
        lastOrderAt: lastOrderMap[u._id.toString()] || null,
        totalPaidGHS: p.totalPaidGHS || 0,
        paymentCount: p.paymentCount || 0,
        lastPaymentAt: p.lastPaymentAt || null,
        lastPlanId: p.lastPlanId || null,
        isExpired: u.planExpiresAt != null && new Date(u.planExpiresAt) < new Date(),
        payoutMode: getSellerPayoutMode(u),
      };
    });

    res.json({
      users: enriched,
      total,
      page: safePage,
      pages: Math.max(1, Math.ceil(total / safeLimit)),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

/* ================================================================
   GET ONE USER
   ================================================================ */
router.get("/users/:id", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid user id" });
    }
    const user = await User.findById(req.params.id).select("-password").lean();
    if (!user) return res.status(404).json({ message: "User not found" });

    const [stores, orders, payments] = await Promise.all([
      Store.find({ sellerId: user._id }).sort({ createdAt: -1 }).lean(),
      Order.find({ sellerId: user._id }).sort({ createdAt: -1 }).limit(50).lean(),
      Payment.find({ email: user.email }).sort({ createdAt: -1 }).limit(50).lean(),
    ]);

    res.json({
      user: {
        ...user,
        joinedAt: user.createdAt,
        payoutMode: getSellerPayoutMode(user),
      },
      stores,
      orders,
      payments,
      meta: {
        lastPayment: payments[0] || null,
        totalPaidGHS: payments.reduce((s, p) => s + Number(p.amountGHS || 0), 0),
        storeCount: stores.length,
        orderCount: orders.length,
        isExpired: user.planExpiresAt != null && new Date(user.planExpiresAt) < new Date(),
      },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

/* ================================================================
   UPDATE ROLE
   ================================================================ */
router.patch("/users/:id/role", async (req, res) => {
  try {
    const { role } = req.body;
    if (!["seller", "admin"].includes(role)) {
      return res.status(400).json({ message: "Invalid role" });
    }
    if (req.params.id === req.user._id.toString() && role !== "admin") {
      return res.status(400).json({ message: "You cannot demote yourself" });
    }
    const user = await User.findByIdAndUpdate(req.params.id, { role }, { new: true }).select("-password");
    if (!user) return res.status(404).json({ message: "User not found" });

    await logActivity({
      action: "user.role_changed",
      summary: `Changed role of ${user.fullName || user.email} to "${role}".`,
      actor: req.user,
      target: user,
      meta: { role },
    });

    res.json({ user });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

/* ================================================================
   BLOCK USER
   ================================================================ */
router.patch("/users/:id/block", async (req, res) => {
  try {
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({ message: "You cannot block yourself" });
    }
    const reason = String(req.body?.reason || "").trim();
    if (reason.length < 20) {
      return res.status(400).json({
        message: "Please provide a clear, professional reason (at least 20 characters).",
      });
    }
    const user = await User.findByIdAndUpdate(
      req.params.id,
      {
        isBlocked: true,
        blockedAt: new Date(),
        blockedReason: reason,
        blockedBy: req.user._id,
      },
      { new: true }
    ).select("-password");
    if (!user) return res.status(404).json({ message: "User not found" });

    kickUser(user._id.toString(), {
      message: `Your account has been blocked. Reason: ${reason}`,
      reason,
      permanent: false,
    });

    notifyAdmins("admin:user-blocked", {
      userId: user._id,
      email: user.email,
      reason,
      by: req.user.email,
      at: Date.now(),
    });

    await logActivity({
      action: "user.blocked",
      summary: `Blocked ${user.fullName || user.email}. Reason: ${reason}`,
      actor: req.user,
      target: user,
      meta: { reason },
    });

    res.json({ user });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

/* ================================================================
   UNBLOCK USER
   ================================================================ */
router.patch("/users/:id/unblock", async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isBlocked: false, blockedAt: null, blockedReason: "", blockedBy: null },
      { new: true }
    ).select("-password");
    if (!user) return res.status(404).json({ message: "User not found" });

    await logActivity({
      action: "user.unblocked",
      summary: `Unblocked ${user.fullName || user.email}.`,
      actor: req.user,
      target: user,
    });

    res.json({ user });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

/* ================================================================
   DELETE USER
   ================================================================ */
router.delete("/users/:id", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid user id" });
    }
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({ message: "You cannot delete yourself" });
    }
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    if (user.role === "admin") {
      const adminCount = await User.countDocuments({ role: "admin" });
      if (adminCount <= 1) {
        return res.status(400).json({ message: "Cannot delete the last admin account" });
      }
    }

    kickUser(user._id.toString(), {
      message: "Your account has been permanently deleted by an administrator.",
      reason: "Account deleted",
      permanent: true,
    });

    const [storeResult, orderResult, paymentResult] = await Promise.all([
      Store.deleteMany({ sellerId: user._id }),
      Order.deleteMany({ sellerId: user._id }),
      Payment.deleteMany({ email: user.email }),
    ]);

    await User.findByIdAndDelete(user._id);

    notifyAdmins("admin:user-deleted", {
      userId: user._id,
      email: user.email,
      fullName: user.fullName,
      by: req.user.email,
      at: Date.now(),
    });

    await logActivity({
      action: "user.deleted",
      summary: `Permanently deleted ${user.fullName || user.email} (${storeResult.deletedCount} stores, ${orderResult.deletedCount} orders, ${paymentResult.deletedCount} payments).`,
      actor: req.user,
      target: user,
      meta: {
        stores: storeResult.deletedCount,
        orders: orderResult.deletedCount,
        payments: paymentResult.deletedCount,
      },
    });

    res.json({
      ok: true,
      deleted: {
        user: user.email,
        stores: storeResult.deletedCount,
        orders: orderResult.deletedCount,
        payments: paymentResult.deletedCount,
      },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

/* ================================================================
   SET PLAN
   ================================================================ */
router.patch("/users/:id/plan", async (req, res) => {
  try {
    const { planId, durationDays, reason = "Admin override" } = req.body;
    const plan = PLAN_CATALOG.find((p) => p.id === planId);
    if (!plan) return res.status(400).json({ message: "Invalid planId" });

    const updates = {
      plan: plan.id,
      planActivatedAt: new Date(),
      termsAcceptedAt: new Date(),
      commissionRate: plan.commission,
    };

    const days =
      typeof durationDays === "number" && durationDays >= 0 ? durationDays : plan.durationDays;

    updates.planExpiresAt = days
      ? new Date(Date.now() + days * 24 * 60 * 60 * 1000)
      : null;

    const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true }).select("-password");
    if (!user) return res.status(404).json({ message: "User not found" });

    await Payment.create({
      email: user.email,
      planId: plan.id,
      planName: plan.name,
      amountGHS: 0,
      reference: `admin_${req.user._id}_${Date.now()}`,
      action: "admin-override",
      durationDays: days ?? null,
      commissionRate: plan.commission,
    });

    await logActivity({
      action: "user.plan_changed",
      summary: `Set plan of ${user.fullName || user.email} to "${plan.name}"${reason ? ` — ${reason}` : ""}.`,
      actor: req.user,
      target: user,
      meta: { planId: plan.id, days, reason },
    });

    res.json({ user, note: reason });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

/* ================================================================
   STORE APPROVAL
   ================================================================ */
router.get("/stores", async (req, res) => {
  try {
    const { status = "pending", q = "", page = 1, limit = 100 } = req.query;

    const filter = {};
    if (status && status !== "all") filter.status = status;
    if (q) {
      const rx = { $regex: q, $options: "i" };
      filter.$or = [{ shopName: rx }, { slug: rx }, { whatsapp: rx }];
    }

    const safeLimit = Math.min(200, Math.max(1, Number(limit)));
    const safePage = Math.max(1, Number(page));
    const skip = (safePage - 1) * safeLimit;

    const [total, stores] = await Promise.all([
      Store.countDocuments(filter),
      Store.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(safeLimit)
        .populate("sellerId", "fullName email phone plan")
        .lean(),
    ]);

    res.json({
      stores,
      total,
      page: safePage,
      pages: Math.max(1, Math.ceil(total / safeLimit)),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get("/stores/pending-count", async (req, res) => {
  try {
    const count = await Store.countDocuments({ status: "pending" });
    res.json({ count });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.patch("/stores/:id/approve", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid store id" });
    }
    const store = await Store.findById(req.params.id);
    if (!store) return res.status(404).json({ message: "Store not found" });

    store.status = "approved";
    store.approvedAt = new Date();
    store.approvedBy = req.user._id;
    store.rejectedAt = null;
    store.rejectedBy = null;
    store.rejectionReason = "";
    store.isPublic = true;
    await store.save();

    await logActivity({
      action: "store.approved",
      summary: `Approved store "${store.shopName}" (${store.slug}).`,
      actor: req.user,
      target: null,
      meta: { storeId: store._id, slug: store.slug, sellerId: store.sellerId },
    });

    res.json({ store: store.toObject() });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.patch("/stores/:id/reject", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid store id" });
    }
    const reason = String(req.body?.reason || "").trim();
    if (reason.length < 10) {
      return res.status(400).json({
        message: "Please provide a clear reason (at least 10 characters).",
      });
    }

    const store = await Store.findById(req.params.id);
    if (!store) return res.status(404).json({ message: "Store not found" });

    store.status = "rejected";
    store.rejectedAt = new Date();
    store.rejectedBy = req.user._id;
    store.rejectionReason = reason;
    store.isPublic = false;
    await store.save();

    await logActivity({
      action: "store.rejected",
      summary: `Rejected store "${store.shopName}" (${store.slug}). Reason: ${reason}`,
      actor: req.user,
      target: null,
      meta: { storeId: store._id, slug: store.slug, reason },
    });

    res.json({ store: store.toObject() });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

/* ================================================================
   ACTIVITY / HISTORY
   ================================================================ */
router.get("/history", async (req, res) => {
  try {
    const { q = "", action, targetId, from, to, page = 1, limit = 100 } = req.query;

    const filter = {};
    if (action) filter.action = action;
    if (targetId && mongoose.Types.ObjectId.isValid(targetId)) {
      filter.targetId = targetId;
    }
    if (q) {
      filter.$or = [
        { summary: { $regex: q, $options: "i" } },
        { actorEmail: { $regex: q, $options: "i" } },
        { targetEmail: { $regex: q, $options: "i" } },
        { targetName: { $regex: q, $options: "i" } },
      ];
    }
    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = new Date(from);
      if (to) filter.createdAt.$lte = new Date(to);
    }

    const safeLimit = Math.min(500, Math.max(1, Number(limit)));
    const safePage = Math.max(1, Number(page));
    const skip = (safePage - 1) * safeLimit;

    const [total, entries] = await Promise.all([
      ActivityLog.countDocuments(filter),
      ActivityLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(safeLimit).lean(),
    ]);

    res.json({
      entries,
      total,
      page: safePage,
      pages: Math.max(1, Math.ceil(total / safeLimit)),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.delete("/history/:id", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid entry id" });
    }
    const removed = await ActivityLog.findByIdAndDelete(req.params.id);
    if (!removed) return res.status(404).json({ message: "Entry not found" });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.delete("/history", async (req, res) => {
  try {
    const filter = {};
    if (req.query.before) filter.createdAt = { $lt: new Date(req.query.before) };
    const result = await ActivityLog.deleteMany(filter);
    res.json({ ok: true, deleted: result.deletedCount });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

/* ================================================================
   PLATFORM STATS
   ================================================================ */
router.get("/stats", async (req, res) => {
  try {
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      blockedUsers,
      adminUsers,
      totalStores,
      approvedStores,
      pendingStores,
      totalOrders,
      splitOrders,
      escrowOrders,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isBlocked: true }),
      User.countDocuments({ role: "admin" }),
      Store.countDocuments(),
      Store.countDocuments({ status: "approved" }),
      Store.countDocuments({ status: "pending" }),
      Order.countDocuments(),
      Order.countDocuments({ paymentModel: "split" }),
      Order.countDocuments({ paymentModel: "escrow_transfer" }),
    ]);

    const planIds = PLAN_CATALOG.map((p) => p.id);
    const planCounts = await User.aggregate([
      { $match: { role: "seller" } },
      { $group: { _id: "$plan", count: { $sum: 1 } } },
    ]);
    const planMap = planIds.reduce((acc, id) => ({ ...acc, [id]: 0 }), {});
    for (const row of planCounts) if (row._id) planMap[row._id] = row.count;
    const paidSellers =
      planMap.daily + planMap.weekly + planMap.monthly + planMap.yearly;

    const autoRenewCount = await User.countDocuments({
      role: "seller",
      autoRenew: true,
      plan: { $in: ["daily", "weekly", "monthly", "yearly"] },
    });

    const orderAgg = await Order.aggregate([
      {
        $group: {
          _id: null,
          volume: { $sum: "$totalGHS" },
          commission: { $sum: "$commissionGHS" },
          payouts: { $sum: "$sellerPayoutGHS" },
          splitVolume: {
            $sum: {
              $cond: [
                { $eq: ["$paymentModel", "split"] },
                "$totalGHS",
                0,
              ],
            },
          },
          escrowVolume: {
            $sum: {
              $cond: [
                { $ne: ["$paymentModel", "split"] },
                "$totalGHS",
                0,
              ],
            },
          },
        },
      },
    ]);
    const oMoney = orderAgg[0] || {
      volume: 0,
      commission: 0,
      payouts: 0,
      splitVolume: 0,
      escrowVolume: 0,
    };

    const [revAll, revWeek, revMonth, revByPlan] = await Promise.all([
      Payment.aggregate([{ $group: { _id: null, total: { $sum: "$amountGHS" }, count: { $sum: 1 } } }]),
      Payment.aggregate([
        { $match: { createdAt: { $gte: weekAgo } } },
        { $group: { _id: null, total: { $sum: "$amountGHS" }, count: { $sum: 1 } } },
      ]),
      Payment.aggregate([
        { $match: { createdAt: { $gte: monthAgo } } },
        { $group: { _id: null, total: { $sum: "$amountGHS" }, count: { $sum: 1 } } },
      ]),
      Payment.aggregate([
        { $group: { _id: "$planId", total: { $sum: "$amountGHS" }, count: { $sum: 1 } } },
      ]),
    ]);

    const revenueAll = revAll[0] || { total: 0, count: 0 };
    const revenueWeek = revWeek[0] || { total: 0, count: 0 };
    const revenueMonth = revMonth[0] || { total: 0, count: 0 };

    const revenueByPlan = planIds.reduce(
      (acc, id) => ({ ...acc, [id]: { total: 0, count: 0 } }),
      {}
    );
    for (const row of revByPlan) {
      if (row._id && revenueByPlan[row._id]) {
        revenueByPlan[row._id] = { total: row.total, count: row.count };
      }
    }

    res.json({
      users: { total: totalUsers, blocked: blockedUsers, admins: adminUsers },
      stores: totalStores,
      storesApproved: approvedStores,
      storesPending: pendingStores,
      orders: totalOrders,
      paymentModels: {
        splitOrders,
        escrowOrders,
        splitVolumeGHS: oMoney.splitVolume,
        escrowVolumeGHS: oMoney.escrowVolume,
      },
      money: {
        volumeGHS: oMoney.volume,
        commissionGHS: oMoney.commission,
        sellerPayoutGHS: oMoney.payouts,
      },
      plans: {
        counts: planMap,
        paidSellers,
        autoRenew: autoRenewCount,
        revenue: {
          allTimeGHS: revenueAll.total,
          allTimeCount: revenueAll.count,
          last7GHS: revenueWeek.total,
          last7Count: revenueWeek.count,
          last30GHS: revenueMonth.total,
          last30Count: revenueMonth.count,
          byPlan: revenueByPlan,
        },
      },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

/* ================================================================
   PLAN CATALOG + REVENUE SERIES
   ================================================================ */
router.get("/plans", (req, res) => {
  res.json({ plans: PLAN_CATALOG });
});

router.get("/revenue/series", async (req, res) => {
  try {
    const days = Math.min(120, Math.max(1, Number(req.query.days) || 30));
    const from = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    from.setHours(0, 0, 0, 0);

    const planSeries = await Payment.aggregate([
      { $match: { createdAt: { $gte: from } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          total: { $sum: "$amountGHS" },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const orderSeries = await Order.aggregate([
      { $match: { createdAt: { $gte: from } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          volume: { $sum: "$totalGHS" },
          commission: { $sum: "$commissionGHS" },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const dates = [];
    for (let i = 0; i < days; i++) {
      const d = new Date(from.getTime() + i * 24 * 60 * 60 * 1000);
      dates.push(d.toISOString().slice(0, 10));
    }

    const planMap = Object.fromEntries(planSeries.map((r) => [r._id, r]));
    const orderMap = Object.fromEntries(orderSeries.map((r) => [r._id, r]));

    const series = dates.map((date) => ({
      date,
      planRevenue: planMap[date]?.total || 0,
      planPayments: planMap[date]?.count || 0,
      orderVolume: orderMap[date]?.volume || 0,
      orderCommission: orderMap[date]?.commission || 0,
      orderCount: orderMap[date]?.count || 0,
    }));

    res.json({ days, series });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

/* ================================================================
   COMMISSIONS — dedicated aggregation

   Query params (all optional):
     from   ISO date, inclusive lower bound on order.createdAt
     to     ISO date, inclusive upper bound on order.createdAt
     by     "seller" (default) | "day"
            seller → one row per seller with totals
            day    → one row per calendar day with totals

   The seller aggregation is what powers /admin/commissions.
   The day aggregation is a lightweight time-series the admin
   dashboard can chart without a second endpoint.
   ================================================================ */
router.get("/commissions", async (req, res) => {
  try {
    /* ---------- date filter ---------- */
    const dateFilter = {};
    if (req.query.from) {
      const d = new Date(req.query.from);
      if (!Number.isNaN(d.getTime())) dateFilter.$gte = d;
    }
    if (req.query.to) {
      const d = new Date(req.query.to);
      if (!Number.isNaN(d.getTime())) dateFilter.$lte = d;
    }
    const hasDateFilter = Object.keys(dateFilter).length > 0;

    const match = {
      paymentStatus: "paid",
      commissionGHS: { $gt: 0 },
    };
    if (hasDateFilter) match.createdAt = dateFilter;

    /* ---------- aggregate by seller (default) ---------- */
    const by = req.query.by === "day" ? "day" : "seller";

    if (by === "day") {
      const rows = await Order.aggregate([
        { $match: match },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
            orders: { $sum: 1 },
            commission: { $sum: "$commissionGHS" },
            splitCommission: {
              $sum: {
                $cond: [
                  { $eq: ["$paymentModel", "split"] },
                  "$commissionGHS",
                  0,
                ],
              },
            },
            escrowCommission: {
              $sum: {
                $cond: [
                  { $ne: ["$paymentModel", "split"] },
                  "$commissionGHS",
                  0,
                ],
              },
            },
          },
        },
        { $sort: { _id: 1 } },
      ]);

      return res.json({
        by: "day",
        days: rows.map((r) => ({
          date: r._id,
          orders: r.orders,
          commission: r.commission,
          splitCommission: r.splitCommission,
          escrowCommission: r.escrowCommission,
        })),
      });
    }

    /* ---------- aggregate by seller ---------- */
    const rows = await Order.aggregate([
      { $match: match },
      {
        $group: {
          _id: "$sellerId",
          orders: { $sum: 1 },
          commission: { $sum: "$commissionGHS" },
          splitCommission: {
            $sum: {
              $cond: [
                { $eq: ["$paymentModel", "split"] },
                "$commissionGHS",
                0,
              ],
            },
          },
          escrowCommission: {
            $sum: {
              $cond: [
                { $ne: ["$paymentModel", "split"] },
                "$commissionGHS",
                0,
              ],
            },
          },
          last: { $max: "$createdAt" },
        },
      },
      { $sort: { commission: -1 } },
    ]);

    // Enrich with store name + seller name/email.
    const sellerIds = rows.map((r) => r._id);
    const [stores, sellers] = await Promise.all([
      Store.find({ sellerId: { $in: sellerIds } })
        .select("sellerId shopName")
        .lean(),
      User.find({ _id: { $in: sellerIds } })
        .select("fullName email")
        .lean(),
    ]);

    const storeMap = new Map();
    for (const s of stores) {
      if (!storeMap.has(String(s.sellerId))) {
        storeMap.set(String(s.sellerId), s.shopName);
      }
    }
    const sellerMap = new Map(
      sellers.map((u) => [String(u._id), u])
    );

    const enriched = rows.map((r) => {
      const u = sellerMap.get(String(r._id)) || {};
      return {
        _id: r._id,
        orders: r.orders,
        commission: r.commission,
        splitCommission: r.splitCommission,
        escrowCommission: r.escrowCommission,
        last: r.last,
        storeName: storeMap.get(String(r._id)) || "—",
        sellerName: u.fullName || "—",
        sellerEmail: u.email || "—",
      };
    });

    res.json({
      by: "seller",
      sellers: enriched,
      total: enriched.length,
      totals: {
        commission: enriched.reduce((s, r) => s + r.commission, 0),
        orders: enriched.reduce((s, r) => s + r.orders, 0),
      },
    });
  } catch (err) {
    console.error("[admin/commissions]", err);
    res.status(500).json({ message: "Could not load commissions." });
  }
});

/* ================================================================
   ADMIN ORDERS
   ================================================================ */
router.get("/orders", async (req, res) => {
  try {
    const {
      status = "",
      paymentStatus = "",
      payout = "",
      paymentModel = "",
      page = 1,
      limit = 30,
      q = "",
    } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (paymentStatus) filter.paymentStatus = paymentStatus;
    if (payout) filter.payoutStatus = payout;
    if (paymentModel) filter.paymentModel = paymentModel;
    if (q) {
      filter.$or = [
        { paymentRef: new RegExp(q, "i") },
        { buyerEmail: new RegExp(q, "i") },
        { buyerName: new RegExp(q, "i") },
        { sellerId: q },
      ];
    }
    const safeLimit = Math.min(200, Math.max(1, Number(limit)));
    const safePage = Math.max(1, Number(page));
    const skip = (safePage - 1) * safeLimit;

    const [orders, total] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(safeLimit).lean(),
      Order.countDocuments(filter),
    ]);

    // Give the caller the commission for the current page too — one
    // extra aggregate over the same filter saves a second round-trip
    // when a page loads order rows alongside a commission tally.
    let pageCommissionGHS = 0;
    if (orders.length > 0) {
      const ids = orders.map((o) => o._id);
      const agg = await Order.aggregate([
        { $match: { _id: { $in: ids }, commissionGHS: { $gt: 0 } } },
        { $group: { _id: null, total: { $sum: "$commissionGHS" } } },
      ]);
      pageCommissionGHS = agg[0]?.total || 0;
    }

    return res.json({
      orders,
      total,
      page: safePage,
      pages: Math.max(1, Math.ceil(total / safeLimit)),
      pageCommissionGHS,
    });
  } catch (err) {
    console.error("[admin/orders]", err);
    return res.status(500).json({ message: "Could not list orders." });
  }
});

router.get("/orders/:id", async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).lean();
    if (!order) return res.status(404).json({ message: "Order not found." });
    const seller = await User.findById(order.sellerId).lean();
    return res.json({
      order,
      seller: seller
        ? {
            _id: seller._id,
            email: seller.email,
            fullName: seller.fullName,
            phone: seller.phone,
            momoNetwork: seller.momoNetwork,
            momoNumber: seller.momoNumber,
            momoAccountName: seller.momoAccountName,
            paystackSubaccountCode: seller.paystackSubaccountCode,
            paystackRecipientCode: seller.paystackRecipientCode,
            plan: seller.plan,
            payoutMode: getSellerPayoutMode(seller),
            pendingPayoutGHS: Number(seller.pendingPayoutGHS || 0),
            payoutApproved: !!seller.payoutApproved,
          }
        : null,
    });
  } catch (err) {
    console.error("[admin/orders/:id]", err);
    return res.status(500).json({ message: "Could not load order." });
  }
});

router.post("/orders/:id/force-settle", async (req, res) => {
  return res.status(400).json({
    message:
      "Use POST /api/orders/:id/force-settle (admin route is aliased there).",
  });
});

/* ---------------------------------------------------------------
   POST /api/admin/orders/:id/force-reset-payout
   --------------------------------------------------------------- */
router.post("/orders/:id/force-reset-payout", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid order id." });
    }
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: "Order not found." });

    if (order.paymentModel === "split" && order.payoutStatus === "releasing") {
      return res.status(409).json({
        message:
          "This is a split order currently being settled by Paystack. Do not force-reset — check Paystack's dashboard for the transfer, or wait for the reconcile sweep (30 min).",
        payoutStatus: order.payoutStatus,
        paymentModel: order.paymentModel,
      });
    }

    const note = String(req.body?.note || "").trim() || "Force-reset by admin";
    const targetStatus =
      req.body?.targetStatus === "failed" ? "failed" : "accrued";

    const seller = await User.findById(order.sellerId);
    if (!seller) return res.status(404).json({ message: "Seller not found." });

    const amountGHS = Number(order.sellerPayoutGHS || 0);
    const restoreMoney = targetStatus === "accrued" && amountGHS > 0;

    if (restoreMoney) {
      seller.pendingPayoutGHS = Number(
        (Number(seller.pendingPayoutGHS || 0) + amountGHS).toFixed(2)
      );
      if (!Array.isArray(seller.pendingPayoutBreakdown)) {
        seller.pendingPayoutBreakdown = [];
      }
      seller.pendingPayoutBreakdown.push({
        network: seller.momoNetwork || "",
        accountNumber: seller.momoNumber || "",
        accountName: seller.momoAccountName || "",
        recipientCode: seller.paystackRecipientCode || "",
        amountGHS,
        lastAccruedAt: new Date(),
        orderRefs: [order.paymentRef || String(order._id)],
      });
      await seller.save();
    }

    order.payoutStatus = targetStatus;
    order.payoutReference = "";
    order.releasedByTransferRef = "";
    order.payoutAt = null;
    order.payoutError =
      targetStatus === "failed"
        ? `${note} — written off, no retry`
        : `${note} — re-queued for payout`;
    if (targetStatus === "accrued") {
      order.accruedAt = new Date();
    }
    order.statusHistory.push({
      status: order.status,
      by: "admin",
      note: `${note} → payoutStatus=${targetStatus}${
        restoreMoney ? ` (restored GHS ${amountGHS.toFixed(2)} to seller bucket)` : ""
      }`,
      at: new Date(),
    });
    await order.save();

    await logActivity({
      action: "order.payout_force_reset",
      summary: `Force-reset payout for order ${order.paymentRef || order._id} → ${targetStatus}${
        restoreMoney ? ` (restored GHS ${amountGHS.toFixed(2)})` : ""
      }. Note: ${note}`,
      actor: req.user,
      target: seller,
      meta: {
        orderId: order._id,
        paymentRef: order.paymentRef,
        targetStatus,
        restoreMoney,
        amountGHS: restoreMoney ? amountGHS : 0,
        note,
      },
    });

    return res.json({
      ok: true,
      order: {
        _id: order._id,
        paymentRef: order.paymentRef,
        payoutStatus: order.payoutStatus,
        payoutError: order.payoutError,
      },
      seller: {
        _id: seller._id,
        pendingPayoutGHS: Number(seller.pendingPayoutGHS || 0),
      },
      restoredToBucketGHS: restoreMoney ? amountGHS : 0,
    });
  } catch (err) {
    console.error("[admin/orders/force-reset-payout]", err);
    return res
      .status(500)
      .json({ message: err.message || "Could not reset order." });
  }
});

/* ---------------------------------------------------------------
   POST /api/admin/repair-stuck-payouts — DEPRECATED.
   --------------------------------------------------------------- */
router.post("/repair-stuck-payouts", async (req, res) => {
  return res.status(410).json({
    message:
      "This endpoint is deprecated. Use POST /api/admin/orders/:id/force-reset-payout for each order you want to reset.",
    deprecated: true,
  });
});

/* ================================================================
   ADMIN — PAYOUT MANAGEMENT
   ================================================================ */

router.get("/payouts/sellers", async (req, res) => {
  try {
    const { status = "all", q = "" } = req.query;

    const filter = { role: "seller", paystackRecipientCode: { $ne: "" } };
    if (status === "approved") filter.payoutApproved = true;
    if (status === "pending") filter.payoutApproved = false;
    if (q) {
      const rx = { $regex: q, $options: "i" };
      filter.$or = [
        { fullName: rx },
        { email: rx },
        { momoNumber: rx },
        { momoAccountName: rx },
      ];
    }

    const sellers = await User.find(filter)
      .select(
        "fullName email phone momoNetwork momoNumber momoAccountName " +
          "paystackSubaccountCode paystackRecipientCode " +
          "pendingPayoutGHS payoutApproved payoutApprovedAt " +
          "payoutApprovedNote paystackAccountVerified " +
          "paystackAccountVerifiedAt lastPayoutAt lastPayoutAmountGHS " +
          "withdrawalHistory"
      )
      .sort({ payoutApproved: 1, createdAt: -1 })
      .limit(200)
      .lean();

    const liveStatus = new Map();
    const withSub = sellers.filter((s) => s.paystackSubaccountCode);

    for (let i = 0; i < withSub.length; i += 10) {
      const chunk = withSub.slice(i, i + 10);
      await Promise.all(
        chunk.map(async (s) => {
          try {
            const st = await getSubaccountStatus(s.paystackSubaccountCode);
            liveStatus.set(String(s._id), st);
          } catch (err) {
            console.warn(
              `[admin/payouts/sellers] verify ${s.paystackSubaccountCode} failed:`,
              err?.message
            );
            liveStatus.set(String(s._id), null);
          }
        })
      );
    }

    const enriched = sellers.map((s) => {
      const live = liveStatus.get(String(s._id));
      const isVerified = live ? live.isVerified : !!s.paystackAccountVerified;

      if (live && live.isVerified !== s.paystackAccountVerified) {
        User.updateOne(
          { _id: s._id },
          {
            $set: {
              paystackAccountVerified: live.isVerified,
              paystackAccountVerifiedAt: new Date(),
            },
          }
        ).catch(() => {});
      }

      const pendingCount = (s.withdrawalHistory || []).filter(
        (w) => w.status === "pending"
      ).length;

      return {
        _id: s._id,
        fullName: s.fullName,
        email: s.email,
        phone: s.phone,
        momoNetwork: s.momoNetwork,
        momoNumber: s.momoNumber,
        momoAccountName: s.momoAccountName,
        paystackSubaccountCode: s.paystackSubaccountCode,
        paystackRecipientCode: s.paystackRecipientCode,
        pendingPayoutGHS: Number(s.pendingPayoutGHS || 0),
        payoutMode: getSellerPayoutMode(s),
        payoutApproved: !!s.payoutApproved,
        payoutApprovedAt: s.payoutApprovedAt,
        payoutApprovedNote: s.payoutApprovedNote || "",
        paystackAccountVerified: isVerified,
        paystackAccountVerifiedAt: s.paystackAccountVerifiedAt,
        lastSettledPayoutAt: s.lastPayoutAt,
        lastSettledPayoutAmountGHS: Number(s.lastPayoutAmountGHS || 0),
        lastPayoutAt: s.lastPayoutAt,
        lastPayoutAmountGHS: Number(s.lastPayoutAmountGHS || 0),
        withdrawalCount: Array.isArray(s.withdrawalHistory)
          ? s.withdrawalHistory.length
          : 0,
        pendingWithdrawalCount: pendingCount,
      };
    });

    return res.json({ sellers: enriched });
  } catch (err) {
    console.error("[admin/payouts/sellers]", err);
    return res
      .status(500)
      .json({ message: err.message || "Could not load sellers." });
  }
});

router.post("/payouts/sellers/:id/approve", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid seller id." });
    }

    const seller = await User.findById(req.params.id);
    if (!seller) return res.status(404).json({ message: "Seller not found." });
    if (!seller.paystackRecipientCode) {
      return res.status(400).json({
        message:
          "Seller has not set up a MoMo payout account yet. Ask them to add their details first.",
      });
    }

    const note = String(req.body?.note || "").trim();
    const forceApprove = !!req.body?.forceApprove;

    let liveVerified = seller.paystackAccountVerified;
    try {
      const st = await getSubaccountStatus(seller.paystackSubaccountCode);
      liveVerified = st.isVerified;
      seller.paystackAccountVerified = st.isVerified;
      seller.paystackAccountVerifiedAt = new Date();
    } catch (err) {
      console.warn(
        "[admin/payouts/approve] live verify failed (non-fatal):",
        err?.message
      );
    }

    if (!liveVerified && !forceApprove) {
      await seller.save();
      return res.status(409).json({
        message:
          "This seller's MoMo account is not yet verified by the payment provider. " +
          "You can re-check after a few minutes, or use forceApprove to enable withdrawals anyway.",
        paystackAccountVerified: false,
        canForceApprove: true,
      });
    }

    seller.payoutApproved = true;
    seller.payoutApprovedAt = new Date();
    seller.payoutApprovedBy = req.user._id;
    seller.payoutApprovedNote = note;
    await seller.save();

    await logActivity({
      action: "seller.payout_approved",
      summary: `Approved payouts for ${seller.fullName || seller.email}${
        forceApprove ? " (forced)" : ""
      }${note ? ` — ${note}` : ""}.`,
      actor: req.user,
      target: seller,
      meta: {
        forceApprove,
        paystackAccountVerified: liveVerified,
        momoNetwork: seller.momoNetwork,
        momoNumber: seller.momoNumber,
        payoutMode: getSellerPayoutMode(seller),
      },
    });

    return res.json({
      ok: true,
      seller: {
        _id: seller._id,
        payoutApproved: seller.payoutApproved,
        payoutApprovedAt: seller.payoutApprovedAt,
        paystackAccountVerified: seller.paystackAccountVerified,
        payoutMode: getSellerPayoutMode(seller),
      },
    });
  } catch (err) {
    console.error("[admin/payouts/approve]", err);
    return res
      .status(500)
      .json({ message: err.message || "Could not approve seller." });
  }
});

router.post("/payouts/sellers/:id/revoke", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid seller id." });
    }
    const reason = String(req.body?.reason || "").trim();

    const seller = await User.findById(req.params.id);
    if (!seller) return res.status(404).json({ message: "Seller not found." });

    seller.payoutApproved = false;
    seller.payoutApprovedNote = reason;
    await seller.save();

    await logActivity({
      action: "seller.payout_revoked",
      summary: `Revoked payouts for ${seller.fullName || seller.email}${
        reason ? ` — ${reason}` : ""
      }.`,
      actor: req.user,
      target: seller,
      meta: { reason },
    });

    return res.json({ ok: true });
  } catch (err) {
    console.error("[admin/payouts/revoke]", err);
    return res
      .status(500)
      .json({ message: err.message || "Could not revoke seller." });
  }
});

router.post("/payouts/sellers/:id/delete", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid seller id." });
    }

    const seller = await User.findById(req.params.id);
    if (!seller) return res.status(404).json({ message: "Seller not found." });

    const reason = String(req.body?.reason || "").trim();
    const force = !!req.body?.force;

    if (!force) {
      const inFlight = await Order.countDocuments({
        sellerId: seller._id,
        paymentModel: "split",
        payoutStatus: { $in: ["held", "releasing"] },
      });
      if (inFlight > 0) {
        return res.status(409).json({
          message: `This seller has ${inFlight} split order${
            inFlight === 1 ? "" : "s"
          } still being settled by Paystack. Wait for them to complete before deleting the payout account, or resend with force: true.`,
          inFlightSplitOrders: inFlight,
          canForce: true,
        });
      }
    }

    const recipientCode = String(seller.paystackRecipientCode || "").trim();
    if (recipientCode) {
      try {
        await deactivateTransferRecipient(recipientCode);
      } catch (err) {
        console.warn(
          `[admin/payouts/delete] Paystack recipient deactivation failed for ${recipientCode}:`,
          err?.message
        );
      }
    }

    seller.payoutApproved = false;
    seller.payoutApprovedAt = null;
    seller.payoutApprovedBy = null;
    seller.payoutApprovedNote = "";
    seller.paystackSubaccountCode = "";
    seller.paystackRecipientCode = "";
    seller.paystackAccountVerified = false;
    seller.paystackAccountVerifiedAt = null;
    seller.momoNetwork = "";
    seller.momoNumber = "";
    seller.momoAccountName = "";
    await seller.save();

    await logActivity({
      action: "seller.payout_deleted",
      summary: `Deleted payout account for ${seller.fullName || seller.email}${
        reason ? ` — ${reason}` : ""
      }. Outstanding balance: GHS ${Number(seller.pendingPayoutGHS || 0).toFixed(2)}.`,
      actor: req.user,
      target: seller,
      meta: {
        reason,
        deactivatedRecipient: recipientCode || null,
        remainingBalanceGHS: Number(seller.pendingPayoutGHS || 0),
        forced: force,
      },
    });

    return res.json({
      ok: true,
      message:
        "Payout account deleted. The seller will need to set up a new MoMo account to receive future payouts.",
      remainingBalanceGHS: Number(seller.pendingPayoutGHS || 0),
    });
  } catch (err) {
    console.error("[admin/payouts/delete]", err);
    return res
      .status(500)
      .json({ message: err.message || "Could not delete payout account." });
  }
});

router.post("/payouts/sellers/:id/withdraw", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid seller id." });
    }

    const seller = await User.findById(req.params.id);
    if (!seller) return res.status(404).json({ message: "Seller not found." });

    const payoutMode = getSellerPayoutMode(seller);
    if (payoutMode === "split") {
      return res.status(403).json({
        message:
          "This seller is on split payouts — their earnings are sent directly to their MoMo by Paystack. No manual withdrawal is needed or possible.",
        payoutMode: "split",
      });
    }

    if (!seller.payoutApproved) {
      return res.status(400).json({
        message: "Approve this seller's payout account before withdrawing on their behalf.",
      });
    }

    const pending = Number(seller.pendingPayoutGHS || 0);
    let amountGHS = Number(req.body?.amountGHS);
    if (!Number.isFinite(amountGHS) || amountGHS <= 0) amountGHS = pending;
    amountGHS = Number(amountGHS.toFixed(2));

    const flush = await tryFlushSellerPayout(seller, {
      amountGHS,
      initiatedBy: "admin",
    });

    if (!flush.flushed) {
      const httpStatus =
        flush.reason === "platform_balance_low" ||
        flush.reason === "transfer_approval_required"
          ? 503
          : 502;
      return res.status(httpStatus).json({
        message:
          flush.reason === "platform_balance_low"
            ? "Platform Paystack balance is too low to cover this transfer. Top up and retry."
            : flush.reason === "transfer_approval_required"
            ? "Paystack is asking for OTP confirmation on this transfer. Approve it in the Paystack dashboard, or disable Transfer Approvals."
            : `Withdrawal failed: ${flush.reason}`,
        reason: flush.reason,
        error: flush.error || null,
      });
    }

    await logActivity({
      action: "seller.payout_manual_withdraw",
      summary: `Admin initiated GHS ${flush.amountGHS.toFixed(
        2
      )} payout for ${seller.fullName || seller.email}${
        req.body?.note ? ` — ${req.body.note}` : ""
      }. Awaiting Paystack confirmation.`,
      actor: req.user,
      target: seller,
      meta: {
        amountGHS: flush.amountGHS,
        transferCode: flush.transferCode,
        reference: flush.reference,
        pending: true,
      },
    });

    return res.status(202).json({
      ok: true,
      pending: true,
      message: `GHS ${flush.amountGHS.toFixed(
        2
      )} payout initiated for ${seller.fullName || seller.email}. Awaiting Paystack confirmation.`,
      amountGHS: flush.amountGHS,
      transferCode: flush.transferCode,
      reference: flush.reference,
      affectedOrders: flush.affectedOrders || 0,
    });
  } catch (err) {
    console.error("[admin/payouts/manual-withdraw]", err);
    return res
      .status(500)
      .json({ message: err.message || "Could not withdraw." });
  }
});

router.get("/payouts/balance", async (req, res) => {
  try {
    const bal = await getPaystackBalance();
    return res.json(bal);
  } catch (err) {
    console.error("[admin/payouts/balance]", err);
    return res
      .status(502)
      .json({ message: err.message || "Could not fetch platform balance." });
  }
});

router.get("/payouts/pending-transfers", async (req, res) => {
  try {
    const sellers = await User.find({
      "withdrawalHistory.status": "pending",
    })
      .select("fullName email withdrawalHistory")
      .limit(200)
      .lean();

    const rows = [];
    for (const s of sellers) {
      for (const w of s.withdrawalHistory || []) {
        if (w.status !== "pending") continue;
        rows.push({
          sellerId: s._id,
          sellerEmail: s.email,
          sellerName: s.fullName,
          amountGHS: Number(w.amountGHS || 0),
          requestedAt: w.requestedAt,
          transferCode: w.transferCode || "",
          reference: w.reference || "",
          initiatedBy: w.initiatedBy || "seller",
        });
      }
    }

    rows.sort(
      (a, b) =>
        new Date(b.requestedAt || 0) - new Date(a.requestedAt || 0)
    );

    return res.json({ transfers: rows, total: rows.length });
  } catch (err) {
    console.error("[admin/payouts/pending-transfers]", err);
    return res
      .status(500)
      .json({ message: "Could not load pending transfers." });
  }
});

router.get("/payouts/mismatches", async (req, res) => {
  try {
    const now = new Date();
    const staleAccrual = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const stuckReleasing = new Date(now.getTime() - 60 * 60 * 1000);
    const pendingTooLong = new Date(now.getTime() - 60 * 60 * 1000);

    const [failed, heldTooLong, staleAccrued, stuckReleasingOrders, pendingHistory] =
      await Promise.all([
        Order.find({
          payoutStatus: "failed",
          paymentStatus: "paid",
        })
          .sort({ updatedAt: -1 })
          .limit(100)
          .lean(),
        Order.find({
          payoutStatus: "held",
          paymentStatus: "paid",
          buyerConfirmedAt: { $ne: null },
          sellerConfirmedAt: { $ne: null },
          updatedAt: { $lte: staleAccrual },
        })
          .sort({ updatedAt: -1 })
          .limit(100)
          .lean(),
        Order.find({
          payoutStatus: "accrued",
          updatedAt: { $lte: staleAccrual },
        })
          .sort({ updatedAt: -1 })
          .limit(100)
          .lean(),
        Order.find({
          payoutStatus: "releasing",
          updatedAt: { $lte: stuckReleasing },
        })
          .sort({ updatedAt: -1 })
          .limit(100)
          .lean(),
        User.find({
          "withdrawalHistory.status": "pending",
          "withdrawalHistory.requestedAt": { $lte: pendingTooLong },
        })
          .select("fullName email withdrawalHistory")
          .limit(100)
          .lean(),
      ]);

    const pendingTransfersRows = [];
    for (const s of pendingHistory) {
      for (const w of s.withdrawalHistory || []) {
        if (w.status !== "pending") continue;
        if (!w.requestedAt) continue;
        if (new Date(w.requestedAt).getTime() > pendingTooLong.getTime())
          continue;
        pendingTransfersRows.push({
          sellerId: s._id,
          sellerEmail: s.email,
          sellerName: s.fullName,
          amountGHS: Number(w.amountGHS || 0),
          requestedAt: w.requestedAt,
          transferCode: w.transferCode || "",
          reference: w.reference || "",
          initiatedBy: w.initiatedBy || "seller",
        });
      }
    }

    const base = (o) => ({
      orderId: o._id,
      paymentRef: o.paymentRef,
      sellerId: o.sellerId,
      amountGHS: o.sellerPayoutGHS,
      since: o.updatedAt,
      paymentModel: o.paymentModel,
      transferCode: o.payoutReference || "",
    });

    return res.json({
      failed: failed.map((o) => ({ ...base(o), reason: o.payoutError || "Unknown" })),
      heldTooLong: heldTooLong.map(base),
      staleAccrued: staleAccrued.map(base),
      stuckReleasing: stuckReleasingOrders.map(base),
      pendingTooLong: pendingTransfersRows,
    });
  } catch (err) {
    console.error("[admin/payouts/mismatches]", err);
    return res
      .status(500)
      .json({ message: "Could not load payout mismatches." });
  }
});

router.post("/payouts/sweep-now", async (req, res) => {
  try {
    const result = await runOrderSweep();
    await logActivity({
      action: "payout.sweep_triggered",
      summary: `Manual payout sweep: ${result.flushedSellers} seller${
        result.flushedSellers === 1 ? "" : "s"
      } flushed, ${result.autoConfirmed} auto-confirmed, ${result.reconciled} reconciled, ${result.retriedStuck} retried.`,
      actor: req.user,
      meta: result,
    });
    return res.json({ ok: true, ...result });
  } catch (err) {
    console.error("[admin/payouts/sweep-now]", err);
    return res
      .status(500)
      .json({ message: err.message || "Could not run sweep." });
  }
});

/* ================================================================
   ADMIN — REFERRALS
   ================================================================ */

/*
  NOTE: `listReferralEarnings`, `adminListReferrals`, and
  `adminGetReferralFull` live in lib/referrals.js. Import them at
  the top of this file:

    import {
      listReferralEarnings,
      adminListReferrals,
      adminGetReferralFull,
    } from "../lib/referrals.js";

  The old route `GET /referrals/:id/earnings` is intentionally
  RENAMED to `GET /referrals/referrer/:userId/earnings` so it can
  coexist with the new `GET /referrals/:referralId/earnings` route
  (which expects a REFERRAL id, not a referrer user id).
*/

/**
 * GET /api/admin/referrals
 * Query: q, status ("active"|"revoked"|""), referrerId, page, limit
 *
 * Delegates to adminListReferrals() in lib/referrals.js so the
 * filter logic stays in one place and the search works across the
 * full dataset, not just the current page.
 */
router.get("/referrals", async (req, res) => {
  try {
    const { q = "", status = "", referrerId = "", page = 1, limit = 100 } =
      req.query;
    const result = await adminListReferrals({
      q: String(q || "").trim(),
      status: String(status || "").trim(),
      referrerId: String(referrerId || "").trim(),
      page,
      limit,
    });
    return res.json(result);
  } catch (err) {
    console.error("[admin/referrals] list failed:", err);
    return res
      .status(500)
      .json({ message: err.message || "Could not load referrals." });
  }
});

/**
 * GET /api/admin/referrals/:referralId
 * Full detail for one referral: referrer + referee + signup link +
 * plan + every earning row. This is what the admin detail drawer
 * calls.
 */
router.get("/referrals/:referralId", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.referralId)) {
      return res.status(400).json({ message: "Invalid referral id." });
    }
    const detail = await adminGetReferralFull(req.params.referralId);
    if (!detail) {
      return res.status(404).json({ message: "Referral not found." });
    }
    return res.json(detail);
  } catch (err) {
    console.error("[admin/referrals/:referralId]", err);
    return res
      .status(500)
      .json({ message: err.message || "Could not load referral." });
  }
});

/**
 * GET /api/admin/referrals/:referralId/earnings
 * All ReferralEarning rows attached to one referral.
 */
router.get("/referrals/:referralId/earnings", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.referralId)) {
      return res.status(400).json({ message: "Invalid referral id." });
    }
    const limit = Math.min(Number(req.query.limit) || 200, 500);
    const items = await ReferralEarning.find({
      referralId: req.params.referralId,
    })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    return res.json({ items, total: items.length });
  } catch (err) {
    console.error("[admin/referrals/:referralId/earnings]", err);
    return res
      .status(500)
      .json({ message: err.message || "Could not load earnings." });
  }
});

/**
 * GET /api/admin/referrals/referrer/:userId/earnings
 * All ReferralEarning rows earned BY a specific referrer (user id).
 * This is the OLD `/referrals/:id/earnings` route, renamed so it
 * doesn't collide with the new referral-id-based route above.
 */
router.get("/referrals/referrer/:userId/earnings", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.userId)) {
      return res.status(400).json({ message: "Invalid referrer id." });
    }
    const referrer = await User.findById(req.params.userId)
      .select("fullName email referralCode referralBalanceGHS")
      .lean();
    if (!referrer) {
      return res.status(404).json({ message: "Referrer not found." });
    }

    const limit = Math.min(Number(req.query.limit) || 100, 500);
    const earnings = await listReferralEarnings(referrer._id, { limit });

    return res.json({
      referrer: {
        _id: referrer._id,
        referrerName: referrer.fullName,
        referrerEmail: referrer.email,
        code: referrer.referralCode,
        balanceGHS: Number(referrer.referralBalanceGHS || 0),
      },
      earnings,
    });
  } catch (err) {
    console.error("[admin/referrals/referrer/:userId/earnings]", err);
    return res
      .status(500)
      .json({ message: err.message || "Could not load earnings." });
  }
});

/**
 * POST /api/admin/referrals/:referralId/revoke
 */
router.post("/referrals/:referralId/revoke", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.referralId)) {
      return res.status(400).json({ message: "Invalid referral id." });
    }
    const referral = await Referral.findById(req.params.referralId);
    if (!referral) {
      return res.status(404).json({ message: "Referral not found." });
    }
    if (referral.status === "revoked") {
      return res.json({ ok: true, referral, alreadyRevoked: true });
    }

    const reason = String(req.body?.reason || "").slice(0, 500);
    referral.status = "revoked";
    referral.revokedAt = new Date();
    referral.revokedReason = reason;
    await referral.save();

    await logActivity({
      action: "referral.revoked",
      summary: `Revoked referral ${referral._id} (${referral.code}) — referee ${referral.refereeId}${
        reason ? ` — ${reason}` : ""
      }.`,
      actor: req.user,
      target: null,
      meta: {
        referralId: referral._id,
        referrerId: referral.referrerId,
        refereeId: referral.refereeId,
        code: referral.code,
        reason,
      },
    });

    return res.json({ ok: true, referral });
  } catch (err) {
    console.error("[admin/referrals/:referralId/revoke]", err);
    return res
      .status(500)
      .json({ message: "Could not revoke referral." });
  }
});
export default router;
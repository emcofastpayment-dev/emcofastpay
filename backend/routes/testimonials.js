// backend/routes/testimonials.js
import express from "express";
import mongoose from "mongoose";
import Testimonial from "../models/Testimonial.js";
import Store from "../models/Store.js";
import { protect, adminOnly } from "../middleware/auth.js";

const router = express.Router();

const MIN_QUOTE = 20;
const MAX_QUOTE = 600;

/* ================================================================
   PUBLIC — homepage reads only approved testimonials
   ================================================================ */

/* GET /api/testimonials/public?limit=20
   Returns the featured testimonials ordered by featuredOrder then
   createdAt desc. No auth needed. Cached for 60s at the CDN level by
   the frontend (store.js handles that). */
router.get("/public", async (req, res) => {
  try {
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const rows = await Testimonial.find({ status: "approved" })
      .sort({ featuredOrder: -1, createdAt: -1 })
      .limit(limit)
      .lean();
    return res.json({
      testimonials: rows.map((r) => ({
        _id: r._id,
        authorName: r.authorName,
        authorRole: r.authorRole,
        authorAvatar: r.authorAvatar || null,
        storeSlug: r.storeSlug || null,
        storeName: r.storeName || null,
        quote: r.quote,
        createdAt: r.createdAt,
      })),
    });
  } catch (err) {
    console.error("[testimonials/public]", err.message);
    return res.status(500).json({ message: "Could not load testimonials" });
  }
});

/* ================================================================
   AUTHOR — seller or ambassador manages their own testimonial
   ================================================================ */

/* GET /api/testimonials/mine
   Returns the author's own testimonial (any status) plus a summary
   of what they can do next. If they have no row yet, returns
   { testimonial: null }.
*/
router.get("/mine", protect, async (req, res) => {
  try {
    const role = req.user.role;
    if (role !== "seller" && role !== "ambassador") {
      return res
        .status(403)
        .json({ message: "Only sellers and ambassadors can submit testimonials." });
    }

    const row = await Testimonial.findOne({ authorId: req.user._id })
      .sort({ createdAt: -1 })
      .lean();

    if (!row) {
      return res.json({ testimonial: null });
    }

    return res.json({
      testimonial: {
        _id: row._id,
        quote: row.quote,
        storeSlug: row.storeSlug || null,
        storeName: row.storeName || null,
        status: row.status,
        rejectionReason: row.rejectionReason || "",
        adminNote: row.adminNote || "",
        submittedAt: row.submittedAt,
        lastEditedAt: row.lastEditedAt,
        editCount: row.editCount,
        reviewedAt: row.reviewedAt,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      },
    });
  } catch (err) {
    console.error("[testimonials/mine]", err.message);
    return res.status(500).json({ message: "Could not load your testimonial" });
  }
});

/* POST /api/testimonials
   Body: { quote, storeSlug? }
   Creates a new testimonial with status "pending".

   Rules:
   - Quote must be 20–600 chars.
   - Author must be a seller or ambassador.
   - At most one pending/approved testimonial per author at a time.
     A rejected row does NOT block a new one — the author can either
     edit the rejected row back to pending (see PUT /mine below) or
     delete it (DELETE /mine) and submit fresh.
*/
router.post("/", protect, async (req, res) => {
  try {
    const role = req.user.role;
    if (role !== "seller" && role !== "ambassador") {
      return res
        .status(403)
        .json({ message: "Only sellers and ambassadors can submit testimonials." });
    }

    const rawQuote = String(req.body?.quote || "").trim();
    if (rawQuote.length < MIN_QUOTE) {
      return res
        .status(400)
        .json({ message: `Testimonial must be at least ${MIN_QUOTE} characters.` });
    }
    if (rawQuote.length > MAX_QUOTE) {
      return res
        .status(400)
        .json({ message: `Testimonial must be under ${MAX_QUOTE} characters.` });
    }

    // Block if there's already a pending or approved one
    const existingActive = await Testimonial.findOne({
      authorId: req.user._id,
      status: { $in: ["pending", "approved"] },
    }).lean();
    if (existingActive) {
      return res.status(409).json({
        message:
          existingActive.status === "approved"
            ? "Your testimonial is already live. Edit it to make changes."
            : "You already have a testimonial in review.",
        existing: {
          _id: existingActive._id,
          status: existingActive.status,
        },
      });
    }

    // Optional store link — only sellers can attach one, and only
    // their own store.
    let storeSlug = "";
    let storeName = "";
    const incomingSlug = String(req.body?.storeSlug || "").trim();
    if (role === "seller" && incomingSlug) {
      const store = await Store.findOne({
        slug: incomingSlug,
        sellerId: req.user._id,
      })
        .select("slug shopName")
        .lean();
      if (!store) {
        return res
          .status(400)
          .json({ message: "That store is not yours." });
      }
      storeSlug = store.slug;
      storeName = store.shopName || "";
    }

    // Remove any old rejected row so the new one is clean
    await Testimonial.deleteMany({
      authorId: req.user._id,
      status: "rejected",
    });

    const doc = await Testimonial.create({
      authorId: req.user._id,
      authorRole: role,
      authorName: req.user.fullName || req.user.email || "Emco user",
      authorEmail: req.user.email,
      authorAvatar: req.user.avatarUrl || "",
      storeSlug,
      storeName,
      quote: rawQuote,
      status: "pending",
      submittedAt: new Date(),
      lastEditedAt: new Date(),
    });

    return res.status(201).json({
      ok: true,
      testimonial: doc.toAuthorJSON(),
      message: "Submitted. We'll review it within 48 hours.",
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({
        message: "You already have a testimonial in review.",
      });
    }
    console.error("[testimonials/create]", err.message);
    return res.status(500).json({ message: "Could not submit testimonial" });
  }
});

/* PUT /api/testimonials/mine
   Body: { quote, storeSlug? }

   Edit the author's own testimonial. Allowed in any status:
   - pending  → text changes to an in-review submission (still pending)
   - approved → text changes go back to "pending" (admin re-checks)
   - rejected → text changes reset to "pending" (this is the
                "fix and resubmit" path)
*/
router.put("/mine", protect, async (req, res) => {
  try {
    const role = req.user.role;
    if (role !== "seller" && role !== "ambassador") {
      return res
        .status(403)
        .json({ message: "Only sellers and ambassadors can edit testimonials." });
    }

    const doc = await Testimonial.findOne({ authorId: req.user._id }).sort({
      createdAt: -1,
    });
    if (!doc) {
      return res.status(404).json({ message: "You haven't submitted one yet." });
    }

    const rawQuote = String(req.body?.quote || "").trim();
    if (rawQuote.length < MIN_QUOTE) {
      return res
        .status(400)
        .json({ message: `Testimonial must be at least ${MIN_QUOTE} characters.` });
    }
    if (rawQuote.length > MAX_QUOTE) {
      return res
        .status(400)
        .json({ message: `Testimonial must be under ${MAX_QUOTE} characters.` });
    }

    let storeSlug = doc.storeSlug || "";
    let storeName = doc.storeName || "";
    if (role === "seller") {
      const incomingSlug = String(req.body?.storeSlug || "").trim();
      if (incomingSlug && incomingSlug !== storeSlug) {
        const store = await Store.findOne({
          slug: incomingSlug,
          sellerId: req.user._id,
        })
          .select("slug shopName")
          .lean();
        if (!store) {
          return res
            .status(400)
            .json({ message: "That store is not yours." });
        }
        storeSlug = store.slug;
        storeName = store.shopName || "";
      } else if (!incomingSlug) {
        storeSlug = "";
        storeName = "";
      }
    } else {
      // Ambassadors never attach a store
      storeSlug = "";
      storeName = "";
    }

    doc.quote = rawQuote;
    doc.storeSlug = storeSlug;
    doc.storeName = storeName;

    // Any edit resets status back to pending (except for the case
    // where the text didn't change — we don't want a save that just
    // tweaks the store to re-trigger admin review for no reason.
    // We compare against the last stored quote; if identical and the
    // doc is already pending, we just bump lastEditedAt and return.)
    const textChanged = doc.isModified("quote") || doc.isModified("storeSlug");
    if (textChanged) {
      doc.status = "pending";
      doc.rejectionReason = "";
      doc.adminNote = "";
      doc.reviewedAt = null;
      doc.reviewedBy = null;
      doc.editCount = (doc.editCount || 0) + 1;
    }
    doc.lastEditedAt = new Date();

    await doc.save();

    return res.json({
      ok: true,
      testimonial: doc.toAuthorJSON(),
      message: textChanged
        ? "Updated. Back in review."
        : "Saved.",
    });
  } catch (err) {
    console.error("[testimonials/update-mine]", err.message);
    return res.status(500).json({ message: "Could not update testimonial" });
  }
});

/* DELETE /api/testimonials/mine
   Author withdraws their testimonial. Removes the row entirely so
   they can submit a fresh one later. */
router.delete("/mine", protect, async (req, res) => {
  try {
    const role = req.user.role;
    if (role !== "seller" && role !== "ambassador") {
      return res
        .status(403)
        .json({ message: "Only sellers and ambassadors can delete testimonials." });
    }

    const result = await Testimonial.deleteMany({ authorId: req.user._id });
    return res.json({ ok: true, deleted: result.deletedCount || 0 });
  } catch (err) {
    console.error("[testimonials/delete-mine]", err.message);
    return res.status(500).json({ message: "Could not delete testimonial" });
  }
});

/* ================================================================
   ADMIN
   ================================================================ */

/* GET /api/testimonials/admin/list?status=&q=&page=&limit=
   Lists every testimonial row with pagination and search.
   status can be "pending" | "approved" | "rejected" | "" (all). */
router.get("/admin/list", protect, adminOnly, async (req, res) => {
  try {
    const {
      status = "",
      q = "",
      page = 1,
      limit = 50,
    } = req.query;
    const safeLimit = Math.min(200, Math.max(1, Number(limit) || 50));
    const safePage = Math.max(1, Number(page) || 1);
    const skip = (safePage - 1) * safeLimit;

    const filter = {};
    if (["pending", "approved", "rejected"].includes(status)) {
      filter.status = status;
    }
    if (q) {
      const rx = { $regex: q, $options: "i" };
      filter.$or = [
        { authorName: rx },
        { authorEmail: rx },
        { storeName: rx },
        { quote: rx },
      ];
    }

    const [total, rows, counts] = await Promise.all([
      Testimonial.countDocuments(filter),
      Testimonial.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(safeLimit)
        .lean(),
      Testimonial.aggregate([
        { $group: { _id: "$status", n: { $sum: 1 } } },
      ]),
    ]);

    const countsMap = { pending: 0, approved: 0, rejected: 0 };
    for (const c of counts) {
      if (c._id && countsMap[c._id] !== undefined) {
        countsMap[c._id] = Number(c.n) || 0;
      }
    }

    return res.json({
      total,
      page: safePage,
      limit: safeLimit,
      counts: countsMap,
      testimonials: rows.map((r) => ({
        _id: r._id,
        authorId: r.authorId,
        authorName: r.authorName,
        authorEmail: r.authorEmail,
        authorRole: r.authorRole,
        authorAvatar: r.authorAvatar || null,
        storeSlug: r.storeSlug || "",
        storeName: r.storeName || "",
        quote: r.quote,
        status: r.status,
        adminNote: r.adminNote || "",
        rejectionReason: r.rejectionReason || "",
        featuredOrder: r.featuredOrder || 0,
        submittedAt: r.submittedAt,
        lastEditedAt: r.lastEditedAt,
        editCount: r.editCount,
        reviewedAt: r.reviewedAt,
        reviewedBy: r.reviewedBy || null,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      })),
    });
  } catch (err) {
    console.error("[testimonials/admin/list]", err.message);
    return res.status(500).json({ message: "Could not load testimonials" });
  }
});

/* GET /api/testimonials/admin/pending-count
   Tiny endpoint for the sidebar badge. Cheaper than the full list. */
router.get("/admin/pending-count", protect, adminOnly, async (req, res) => {
  try {
    const count = await Testimonial.countDocuments({ status: "pending" });
    return res.json({ count });
  } catch (err) {
    console.error("[testimonials/admin/pending-count]", err.message);
    return res.status(500).json({ message: "Could not count pending" });
  }
});

/* GET /api/testimonials/admin/:id
   Full detail for the admin review drawer. */
router.get("/admin/:id", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid testimonial id" });
    }
    const row = await Testimonial.findById(req.params.id)
      .populate("authorId", "fullName email role avatarUrl plan")
      .populate("reviewedBy", "fullName email")
      .lean();
    if (!row) return res.status(404).json({ message: "Not found" });

    const author = row.authorId || {};
    return res.json({
      testimonial: {
        ...row,
        author: {
          _id: author._id,
          name: author.fullName || row.authorName || "—",
          email: author.email || row.authorEmail || "—",
          role: author.role || row.authorRole || "seller",
          avatar: author.avatarUrl || row.authorAvatar || null,
          plan: author.plan || "",
        },
        reviewedBy: row.reviewedBy
          ? {
              _id: row.reviewedBy._id,
              name: row.reviewedBy.fullName || "",
              email: row.reviewedBy.email || "",
            }
          : null,
      },
    });
  } catch (err) {
    console.error("[testimonials/admin/get]", err.message);
    return res.status(500).json({ message: "Could not load testimonial" });
  }
});

/* POST /api/testimonials/admin/:id/approve
   Body: { featuredOrder? }
   Marks approved. Optionally pins the testimonial higher on the
   homepage with featuredOrder (higher number = shown first). */
router.post("/admin/:id/approve", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid testimonial id" });
    }
    const doc = await Testimonial.findById(req.params.id);
    if (!doc) return res.status(404).json({ message: "Not found" });

    doc.status = "approved";
    doc.rejectionReason = "";
    doc.reviewedAt = new Date();
    doc.reviewedBy = req.user._id;
    if (req.body?.adminNote !== undefined) {
      doc.adminNote = String(req.body.adminNote || "").slice(0, 500);
    }
    if (req.body?.featuredOrder !== undefined) {
      const n = Number(req.body.featuredOrder);
      if (Number.isFinite(n)) doc.featuredOrder = Math.round(n);
    }
    await doc.save();

    return res.json({
      ok: true,
      testimonial: doc.toAdminJSON(),
      message: "Approved — live on the homepage.",
    });
  } catch (err) {
    console.error("[testimonials/admin/approve]", err.message);
    return res.status(500).json({ message: "Could not approve" });
  }
});

/* POST /api/testimonials/admin/:id/reject
   Body: { reason }
   Rejects with a reason the author sees in their dashboard. */
router.post("/admin/:id/reject", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid testimonial id" });
    }
    const reason = String(req.body?.reason || "").trim();
    if (reason.length < 5) {
      return res
        .status(400)
        .json({ message: "Please give a reason (at least 5 characters)." });
    }

    const doc = await Testimonial.findById(req.params.id);
    if (!doc) return res.status(404).json({ message: "Not found" });

    doc.status = "rejected";
    doc.rejectionReason = reason.slice(0, 500);
    doc.reviewedAt = new Date();
    doc.reviewedBy = req.user._id;
    await doc.save();

    return res.json({
      ok: true,
      testimonial: doc.toAdminJSON(),
      message: "Rejected — the author will see your note.",
    });
  } catch (err) {
    console.error("[testimonials/admin/reject]", err.message);
    return res.status(500).json({ message: "Could not reject" });
  }
});

/* POST /api/testimonials/admin/:id/reset
   Sends an approved or rejected testimonial back to "pending".
   Useful if admin made a mistake or the author asked for a re-review. */
router.post("/admin/:id/reset", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid testimonial id" });
    }
    const doc = await Testimonial.findById(req.params.id);
    if (!doc) return res.status(404).json({ message: "Not found" });

    doc.status = "pending";
    doc.rejectionReason = "";
    doc.reviewedAt = null;
    doc.reviewedBy = null;
    await doc.save();

    return res.json({ ok: true, testimonial: doc.toAdminJSON() });
  } catch (err) {
    console.error("[testimonials/admin/reset]", err.message);
    return res.status(500).json({ message: "Could not reset" });
  }
});

/* PATCH /api/testimonials/admin/:id/featured-order
   Body: { featuredOrder }
   Pin or unpin an approved testimonial. Higher number = shown
   earlier on the homepage. Only meaningful when status=approved,
   but we allow the write for any status so an admin can pre-pin
   before approving. */
router.patch(
  "/admin/:id/featured-order",
  protect,
  adminOnly,
  async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ message: "Invalid testimonial id" });
      }
      const n = Number(req.body?.featuredOrder);
      if (!Number.isFinite(n)) {
        return res
          .status(400)
          .json({ message: "featuredOrder must be a number" });
      }
      const doc = await Testimonial.findById(req.params.id);
      if (!doc) return res.status(404).json({ message: "Not found" });
      doc.featuredOrder = Math.round(n);
      await doc.save();
      return res.json({ ok: true, testimonial: doc.toAdminJSON() });
    } catch (err) {
      console.error("[testimonials/admin/featured-order]", err.message);
      return res.status(500).json({ message: "Could not update" });
    }
  }
);

export default router;
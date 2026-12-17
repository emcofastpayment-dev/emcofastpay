// backend/routes/stores.js
import express from "express";
import Store from "../models/Store.js";
import { protect } from "../middleware/auth.js";
import { destroyImage } from "../lib/cloudinary.js";
import { slugify } from "../lib/slug.js";
import { notifyAdmins } from "../socket.js";

const router = express.Router();

function sellerIdOf(req) {
  const id = req.user?._id ?? req.user?.id ?? null;
  return id ? String(id) : null;
}

function isAdminUser(req) {
  return req.user?.role === "admin";
}

async function uniqueSlug(base) {
  let slug = slugify(base);
  let n = 0;
  while (await Store.exists({ slug })) slug = `${slugify(base)}-${++n}`;
  return slug;
}

function normalizeProduct(p, { keepId = false } = {}) {
  if (!p || typeof p !== "object") return null;
  const name = String(p.name || "").trim();
  const priceRaw =
    p.price !== undefined && p.price !== null && p.price !== ""
      ? p.price
      : p.priceGHS;
  const price = Number(priceRaw);
  if (!name) return null;
  if (!(price > 0)) return null;

  const oldRaw =
    p.oldPrice !== undefined && p.oldPrice !== null && p.oldPrice !== ""
      ? p.oldPrice
      : p.oldPriceGHS;

  const image = p.image || p.imageUrl || "";
  const gallery = Array.isArray(p.gallery)
    ? p.gallery.filter(Boolean)
    : Array.isArray(p.galleryUrls)
    ? p.galleryUrls.filter(Boolean)
    : [];

  // Coerce fields.category to a string so the marketplace filter
  // never ends up with `category: 123` or `category: {}`.
  const fields =
    p.fields && typeof p.fields === "object" ? { ...p.fields } : {};
  if (fields.category !== undefined && fields.category !== null) {
    fields.category = String(fields.category).trim();
  }

  const out = {
    name,
    priceGHS: price,
    oldPriceGHS: Number(oldRaw) > price ? Number(oldRaw) : 0,
    description: String(p.description || "").trim(),
    imageUrl: image,
    galleryUrls: gallery,
    stock:
      p.stock === "" || p.stock === null || p.stock === undefined
        ? null
        : Number(p.stock),
    sizes: Array.isArray(p.sizes) ? p.sizes.filter(Boolean) : [],
    colors: Array.isArray(p.colors) ? p.colors.filter(Boolean) : [],
    variants: Array.isArray(p.variants) ? p.variants : [],
    fields,
  };
  // Only keep _id when the caller explicitly says so AND it looks
  // like a Mongo ObjectId. On create, the _id is stripped entirely
  // so Mongo assigns one.
  if (keepId && p._id && /^[a-f0-9]{24}$/i.test(String(p._id))) {
    out._id = p._id;
  }
  return out;
}

function normalizeStorePayload(body, { mode = "update" } = {}) {
  const out = { ...body };
  if ("avatar" in out) {
    out.avatarUrl = out.avatar || "";
    delete out.avatar;
  }
  if ("cover" in out) {
    out.coverUrl = out.cover || "";
    delete out.cover;
  }
  if (Array.isArray(out.products)) {
    out.products = out.products
      .map((p) => normalizeProduct(p, { keepId: mode === "update" }))
      .filter(Boolean);
  }
  return out;
}

function extractPublicId(url) {
  if (!url) return null;
  const m = String(url).match(/\/upload\/(?:v\d+\/)?(.+?)\.[a-z0-9]+$/i);
  return m ? m[1] : null;
}

/* Fields a seller must never be able to write. Stripped from both
   create and update payloads. Kept in one place so the two routes
   can't drift apart again.

   `isPublic` is included — toggling visibility must go through
   PATCH /:slug/visibility which enforces the "approved first" gate. */
const SELLER_FORBIDDEN_STORE_FIELDS = [
  "_id",
  "id",
  "sellerId",
  "slug",
  "verified",
  "status",
  "isPublic",
  "approvalRequestedAt",
  "approvedAt",
  "approvedBy",
  "rejectedAt",
  "rejectedBy",
  "rejectionReason",
];

function stripForbiddenStoreFields(body) {
  for (const k of SELLER_FORBIDDEN_STORE_FIELDS) delete body[k];
  return body;
}

/* ---------------------------------------------------------------
   GET /stores/public — approved + public only
   --------------------------------------------------------------- */
router.get("/public", async (req, res, next) => {
  try {
    const filter = { isPublic: true, status: "approved" };
    const category = String(req.query.category || "").trim();
    if (category && category !== "all") filter.category = category;

    const q = String(req.query.q || "").trim();
    if (q) {
      const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const rx = new RegExp(safe, "i");
      filter.$or = [{ shopName: rx }, { bio: rx }, { location: rx }];
    }

    const rawLimit = Number(req.query.limit);
    const limit = Number.isFinite(rawLimit)
      ? Math.min(500, Math.max(1, Math.floor(rawLimit)))
      : 120;

    const stores = await Store.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .select("-sellerId -__v")
      .lean();
    res.json(stores);
  } catch (e) {
    next(e);
  }
});

/* ---------------------------------------------------------------
   GET /stores/marketplace/summary
   --------------------------------------------------------------- */
router.get("/marketplace/summary", async (req, res, next) => {
  try {
    const baseMatch = { isPublic: true, status: "approved" };
    const [sellers, productAgg] = await Promise.all([
      Store.countDocuments(baseMatch),
      Store.aggregate([
        { $match: baseMatch },
        { $unwind: "$products" },
        { $count: "n" },
      ]),
    ]);
    const products = productAgg[0]?.n || 0;

    const categoriesAgg = await Store.aggregate([
      { $match: baseMatch },
      { $group: { _id: "$category", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 20 },
    ]);

    res.json({
      sellers,
      products,
      categories: categoriesAgg.map((c) => ({
        value: c._id || "other",
        count: c.count,
      })),
    });
  } catch (e) {
    next(e);
  }
});

/* ---------------------------------------------------------------
   GET /stores/marketplace/products
   --------------------------------------------------------------- */
router.get("/marketplace/products", async (req, res, next) => {
  try {
    const baseMatch = { isPublic: true, status: "approved" };

    const q = String(req.query.q || "").trim();
    const category = String(req.query.category || "").trim();
    const sort = String(req.query.sort || "newest").trim();
    const rawLimit = Number(req.query.limit);
    const limit = Number.isFinite(rawLimit)
      ? Math.min(300, Math.max(1, Math.floor(rawLimit)))
      : 120;

    const storeMatch = { ...baseMatch };
    if (category && category !== "all") storeMatch.category = category;
    if (q) {
      const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const rx = new RegExp(safe, "i");
      storeMatch.$or = [
        { shopName: rx },
        { bio: rx },
        { location: rx },
        { "products.name": rx },
        { "products.description": rx },
      ];
    }

    const pipeline = [
      { $match: storeMatch },
      { $unwind: "$products" },
      {
        $project: {
          _id: 0,
          productId: "$products._id",
          name: "$products.name",
          priceGHS: "$products.priceGHS",
          oldPriceGHS: "$products.oldPriceGHS",
          imageUrl: "$products.imageUrl",
          galleryUrls: "$products.galleryUrls",
          description: "$products.description",
          stock: "$products.stock",
          storeId: "$_id",
          storeSlug: "$slug",
          storeName: "$shopName",
          storeAvatarUrl: "$avatarUrl",
          storeLocation: "$location",
          storeVerified: "$verified",
          storeCategory: "$category",
          category: { $ifNull: ["$products.fields.category", "$category"] },
          createdAt: "$products.createdAt",
        },
      },
    ];

    if (sort === "price-asc") pipeline.push({ $sort: { priceGHS: 1 } });
    else if (sort === "price-desc") pipeline.push({ $sort: { priceGHS: -1 } });
    else if (sort === "name") pipeline.push({ $sort: { name: 1 } });
    else pipeline.push({ $sort: { createdAt: -1 } });

    pipeline.push({ $limit: limit });

    const rows = await Store.aggregate(pipeline);
    res.json({ products: rows, count: rows.length });
  } catch (e) {
    next(e);
  }
});

/* ---------------------------------------------------------------
   GET /stores/public/:slug
   --------------------------------------------------------------- */
router.get("/public/:slug", async (req, res, next) => {
  try {
    const store = await Store.findOne({ slug: req.params.slug }).lean();
    if (!store) return res.status(404).json({ error: "Not found" });

    const wantsPreview = String(req.query.preview || "").trim() === "1";
    if (wantsPreview && isAdminUser(req)) {
      // Admin preview: full store object, including sellerId.
      return res.json({ ...store, previewMode: true });
    }

    if (store.status === "pending") {
      return res.status(403).json({
        error: "Store is awaiting approval",
        pending: true,
      });
    }
    if (store.status === "rejected") {
      return res.status(403).json({
        error: "Store is not available",
        rejected: true,
      });
    }
    if (!store.isPublic) {
      return res.status(403).json({ error: "Store is hidden", hidden: true });
    }

    // Public response — never leak seller ObjectId.
    const { sellerId, __v, ...publicStore } = store;
    res.json(publicStore);
  } catch (e) {
    next(e);
  }
});

/* ---------------------------------------------------------------
   Seller routes
   --------------------------------------------------------------- */
router.get("/mine", protect, async (req, res, next) => {
  try {
    const sellerId = sellerIdOf(req);
    if (!sellerId) return res.status(401).json({ error: "Not authenticated" });
    const stores = await Store.find({ sellerId }).sort({ createdAt: -1 }).lean();
    res.json(stores);
  } catch (e) {
    next(e);
  }
});

router.get("/mine/:slug", protect, async (req, res, next) => {
  try {
    const sellerId = sellerIdOf(req);
    if (!sellerId) return res.status(401).json({ error: "Not authenticated" });
    const store = await Store.findOne({ slug: req.params.slug, sellerId }).lean();
    if (!store) return res.status(404).json({ error: "Not found" });
    res.json(store);
  } catch (e) {
    next(e);
  }
});

router.post("/", protect, async (req, res, next) => {
  try {
    const sellerId = sellerIdOf(req);
    if (!sellerId) return res.status(401).json({ error: "Not authenticated" });

    const raw = req.body || {};
    // mode: "create" → strip product _ids so Mongo assigns fresh ones.
    const body = stripForbiddenStoreFields(
      normalizeStorePayload(raw, { mode: "create" })
    );

    if (!body.shopName || !String(body.shopName).trim()) {
      return res.status(400).json({ error: "Shop name is required" });
    }
    if (!body.whatsapp) {
      return res.status(400).json({ error: "WhatsApp number is required" });
    }
    if (!Array.isArray(body.products) || body.products.length === 0) {
      return res.status(400).json({ error: "At least one valid product is required" });
    }

    const slug = await uniqueSlug(body.shopName || "store");
    const store = await Store.create({
      ...body,
      slug,
      sellerId,
      isPublic: true,
      status: "pending",
      approvalRequestedAt: new Date(),
    });

    try {
      notifyAdmins("admin:store-pending", {
        storeId: store._id,
        slug: store.slug,
        shopName: store.shopName,
        sellerId,
        at: Date.now(),
      });
    } catch { /* socket unavailable */ }

    res.status(201).json(store.toObject());
  } catch (e) {
    next(e);
  }
});

router.patch("/:slug", protect, async (req, res, next) => {
  try {
    const sellerId = sellerIdOf(req);
    if (!sellerId) return res.status(401).json({ error: "Not authenticated" });

    const store = await Store.findOne({ slug: req.params.slug, sellerId });
    if (!store) return res.status(404).json({ error: "Not found" });

    const raw = req.body || {};
    // mode: "update" → keep valid product _ids so existing products
    // are updated in place, not deleted + recreated.
    const body = stripForbiddenStoreFields(
      normalizeStorePayload(raw, { mode: "update" })
    );

    // Reject any product _id that doesn't already belong to this store.
    // Prevents a seller from "stealing" a product _id from another
    // store by supplying it in the update payload.
    if (Array.isArray(body.products) && body.products.length) {
      const ownIds = new Set(
        (store.products || [])
          .filter((p) => p && p._id)
          .map((p) => String(p._id))
      );
      body.products = body.products.map((p) => {
        if (!p._id) return p;
        if (!ownIds.has(String(p._id))) {
          const { _id, ...rest } = p;
          return rest;
        }
        return p;
      });
    }

    const obsolete = new Set();
    if (
      "avatarUrl" in body &&
      store.avatarUrl &&
      body.avatarUrl !== store.avatarUrl
    ) {
      obsolete.add(store.avatarUrl);
    }
    if (
      "coverUrl" in body &&
      store.coverUrl &&
      body.coverUrl !== store.coverUrl
    ) {
      obsolete.add(store.coverUrl);
    }

    if (Array.isArray(body.products)) {
      const oldById = new Map(
        (store.products || [])
          .filter((p) => p && p._id)
          .map((p) => [String(p._id), p])
      );
      for (const p of body.products) {
        if (!p || !p._id) continue;
        const prev = oldById.get(String(p._id));
        if (!prev) continue;
        if (prev.imageUrl && p.imageUrl !== prev.imageUrl)
          obsolete.add(prev.imageUrl);
        for (const g of prev.galleryUrls || []) {
          if (!(p.galleryUrls || []).includes(g)) obsolete.add(g);
        }
      }
    }

    Object.assign(store, body);
    if (store.status === "rejected") store.rejectionReason = "";
    await store.save();

    obsolete.forEach((url) => {
      const id = extractPublicId(url);
      if (id) destroyImage(id).catch(() => {});
    });

    res.json(store.toObject());
  } catch (e) {
    next(e);
  }
});

router.patch("/:slug/visibility", protect, async (req, res, next) => {
  try {
    const sellerId = sellerIdOf(req);
    if (!sellerId) return res.status(401).json({ error: "Not authenticated" });

    const store = await Store.findOne({ slug: req.params.slug, sellerId });
    if (!store) return res.status(404).json({ error: "Not found" });

    if (store.status !== "approved") {
      return res.status(403).json({
        error: "Your store must be approved before it can be made public.",
        pending: store.status === "pending",
        rejected: store.status === "rejected",
      });
    }

    store.isPublic = !!req.body.isPublic;
    await store.save();
    res.json({ slug: store.slug, isPublic: store.isPublic, status: store.status });
  } catch (e) {
    next(e);
  }
});

router.post("/:slug/resubmit", protect, async (req, res, next) => {
  try {
    const sellerId = sellerIdOf(req);
    if (!sellerId) return res.status(401).json({ error: "Not authenticated" });

    const store = await Store.findOne({ slug: req.params.slug, sellerId });
    if (!store) return res.status(404).json({ error: "Not found" });

    if (store.status === "approved") {
      return res.status(400).json({ error: "This store is already approved." });
    }

    // Don't allow resubmission of an empty store — mirrors the create
    // validation. The seller must have at least one live product.
    if (!Array.isArray(store.products) || store.products.length === 0) {
      return res.status(400).json({
        error: "Add at least one product before resubmitting for review.",
      });
    }

    store.status = "pending";
    store.approvalRequestedAt = new Date();
    store.rejectedAt = null;
    store.rejectedBy = null;
    store.rejectionReason = "";
    await store.save();

    try {
      notifyAdmins("admin:store-pending", {
        storeId: store._id,
        slug: store.slug,
        shopName: store.shopName,
        sellerId,
        at: Date.now(),
      });
    } catch { /* socket unavailable */ }

    res.json(store.toObject());
  } catch (e) {
    next(e);
  }
});

router.delete("/:slug", protect, async (req, res, next) => {
  try {
    const sellerId = sellerIdOf(req);
    if (!sellerId) return res.status(401).json({ error: "Not authenticated" });

    const store = await Store.findOneAndDelete({ slug: req.params.slug, sellerId });
    if (!store) return res.status(404).json({ error: "Not found" });

    const urls = [
      store.avatarUrl,
      store.coverUrl,
      ...(store.products || []).flatMap((p) => [
        p.imageUrl,
        ...(p.galleryUrls || []),
      ]),
    ];
    urls.filter(Boolean).forEach((u) => {
      const id = extractPublicId(u);
      if (id) destroyImage(id).catch(() => {});
    });

    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

export default router;
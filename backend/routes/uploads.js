// backend/routes/uploads.js
import express from "express";
import { upload } from "../middleware/upload.js";
import { uploadBuffer } from "../lib/cloudinary.js";
import { protect } from "../middleware/auth.js";

const router = express.Router();

router.post("/image", protect, upload.single("file"), async (req, res, next) => {
  try {
    // Defensive: never read req.user._id unless req.user exists.
    if (!req.user) {
      return res.status(401).json({ error: "Not authenticated" });
    }
    if (!req.file) {
      return res.status(400).json({ error: "No file" });
    }

    const userId = String(
      req.user._id || req.user.id || req.user.sub || "anon"
    );

    const kind = String(req.body.kind || "misc").toLowerCase();
    const folder =
      kind === "avatar"
        ? `stores/${userId}/avatars`
        : kind === "cover"
        ? `stores/${userId}/covers`
        : kind === "product"
        ? `stores/${userId}/products`
        : `stores/${userId}/misc`;

    const result = await uploadBuffer(req.file.buffer, { folder });

    res.json({
      secureUrl: result.secure_url,
      publicId: result.public_id,
      width: result.width,
      height: result.height,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
// backend/routes/chat.js
import express from "express";
import mongoose from "mongoose";
import multer from "multer";
import ChatConversation from "../models/ChatConversation.js";
import ChatMessage from "../models/ChatMessage.js";
import { protect, adminOnly } from "../middleware/auth.js";

const router = express.Router();

/* ----------------------------------------------------------------
   File upload — uses multer memory storage + writes to disk under
   uploads/chat/. Served statically from /uploads/chat/*.
   Limit 25 MB per file. Accepts image, video, audio, PDF.
   ---------------------------------------------------------------- */
import fs from "fs";
import path from "path";

const uploadDir = path.join(process.cwd(), "uploads", "chat");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || "").slice(0, 10);
      const safe = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`;
      cb(null, safe);
    },
  }),
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = [
      "image/",
      "video/",
      "audio/",
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument",
      "text/plain",
    ].some((p) => file.mimetype?.startsWith(p));
    if (!ok) return cb(new Error("Unsupported file type"));
    cb(null, true);
  },
});

/* ----------------------------------------------------------------
   Absolute URL builder for attachments.

   Chat files live on the Render backend. The frontend is on a
   different origin (Cloudflare Pages — https://emcofastpay.online),
   so a relative path like /uploads/chat/x.png would resolve against
   the Pages origin and 404 (falling back to index.html). We must
   hand the client a full URL pointing at Render.
   ---------------------------------------------------------------- */
function backendBaseUrl() {
  const configured = process.env.BACKEND_URL;
  if (configured && typeof configured === "string" && configured.trim()) {
    return configured.trim().replace(/\/+$/, "");
  }
  const renderUrl = process.env.RENDER_EXTERNAL_URL;
  if (renderUrl && typeof renderUrl === "string" && renderUrl.trim()) {
    return renderUrl.trim().replace(/\/+$/, "");
  }
  return "https://emcofastpay.onrender.com";
}

/* ----------------------------------------------------------------
   Attachment URL normaliser.

   Old messages in the DB still carry relative URLs like
   "/uploads/chat/oldfile.png" because they were saved before the
   upload route started returning absolute URLs. This helper turns
   any relative path into the full Render URL on the fly, so old
   images and PDFs load correctly without a DB migration.

   Rules:
     - null attachment → null
     - url already absolute (http:// or https://) → leave as-is
     - url starts with "/uploads/" → prefix with backendBaseUrl()
     - url is empty → leave as-is
   ---------------------------------------------------------------- */
function normaliseAttachment(attachment) {
  if (!attachment || typeof attachment !== "object") return attachment || null;
  const url = String(attachment.url || "");
  if (!url) return attachment;
  if (/^https?:\/\//i.test(url)) return attachment;
  if (url.startsWith("/")) {
    return { ...attachment, url: `${backendBaseUrl()}${url}` };
  }
  return attachment;
}

/* ----------------------------------------------------------------
   Message shape returned to the client. Used by both the visitor
   history and the admin message list so the two stay in sync.
   ---------------------------------------------------------------- */
function mapMessage(m) {
  return {
    _id: m._id,
    senderType: m.senderType,
    senderName: m.senderName,
    text: m.text,
    attachment: normaliseAttachment(m.attachment),
    replyTo: m.replyTo,
    replyToPreview: m.replyToPreview,
    reactions: m.reactions || [],
    createdAt: m.createdAt,
  };
}

/* ================================================================
   PUBLIC — visitor starts or resumes a conversation
   ================================================================ */

/* POST /api/chat/conversations
   Body: { visitorId, name, email, phone }
   Returns { conversation, messages } — if a conversation for this
   visitorId already exists, it's returned with its message history.
   Otherwise a new one is created. */
router.post("/conversations", async (req, res) => {
  try {
    const { visitorId, name, email, phone } = req.body || {};
    if (!visitorId || !name || !email) {
      return res
        .status(400)
        .json({ message: "Name and email are required." });
    }

    let convo = await ChatConversation.findOne({
      visitorId: String(visitorId),
      status: "open",
    });

    if (!convo) {
      convo = await ChatConversation.create({
        visitorId: String(visitorId),
        visitorName: String(name).trim(),
        visitorEmail: String(email).toLowerCase().trim(),
        visitorPhone: String(phone || "").trim(),
        status: "open",
        lastMessageAt: new Date(),
      });
    } else {
      // Update identity if they re-entered a different name/email
      convo.visitorName = String(name).trim();
      convo.visitorEmail = String(email).toLowerCase().trim();
      if (phone) convo.visitorPhone = String(phone).trim();
      await convo.save();
    }

    const messages = await ChatMessage.find({ conversationId: convo._id })
      .sort({ createdAt: 1 })
      .limit(200)
      .lean();

    return res.json({
      conversation: convo.toObject(),
      messages: messages.map(mapMessage),
    });
  } catch (err) {
    console.error("[chat/create-conversation]", err.message);
    return res.status(500).json({ message: "Could not start conversation" });
  }
});

/* POST /api/chat/upload
   multipart/form-data: field "file"
   Returns { url, name, type, size } — url is a FULL absolute URL
   pointing at the backend (Render), so the browser loads the file
   directly instead of resolving it against the Pages origin. */
router.post("/upload", upload.single("file"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: "No file uploaded." });
  }
  const base = backendBaseUrl();
  return res.json({
    url: `${base}/uploads/chat/${req.file.filename}`,
    name: req.file.originalname || "file",
    type: req.file.mimetype || "",
    size: req.file.size || 0,
  });
});

/* ================================================================
   ADMIN — list conversations + read messages
   ================================================================ */

router.get("/admin/conversations", protect, adminOnly, async (req, res) => {
  try {
    const limit = Math.min(100, Number(req.query.limit) || 50);
    const rows = await ChatConversation.find({ status: "open" })
      .sort({ lastMessageAt: -1 })
      .limit(limit)
      .lean();
    return res.json({ conversations: rows });
  } catch (err) {
    console.error("[chat/admin/conversations]", err.message);
    return res.status(500).json({ message: "Could not load conversations" });
  }
});

router.get("/admin/conversations/:id/messages", protect, adminOnly, async (req, res) => {
  try {
    const rows = await ChatMessage.find({
      conversationId: req.params.id,
    })
      .sort({ createdAt: 1 })
      .limit(500)
      .lean();
    return res.json({
      messages: rows.map(mapMessage),
    });
  } catch (err) {
    console.error("[chat/admin/messages]", err.message);
    return res.status(500).json({ message: "Could not load messages" });
  }
});

export default router;
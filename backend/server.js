// backend/server.js
import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import http from "http";
import path from "path";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import { initSocket } from "./socket.js";
import authRoutes from "./routes/auth.js";
import storeRoutes from "./routes/stores.js";
import orderRoutes, { runOrderSweep } from "./routes/orders.js";
import paymentRoutes from "./routes/payments.js";
import adminRoutes from "./routes/admin.js";
import uploadRoutes from "./routes/uploads.js";
import sellerRoutes from "./routes/seller.js";
import referralRoutes from "./routes/referrals.js";
import { sweepScheduledReferralPayouts } from "./lib/referrals.js";
import ambassadorRoutes from "./routes/ambassador.js";
import testimonialsRouter from "./routes/testimonials.js";
import chatRouter from "./routes/chat.js";

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 5000;
const NODE_ENV = process.env.NODE_ENV || "development";

await connectDB();
initSocket(server);

/* ---------------------------------------------------------------
   Trust the first proxy hop.
   --------------------------------------------------------------- */
app.set("trust proxy", 1);

/* ---------------------------------------------------------------
   WEBHOOK MUST BE MOUNTED FIRST.
   --------------------------------------------------------------- */
app.post(
  "/api/payments/webhook",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many webhook requests." },
  }),
  express.raw({ type: "application/json", limit: "1mb" }),
  (req, res, next) => {
    req.url = "/webhook";
    paymentRoutes(req, res, next);
  }
);

/* ---------------------------------------------------------------
   Everything else gets the normal middleware stack.
   --------------------------------------------------------------- */
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

const allowedOrigins = [
  process.env.CLIENT_URL || "http://localhost:5173",
  process.env.FRONTEND_URL || "http://localhost:5173",
];
if (NODE_ENV !== "production") {
  allowedOrigins.push("http://localhost:3000", "http://localhost:5173");
}

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error(`CORS: origin ${origin} not allowed`));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));

/* ---------------------------------------------------------------
   Static uploads — chat attachments live under /uploads/chat/.
   The /uploads router (routes/uploads.js) handles image uploads
   for stores/products via a different path. Static is only for
   reading files back — the write side happens in the routers.
   --------------------------------------------------------------- */
app.use(
  "/uploads",
  express.static(path.join(process.cwd(), "uploads"), {
    fallthrough: true,
    maxAge: "7d",
  })
);

morgan.token("kind", (req) =>
  req.originalUrl.includes("/webhook") ? "webhook" : "api"
);
app.use(
  morgan(":method :url :status :response-time ms - :res[content-length] :kind", {
    skip: (req) => req.originalUrl.includes("/webhook"),
  })
);

/* ---------------------------------------------------------------
   Route mounts
   --------------------------------------------------------------- */
app.use(
  "/api/auth",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
  }),
  authRoutes
);

app.use(
  "/api/uploads",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
  }),
  uploadRoutes
);

app.use("/api/stores", storeRoutes);
app.use("/api/orders", orderRoutes);

// NOTE: /api/payments/webhook is already handled above.
app.use("/api/payments", paymentRoutes);

app.use("/api/admin", adminRoutes);
app.use("/api/seller", sellerRoutes);

// Referral routes are mounted at /api/referrals.
// The same router also serves /admin/* sub-paths for admin access —
// those are guarded by `adminOnly` inside routes/referrals.js.
app.use("/api/referrals", referralRoutes);
app.use("/api/ambassador", ambassadorRoutes);
app.use("/api/testimonials", testimonialsRouter);

// Live chat — visitor endpoints + admin list/read. Real-time send
// goes through socket.io (see socket.js handlers), so the HTTP
// router only handles conversation creation, file upload, and
// admin history reads.
app.use(
  "/api/chat",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
  }),
  chatRouter
);

/* ---------------------------------------------------------------
   Health
   --------------------------------------------------------------- */
app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    ts: Date.now(),
    env: NODE_ENV,
    db: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    webhook: "mounted",
    referrals: "mounted",
    referralSweep: SWEEP_ENABLED ? "enabled" : "disabled",
    chat: "mounted",
  });
});

app.use("/api", (req, res) => {
  res
    .status(404)
    .json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
});

/* ---------------------------------------------------------------
   Global error handler
   --------------------------------------------------------------- */
app.use((err, req, res, next) => {
  console.error("=== UNHANDLED ERROR ===");
  console.error("URL:", req.method, req.originalUrl);
  console.error("MESSAGE:", err?.message);
  if (NODE_ENV !== "production") console.error("STACK:", err?.stack);

  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({ message: "File too large (max 8 MB)." });
  }
  if (err.message && err.message.startsWith("Only image files")) {
    return res.status(415).json({ message: err.message });
  }
  if (err.message && err.message.startsWith("CORS:")) {
    return res.status(403).json({ message: "Origin not allowed." });
  }
  if (err.message && err.message.startsWith("Unsupported file type")) {
    return res.status(415).json({ message: err.message });
  }

  res.status(err.status || err.statusCode || 500).json({
    message: NODE_ENV === "production"
      ? "Server error"
      : err.message || "Server error",
  });
});

/* ---------------------------------------------------------------
   Order + referral sweep
   --------------------------------------------------------------- */
const SWEEP_ENABLED = process.env.ORDER_SWEEP_ENABLED !== "false";
const SWEEP_INTERVAL_MS = Number(
  process.env.ORDER_SWEEP_INTERVAL_MS || 15 * 60 * 1000
);

let sweepTimer = null;
if (SWEEP_ENABLED) {
  sweepTimer = setInterval(async () => {
    // ---- 1. Order sweep ----
    try {
      const r = await runOrderSweep();
      if (r && (r.autoConfirmed || r.retried)) {
        console.log("[order-sweep]", r);
      }
    } catch (err) {
      console.error("[order-sweep]", err);
    }

    // ---- 2. T+1 referral payout sweep ----
    try {
      const results = await sweepScheduledReferralPayouts();
      if (results.length > 0) {
        const ok = results.filter((x) => x.ok).length;
        const failed = results.length - ok;
        console.log(
          `[referral-sweep] processed=${results.length} ok=${ok} failed=${failed}`
        );
        for (const r of results) {
          if (!r.ok) {
            console.warn(
              `[referral-sweep] seller ${r.sellerId} — ${r.reason || "error"}`,
              r.error || ""
            );
          }
        }
      }
    } catch (err) {
      console.error("[referral-sweep]", err);
    }
  }, SWEEP_INTERVAL_MS);
  console.log(
    `[sweep] enabled — order + referral every ${SWEEP_INTERVAL_MS / 1000}s`
  );
} else {
  console.log("[sweep] disabled (ORDER_SWEEP_ENABLED=false)");
}

/* ---------------------------------------------------------------
   Graceful shutdown
   --------------------------------------------------------------- */
async function shutdown(signal) {
  console.log(`\n[server] ${signal} received — shutting down…`);
  if (sweepTimer) clearInterval(sweepTimer);
  server.close(async () => {
    try {
      await mongoose.connection.close();
      console.log("[server] Mongo connection closed.");
    } catch (err) {
      console.error("[server] Mongo close failed:", err);
    }
    process.exit(0);
  });
  setTimeout(() => {
    console.error("[server] forced exit after 10s");
    process.exit(1);
  }, 10_000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

server.listen(PORT, "0.0.0.0", () =>
  console.log(`🚀 API running on http://localhost:${PORT} (${NODE_ENV})`)
);
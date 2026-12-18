// backend/routes/auth.js
import express from "express";
import crypto from "crypto";
import User from "../models/User.js";
import Store from "../models/Store.js";
import Order from "../models/Order.js";
import { signToken } from "../utils/token.js";
import { protect } from "../middleware/auth.js";
import { createReferral, ensureReferralCode } from "../lib/referrals.js";
import { sendPasswordResetEmail } from "../lib/mailer.js";

const router = express.Router();

const RESET_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes
const RESET_TOKEN_BYTES = 32;

/* ---------------------------------------------------------------
   Small helper: get the authenticated user's id, or null.
   --------------------------------------------------------------- */
function userIdOf(req) {
  const id = req.user?._id ?? req.user?.id ?? null;
  return id ? String(id) : null;
}

/* -------------------- REGISTER SELLER -------------------- */
router.post("/register", async (req, res) => {
  try {
    const {
      fullName, email, phone, password,
      businessName, category, experience, monthlySales, channels,
      region, city, description, language,
      momoNetwork, momoNumber, momoAccountName,
      challenges, firstGoals, referralSource, referralCode, marketingOptIn,
      onboardingCompletedAt,
      plan, planName,
    } = req.body || {};

    if (!fullName || !email || !phone || !password) {
      return res.status(400).json({ message: "Missing required fields" });
    }
    if (password.length < 8) {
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

    /*
      IMPORTANT — referral code semantics:

        incomingCode = the code this user TYPED ON THE SIGNUP FORM
                       (i.e. "who referred me?").
                       Comes in via body as either `referralCode` or
                       `referralSource` depending on the frontend. We
                       accept both so the UI can be updated without
                       breaking the API.

      We MUST NOT put `incomingCode` into the new user's own
      `referralCode` field — that field belongs to the user
      themselves (their own shareable code), and stuffing the
      referrer's code into it is what caused the "referrer and
      referee have the same code" bug.

      The new user's OWN code is generated deterministically from
      their _id below, via ensureReferralCode().
    */
    const incomingCode = String(
      referralCode || referralSource || ""
    ).trim().toUpperCase();

    const user = await User.create({
      fullName,
      email: String(email).toLowerCase(),
      phone: String(phone).replace(/\D/g, ""),
      password,
      role: "seller",
      businessName: businessName || "",
      category: category || "",
      experience: experience || "new",
      monthlySales: monthlySales || "0",
      channels: Array.isArray(channels) ? channels : [],
      region: region || "",
      city: city || "",
      description: description || "",
      language: language || "en",
      momoNetwork: momoNetwork || "MTN",
      momoNumber: String(momoNumber || "").replace(/\D/g, ""),
      momoAccountName: momoAccountName || "",
      challenges: Array.isArray(challenges) ? challenges : [],
      firstGoals: Array.isArray(firstGoals) ? firstGoals : [],

      // The code the user came in on — audit trail only.
      referralSource: incomingCode,

      // IMPORTANT: leave this blank. ensureReferralCode() fills it
      // with a unique code derived from this user's own _id.
      referralCode: "",

      marketingOptIn: marketingOptIn !== false,
      onboardingCompletedAt: onboardingCompletedAt
        ? new Date(onboardingCompletedAt)
        : new Date(),
      plan: "pending",
      commissionRate: Number(process.env.PLATFORM_COMMISSION_RATE || 0.05),
    });

    if (!user._id) {
      console.error("[register] User.create returned doc without _id:", user);
      return res
        .status(500)
        .json({ message: "Registration failed (no user id generated)" });
    }

    /* ---------------------------------------------------------------
       REFERRAL ATTRIBUTION

       1. ensureReferralCode(user)
          — generates the NEW user's own code from their _id.
          — now guaranteed to run because we left referralCode blank.

       2. createReferral({ referee, code, planId, planName })
          — records the Referral doc linking referrer → referee.
       --------------------------------------------------------------- */
    try {
      await ensureReferralCode(user);
    } catch (err) {
      console.warn(
        "[auth/register] ensureReferralCode failed (non-fatal):",
        err.message
      );
    }

    if (incomingCode) {
      try {
        const referral = await createReferral({
          referee: user,
          code: incomingCode,
          planId: plan || "free",
          planName: planName || "",
        });
        if (referral) {
          console.log(
            `[auth/register] referral recorded: ${user.email} via ${referral.code} ` +
              `(referrer ${referral.referrerId}, plan ${referral.signupPlanId || "—"})`
          );
        }
      } catch (err) {
        console.warn(
          "[auth/register] createReferral failed (non-fatal):",
          err.message
        );
      }
    }

    const token = signToken(user);
    res.status(201).json({ token, user: user.toSafeJSON() });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({ message: err.message || "Registration failed" });
  }
});

/* -------------------- LOGIN -------------------- */
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password required" });
    }

    const user = await User.findOne({
      email: String(email).toLowerCase(),
    }).select("+password");

    if (!user) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const ok = await user.matchPassword(password);
    if (!ok) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    if (user.isBlocked) {
      return res.status(403).json({
        message:
          user.blockedReason ||
          "Your account has been blocked. Contact support.",
        isBlocked: true,
      });
    }

    user.lastLoginAt = new Date();
    try {
      const ip =
        req.headers["x-forwarded-for"]?.toString().split(",")[0]?.trim() ||
        req.socket?.remoteAddress ||
        "";
      user.lastLoginIP = ip;
    } catch {
      /* ignore */
    }
    await user.save({ validateBeforeSave: false });

    if (!user._id) {
      console.error("[login] User doc has no _id:", user);
      return res
        .status(500)
        .json({ message: "Login failed (user record corrupt)" });
    }

    const token = signToken(user);
    res.json({ token, user: user.toSafeJSON() });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ message: err.message || "Login failed" });
  }
});

/* -------------------- ME (current user) -------------------- */
router.get("/me", protect, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: "Not authenticated" });
    }
    res.json({ user: req.user.toSafeJSON() });
  } catch (err) {
    console.error("Me error:", err);
    res.status(500).json({ message: err.message || "Failed to load user" });
  }
});

/* -------------------- UPDATE PROFILE -------------------- */
router.put("/me", protect, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    /*
      IMPORTANT: `referralCode` is NOT in the editable allowlist.
      A user must never be able to overwrite their own code (or the
      code they used to sign up). referralSource is also immutable
      after signup for audit integrity.
    */
    const allowed = [
      "fullName", "phone", "businessName", "category", "experience",
      "monthlySales", "channels", "region", "city", "description", "language",
      "momoNetwork", "momoNumber", "momoAccountName",
      "challenges", "firstGoals",
      "marketingOptIn",
    ];
    for (const key of allowed) {
      if (req.body[key] !== undefined) req.user[key] = req.body[key];
    }
    await req.user.save();
    res.json({ user: req.user.toSafeJSON() });
  } catch (err) {
    console.error("Update profile error:", err);
    res.status(500).json({ message: err.message || "Update failed" });
  }
});

/* -------------------- AUTO-RENEW TOGGLE -------------------- */
router.patch("/auto-renew", protect, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: "Not authenticated" });
    }
    req.user.autoRenew = !!req.body.autoRenew;
    await req.user.save();
    res.json({ user: req.user.toSafeJSON() });
  } catch (err) {
    console.error("Auto-renew error:", err);
    res.status(500).json({ message: err.message || "Failed to update" });
  }
});

/* -------------------- CHANGE PASSWORD -------------------- */
router.put("/change-password", protect, async (req, res) => {
  try {
    const userId = userIdOf(req);
    if (!userId) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return res
        .status(400)
        .json({ message: "Current and new password are required" });
    }
    if (newPassword.length < 8) {
      return res
        .status(400)
        .json({ message: "New password must be at least 8 characters" });
    }

    const user = await User.findById(userId).select("+password");
    if (!user) return res.status(404).json({ message: "User not found" });

    const ok = await user.matchPassword(currentPassword);
    if (!ok) {
      return res
        .status(401)
        .json({ message: "Current password is incorrect" });
    }

    user.password = newPassword;
    await user.save();
    res.json({ ok: true });
  } catch (err) {
    console.error("Change password error:", err);
    res.status(500).json({ message: err.message || "Change password failed" });
  }
});

/* -------------------- FORGOT PASSWORD --------------------
   POST /api/auth/forgot-password
   Body: { email }

   Always responds 200 with the same message so an attacker can't
   enumerate registered accounts. If the email belongs to an active
   user, we create a 30-minute reset token, store its SHA-256 hash
   on the user, and email the raw link via EmailJS.
   ---------------------------------------------------------- */
router.post("/forgot-password", async (req, res) => {
  const GENERIC_MESSAGE =
    "If that email is registered, you'll receive a reset link in the next minute or two.";

  try {
    const email = String(req.body?.email || "").toLowerCase().trim();
    if (!email || !email.includes("@")) {
      return res.status(400).json({ message: "Valid email is required." });
    }

    const user = await User.findOne({ email });
    if (user && !user.isBlocked) {
      const rawToken = crypto.randomBytes(RESET_TOKEN_BYTES).toString("hex");
      const hashed = crypto
        .createHash("sha256")
        .update(rawToken)
        .digest("hex");

      user.passwordResetToken = hashed;
      user.passwordResetExpiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
      await user.save();

      // Fire the EmailJS call. On failure the mailer logs the reset
      // link to Render's logs so you can still test the flow.
      try {
        const result = await sendPasswordResetEmail({
          to: user.email,
          fullName: user.fullName || "",
          token: rawToken,
        });
        if (result?.fallback) {
          console.warn(
            "[auth/forgot-password] EmailJS not configured — link logged."
          );
        }
      } catch (mailErr) {
        console.warn(
          "[auth/forgot-password] mail failed:",
          mailErr.message
        );
      }
    }

    return res.json({ ok: true, message: GENERIC_MESSAGE });
  } catch (err) {
    console.error("[auth/forgot-password]", err.message);
    // Even on internal error, keep the response opaque.
    return res.json({ ok: true, message: GENERIC_MESSAGE });
  }
});

/* -------------------- RESET PASSWORD --------------------
   POST /api/auth/reset-password
   Body: { token, newPassword }

   Consumes the token (clears it after use), sets the new password,
   and returns a fresh JWT so the user is logged in immediately.
   ---------------------------------------------------------- */
router.post("/reset-password", async (req, res) => {
  try {
    const { token, newPassword } = req.body || {};
    if (!token || !newPassword) {
      return res
        .status(400)
        .json({ message: "Token and new password are required." });
    }
    if (String(newPassword).length < 8) {
      return res
        .status(400)
        .json({ message: "New password must be at least 8 characters." });
    }

    const hashed = crypto
      .createHash("sha256")
      .update(String(token))
      .digest("hex");

    const user = await User.findOne({
      passwordResetToken: hashed,
      passwordResetExpiresAt: { $gt: new Date() },
    }).select("+password");

    if (!user) {
      return res
        .status(400)
        .json({ message: "This reset link is invalid or has expired." });
    }

    user.password = String(newPassword);
    user.passwordResetToken = "";
    user.passwordResetExpiresAt = null;
    await user.save();

    const jwt = signToken(user);
    return res.json({ ok: true, token: jwt, user: user.toSafeJSON() });
  } catch (err) {
    console.error("[auth/reset-password]", err.message);
    return res.status(500).json({ message: "Could not reset password." });
  }
});

/* -------------------- DELETE ACCOUNT (self-service cascade) -------------------- */
router.delete("/me", protect, async (req, res) => {
  try {
    const userId = userIdOf(req);
    if (!userId) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    await Promise.all([
      Store.deleteMany({ sellerId: userId }),
      Order.deleteMany({ sellerId: userId }),
    ]);

    await User.findByIdAndDelete(userId);

    res.json({ ok: true });
  } catch (err) {
    console.error("Delete account error:", err);
    res.status(500).json({ message: err.message || "Delete failed" });
  }
});

export default router;
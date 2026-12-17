// backend/models/Referral.js
import mongoose from "mongoose";

const referralSchema = new mongoose.Schema(
  {
    referrerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    refereeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },

    // Snapshot of the code used at signup. This is the primary
    // "which link did they use" field surfaced to sellers + admins.
    code: { type: String, required: true, index: true },

    // Alias kept in sync with `code` for readability in admin queries.
    // Set explicitly at write time in lib/referrals.js#createReferral
    // so no lifecycle hook is needed.
    referrerCodeSnapshot: { type: String, default: "" },

    // The fully-formed URL the referee arrived on, if the backend was
    // able to reconstruct it at signup time.
    signupLink: { type: String, default: "" },

    /*
      The referee's plan at signup. Stored as a plain String (not an
      enum) so legacy values, empty strings, or future plan ids don't
      cause a validation error and break the admin list. Validity is
      enforced at write time in lib/referrals.js via the
      KNOWN_PLAN_IDS allowlist.
    */
    signupPlanId: { type: String, default: "" },
    signupPlanName: { type: String, default: "" },

    signedUpAt: { type: Date, default: Date.now },

    // 90 days after signedUpAt. Computed at creation time.
    attributionExpiresAt: { type: Date, required: true },

    status: {
      type: String,
      enum: ["active", "revoked"],
      default: "active",
      index: true,
    },
    revokedAt: { type: Date, default: null },
    revokedReason: { type: String, default: "" },
  },
  { timestamps: true }
);

referralSchema.index({ referrerId: 1, createdAt: -1 });
referralSchema.index({ referrerId: 1, status: 1 });

export default mongoose.model("Referral", referralSchema);
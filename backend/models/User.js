// backend/models/User.js
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phone: { type: String, required: true, trim: true },
    password: { type: String, required: true, minlength: 8, select: false },
    role: {
      type: String,
      enum: ["seller", "admin", "ambassador"],
      default: "seller",
    },

    /* ---- Password reset ----
       passwordResetToken      — SHA-256 hash of the raw token emailed to
                                 the user. The raw token is never stored.
       passwordResetExpiresAt  — when the token stops being valid.
       Both are cleared automatically by the pre-save hook whenever the
       password is modified (reset OR change-password from Settings).
    */
    passwordResetToken: { type: String, default: "" },
    passwordResetExpiresAt: { type: Date, default: null },

    // Onboarding / business info
    businessName: { type: String, default: "" },
    category: { type: String, default: "" },
    experience: { type: String, default: "new" },
    monthlySales: { type: String, default: "0" },
    channels: { type: [String], default: [] },
    region: { type: String, default: "" },
    city: { type: String, default: "" },
    description: { type: String, default: "" },
    language: { type: String, default: "en" },

    // Goals
    challenges: { type: [String], default: [] },
    firstGoals: { type: [String], default: [] },

    /* ---------------------------------------------------------------
       REFERRALS
       --------------------------------------------------------------- */
    referralCode: {
      type: String,
      default: "",
      index: true,
      sparse: true,
      unique: true,
    },
    referralSource: { type: String, default: "" },
    referredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    referralBalanceGHS: { type: Number, default: 0, min: 0 },
    referralEarningsTotalGHS: { type: Number, default: 0, min: 0 },
    referralWithdrawnTotalGHS: { type: Number, default: 0, min: 0 },

    marketingOptIn: { type: Boolean, default: true },

    // Plan
    plan: { type: String, default: "pending" },
    planExpiresAt: { type: Date, default: null },
    planActivatedAt: { type: Date, default: null },
    commissionRate: { type: Number, default: 0.05 },
    autoRenew: { type: Boolean, default: false },

    // Meta
    onboardingCompletedAt: { type: Date, default: null },
    termsAcceptedAt: { type: Date, default: null },
    lastLoginAt: { type: Date, default: null },
    lastLoginIP: { type: String, default: "" },

    // ---- Admin controls ----
    isBlocked: { type: Boolean, default: false, index: true },
    blockedAt: { type: Date, default: null },
    blockedReason: { type: String, default: "" },
    blockedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    /* ---------------------------------------------------------------
       AMBASSADOR LIFECYCLE

       Only meaningful when role === "ambassador".

       Status values:
         none      — not an ambassador (default for all non-ambassadors)
         pending   — application received, awaiting admin review
         approved  — approved, referralCode generated, dashboard unlocked
         rejected  — rejected, reason stored in ambassadorRejectionReason

       Fields:
         ambassadorStatus       — the current lifecycle state
         ambassadorAppliedAt    — when they submitted the application
         ambassadorApprovedAt   — when admin approved
         ambassadorApprovedBy   — which admin approved
         ambassadorRejectedAt   — when admin rejected
         ambassadorRejectedBy   — which admin rejected
         ambassadorRejectionReason — message shown to applicant
         ambassadorNote         — freeform admin note (approval-side)
         ambassadorSocials      — handles they shared at signup
                                  { tiktok, instagram, youtube, twitter,
                                    facebook, whatsapp }
         ambassadorAudience     — "approx audience size" from application
         ambassadorPitch        — "why you want to be an ambassador"
       --------------------------------------------------------------- */
    ambassadorStatus: {
      type: String,
      enum: ["none", "pending", "approved", "rejected"],
      default: "none",
      index: true,
    },
    ambassadorAppliedAt: { type: Date, default: null },
    ambassadorApprovedAt: { type: Date, default: null },
    ambassadorApprovedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    ambassadorRejectedAt: { type: Date, default: null },
    ambassadorRejectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    ambassadorRejectionReason: { type: String, default: "" },
    ambassadorNote: { type: String, default: "" },
    ambassadorSocials: {
      tiktok: { type: String, default: "" },
      instagram: { type: String, default: "" },
      youtube: { type: String, default: "" },
      twitter: { type: String, default: "" },
      facebook: { type: String, default: "" },
      whatsapp: { type: String, default: "" },
    },
    ambassadorAudience: { type: String, default: "" },
    ambassadorPitch: { type: String, default: "" },

    // ----- Paystack integration -----
    paystackSubaccountCode: { type: String, default: "", index: true },
    paystackRecipientCode: { type: String, default: "" },
    paystackSubaccountCreatedAt: { type: Date, default: null },

    // ----- Identity for payouts -----
    momoNetwork: { type: String, default: "" },
    momoNumber: { type: String, default: "" },
    momoAccountName: { type: String, default: "" },

    // ----- Order counters -----
    ordersTotal: { type: Number, default: 0 },
    ordersHeld: { type: Number, default: 0 },
    ordersReleased: { type: Number, default: 0 },

    pendingPayoutGHS: { type: Number, default: 0, min: 0 },
    pendingPayoutBreakdown: {
      type: [
        new mongoose.Schema(
          {
            network: { type: String, default: "" },
            accountNumber: { type: String, default: "" },
            accountName: { type: String, default: "" },
            recipientCode: { type: String, default: "" },
            amountGHS: { type: Number, default: 0, min: 0 },
            lastAccruedAt: { type: Date, default: null },
            orderRefs: { type: [String], default: [] },
          },
          { _id: false }
        ),
      ],
      default: [],
    },

    lastPayoutAt: { type: Date, default: null },
    lastPayoutAmountGHS: { type: Number, default: 0 },
    lastPayoutReference: { type: String, default: "" },

    payoutApproved: { type: Boolean, default: false, index: true },
    payoutApprovedAt: { type: Date, default: null },
    payoutApprovedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    payoutApprovedNote: { type: String, default: "" },

    paystackAccountVerified: { type: Boolean, default: false },
    paystackAccountVerifiedAt: { type: Date, default: null },

    withdrawalHistory: {
      type: [
        new mongoose.Schema(
          {
            amountGHS: { type: Number, required: true },
            requestedAt: { type: Date, default: Date.now },
            completedAt: { type: Date, default: null },
            status: {
              type: String,
              enum: ["pending", "success", "failed"],
              default: "pending",
            },
            transferCode: { type: String, default: "" },
            reference: { type: String, default: "" },
            error: { type: String, default: "" },
            initiatedBy: {
              type: String,
              enum: ["seller", "admin"],
              default: "seller",
            },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
  },
  { timestamps: true }
);

/* Hash password before save. Mongoose 9 async hook — no next().
   Also clears any pending password-reset token whenever the password
   is modified — that way a reset link can't be reused after the user
   sets a new password, and a password change from Settings invalidates
   any outstanding reset links. */
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  if (!this.isNew) {
    this.passwordResetToken = "";
    this.passwordResetExpiresAt = null;
  }
});

userSchema.methods.matchPassword = function (entered) {
  return bcrypt.compare(entered, this.password);
};

userSchema.methods.toSafeJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  delete obj.passwordResetToken;
  delete obj.passwordResetExpiresAt;
  return obj;
};

userSchema.virtual("isActive").get(function () {
  return !this.isBlocked;
});

userSchema.set("toJSON", { virtuals: true });
userSchema.set("toObject", { virtuals: true });

export default mongoose.model("User", userSchema);
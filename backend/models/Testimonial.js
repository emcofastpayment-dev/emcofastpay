// backend/models/Testimonial.js
import mongoose from "mongoose";

/*
  One testimonial row per submission. A seller or ambassador can submit
  one at a time — the route enforces this by rejecting a second POST
  while one already exists for the same authorId.

  Status lifecycle:
    pending   → submitted, waiting for admin review
    approved  → visible on the homepage
    rejected  → admin gave a reason, author sees it in their dashboard
                and can edit & resubmit (which resets status to pending)
*/

const testimonialSchema = new mongoose.Schema(
  {
    // Who wrote it — User._id
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    authorRole: {
      type: String,
      enum: ["seller", "ambassador"],
      required: true,
      index: true,
    },

    // Snapshot of the author at submission time. The public homepage
    // never needs to join with User — everything it shows is here.
    authorName: { type: String, required: true, trim: true },
    authorEmail: { type: String, required: true, lowercase: true, trim: true },
    authorAvatar: { type: String, default: "" },

    // Seller-only: link to the store being praised. Optional —
    // ambassadors don't have a store so this stays empty for them.
    storeSlug: { type: String, default: "", index: true },
    storeName: { type: String, default: "" },

    // The content
    quote: {
      type: String,
      required: true,
      trim: true,
      minlength: 20,
      maxlength: 600,
    },

    // Moderation
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    adminNote: { type: String, default: "" },
    rejectionReason: { type: String, default: "" },

    reviewedAt: { type: Date, default: null },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    // Public display ordering — admin can pin approved testimonials
    // to the top of the homepage slider. Higher number = shown first.
    featuredOrder: { type: Number, default: 0, index: true },

    // Track edits — lets us see if the author changed the text after
    // the last admin review, which would be worth re-checking.
    submittedAt: { type: Date, default: Date.now },
    lastEditedAt: { type: Date, default: Date.now },
    editCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

/* One active testimonial per author at a time.
   The partial index means the uniqueness rule applies only to rows
   where status is "pending" or "approved". A rejected row does not
   block the author from submitting a fresh, corrected one — they
   just have to either edit the rejected row (which resets it to
   pending) or delete it and submit a new one. */
testimonialSchema.index(
  { authorId: 1, status: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ["pending", "approved"] } },
  }
);

/* Fast public query: approved rows sorted by featuredOrder then date */
testimonialSchema.index({ status: 1, featuredOrder: -1, createdAt: -1 });

/* ---------- helpers ---------- */

testimonialSchema.methods.toPublicJSON = function () {
  return {
    _id: this._id,
    authorName: this.authorName,
    authorRole: this.authorRole,
    authorAvatar: this.authorAvatar || null,
    storeSlug: this.storeSlug || null,
    storeName: this.storeName || null,
    quote: this.quote,
    createdAt: this.createdAt,
  };
};

testimonialSchema.methods.toAuthorJSON = function () {
  return {
    _id: this._id,
    quote: this.quote,
    storeSlug: this.storeSlug || null,
    storeName: this.storeName || null,
    status: this.status,
    rejectionReason: this.rejectionReason || "",
    adminNote: this.adminNote || "",
    submittedAt: this.submittedAt,
    lastEditedAt: this.lastEditedAt,
    editCount: this.editCount,
    reviewedAt: this.reviewedAt,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

testimonialSchema.methods.toAdminJSON = function () {
  return {
    _id: this._id,
    authorId: this.authorId,
    authorName: this.authorName,
    authorEmail: this.authorEmail,
    authorRole: this.authorRole,
    authorAvatar: this.authorAvatar || null,
    storeSlug: this.storeSlug || "",
    storeName: this.storeName || "",
    quote: this.quote,
    status: this.status,
    adminNote: this.adminNote || "",
    rejectionReason: this.rejectionReason || "",
    featuredOrder: this.featuredOrder || 0,
    submittedAt: this.submittedAt,
    lastEditedAt: this.lastEditedAt,
    editCount: this.editCount,
    reviewedAt: this.reviewedAt,
    reviewedBy: this.reviewedBy || null,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export default mongoose.model("Testimonial", testimonialSchema);
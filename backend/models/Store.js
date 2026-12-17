// backend/models/Store.js
import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
  {
    name:        { type: String, required: true, trim: true },
    priceGHS:    { type: Number, required: true, min: 0 },
    oldPriceGHS: { type: Number, default: 0, min: 0 },
    stock:       { type: Number, default: null },
    imageUrl:    { type: String, default: "" },
    galleryUrls: { type: [String], default: [] },
    description: { type: String, default: "" },
    sizes:       { type: [String], default: [] },
    colors:      { type: [String], default: [] },
    variants:    { type: [mongoose.Schema.Types.Mixed], default: [] },
    fields:      { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

const hoursSchema = new mongoose.Schema(
  { open: String, close: String },
  { _id: false }
);

const storeSchema = new mongoose.Schema(
  {
    sellerId:       { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    slug:           { type: String, required: true, unique: true, index: true },
    shopName:       { type: String, required: true, trim: true },
    bio:            { type: String, default: "" },
    description:    { type: String, default: "" },
    whatsapp:       { type: String, required: true },
    phone:          { type: String, default: "" },
    location:       { type: String, default: "" },
    category:       { type: String, default: "fashion" },
    deliveryFeeGHS: { type: Number, default: 0, min: 0 },

    isPublic: { type: Boolean, default: true },
    verified: { type: Boolean, default: false },

    /* ---- approval workflow ---- */
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    approvalRequestedAt: { type: Date, default: Date.now },
    approvedAt:          { type: Date, default: null },
    approvedBy:          { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    rejectedAt:          { type: Date, default: null },
    rejectedBy:          { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    rejectionReason:     { type: String, default: "" },

    avatarUrl: { type: String, default: "" },
    coverUrl:  { type: String, default: "" },
    socials: {
      whatsapp:  { type: String, default: "" },
      instagram: { type: String, default: "" },
      tiktok:    { type: String, default: "" },
      facebook:  { type: String, default: "" },
      twitter:   { type: String, default: "" },
    },
    hours: {
      mon: hoursSchema, tue: hoursSchema, wed: hoursSchema,
      thu: hoursSchema, fri: hoursSchema, sat: hoursSchema, sun: hoursSchema,
    },
    products: { type: [productSchema], default: [] },
  },
  { timestamps: true }
);

storeSchema.index({ sellerId: 1, createdAt: -1 });
storeSchema.index({ status: 1, isPublic: 1, createdAt: -1 });

storeSchema.pre("save", function () {
  if (Array.isArray(this.products)) {
    this.products = this.products.filter((p) => p && p.name);
  }
});

export default mongoose.model("Store", storeSchema);
// backend/models/ActivityLog.js
import mongoose from "mongoose";

const activityLogSchema = new mongoose.Schema(
  {
    // What happened
    action: {
      type: String,
      required: true,
      index: true,
      // examples: "user.blocked", "user.unblocked", "user.deleted",
      //           "user.role_changed", "user.plan_changed"
    },
    // Human-readable summary — shown in the history table
    summary: { type: String, required: true },

    // Who did it (admin)
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    actorEmail: { type: String, default: "" },
    actorName: { type: String, default: "" },

    // Who it happened to (seller) — nullable (e.g. global events)
    targetId: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    targetEmail: { type: String, default: "", index: true },
    targetName: { type: String, default: "" },

    // Free-form extras: reason, old/new plan, old/new role, deleted counts, etc.
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

activityLogSchema.index({ createdAt: -1 });

export default mongoose.model("ActivityLog", activityLogSchema);
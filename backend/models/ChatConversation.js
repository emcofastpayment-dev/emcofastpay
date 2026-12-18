// backend/models/ChatConversation.js
import mongoose from "mongoose";

const chatConversationSchema = new mongoose.Schema(
  {
    // Visitor identity — no login required
    visitorId: { type: String, required: true, index: true },
    visitorName: { type: String, required: true, trim: true },
    visitorEmail: { type: String, required: true, lowercase: true, trim: true },
    visitorPhone: { type: String, default: "", trim: true },

    // Conversation state
    status: {
      type: String,
      enum: ["open", "closed"],
      default: "open",
      index: true,
    },
    lastMessageAt: { type: Date, default: Date.now, index: true },
    lastMessagePreview: { type: String, default: "" },
    unreadForAdmin: { type: Number, default: 0, min: 0 },
    unreadForVisitor: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

chatConversationSchema.index({ visitorId: 1, status: 1 });

export default mongoose.model("ChatConversation", chatConversationSchema);
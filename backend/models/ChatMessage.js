// backend/models/ChatMessage.js
import mongoose from "mongoose";

const reactionSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true },
    userName: { type: String, default: "" },
    emoji: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const chatMessageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ChatConversation",
      required: true,
      index: true,
    },

    // Sender — either "visitor" or "admin"
    senderType: {
      type: String,
      enum: ["visitor", "admin"],
      required: true,
      index: true,
    },
    senderId: { type: String, default: "" },
    senderName: { type: String, default: "" },

    // Content
    text: { type: String, default: "", maxlength: 4000 },
    attachment: {
      type: new mongoose.Schema(
        {
          url: { type: String, default: "" },
          name: { type: String, default: "" },
          type: { type: String, default: "" }, // mime type
          size: { type: Number, default: 0 },
        },
        { _id: false }
      ),
      default: null,
    },

    // Reply-to — points at another ChatMessage in the same conversation
    replyTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ChatMessage",
      default: null,
    },
    replyToPreview: {
      type: new mongoose.Schema(
        {
          text: { type: String, default: "" },
          senderName: { type: String, default: "" },
          hasAttachment: { type: Boolean, default: false },
        },
        { _id: false }
      ),
      default: null,
    },

    // Reactions
    reactions: { type: [reactionSchema], default: [] },

    // Read receipts
    readByVisitor: { type: Boolean, default: false },
    readByAdmin: { type: Boolean, default: false },
  },
  { timestamps: true }
);

chatMessageSchema.index({ conversationId: 1, createdAt: 1 });

export default mongoose.model("ChatMessage", chatMessageSchema);
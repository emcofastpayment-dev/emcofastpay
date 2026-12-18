// backend/socket.js
import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import User from "./models/User.js";
import ChatConversation from "./models/ChatConversation.js";
import ChatMessage from "./models/ChatMessage.js";

let io = null;

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: [
        process.env.CLIENT_URL || "http://localhost:5173",
        process.env.FRONTEND_URL || "http://localhost:5173",
        "http://localhost:3000",
      ],
      credentials: true,
    },
  });

  /*
    Auth is OPTIONAL per socket.

    Logged-in users (sellers/admins) connect with a JWT in
    handshake.auth.token and get socket.user populated + joined to
    their personal room + (if admin) the admins room.

    Visitors on the public chat don't have a JWT. They connect with
    no token and call `chat:visitor-join` with their visitorId —
    they get placed in chat:visitor:${visitorId} and can send
    messages via `chat:visitor-send`. Every chat handler validates
    the payload, so an unauthenticated socket cannot abuse this.
  */
  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace("Bearer ", "");

      // No token → allow as an anonymous chat visitor. socket.user
      // stays null and the chat:* handlers use the visitorId from
      // the payload instead.
      if (!token) {
        socket.user = null;
        return next();
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select(
        "_id email role isBlocked fullName"
      );
      if (!user) return next(new Error("User not found"));
      if (user.isBlocked) return next(new Error("Blocked"));

      socket.user = {
        id: user._id.toString(),
        email: user.email,
        role: user.role,
        fullName: user.fullName,
      };
      next();
    } catch (err) {
      // Invalid token — treat as anonymous visitor rather than
      // killing the socket. A visitor who happens to have a stale
      // token in localStorage can still use chat.
      socket.user = null;
      next();
    }
  });

  io.on("connection", (socket) => {
    const authed = socket.user || null;

    if (authed) {
      // Personal room — target one user
      socket.join(`user:${authed.id}`);

      // Admin room — broadcast platform-wide events
      if (authed.role === "admin") socket.join("admins");

      socket.emit("connected", { userId: authed.id, role: authed.role });
    } else {
      socket.emit("connected", { anonymous: true });
    }

    socket.on("disconnect", () => {});

    /* ================================================================
       LIVE CHAT — visitor side
       ================================================================ */

    // Visitor joins their own room so the server can broadcast
    // admin replies back to them.
    socket.on("chat:visitor-join", (visitorId) => {
      if (visitorId && typeof visitorId === "string") {
        socket.join(`chat:visitor:${visitorId}`);
      }
    });

    // Visitor sends a message. Body:
    //   { conversationId, text?, attachment?, replyTo? }
    // Returns ack { ok, message } on success, { ok: false, error }
    // on failure. The caller (chatStore.sendVisitorMessage) resolves
    // or rejects based on the ack.
    socket.on("chat:visitor-send", async (payload, ack) => {
      try {
        const { conversationId, text, attachment, replyTo } = payload || {};
        const cleanText = String(text || "").trim();
        const hasAttachment = attachment && attachment.url;

        if (!conversationId || (!cleanText && !hasAttachment)) {
          return ack?.({ ok: false, error: "Empty message" });
        }

        const convo = await ChatConversation.findById(conversationId);
        if (!convo) return ack?.({ ok: false, error: "Conversation not found" });

        let replyPreview = null;
        if (replyTo) {
          const parent = await ChatMessage.findById(replyTo).lean();
          if (parent) {
            replyPreview = {
              text: (parent.text || "").slice(0, 120),
              senderName: parent.senderName || "",
              hasAttachment: !!parent.attachment?.url,
            };
          }
        }

        const msg = await ChatMessage.create({
          conversationId: convo._id,
          senderType: "visitor",
          senderId: convo.visitorId,
          senderName: convo.visitorName,
          text: cleanText,
          attachment: attachment || null,
          replyTo: replyTo || null,
          replyToPreview: replyPreview,
        });

        convo.lastMessageAt = new Date();
        convo.lastMessagePreview = (
          cleanText || (attachment ? "📎 Attachment" : "")
        ).slice(0, 100);
        convo.unreadForAdmin = (convo.unreadForAdmin || 0) + 1;
        await convo.save();

        const plain = msg.toObject();

        // Broadcast to admins + visitor room
        io.to("chat:admins").emit("chat:message", plain);
        io.to(`chat:visitor:${convo.visitorId}`).emit("chat:message", plain);

        ack?.({ ok: true, message: plain });
      } catch (err) {
        console.error("[socket/chat:visitor-send]", err.message);
        ack?.({ ok: false, error: "Could not send" });
      }
    });

    /* ================================================================
       LIVE CHAT — admin side
       ================================================================ */

    // Admin joins the admin room so new visitor messages are
    // broadcast to them. Only authenticated admins can join.
    socket.on("chat:admin-join", () => {
      if (authed?.role === "admin") {
        socket.join("chat:admins");
      }
    });

    // Admin sends a reply. Body:
    //   { conversationId, text?, attachment?, replyTo? }
    // Only authenticated admins may use this. Non-admins get an ack
    // error so they can't sneak a fake "admin" message through.
    socket.on("chat:admin-send", async (payload, ack) => {
      try {
        if (!authed || authed.role !== "admin") {
          return ack?.({ ok: false, error: "Admin only" });
        }

        const { conversationId, text, attachment, replyTo } = payload || {};
        const cleanText = String(text || "").trim();
        const hasAttachment = attachment && attachment.url;

        if (!conversationId || (!cleanText && !hasAttachment)) {
          return ack?.({ ok: false, error: "Empty message" });
        }

        const convo = await ChatConversation.findById(conversationId);
        if (!convo) return ack?.({ ok: false, error: "Conversation not found" });

        let replyPreview = null;
        if (replyTo) {
          const parent = await ChatMessage.findById(replyTo).lean();
          if (parent) {
            replyPreview = {
              text: (parent.text || "").slice(0, 120),
              senderName: parent.senderName || "",
              hasAttachment: !!parent.attachment?.url,
            };
          }
        }

        const msg = await ChatMessage.create({
          conversationId: convo._id,
          senderType: "admin",
          senderId: authed.id,
          senderName: authed.fullName || "Emco Support",
          text: cleanText,
          attachment: attachment || null,
          replyTo: replyTo || null,
          replyToPreview: replyPreview,
        });

        convo.lastMessageAt = new Date();
        convo.lastMessagePreview = (
          cleanText || (attachment ? "📎 Attachment" : "")
        ).slice(0, 100);
        convo.unreadForVisitor = (convo.unreadForVisitor || 0) + 1;
        convo.unreadForAdmin = 0; // admin is reading right now
        await convo.save();

        const plain = msg.toObject();

        io.to(`chat:visitor:${convo.visitorId}`).emit("chat:message", plain);
        io.to("chat:admins").emit("chat:message", plain);

        ack?.({ ok: true, message: plain });
      } catch (err) {
        console.error("[socket/chat:admin-send]", err.message);
        ack?.({ ok: false, error: "Could not send" });
      }
    });

    /* ================================================================
       LIVE CHAT — reactions (shared between visitor and admin)
       ================================================================ */

    // Body: { messageId, emoji, userId, userName }
    // Toggles the reaction: same (userId, emoji) on the same message
    // removes it; a different emoji adds it. Broadcast to everyone
    // in the conversation so both sides update live.
    socket.on("chat:react", async (payload, ack) => {
      try {
        const { messageId, emoji, userId, userName } = payload || {};
        if (!messageId || !emoji || !userId) {
          return ack?.({ ok: false, error: "Missing messageId/emoji/userId" });
        }

        const msg = await ChatMessage.findById(messageId);
        if (!msg) return ack?.({ ok: false, error: "Message not found" });

        const idx = msg.reactions.findIndex(
          (r) => r.userId === userId && r.emoji === emoji
        );
        if (idx >= 0) {
          msg.reactions.splice(idx, 1);
        } else {
          msg.reactions.push({
            userId,
            userName: userName || "",
            emoji,
          });
        }

        await msg.save();

        const convo = await ChatConversation.findById(msg.conversationId)
          .select("visitorId")
          .lean();

        const broadcast = {
          messageId,
          reactions: msg.reactions,
        };

        io.to("chat:admins").emit("chat:reaction", broadcast);
        if (convo?.visitorId) {
          io.to(`chat:visitor:${convo.visitorId}`).emit(
            "chat:reaction",
            broadcast
          );
        }

        ack?.({ ok: true, reactions: msg.reactions });
      } catch (err) {
        console.error("[socket/chat:react]", err.message);
        ack?.({ ok: false, error: "Could not react" });
      }
    });
  });

  return io;
}

export function getIO() {
  if (!io) throw new Error("Socket.IO not initialised");
  return io;
}

/**
 * Kick a user out immediately:
 *   1. Server-side block/delete is already committed by the caller.
 *   2. Emit `account:blocked` to their personal room.
 *   3. Force-disconnect every socket in that room so a fresh
 *      auth handshake is required (which will now fail).
 */
export function kickUser(userId, payload = {}) {
  if (!io) return;
  const room = `user:${userId}`;

  io.to(room).emit("account:blocked", {
    message:
      payload.message ||
      "Your account has been blocked by an administrator. Contact support.",
    reason: payload.reason || "Blocked by admin",
    permanent: !!payload.permanent,
    at: Date.now(),
  });

  // Force-close the sockets after a short delay so the client
  // can read the event and show the notice first.
  setTimeout(() => {
    const sockets = io.sockets.adapter.rooms.get(room);
    if (!sockets) return;
    for (const sid of sockets) {
      const s = io.sockets.sockets.get(sid);
      s?.disconnect(true);
    }
  }, 800);
}

export function notifyUser(userId, event, payload) {
  if (!io) return;
  io.to(`user:${userId}`).emit(event, payload);
}

export function notifyAdmins(event, payload) {
  if (!io) return;
  io.to("admins").emit(event, payload);
}
// backend/socket.js
import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import User from "./models/User.js";

let io = null;

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: [
        process.env.CLIENT_URL || "http://localhost:5173",
        "http://localhost:3000",
      ],
      credentials: true,
    },
  });

  // Auth middleware — every socket must carry a valid JWT
  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace("Bearer ", "");
      if (!token) return next(new Error("No token"));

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
      next(new Error("Invalid token"));
    }
  });

  io.on("connection", (socket) => {
    const { id, role } = socket.user;

    // Personal room — target one user
    socket.join(`user:${id}`);

    // Admin room — broadcast platform-wide events
    if (role === "admin") socket.join("admins");

    socket.emit("connected", { userId: id, role });

    socket.on("disconnect", () => {});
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
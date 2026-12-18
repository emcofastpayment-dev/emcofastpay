// frontend/src/lib/chatStore.js
import { api } from "./api";
import { getSocket } from "./socket";

const VISITOR_ID_KEY = "emco_chat_visitor_id";
const VISITOR_KEY = "emco_chat_visitor";
const CONVO_KEY = "emco_chat_conversation";
const MESSAGES_KEY = "emco_chat_messages";

const MAX_CACHED_MESSAGES = 200;

/* ================================================================
   localStorage helpers

   Every read / write is wrapped in try/catch so private browsing,
   quota errors, or a cleared storage don't crash the chat widget.
   ================================================================ */

export function getVisitorId() {
  let id = null;
  try {
    id = localStorage.getItem(VISITOR_ID_KEY);
  } catch { /* ignore */ }
  if (!id) {
    id = `v_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    try {
      localStorage.setItem(VISITOR_ID_KEY, id);
    } catch { /* ignore */ }
  }
  return id;
}

export function getVisitorIdentity() {
  try {
    const raw = localStorage.getItem(VISITOR_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveVisitorIdentity(identity) {
  try {
    localStorage.setItem(VISITOR_KEY, JSON.stringify(identity));
  } catch { /* ignore */ }
}

export function getCachedConversation() {
  try {
    const raw = localStorage.getItem(CONVO_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveCachedConversation(convo) {
  try {
    localStorage.setItem(CONVO_KEY, JSON.stringify(convo));
  } catch { /* ignore */ }
}

export function getCachedMessages() {
  try {
    const raw = localStorage.getItem(MESSAGES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCachedMessages(messages) {
  try {
    const trimmed = Array.isArray(messages)
      ? messages.slice(-MAX_CACHED_MESSAGES)
      : [];
    localStorage.setItem(MESSAGES_KEY, JSON.stringify(trimmed));
  } catch { /* ignore */ }
}

export function appendCachedMessage(message) {
  if (!message) return;
  const prev = getCachedMessages();
  // Dedupe by _id so a socket rebroadcast doesn't double-insert
  if (message._id && prev.some((m) => m._id === message._id)) return;
  const next = [...prev, message].slice(-MAX_CACHED_MESSAGES);
  saveCachedMessages(next);
}

export function updateCachedMessage(messageId, patch) {
  if (!messageId || !patch) return;
  const prev = getCachedMessages();
  const next = prev.map((m) =>
    m._id === messageId ? { ...m, ...patch } : m
  );
  saveCachedMessages(next);
}

export function clearChatStorage() {
  try {
    localStorage.removeItem(VISITOR_KEY);
    localStorage.removeItem(CONVO_KEY);
    localStorage.removeItem(MESSAGES_KEY);
    // NOTE: VISITOR_ID_KEY is intentionally preserved. Keeping the
    // same visitorId across "clear chat" clicks means the backend
    // conversation is resumed if they come back — no duplicate
    // conversation row.
  } catch { /* ignore */ }
}

/* ================================================================
   HTTP calls (non-realtime — create conversation + upload files)

   Real-time send, reactions, and message history all flow through
   Socket.IO. These two endpoints handle the parts that don't fit a
   socket well: starting a conversation (single POST) and uploading
   a file (multipart/form-data).
   ================================================================ */

export async function startOrResumeConversation({
  visitorId,
  name,
  email,
  phone,
}) {
  const res = await api.startChatConversation({
    visitorId,
    name,
    email,
    phone,
  });
  if (res?.conversation) saveCachedConversation(res.conversation);
  if (Array.isArray(res?.messages)) saveCachedMessages(res.messages);
  return res;
}

export async function uploadChatFile(file) {
  return api.uploadChatFile(file);
}

/* ================================================================
   Socket.IO helpers

   The backend socket handlers live in backend/socket.js:
     - chat:visitor-join   → put the visitor in their own room
     - chat:visitor-send   → send a message (returns an ack)
     - chat:react          → toggle a reaction (returns an ack)
     - chat:message        → server broadcasts a new message
     - chat:reaction       → server broadcasts a reaction update
   ================================================================ */

export function connectChatSocket(visitorId) {
  const s = getSocket();
  if (!s.connected) s.connect();
  if (visitorId) {
    // Socket may not be connected yet on first call. Emit on connect
    // so the join happens once the handshake completes.
    if (s.connected) {
      s.emit("chat:visitor-join", visitorId);
    } else {
      s.once("connect", () => s.emit("chat:visitor-join", visitorId));
    }
  }
  return s;
}

export function onChatMessage(handler) {
  const s = getSocket();
  s.on("chat:message", handler);
  return () => s.off("chat:message", handler);
}

export function onChatReaction(handler) {
  const s = getSocket();
  s.on("chat:reaction", handler);
  return () => s.off("chat:reaction", handler);
}

export function sendVisitorMessage(payload) {
  const s = getSocket();
  return new Promise((resolve, reject) => {
    if (!s.connected) {
      // Try to reconnect briefly — the socket auto-reconnects, but a
      // manual emit before connect resolves would be lost.
      s.connect();
    }
    const timeout = setTimeout(() => {
      reject(new Error("Message timed out — check your connection."));
    }, 10000);
    s.emit("chat:visitor-send", payload, (ack) => {
      clearTimeout(timeout);
      if (ack?.ok) resolve(ack.message);
      else reject(new Error(ack?.error || "Send failed"));
    });
  });
}

export function reactToMessage(payload) {
  const s = getSocket();
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error("Reaction timed out."));
    }, 8000);
    s.emit("chat:react", payload, (ack) => {
      clearTimeout(timeout);
      if (ack?.ok) resolve();
      else reject(new Error(ack?.error || "Reaction failed"));
    });
  });
}

/* ================================================================
   Admin-side helpers (used by AdminChat.jsx later)

   Kept here so the same socket room / event names are shared across
   the codebase. Not imported by the visitor widget.
   ================================================================ */

export function connectAdminChatSocket() {
  const s = getSocket();
  if (!s.connected) s.connect();
  if (s.connected) {
    s.emit("chat:admin-join");
  } else {
    s.once("connect", () => s.emit("chat:admin-join"));
  }
  return s;
}

export function sendAdminMessage(payload) {
  const s = getSocket();
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error("Message timed out."));
    }, 10000);
    s.emit("chat:admin-send", payload, (ack) => {
      clearTimeout(timeout);
      if (ack?.ok) resolve(ack.message);
      else reject(new Error(ack?.error || "Send failed"));
    });
  });
}

/* ================================================================
   Aggregated export — ChatWidget and ChatLauncher can do
   `import { chatStore } from "../../lib/chatStore"` and get every
   function in one object, or import named functions directly.
   ================================================================ */

export const chatStore = {
  // localStorage
  getVisitorId,
  getVisitorIdentity,
  saveVisitorIdentity,
  getCachedConversation,
  getCachedMessages,
  saveCachedMessages,
  appendCachedMessage,
  updateCachedMessage,
  clearChatStorage,

  // HTTP
  startOrResumeConversation,
  uploadChatFile,

  // Socket — visitor
  connectChatSocket,
  onChatMessage,
  onChatReaction,
  sendVisitorMessage,
  reactToMessage,

  // Socket — admin
  connectAdminChatSocket,
  sendAdminMessage,
};
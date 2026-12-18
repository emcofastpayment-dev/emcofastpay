// src/lib/chatStore.js
import { api, setToken } from "./api";
import { getSocket } from "./socket";

const VISITOR_KEY = "emco_chat_visitor";
const CONVO_KEY = "emco_chat_conversation";
const MESSAGES_KEY = "emco_chat_messages";

/* ---------------- localStorage helpers ---------------- */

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

export function clearChatStorage() {
  try {
    localStorage.removeItem(VISITOR_KEY);
    localStorage.removeItem(CONVO_KEY);
    localStorage.removeItem(MESSAGES_KEY);
  } catch { /* ignore */ }
}

function getCachedConversation() {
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

function getCachedMessages() {
  try {
    const raw = localStorage.getItem(MESSAGES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveCachedMessages(messages) {
  try {
    // Cap at 200 messages to keep localStorage small
    localStorage.setItem(
      MESSAGES_KEY,
      JSON.stringify((messages || []).slice(-200))
    );
  } catch { /* ignore */ }
}

/* ---------------- API calls ---------------- */

export async function startOrResumeConversation({ visitorId, name, email, phone }) {
  const res = await api.post("/chat/conversations", {
    visitorId,
    name,
    email,
    phone,
  });
  saveCachedConversation(res.conversation);
  saveCachedMessages(res.messages || []);
  return res;
}

export async function uploadChatFile(file) {
  const fd = new FormData();
  fd.append("file", file);
  return api.post("/chat/upload", fd, { isForm: true });
}

/* ---------------- Socket helpers ---------------- */

export function connectChatSocket(visitorId) {
  const s = getSocket();
  if (!s.connected) s.connect();
  if (visitorId) s.emit("chat:visitor-join", visitorId);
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
    s.emit("chat:visitor-send", payload, (ack) => {
      if (ack?.ok) resolve(ack.message);
      else reject(new Error(ack?.error || "Send failed"));
    });
  });
}

export function reactToMessage(payload) {
  const s = getSocket();
  return new Promise((resolve, reject) => {
    s.emit("chat:react", payload, (ack) => {
      if (ack?.ok) resolve();
      else reject(new Error("Reaction failed"));
    });
  });
}

/* ---------------- Public API surface ---------------- */

export const chatStore = {
  getVisitorIdentity,
  saveVisitorIdentity,
  clearChatStorage,
  getCachedConversation,
  getCachedMessages,
  saveCachedMessages,
  startOrResumeConversation,
  uploadChatFile,
  connectChatSocket,
  onChatMessage,
  onChatReaction,
  sendVisitorMessage,
  reactToMessage,
};
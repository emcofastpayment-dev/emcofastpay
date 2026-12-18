// src/pages/admin/AdminChat.jsx
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  MessageSquareQuote,
  Loader2,
  AlertCircle,
  RefreshCw,
  Send,
  Paperclip,
  Smile,
  Reply,
  Heart,
  X,
  ChevronLeft,
  Search,
  CheckCheck,
  Image as ImageIcon,
  FileText,
  Download,
  Inbox,
} from "lucide-react";
import EmojiPicker from "emoji-picker-react";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Toast from "../../components/ui/Toast";
import EmptyState from "../../components/ui/EmptyState";
import {
  adminPendingStoreCount,
} from "../../lib/store";
import { api } from "../../lib/api";
import {
  connectAdminChatSocket,
  onChatMessage,
  onChatReaction,
  sendAdminMessage,
  reactToMessage,
} from "../../lib/chatStore";
import { relativeTime } from "../../lib/format";

const MAX_FILE_MB = 25;

export default function AdminChat() {
  const [conversations, setConversations] = useState([]);
  const [loadingConvos, setLoadingConvos] = useState(true);
  const [convosError, setConvosError] = useState("");

  const [activeId, setActiveId] = useState(null);
  const activeConvo = useMemo(
    () => conversations.find((c) => c._id === activeId) || null,
    [conversations, activeId]
  );

  const [messages, setMessages] = useState([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [msgsError, setMsgsError] = useState("");

  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [replyTo, setReplyTo] = useState(null);
  const [lightbox, setLightbox] = useState(null);
  const [toast, setToast] = useState({ msg: "", type: "success" });
  const [search, setSearch] = useState("");
  const [mobileListOpen, setMobileListOpen] = useState(true);

  const fileRef = useRef(null);
  const emojiRef = useRef(null);
  const scrollRef = useRef(null);

  /* ================================================================
     Boot — load conversation list, join admin socket room
     ================================================================ */

  const loadConvos = useCallback(async () => {
    setLoadingConvos(true);
    setConvosError("");
    try {
      const res = await api.adminChatConversations(100);
      setConversations(Array.isArray(res?.conversations) ? res.conversations : []);
    } catch (err) {
      setConvosError(err?.message || "Could not load conversations.");
    } finally {
      setLoadingConvos(false);
    }
  }, []);

  useEffect(() => {
    loadConvos();
    connectAdminChatSocket();

    const offMsg = onChatMessage((msg) => {
      // If it belongs to the active conversation, append
      setMessages((prev) => {
        if (!activeId) return prev;
        if (String(msg.conversationId) !== String(activeId)) return prev;
        if (msg._id && prev.some((m) => m._id === msg._id)) return prev;
        return [...prev, msg];
      });

      // Refresh the conversation list so lastMessagePreview + ordering
      // stays in sync. Debounced to avoid a request per message.
      clearTimeout(window.__adminChatReloadTimer);
      window.__adminChatReloadTimer = setTimeout(() => loadConvos(), 600);
    });

    const offReaction = onChatReaction(({ messageId, reactions }) => {
      setMessages((prev) =>
        prev.map((m) => (m._id === messageId ? { ...m, reactions } : m))
      );
    });

    return () => {
      offMsg?.();
      offReaction?.();
      clearTimeout(window.__adminChatReloadTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, loadConvos]);

  /* ================================================================
     Load messages when the active conversation changes
     ================================================================ */

  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      return;
    }
    let alive = true;
    setLoadingMsgs(true);
    setMsgsError("");
    (async () => {
      try {
        const res = await api.adminChatMessages(activeId);
        if (!alive) return;
        setMessages(Array.isArray(res?.messages) ? res.messages : []);
      } catch (err) {
        if (alive) setMsgsError(err?.message || "Could not load messages.");
      } finally {
        if (alive) setLoadingMsgs(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [activeId]);

  /* Auto-scroll to bottom on new messages */
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length]);

  /* Close emoji picker on outside click */
  useEffect(() => {
    function onDoc(e) {
      if (emojiRef.current && !emojiRef.current.contains(e.target)) {
        setShowEmoji(false);
      }
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  /* ================================================================
     Actions
     ================================================================ */

  async function handleSend(e) {
    e?.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending || !activeId) return;
    setSending(true);
    try {
      await sendAdminMessage({
        conversationId: activeId,
        text: trimmed,
        replyTo: replyTo?._id || null,
      });
      setText("");
      setReplyTo(null);
    } catch (err) {
      setToast({ msg: err?.message || "Could not send.", type: "error" });
    } finally {
      setSending(false);
    }
  }

  async function handleFile(file) {
    if (!file || !activeId) return;
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      setToast({
        msg: `File too big. Max ${MAX_FILE_MB} MB.`,
        type: "error",
      });
      return;
    }
    setUploading(true);
    try {
      const uploaded = await api.uploadChatFile(file);
      await sendAdminMessage({
        conversationId: activeId,
        text: "",
        attachment: uploaded,
        replyTo: replyTo?._id || null,
      });
      setReplyTo(null);
    } catch (err) {
      setToast({ msg: err?.message || "Upload failed.", type: "error" });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function handleReact(messageId, emoji) {
    try {
      await reactToMessage({
        messageId,
        emoji,
        userId: "admin",
        userName: "Emco Support",
      });
    } catch { /* ignore */ }
  }

  /* ================================================================
     Filter conversations by search
     ================================================================ */

  const filteredConvos = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => {
      const hay = [
        c.visitorName,
        c.visitorEmail,
        c.visitorPhone,
        c.lastMessagePreview,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [conversations, search]);

  /* ================================================================
     Render
     ================================================================ */

  return (
    <div className="space-y-4">
      <Toast
        message={toast.msg}
        type={toast.type}
        onClose={() => setToast({ msg: "" })}
      />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-display font-semibold text-ink-900">
            Live chat
          </h1>
          <p className="text-xs sm:text-sm text-ink-500 mt-0.5 max-w-lg leading-relaxed">
            Visitor conversations from the website. Replies go straight to
            their browser in real time.
          </p>
        </div>
        <button
          type="button"
          onClick={loadConvos}
          className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-line-strong bg-white text-[12px] font-medium text-ink-700 hover:bg-surface-sunken transition"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      <div className="grid lg:grid-cols-[320px_minmax(0,1fr)] gap-4 lg:gap-5">
        {/* ============ CONVERSATION LIST ============ */}
        <Card
          className={`overflow-hidden flex flex-col ${
            mobileListOpen ? "" : "hidden lg:flex"
          }`}
          style={{ height: "calc(100vh - 200px)", minHeight: 480 }}
        >
          <div className="px-3 py-2.5 border-b border-line-subtle bg-white">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-ink-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email, text…"
                className="h-8 w-full pl-8 pr-2.5 rounded-md border border-line-strong bg-white text-[12px] text-ink-900 placeholder:text-ink-400 outline-none focus:border-ink-900"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {loadingConvos ? (
              <div className="p-12 grid place-items-center">
                <Loader2 className="w-5 h-5 animate-spin text-ink-400" />
                <p className="mt-2 text-[12px] text-ink-500">
                  Loading conversations…
                </p>
              </div>
            ) : convosError ? (
              <div className="p-4">
                <div className="flex items-start gap-2 text-[12px] text-red-700">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{convosError}</span>
                </div>
              </div>
            ) : filteredConvos.length === 0 ? (
              <div className="p-8 text-center">
                <Inbox className="w-8 h-8 text-ink-300 mx-auto mb-2" />
                <p className="text-[12.5px] text-ink-500">
                  {search
                    ? `No conversations match "${search}".`
                    : "No conversations yet."}
                </p>
                <p className="text-[11px] text-ink-400 mt-1 leading-relaxed">
                  When a visitor starts a chat on the website, it shows up
                  here.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-line-subtle">
                {filteredConvos.map((c) => {
                  const active = c._id === activeId;
                  const unread = Number(c.unreadForAdmin || 0);
                  return (
                    <li key={c._id}>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveId(c._id);
                          setMobileListOpen(false);
                          setReplyTo(null);
                          setText("");
                        }}
                        className={`w-full text-left px-3 py-2.5 transition flex items-start gap-2.5 ${
                          active ? "bg-brand-50" : "hover:bg-surface-base"
                        }`}
                      >
                        <div className="w-9 h-9 rounded-full bg-ink-900 text-white grid place-items-center text-[11.5px] font-semibold flex-shrink-0">
                          {(c.visitorName || "V").charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="text-[12.5px] font-medium text-ink-900 truncate">
                              {c.visitorName || "Visitor"}
                            </p>
                            {unread > 0 && (
                              <span className="inline-flex items-center h-4 px-1.5 rounded-full bg-brand-600 text-white text-[9.5px] font-semibold flex-shrink-0">
                                {unread}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-ink-500 truncate">
                            {c.lastMessagePreview || "—"}
                          </p>
                          <p className="text-[10px] text-ink-400 mt-0.5">
                            {relativeTime(c.lastMessageAt || c.createdAt)}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </Card>

        {/* ============ MESSAGE THREAD ============ */}
        <Card
          className={`overflow-hidden flex flex-col ${
            mobileListOpen ? "hidden lg:flex" : "flex"
          }`}
          style={{ height: "calc(100vh - 200px)", minHeight: 480 }}
        >
          {!activeConvo ? (
            <div className="flex-1 grid place-items-center p-8 text-center">
              <EmptyState
                icon={MessageSquareQuote}
                title="Pick a conversation"
                body="Select a conversation on the left to read messages and reply."
              />
            </div>
          ) : (
            <>
              {/* Thread header */}
              <div className="h-14 px-4 flex items-center gap-3 border-b border-line-subtle bg-white shrink-0">
                <button
                  type="button"
                  onClick={() => setMobileListOpen(true)}
                  className="lg:hidden w-8 h-8 grid place-items-center rounded-md hover:bg-surface-sunken"
                  aria-label="Back to conversations"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="w-8 h-8 rounded-full bg-ink-900 text-white grid place-items-center text-[11px] font-semibold flex-shrink-0">
                  {(activeConvo.visitorName || "V").charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium text-ink-900 truncate">
                    {activeConvo.visitorName || "Visitor"}
                  </p>
                  <p className="text-[11px] text-ink-500 truncate">
                    {activeConvo.visitorEmail}
                    {activeConvo.visitorPhone
                      ? ` · ${activeConvo.visitorPhone}`
                      : ""}
                  </p>
                </div>
              </div>

              {/* Thread body */}
              <div
                ref={scrollRef}
                className="flex-1 overflow-y-auto px-4 py-3 space-y-2 bg-surface-base"
              >
                {loadingMsgs ? (
                  <div className="grid place-items-center py-12">
                    <Loader2 className="w-5 h-5 animate-spin text-ink-400" />
                  </div>
                ) : msgsError ? (
                  <p className="text-center text-[12px] text-red-700 py-8">
                    {msgsError}
                  </p>
                ) : messages.length === 0 ? (
                  <p className="text-center text-[12px] text-ink-500 py-8">
                    No messages yet. Say hello.
                  </p>
                ) : (
                  messages.map((m) => (
                    <MessageBubble
                      key={m._id}
                      msg={m}
                      isOwn={m.senderType === "admin"}
                      onReply={() => setReplyTo(m)}
                      onReact={(emoji) => handleReact(m._id, emoji)}
                      onImageClick={(url) => setLightbox(url)}
                    />
                  ))
                )}
              </div>

              {/* Reply preview */}
              {replyTo && (
                <div className="px-4 py-2 border-t border-line-subtle bg-surface-sunken flex items-center gap-2 shrink-0">
                  <Reply className="w-3.5 h-3.5 text-ink-500 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] text-ink-500">
                      Replying to {replyTo.senderName || "message"}
                    </p>
                    <p className="text-[11px] text-ink-700 truncate">
                      {replyTo.text || "📎 Attachment"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyTo(null)}
                    className="w-6 h-6 grid place-items-center rounded hover:bg-line-subtle"
                    aria-label="Cancel reply"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Composer */}
              <form
                onSubmit={handleSend}
                className="border-t border-line-subtle p-2 flex items-end gap-1.5 shrink-0 relative"
              >
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*,video/*,audio/*,application/pdf,.doc,.docx,.txt"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFile(f);
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  className="w-9 h-9 grid place-items-center rounded-md text-ink-600 hover:bg-surface-sunken disabled:opacity-50 shrink-0"
                  aria-label="Attach file"
                >
                  {uploading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Paperclip className="w-4 h-4" />
                  )}
                </button>

                <div className="relative flex-1">
                  <textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    rows={1}
                    placeholder="Type a reply…"
                    className="w-full min-h-[36px] max-h-24 px-3 py-2 rounded-md border border-line-subtle text-[13px] outline-none focus:border-ink-900 resize-none"
                  />
                </div>

                <div className="relative shrink-0" ref={emojiRef}>
                  <button
                    type="button"
                    onClick={() => setShowEmoji((v) => !v)}
                    className="w-9 h-9 grid place-items-center rounded-md text-ink-600 hover:bg-surface-sunken"
                    aria-label="Emoji"
                  >
                    <Smile className="w-4 h-4" />
                  </button>
                  {showEmoji && (
                    <div className="absolute bottom-11 right-0 z-30">
                      <EmojiPicker
                        onEmojiClick={(d) => setText((t) => t + d.emoji)}
                        width={280}
                        height={360}
                      />
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={!text.trim() || sending}
                  className="w-9 h-9 grid place-items-center rounded-md bg-ink-900 text-white hover:bg-ink-800 disabled:opacity-40 shrink-0"
                  aria-label="Send"
                >
                  {sending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </button>
              </form>
            </>
          )}

          {/* Lightbox */}
          {lightbox && (
            <div
              className="fixed inset-0 bg-black/80 z-50 grid place-items-center p-4"
              onClick={() => setLightbox(null)}
            >
              <img
                src={lightbox}
                alt=""
                className="max-w-full max-h-full rounded-lg"
              />
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

/* ================================================================
   MessageBubble — copy of the one in ChatWidget, with isOwn
   inverted for admin (admin's own messages are "own").
   ================================================================ */
function MessageBubble({ msg, isOwn, onReply, onReact, onImageClick }) {
  const [showActions, setShowActions] = useState(false);

  const isImage = msg.attachment?.type?.startsWith("image/");
  const isVideo = msg.attachment?.type?.startsWith("video/");
  const isAudio = msg.attachment?.type?.startsWith("audio/");
  const isPdf = msg.attachment?.type?.includes("pdf");

  return (
    <div
      className={`flex ${isOwn ? "justify-end" : "justify-start"} group`}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
    >
      <div className="max-w-[75%] relative">
        {msg.replyToPreview && (
          <div className="mb-1 px-2.5 py-1.5 rounded-t-md bg-surface-sunken border-l-2 border-ink-400 text-[10.5px] text-ink-600">
            <p className="font-medium text-ink-700">
              {msg.replyToPreview.senderName || "Message"}
            </p>
            <p className="truncate">
              {msg.replyToPreview.text || "📎 Attachment"}
            </p>
          </div>
        )}

        <div
          className={`rounded-2xl px-3 py-2 text-[13px] leading-relaxed ${
            isOwn
              ? "bg-ink-900 text-white rounded-br-md"
              : "bg-white text-ink-900 border border-line-subtle rounded-bl-md"
          }`}
        >
          {msg.attachment?.url && (
            <div className="mb-1.5">
              {isImage && (
                <img
                  src={msg.attachment.url}
                  alt={msg.attachment.name}
                  onClick={() => onImageClick(msg.attachment.url)}
                  className="rounded-lg max-h-48 cursor-pointer"
                />
              )}
              {isVideo && (
                <video
                  src={msg.attachment.url}
                  controls
                  className="rounded-lg max-h-48"
                />
              )}
              {isAudio && (
                <audio
                  src={msg.attachment.url}
                  controls
                  className="max-w-full"
                />
              )}
              {!isImage && !isVideo && !isAudio && (
                <a
                  href={msg.attachment.url}
                  target="_blank"
                  rel="noreferrer"
                  className={`inline-flex items-center gap-1.5 text-[11.5px] underline ${
                    isOwn ? "text-white/80" : "text-brand-700"
                  }`}
                >
                  {isPdf ? (
                    <FileText className="w-3.5 h-3.5" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  {msg.attachment.name || "File"}
                </a>
              )}
            </div>
          )}
          {msg.text && (
            <p className="whitespace-pre-wrap break-words">{msg.text}</p>
          )}
        </div>

        {msg.reactions?.length > 0 && (
          <div className="flex flex-wrap gap-0.5 mt-1">
            {msg.reactions.map((r, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-0.5 h-5 px-1.5 rounded-full bg-surface-sunken border border-line-subtle text-[10px]"
              >
                {r.emoji}
              </span>
            ))}
          </div>
        )}

        {showActions && (
          <div
            className={`absolute top-0 ${
              isOwn
                ? "left-0 -translate-x-full -ml-1"
                : "right-0 translate-x-full mr-1"
            } flex items-center gap-0.5 bg-white rounded-md border border-line-subtle shadow-md p-0.5 z-10`}
          >
            <button
              type="button"
              onClick={() => onReact("❤️")}
              className="w-7 h-7 grid place-items-center rounded hover:bg-surface-sunken"
              aria-label="React with heart"
            >
              <Heart className="w-3.5 h-3.5 text-red-500" />
            </button>
            <button
              type="button"
              onClick={onReply}
              className="w-7 h-7 grid place-items-center rounded hover:bg-surface-sunken"
              aria-label="Reply"
            >
              <Reply className="w-3.5 h-3.5 text-ink-600" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
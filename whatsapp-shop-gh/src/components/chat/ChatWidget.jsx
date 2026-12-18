// src/components/chat/ChatWidget.jsx
import { useCallback, useEffect, useRef, useState } from "react";
import {
  X,
  Send,
  Paperclip,
  Smile,
  Loader2,
  Reply,
  Heart,
  MoreHorizontal,
  Image as ImageIcon,
  FileText,
  Music,
  Video,
  Download,
} from "lucide-react";
import EmojiPicker from "emoji-picker-react";
import {
  chatStore,
  getCachedConversation,
  getCachedMessages,
  saveCachedMessages,
} from "../../lib/chatStore";

const MAX_FILE_MB = 25;

function getVisitorId() {
  let id = null;
  try {
    id = localStorage.getItem("emco_chat_visitor_id");
  } catch { /* ignore */ }
  if (!id) {
    id = `v_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    try {
      localStorage.setItem("emco_chat_visitor_id", id);
    } catch { /* ignore */ }
  }
  return id;
}

export default function ChatWidget({ onClose }) {
  const [identity, setIdentity] = useState(() => chatStore.getVisitorIdentity());
  const [convo, setConvo] = useState(() => getCachedConversation());
  const [messages, setMessages] = useState(() => getCachedMessages());
  const [loading, setLoading] = useState(!convo);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [starting, setStarting] = useState(false);

  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [replyTo, setReplyTo] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [lightbox, setLightbox] = useState(null);

  const scrollRef = useRef(null);
  const fileRef = useRef(null);
  const emojiRef = useRef(null);

  const visitorId = identity?.visitorId || getVisitorId();

  /* ---- Boot: if we have identity + convo cached, resume ---- */
  useEffect(() => {
    if (convo) {
      chatStore.connectChatSocket(visitorId);
      setLoading(false);
      return;
    }
    setLoading(false);
  }, [convo, visitorId]);

  /* ---- Socket listeners ---- */
  useEffect(() => {
    const offMsg = chatStore.onChatMessage((msg) => {
      setMessages((prev) => {
        const next = [...prev, msg];
        saveCachedMessages(next);
        return next;
      });
      window.dispatchEvent(new CustomEvent("emco:chat-message"));
    });

    const offReaction = chatStore.onChatReaction(({ messageId, reactions }) => {
      setMessages((prev) => {
        const next = prev.map((m) =>
          m._id === messageId ? { ...m, reactions } : m
        );
        saveCachedMessages(next);
        return next;
      });
    });

    return () => {
      offMsg?.();
      offReaction?.();
    };
  }, []);

  /* ---- Auto-scroll on new messages ---- */
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length]);

  /* ---- Close emoji picker on outside click ---- */
  useEffect(() => {
    function onDoc(e) {
      if (emojiRef.current && !emojiRef.current.contains(e.target)) {
        setShowEmoji(false);
      }
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  /* ---- Start conversation ---- */
  async function handleStart(e) {
    e.preventDefault();
    if (!name.trim() || !email.includes("@")) return;
    setStarting(true);
    try {
      const res = await chatStore.startOrResumeConversation({
        visitorId,
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
      });
      chatStore.saveVisitorIdentity({
        visitorId,
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
      });
      setIdentity({
        visitorId,
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
      });
      setConvo(res.conversation);
      setMessages(res.messages || []);
      chatStore.connectChatSocket(visitorId);
    } catch (err) {
      alert(err?.message || "Could not start chat.");
    } finally {
      setStarting(false);
    }
  }

  /* ---- Send text ---- */
  async function handleSend(e) {
    e?.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending || !convo) return;
    setSending(true);
    try {
      await chatStore.sendVisitorMessage({
        conversationId: convo._id,
        text: trimmed,
        replyTo: replyTo?._id || null,
      });
      setText("");
      setReplyTo(null);
    } catch (err) {
      alert(err?.message || "Could not send.");
    } finally {
      setSending(false);
    }
  }

  /* ---- Upload file ---- */
  async function handleFile(file) {
    if (!file || !convo) return;
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      alert(`File is too big. Max ${MAX_FILE_MB} MB.`);
      return;
    }
    setUploading(true);
    try {
      const uploaded = await chatStore.uploadChatFile(file);
      await chatStore.sendVisitorMessage({
        conversationId: convo._id,
        text: "",
        attachment: uploaded,
        replyTo: replyTo?._id || null,
      });
      setReplyTo(null);
    } catch (err) {
      alert(err?.message || "Upload failed.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  /* ---- Emoji insert ---- */
  function onEmojiClick(emojiData) {
    setText((t) => t + emojiData.emoji);
  }

  /* ---- Reaction ---- */
  async function handleReact(messageId, emoji) {
    try {
      await chatStore.reactToMessage({
        messageId,
        emoji,
        userId: visitorId,
        userName: identity?.name || "Visitor",
      });
    } catch { /* ignore */ }
  }

  /* ================================================================
     RENDER — pre-chat form
     ================================================================ */
  if (!convo) {
    return (
      <div className="w-full sm:w-[380px] h-[100dvh] sm:h-[560px] bg-white sm:rounded-2xl shadow-2xl border border-line-subtle flex flex-col overflow-hidden">
        <div className="h-14 px-4 flex items-center justify-between border-b border-line-subtle bg-ink-900 text-white">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-white/15 grid place-items-center">
              <span className="text-[11px] font-semibold">E</span>
            </div>
            <div>
              <p className="text-[13px] font-semibold">Emco Support</p>
              <p className="text-[10px] text-white/60">We reply fast</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 grid place-items-center rounded-md hover:bg-white/10"
            aria-label="Close chat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleStart} className="flex-1 p-5 space-y-3 overflow-y-auto">
          <p className="text-[13px] text-ink-700 leading-relaxed">
            Tell us who you are so we can help you properly.
          </p>
          <div>
            <label className="block text-[11px] font-medium text-ink-700 mb-1">
              Name
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="w-full h-10 px-3 rounded-md border border-line-subtle text-[13px] outline-none focus:border-ink-900"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-ink-700 mb-1">
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full h-10 px-3 rounded-md border border-line-subtle text-[13px] outline-none focus:border-ink-900"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-ink-700 mb-1">
              Phone <span className="text-ink-400 font-normal">(optional)</span>
            </label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0244123456"
              className="w-full h-10 px-3 rounded-md border border-line-subtle text-[13px] outline-none focus:border-ink-900"
            />
          </div>
          <button
            type="submit"
            disabled={starting}
            className="w-full h-10 rounded-md bg-ink-900 text-white text-[13px] font-semibold hover:bg-ink-800 disabled:opacity-60 inline-flex items-center justify-center gap-2"
          >
            {starting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : null}
            {starting ? "Starting…" : "Start chat"}
          </button>
        </form>
      </div>
    );
  }

  /* ================================================================
     RENDER — conversation
     ================================================================ */
  return (
    <div className="w-full sm:w-[380px] h-[100dvh] sm:h-[560px] bg-white sm:rounded-2xl shadow-2xl border border-line-subtle flex flex-col overflow-hidden">
      {/* Header */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-line-subtle bg-ink-900 text-white shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-white/15 grid place-items-center">
            <span className="text-[11px] font-semibold">E</span>
          </div>
          <div>
            <p className="text-[13px] font-semibold">Emco Support</p>
            <p className="text-[10px] text-white/60">
              {convo.visitorName} · {convo.visitorEmail}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 grid place-items-center rounded-md hover:bg-white/10"
          aria-label="Close chat"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Messages */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-3 py-3 space-y-2 bg-surface-base"
      >
        {messages.length === 0 && (
          <p className="text-center text-[12px] text-ink-500 py-8">
            Say hello — we're here to help.
          </p>
        )}
        {messages.map((m) => (
          <MessageBubble
            key={m._id}
            msg={m}
            isOwn={m.senderType === "visitor"}
            onReply={() => setReplyTo(m)}
            onReact={(emoji) => handleReact(m._id, emoji)}
            onImageClick={(url) => setLightbox(url)}
          />
        ))}
      </div>

      {/* Reply preview */}
      {replyTo && (
        <div className="px-3 py-2 border-t border-line-subtle bg-surface-sunken flex items-center gap-2">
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
            placeholder="Type a message…"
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
              <EmojiPicker onEmojiClick={onEmojiClick} width={280} height={360} />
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

      {/* Lightbox */}
      {lightbox && (
        <div
          className="absolute inset-0 bg-black/80 z-40 grid place-items-center p-4"
          onClick={() => setLightbox(null)}
        >
          <img src={lightbox} alt="" className="max-w-full max-h-full rounded-lg" />
        </div>
      )}
    </div>
  );
}

/* ================================================================
   MessageBubble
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
      <div className="max-w-[80%] relative">
        {/* Reply preview */}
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
                <audio src={msg.attachment.url} controls className="max-w-full" />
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
          {msg.text && <p className="whitespace-pre-wrap break-words">{msg.text}</p>}
        </div>

        {/* Reactions */}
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

        {/* Hover actions */}
        {showActions && (
          <div
            className={`absolute top-0 ${
              isOwn ? "left-0 -translate-x-full -ml-1" : "right-0 translate-x-full mr-1"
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
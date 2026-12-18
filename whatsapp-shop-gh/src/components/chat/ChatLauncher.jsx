// src/components/chat/ChatLauncher.jsx
import { useEffect, useState } from "react";
import { MessageCircle, X } from "lucide-react";
import ChatWidget from "./ChatWidget";

export default function ChatLauncher() {
  const [open, setOpen] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);

  // Listen for new messages while closed
  useEffect(() => {
    function onMessage() {
      if (!open) setHasUnread(true);
    }
    window.addEventListener("emco:chat-message", onMessage);
    return () => window.removeEventListener("emco:chat-message", onMessage);
  }, [open]);

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-[60] sm:inset-auto sm:bottom-4 sm:right-4 sm:top-auto sm:left-auto">
          <ChatWidget onClose={() => setOpen(false)} />
        </div>
      )}

      {!open && (
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setHasUnread(false);
          }}
          className="fixed bottom-4 right-4 z-[60] w-14 h-14 rounded-full bg-ink-900 text-white shadow-xl grid place-items-center hover:scale-105 transition-transform"
          aria-label="Chat with Emco support"
        >
          <MessageCircle className="w-6 h-6" />
          {hasUnread && (
            <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-red-500 border-2 border-white" />
          )}
        </button>
      )}
    </>
  );
}
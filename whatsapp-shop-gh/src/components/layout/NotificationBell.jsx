import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, Package, Crown, MessageSquare, CheckCheck, X } from "lucide-react";
import {
  listNotifications,
  unreadCount,
  markNotificationRead,
  markAllNotificationsRead,
  currentUser,
} from "../../lib/store";
import { relativeTime } from "../../lib/format";

const ICONS = {
  order: Package,
  plan: Crown,
  welcome: MessageSquare,
  system: Bell,
};

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [tick, setTick] = useState(0);
  const user = currentUser();

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 8000);
    return () => clearInterval(id);
  }, []);

  const list = useMemo(
    () => (user ? listNotifications(user.email) : []),
    [user, tick, open]
  );
  const unread = useMemo(
    () => (user ? unreadCount(user.email) : 0),
    [user, tick, open]
  );

  if (!user) return null;

  function handleOpen() {
    setOpen((v) => !v);
  }

  function handleItemClick(n) {
    if (!n.read) markNotificationRead(user.email, n.id);
    setOpen(false);
  }

  function handleMarkAll() {
    markAllNotificationsRead(user.email);
    setTick((t) => t + 1);
  }

  return (
    <div className="relative">
      <button
        onClick={handleOpen}
        className="relative w-9 h-9 rounded-full grid place-items-center text-ink-600 hover:bg-surface-sunken transition"
        aria-label={`Notifications${unread > 0 ? ` (${unread} unread)` : ""}`}
      >
        <Bell className="w-4 h-4" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-semibold grid place-items-center">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          {/* Backdrop */}
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          {/* Panel */}
          <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white rounded-2xl border border-line-subtle shadow-pop z-50 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-line-subtle">
              <p className="text-sm font-semibold text-ink-900">Notifications</p>
              <div className="flex items-center gap-1">
                {unread > 0 && (
                  <button onClick={handleMarkAll}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-600 hover:underline px-1.5 py-1">
                    <CheckCheck className="w-3.5 h-3.5" />
                    Mark all read
                  </button>
                )}
                <button onClick={() => setOpen(false)} className="w-6 h-6 grid place-items-center rounded-md text-ink-400 hover:bg-surface-sunken">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="max-h-96 overflow-y-auto">
              {list.length === 0 ? (
                <div className="py-10 text-center">
                  <Bell className="w-6 h-6 text-ink-300 mx-auto mb-2" />
                  <p className="text-xs text-ink-500">No notifications yet.</p>
                </div>
              ) : (
                list.map((n) => {
                  const Icon = ICONS[n.type] || Bell;
                  const inner = (
                    <div className={`flex items-start gap-2.5 px-4 py-3 hover:bg-surface-sunken transition ${
                      !n.read ? "bg-brand-50/40" : ""
                    }`}>
                      <div className={`w-7 h-7 rounded-full grid place-items-center flex-shrink-0 ${
                        n.type === "order" ? "bg-emerald-50 text-emerald-600"
                        : n.type === "plan" ? "bg-amber-50 text-amber-600"
                        : "bg-surface-sunken text-ink-600"
                      }`}>
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className={`text-[13px] leading-tight ${!n.read ? "font-semibold text-ink-900" : "text-ink-800"}`}>
                          {n.title}
                        </p>
                        <p className="text-[11px] text-ink-500 mt-0.5 line-clamp-2">{n.body}</p>
                        <p className="text-[10px] text-ink-400 mt-1">{relativeTime(n.createdAt)}</p>
                      </div>
                      {!n.read && <span className="w-1.5 h-1.5 rounded-full bg-brand-500 mt-1.5 flex-shrink-0" />}
                    </div>
                  );
                  return n.to ? (
                    <Link key={n.id} to={n.to} onClick={() => handleItemClick(n)}>{inner}</Link>
                  ) : (
                    <button key={n.id} onClick={() => handleItemClick(n)} className="w-full text-left">{inner}</button>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
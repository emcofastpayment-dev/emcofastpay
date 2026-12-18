// src/components/layout/AdminLayout.jsx
import { useEffect, useState } from "react";
import { NavLink, Link, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  Store,
  Package,
  DollarSign,
  Settings,
  LogOut,
  ChevronRight,
  ShieldCheck,
  Menu,
  X,
  Wallet,
  Gift,
  BadgeCheck,
  MessageSquareQuote,
  MessagesSquare,
} from "lucide-react";
import {
  currentUser,
  logout,
  adminPendingStoreCount,
  adminPendingTestimonialCount,
} from "../../lib/store";

const nav = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/stores", label: "Store Approvals", icon: Store, badge: "stores" },
  { to: "/admin/sellers", label: "Sellers", icon: Users },
  { to: "/admin/orders", label: "Orders", icon: Package },
  { to: "/admin/chat", label: "Live chat", icon: MessagesSquare },
  { to: "/admin/payouts", label: "Payouts", icon: Wallet },
  { to: "/admin/commissions", label: "Commissions", icon: DollarSign },
  { to: "/admin/referrals", label: "Referrals", icon: Gift },
  { to: "/admin/ambassadors", label: "Ambassadors", icon: BadgeCheck },
  { to: "/admin/testimonials", label: "Testimonials", icon: MessageSquareQuote, badge: "testimonials" },
  { to: "/admin/settings", label: "Settings", icon: Settings },
];

export default function AdminLayout({ children }) {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [pendingTestimonials, setPendingTestimonials] = useState(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const u = await currentUser();
        if (alive) setUser(u);
      } finally {
        if (alive) setBooting(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [navigate]);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const [stores, testimonials] = await Promise.all([
          adminPendingStoreCount().catch(() => 0),
          adminPendingTestimonialCount().catch(() => 0),
        ]);
        if (!alive) return;
        setPendingCount(Number(stores) || 0);
        setPendingTestimonials(Number(testimonials) || 0);
      } catch {
        /* ignore */
      }
    };
    tick();
    const id = setInterval(tick, 30_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  function doLogout() {
    logout();
    navigate("/");
  }

  function badgeValue(kind) {
    if (kind === "stores") return pendingCount;
    if (kind === "testimonials") return pendingTestimonials;
    return 0;
  }

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-14 px-5 flex items-center justify-between border-b border-white/10 flex-shrink-0">
        <Link
          to="/admin"
          className="flex items-center gap-2 min-w-0"
          onClick={() => setMobileOpen(false)}
        >
          <div className="w-7 h-7 bg-white text-ink-900 rounded-md grid place-items-center font-display font-bold text-xs flex-shrink-0">
            S
          </div>
          <span className="font-display font-semibold text-[15px] truncate">
            Admin
          </span>
          <ShieldCheck className="w-3.5 h-3.5 text-brand-200 flex-shrink-0" />
        </Link>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden w-7 h-7 grid place-items-center rounded-md text-white/70 hover:bg-white/10"
          aria-label="Close menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-3 py-3 border-b border-white/10">
        <div className="text-[11px] uppercase tracking-wide text-white/40 font-medium mb-1">
          Signed in
        </div>
        <div className="text-sm font-medium truncate">
          {user?.fullName || "Admin"}
        </div>
        <div className="text-[11px] text-white/50 mt-0.5 truncate">
          {user?.email || "—"}
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-0.5">
        {nav.map(({ to, label, icon: Icon, end, badge }) => {
          const count = badge ? badgeValue(badge) : 0;
          return (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 h-10 px-3 rounded-md text-sm transition ${
                  isActive
                    ? "bg-white/10 text-white font-medium"
                    : "text-white/70 hover:bg-white/5 hover:text-white"
                }`
              }
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              <span className="truncate flex-1">{label}</span>
              {badge && count > 0 && (
                <span className="text-[10px] font-semibold bg-amber-400 text-ink-900 rounded-full px-1.5 py-0.5 leading-none">
                  {count}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="px-3 py-3 border-t border-white/10 flex-shrink-0">
        <button
          onClick={doLogout}
          className="flex items-center gap-2.5 h-10 px-3 w-full rounded-md text-sm text-white/70 hover:bg-white/5 hover:text-white"
        >
          <LogOut className="w-4 h-4" /> Log out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface-base flex">
      <aside className="hidden lg:flex w-60 bg-ink-900 text-white fixed inset-y-0 left-0 z-30">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <>
          <div
            className="fixed inset-0 bg-black/50 z-40 lg:hidden"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-64 max-w-[85vw] bg-ink-900 text-white z-50 lg:hidden shadow-2xl overflow-y-auto">
            {sidebarContent}
          </aside>
        </>
      )}

      <div className="flex-1 min-w-0 lg:ml-60">
        <header className="sticky top-0 z-20 h-14 bg-white border-b border-line-subtle flex items-center justify-between px-3 sm:px-4 lg:px-8 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden w-9 h-9 grid place-items-center rounded-lg text-ink-700 hover:bg-surface-sunken flex-shrink-0"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-ink-500 truncate">
              <span className="hidden sm:inline">Admin</span>
              <ChevronRight className="w-3.5 h-3.5 hidden sm:inline flex-shrink-0" />
              <span className="text-ink-900 font-medium truncate">
                Control tower
              </span>
            </div>
          </div>
          <div className="hidden sm:block text-xs text-ink-500 flex-shrink-0">
            Internal use only
          </div>
        </header>

        <main className="p-3 sm:p-4 lg:p-8 max-w-7xl mx-auto w-full">
          {booting ? (
            <div className="min-h-[60vh] grid place-items-center">
              <p className="text-xs text-ink-500">Loading…</p>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
// src/components/layout/AmbassadorLayout.jsx
import { useState } from "react";
import { NavLink, Link, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  Wallet,
  ArrowLeftRight,
  Settings,
  LogOut,
  Menu,
  X,
  ChevronRight,
  Sparkles,
  ArrowUpRight,
} from "lucide-react";
import { currentUser, logout } from "../../lib/store";
import { BRAND } from "../../lib/brand";

const NAV = [
  {
    to: "/ambassador/dashboard",
    label: "Overview",
    icon: LayoutDashboard,
    end: true,
  },
  { to: "/ambassador/dashboard/referees", label: "Referees", icon: Users },
  { to: "/ambassador/dashboard/earnings", label: "Earnings", icon: Wallet },
  {
    to: "/ambassador/dashboard/withdrawals",
    label: "Withdrawals",
    icon: ArrowLeftRight,
  },
  {
    to: "/ambassador/dashboard/settings",
    label: "Payout settings",
    icon: Settings,
  },
];

export default function AmbassadorLayout({ children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const user = currentUser();

  const current =
    NAV.find(
      (n) =>
        location.pathname === n.to ||
        (n.to !== "/ambassador/dashboard" &&
          location.pathname.startsWith(n.to))
    ) || NAV[0];

  function doLogout() {
    logout();
    navigate("/");
  }

  /* Sidebar content is defined once and reused for both the fixed
     desktop rail and the mobile drawer. */
  const SidebarContent = (
    <div className="flex flex-col h-full min-h-0">
      {/* Brand */}
      <div className="px-4 h-14 border-b border-line-subtle flex items-center gap-2 shrink-0">
        <Link
          to="/"
          className="inline-flex items-center gap-2"
          aria-label={`${BRAND.name} home`}
        >
          <img
            src="/logo1.png"
            alt={`${BRAND.name} logo`}
            className="h-6 w-auto object-contain"
          />
          <span className="font-display font-semibold text-[14px] text-ink-900 tracking-tight">
            {BRAND.name}
          </span>
        </Link>
        <span className="ml-auto inline-flex items-center h-5 px-1.5 rounded-sm bg-brand-50 text-brand-700 text-[9.5px] font-semibold uppercase tracking-wider">
          Ambassador
        </span>
      </div>

      {/* Nav — scrolls independently if it overflows */}
      <nav className="flex-1 min-h-0 overflow-y-auto px-2 py-3">
        <p className="text-[10px] font-medium uppercase tracking-wider text-ink-400 px-2 mb-1.5">
          Program
        </p>
        <ul className="space-y-0.5">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2 h-8 px-2 rounded-md text-[12.5px] font-medium transition ${
                    isActive
                      ? "bg-ink-900 text-white"
                      : "text-ink-700 hover:bg-surface-sunken"
                  }`
                }
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>

        <p className="text-[10px] font-medium uppercase tracking-wider text-ink-400 px-2 mb-1.5 mt-5">
          Program info
        </p>
        <ul className="space-y-0.5">
          <li>
            <Link
              to="/ambassador"
              className="flex items-center gap-2 h-8 px-2 rounded-md text-[12.5px] font-medium text-ink-700 hover:bg-surface-sunken"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">How it works</span>
            </Link>
          </li>
          <li>
            <a
              href={`https://wa.me/${BRAND.supportWhatsApp}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 h-8 px-2 rounded-md text-[12.5px] font-medium text-ink-700 hover:bg-surface-sunken"
            >
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Support</span>
            </a>
          </li>
        </ul>
      </nav>

      {/* User footer — pinned to bottom */}
      {user && (
        <div className="border-t border-line-subtle p-2 shrink-0">
          <div className="flex items-center gap-2 px-2 py-1.5 rounded-md">
            <div className="w-7 h-7 rounded-full bg-ink-900 text-white grid place-items-center text-[10.5px] font-semibold shrink-0">
              {(user.fullName || user.email || "A").charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-medium text-ink-900 truncate">
                {user.fullName || user.email}
              </p>
              <p className="text-[10.5px] text-ink-500 truncate">
                {user.email}
              </p>
            </div>
          </div>
          <button
            onClick={doLogout}
            className="mt-1 w-full flex items-center gap-2 h-8 px-2 rounded-md text-[12.5px] font-medium text-red-600 hover:bg-red-50 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            Log out
          </button>
        </div>
      )}
    </div>
  );

  return (
    /*
      Scroll model:
        - outer:   h-[100dvh] + overflow-hidden → locks the page height
        - sidebar: h-full + flex-col → nav scrolls internally
        - main:    h-full + flex-col → topbar stays pinned, content scrolls
        Nothing outside the main content area scrolls, so the sidebar and
        topbar never drift. This matches SellerLayout / AdminLayout.
    */
    <div className="h-[100dvh] overflow-hidden bg-surface-base flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex w-60 shrink-0 bg-white border-r border-line-subtle h-full min-h-0">
        {SidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <>
          <div
            className="fixed inset-0 bg-ink-900/40 z-40 lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 w-60 bg-white border-r border-line-subtle z-50 lg:hidden flex flex-col">
            {SidebarContent}
          </aside>
        </>
      )}

      {/* Main column — its own scroll container */}
      <div className="flex-1 min-w-0 flex flex-col h-full min-h-0">
        {/* Top bar — sticky within the scroll container */}
        <header className="shrink-0 bg-white/90 backdrop-blur border-b border-line-subtle">
          <div className="h-14 px-4 sm:px-6 flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="lg:hidden w-8 h-8 grid place-items-center rounded-md hover:bg-surface-sunken"
              aria-label="Open menu"
            >
              {mobileOpen ? (
                <X className="w-4 h-4" />
              ) : (
                <Menu className="w-4 h-4" />
              )}
            </button>

            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-[12px] text-ink-500 min-w-0"
            >
              <Link
                to="/ambassador/dashboard"
                className="hover:text-ink-900 transition shrink-0"
              >
                Ambassador
              </Link>
              <ChevronRight className="w-3 h-3 text-ink-300 shrink-0" />
              <span className="font-medium text-ink-900 truncate">
                {current.label}
              </span>
            </nav>

            <div className="ml-auto flex items-center gap-1.5">
              <Link
                to="/"
                className="hidden sm:inline-flex items-center h-8 px-2.5 rounded-md text-[12px] font-medium text-ink-700 hover:bg-surface-sunken transition"
              >
                Back to site
              </Link>
            </div>
          </div>
        </header>

        {/* Scrolling content area */}
        <main className="flex-1 min-h-0 overflow-y-auto">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 pb-10">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
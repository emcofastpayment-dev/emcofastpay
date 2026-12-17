import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Menu,
  X,
  LayoutDashboard,
  Store,
  Package,
  Truck,
  Wallet,
  CreditCard,
  Settings,
  LogOut,
  ChevronDown,
  ChevronRight,
  Bell,
  HelpCircle,
  Sparkles,
  Share2,
  MapPin,
  LifeBuoy,
  User as UserIcon,
  Repeat,
  Gift,
  CheckCheck,
  ChevronLeft,
  BookOpen,
  Users,
} from "lucide-react";
import {
  currentUser,
  logout,
  listStoresBySeller,
  getNotifications,
  markNotificationsRead,
  markNotificationRead,
  getReferralSummary, // ← was getReferralInfo (legacy shim)
  setTourState,
} from "../../lib/store";
import { BRAND } from "../../lib/brand";
import { relativeTime, ghs } from "../../lib/format";

/* ================================================================
   NAV STRUCTURE
   ================================================================ */
const NAV_MAIN = [
  { to: "/seller", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/seller/stores", label: "Stores", icon: Store },
  { to: "/seller/orders", label: "Orders", icon: Package },
  { to: "/seller/payouts", label: "Payouts", icon: Wallet },
];

const NAV_BILLING = [
  { to: "/seller/plan", label: "Plan & billing", icon: CreditCard },
  { to: "/seller/payments", label: "Payment history", icon: CreditCard },
];

const NAV_ACCOUNT = [
  // Referrals live here — it's a growth/earnings feature, but conceptually
  // part of the seller's account, not their sales ops.
  { to: "/seller/referrals", label: "Referrals", icon: Gift },
  { to: "/seller/settings", label: "Account settings", icon: Settings },
];

/* ================================================================
   LAYOUT
   ================================================================ */
export default function SellerLayout({ children }) {
  const navigate = useNavigate();
  const location = useLocation();

  const [user, setUser] = useState(null);
  const [stores, setStores] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [referral, setReferral] = useState(null); // full summary or null
  const [referralLoaded, setReferralLoaded] = useState(false);
  const [booting, setBooting] = useState(true);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [storeOpen, setStoreOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [tick, setTick] = useState(0);

  const notifRef = useRef(null);
  const helpRef = useRef(null);
  const userRef = useRef(null);
  const storeRef = useRef(null);

  /* ---------------- BOOT ---------------- */

  useEffect(() => {
    let alive = true;

    (async () => {
      try {
        const u = await currentUser();
        if (!alive) return;
        if (!u) {
          navigate("/login", { replace: true });
          return;
        }
        setUser(u);

        const [s, n] = await Promise.all([
          listStoresBySeller(u.id),
          Promise.resolve(getNotifications(u.email)),
        ]);
        if (!alive) return;

        setStores(s || []);
        setNotifications(n || []);
        setBooting(false);

        // Fetch referral summary ONCE on boot (not on every 30s tick).
        // getReferralSummary() ensures a code exists server-side, so
        // the tile will render even on first visit.
        try {
          const summary = await getReferralSummary();
          if (!alive) return;
          setReferral(summary);
        } catch {
          /* silent — tile just won't show */
        } finally {
          if (alive) setReferralLoaded(true);
        }
      } catch (err) {
        console.error("Layout load error:", err);
        if (!alive) return;
        setBooting(false);
        setReferralLoaded(true);
      }
    })();

    return () => {
      alive = false;
    };
  }, [navigate]);

  /* Poll notifications every 30s (referrals NOT polled — separate concern) */
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 30 * 1000);
    return () => clearInterval(id);
  }, []);

  /* Refresh notifications when tick fires */
  useEffect(() => {
    if (!user?.email) return;
    setNotifications(getNotifications(user.email));
  }, [tick, user?.email]);

  const unread = useMemo(
    () => notifications.filter((n) => !n.readAt).length,
    [notifications]
  );

  /* Close popovers on route change */
  useEffect(() => {
    setMobileOpen(false);
    setNotifOpen(false);
    setHelpOpen(false);
    setUserOpen(false);
    setStoreOpen(false);
  }, [location.pathname]);

  /* Escape closes any open popover + drawer */
  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape") {
        setMobileOpen(false);
        setNotifOpen(false);
        setHelpOpen(false);
        setUserOpen(false);
        setStoreOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* Click outside closes popovers */
  useEffect(() => {
    function onDoc(e) {
      if (notifRef.current && !notifRef.current.contains(e.target))
        setNotifOpen(false);
      if (helpRef.current && !helpRef.current.contains(e.target))
        setHelpOpen(false);
      if (userRef.current && !userRef.current.contains(e.target))
        setUserOpen(false);
      if (storeRef.current && !storeRef.current.contains(e.target))
        setStoreOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  /* ---------------- GUARDS ---------------- */

  if (booting) {
    return (
      <div className="min-h-screen bg-surface-base grid place-items-center">
        <div className="text-xs text-ink-500">Loading…</div>
      </div>
    );
  }

  if (!user) return null;

  /* ---------------- DERIVED ---------------- */

  const activeStore =
    stores.find((s) => location.pathname.includes(s.slug)) || stores[0] || null;

  const breadcrumb = computeBreadcrumb(location.pathname, activeStore);

  function startTour() {
    setHelpOpen(false);
    setMobileOpen(false);
    if (user) setTourState(user.email, { dashboardSkippedAt: null });
    window.dispatchEvent(new CustomEvent("tour:start"));
  }

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  function handleMarkAllRead() {
    const next = markNotificationsRead(user.email);
    setNotifications(next);
  }

  function handleNotifClick(n) {
    const next = markNotificationRead(user.email, n.id);
    setNotifications(next);
    setNotifOpen(false);
    if (n.href) navigate(n.href);
  }

  async function copyInviteLink() {
    if (!referral?.link) return;
    try {
      await navigator.clipboard.writeText(referral.link);
      // lightweight visual feedback — the tile button text flips to "Copied!"
      setStoreOpen(false);
    } catch {
      /* clipboard blocked — user can copy from the Referrals page */
    }
  }

  /* ---------------- SIDEBAR ---------------- */

  const sidebar = (
    <div className="flex flex-col h-full">
      {/* Brand */}
      <div className="flex items-center justify-between h-14 px-4 border-b border-line-subtle">
        <Link to="/seller" className="flex items-center gap-2 group">
          <img
            src="/logo1.png"
            alt={BRAND.name}
            className="h-7 w-auto object-contain group-hover:scale-105 transition-transform"
          />
          <span className="font-display font-semibold text-ink-900">
            {BRAND.name}
          </span>
        </Link>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden w-8 h-8 grid place-items-center rounded-lg text-ink-500 hover:bg-surface-sunken"
          aria-label="Close menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Store switcher */}
      <div className="p-3 border-b border-line-subtle" ref={storeRef}>
        <button
          onClick={() => setStoreOpen((v) => !v)}
          className="w-full flex items-center gap-2 p-2 rounded-lg hover:bg-surface-sunken transition text-left"
        >
          <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 grid place-items-center flex-shrink-0">
            <Store className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] uppercase tracking-wider text-ink-400">
              Active store
            </p>
            <p className="text-sm font-medium text-ink-900 truncate">
              {activeStore?.shopName || "No store yet"}
            </p>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-ink-400 transition ${
              storeOpen ? "rotate-180" : ""
            }`}
          />
        </button>
        {storeOpen && (
          <div className="mt-2 rounded-lg border border-line-subtle bg-white shadow-lg overflow-hidden">
            {stores.length === 0 && (
              <Link
                to="/seller/stores"
                className="flex items-center gap-2 px-3 py-2 text-xs text-ink-700 hover:bg-surface-base"
              >
                <Sparkles className="w-3.5 h-3.5 text-brand-600" />
                Create your first store
              </Link>
            )}
            {stores.map((s) => (
              <button
                key={s.id || s._id || s.slug}
                onClick={() => {
                  setStoreOpen(false);
                  navigate(`/seller/stores/${s.slug}`);
                }}
                className={`w-full flex items-center gap-2 px-3 py-2 text-xs hover:bg-surface-base ${
                  activeStore?.slug === s.slug
                    ? "bg-brand-50 text-brand-700 font-medium"
                    : "text-ink-700"
                }`}
              >
                <Store className="w-3.5 h-3.5" />
                <span className="truncate flex-1 text-left">{s.shopName}</span>
              </button>
            ))}
            <Link
              to="/seller/stores"
              className="flex items-center gap-2 px-3 py-2 text-xs text-brand-600 font-semibold hover:bg-surface-base border-t border-line-subtle"
            >
              <Repeat className="w-3.5 h-3.5" />
              Manage stores
            </Link>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <NavGroup label="Selling" items={NAV_MAIN} />
        <NavGroup label="Billing" items={NAV_BILLING} />
        <NavGroup label="Account" items={NAV_ACCOUNT} />

        {/* Referrals tile — only show when the summary actually loaded */}
        {referralLoaded && referral && (
          <div className="rounded-xl bg-gradient-to-br from-brand-50 to-white border border-brand-100 p-3">
            <div className="flex items-center gap-2 mb-1.5">
              <Gift className="w-3.5 h-3.5 text-brand-600" />
              <p className="text-[11px] font-semibold text-brand-700">
                Refer & earn
              </p>
            </div>
            <p className="text-[11px] text-ink-600 leading-relaxed mb-2">
              Earn <strong>{referral.rates.planRatePct}%</strong> of plans and{" "}
              <strong>{referral.rates.orderRatePct}%</strong> of order fees
              from sellers you invite.
            </p>
            {referral.balanceGHS > 0 && (
              <p className="text-[10px] text-emerald-700 font-semibold mb-2">
                {ghs(referral.balanceGHS)} available
              </p>
            )}
            <div className="flex gap-1.5">
              <button
                onClick={copyInviteLink}
                className="flex-1 h-7 rounded-md bg-white border border-brand-200 text-[11px] font-semibold text-brand-700 hover:bg-brand-50"
              >
                Copy link
              </button>
              <Link
                to="/seller/referrals"
                className="flex-1 h-7 rounded-md bg-brand-600 text-white grid place-items-center text-[11px] font-semibold hover:bg-brand-700"
              >
                View
              </Link>
            </div>
          </div>
        )}
      </nav>

      {/* Help menu (bottom) */}
      <div className="border-t border-line-subtle p-3" ref={helpRef}>
        <button
          onClick={() => setHelpOpen((v) => !v)}
          className="w-full flex items-center gap-2 p-2 rounded-lg hover:bg-surface-sunken transition"
        >
          <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 grid place-items-center flex-shrink-0">
            <HelpCircle className="w-4 h-4" />
          </div>
          <div className="flex-1 text-left">
            <p className="text-sm font-medium text-ink-900">Help & support</p>
            <p className="text-[10px] text-ink-500">Tour, tips, chat</p>
          </div>
          <ChevronRight className="w-4 h-4 text-ink-400" />
        </button>
        {helpOpen && (
          <div className="mt-2 rounded-lg border border-line-subtle bg-white shadow-lg overflow-hidden">
            <button
              onClick={startTour}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-ink-700 hover:bg-surface-base"
            >
              <Sparkles className="w-3.5 h-3.5 text-brand-600" />
              Replay dashboard tour
            </button>
            <Link
              to="/seller/settings"
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-ink-700 hover:bg-surface-base"
            >
              <Settings className="w-3.5 h-3.5" />
              Account settings
            </Link>
            <a
              href="https://wa.me/?text=Hi%20support%20I%20need%20help"
              target="_blank"
              rel="noreferrer"
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-ink-700 hover:bg-surface-base"
            >
              <LifeBuoy className="w-3.5 h-3.5 text-brand-600" />
              Chat with support
            </a>
            <a
              href="https://wa.me/?text=Hi%20support%20I%20need%20help"
              target="_blank"
              rel="noreferrer"
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-ink-700 hover:bg-surface-base border-t border-line-subtle"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Seller tips & guides
            </a>
          </div>
        )}
      </div>

      {/* User menu (bottom) */}
      <div className="border-t border-line-subtle p-3" ref={userRef}>
        <button
          onClick={() => setUserOpen((v) => !v)}
          className="w-full flex items-center gap-2 p-2 rounded-lg hover:bg-surface-sunken transition"
        >
          <div className="w-8 h-8 rounded-full bg-ink-900 text-white grid place-items-center flex-shrink-0 text-xs font-semibold">
            {(user.fullName || "U").charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 text-left min-w-0">
            <p className="text-sm font-medium text-ink-900 truncate">
              {user.fullName}
            </p>
            <p className="text-[10px] text-ink-500 truncate">{user.email}</p>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-ink-400 transition ${
              userOpen ? "rotate-180" : ""
            }`}
          />
        </button>
        {userOpen && (
          <div className="mt-2 rounded-lg border border-line-subtle bg-white shadow-lg overflow-hidden">
            <Link
              to="/seller/settings"
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-ink-700 hover:bg-surface-base"
            >
              <UserIcon className="w-3.5 h-3.5" />
              Account settings
            </Link>
            <Link
              to="/seller/payouts"
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-ink-700 hover:bg-surface-base"
            >
              <Wallet className="w-3.5 h-3.5" />
              Payout details
            </Link>
            <Link
              to="/seller/referrals"
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-ink-700 hover:bg-surface-base"
            >
              <Gift className="w-3.5 h-3.5" />
              Referrals
            </Link>
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-600 hover:bg-red-50 border-t border-line-subtle"
            >
              <LogOut className="w-3.5 h-3.5" />
              Log out
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface-base">
      {/* ================= DESKTOP SIDEBAR ================= */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 bg-white border-r border-line-subtle flex-col z-30">
        {sidebar}
      </aside>

      {/* ================= MOBILE DRAWER ================= */}
      {mobileOpen && (
        <>
          <div
            className="fixed inset-0 bg-black/40 z-40 lg:hidden"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-white border-r border-line-subtle z-50 lg:hidden shadow-2xl animate-slide-in">
            {sidebar}
          </aside>
        </>
      )}

      {/* ================= MAIN ================= */}
      <div className="lg:pl-64">
        {/* Top bar */}
        <header className="sticky top-0 z-20 h-14 bg-white/90 backdrop-blur border-b border-line-subtle flex items-center px-4 lg:px-6 gap-3">
          <button
            onClick={() => setMobileOpen(true)}
            className="lg:hidden w-9 h-9 grid place-items-center rounded-lg text-ink-700 hover:bg-surface-sunken"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Breadcrumbs */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1 text-xs text-ink-500 truncate">
              {breadcrumb.map((b, i) => (
                <span key={i} className="inline-flex items-center gap-1">
                  {i > 0 && <ChevronRight className="w-3 h-3 text-ink-300" />}
                  {b.href ? (
                    <Link
                      to={b.href}
                      className="hover:text-ink-800 transition truncate"
                    >
                      {b.label}
                    </Link>
                  ) : (
                    <span className="text-ink-800 font-medium truncate">
                      {b.label}
                    </span>
                  )}
                </span>
              ))}
            </div>
          </div>

          {/* Right cluster */}
          <div className="flex items-center gap-1.5">
            {/* Notifications */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => setNotifOpen((v) => !v)}
                className="relative w-9 h-9 grid place-items-center rounded-lg text-ink-700 hover:bg-surface-sunken"
                aria-label="Notifications"
              >
                <Bell className="w-4.5 h-4.5" />
                {unread > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-4 h-4 px-1 rounded-full bg-red-500 text-white text-[9px] font-semibold grid place-items-center">
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-11 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-line-subtle bg-white shadow-xl overflow-hidden">
                  <div className="flex items-center justify-between px-3 py-2 border-b border-line-subtle">
                    <p className="text-xs font-semibold text-ink-900">
                      Notifications
                    </p>
                    {unread > 0 && (
                      <button
                        onClick={handleMarkAllRead}
                        className="inline-flex items-center gap-1 text-[10px] font-medium text-brand-600 hover:underline"
                      >
                        <CheckCheck className="w-3 h-3" />
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="px-3 py-6 text-xs text-ink-500 text-center">
                        You're all caught up.
                      </p>
                    ) : (
                      notifications.slice(0, 12).map((n) => (
                        <button
                          key={n.id}
                          onClick={() => handleNotifClick(n)}
                          className={`w-full text-left px-3 py-2 border-b border-line-subtle last:border-0 hover:bg-surface-base ${
                            !n.readAt ? "bg-brand-50/40" : ""
                          }`}
                        >
                          <p className="text-xs font-medium text-ink-900">
                            {n.title}
                          </p>
                          <p className="text-[11px] text-ink-500 mt-0.5">
                            {n.body}
                          </p>
                          <p className="text-[10px] text-ink-400 mt-1">
                            {relativeTime(n.createdAt)}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Help (top bar) */}
            <button
              onClick={startTour}
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-medium text-ink-700 hover:bg-surface-sunken"
              title="Replay tour"
            >
              <Sparkles className="w-3.5 h-3.5 text-brand-600" />
              Tour
            </button>

            {/* User avatar (top bar) */}
            <Link
              to="/seller/settings"
              className="w-9 h-9 rounded-full bg-ink-900 text-white grid place-items-center text-xs font-semibold hover:opacity-90"
              aria-label="Account settings"
            >
              {(user.fullName || "U").charAt(0).toUpperCase()}
            </Link>
          </div>
        </header>

        {/* Page content */}
        <main className="p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}

/* ================================================================
   Helpers
   ================================================================ */

function NavGroup({ label, items }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wider text-ink-400 font-semibold px-2 mb-1.5">
        {label}
      </p>
      <ul className="space-y-0.5">
        {items.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center gap-2 px-2 py-2 rounded-lg text-sm transition ${
                  isActive
                    ? "bg-brand-50 text-brand-700 font-medium"
                    : "text-ink-700 hover:bg-surface-sunken"
                }`
              }
            >
              <item.icon className="w-4 h-4 flex-shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </div>
  );
}

function computeBreadcrumb(pathname, activeStore) {
  const parts = pathname.split("/").filter(Boolean);
  const crumbs = [{ label: "Seller", href: "/seller" }];
  if (parts.length === 1) crumbs.push({ label: "Dashboard" });
  else if (parts[1] === "stores" && parts[2])
    crumbs.push(
      { label: "Stores", href: "/seller/stores" },
      { label: activeStore?.shopName || parts[2] }
    );
  else if (parts[1] === "stores") crumbs.push({ label: "Stores" });
  else if (parts[1] === "orders") crumbs.push({ label: "Orders" });
  else if (parts[1] === "plan") crumbs.push({ label: "Plan & billing" });
  else if (parts[1] === "payouts") crumbs.push({ label: "Payouts" });
  else if (parts[1] === "payments") crumbs.push({ label: "Payment history" });
  else if (parts[1] === "referrals") crumbs.push({ label: "Referrals" });
  else if (parts[1] === "settings") crumbs.push({ label: "Account settings" });
  else crumbs.push({ label: capitalize(parts[1] || "") });
  return crumbs;
}

function capitalize(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}
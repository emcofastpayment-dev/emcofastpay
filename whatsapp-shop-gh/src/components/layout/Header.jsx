// src/components/layout/Header.jsx
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  Menu,
  X,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Store,
  Settings,
  Home as HomeIcon,
  Info,
  Mail,
  BookOpen,
  Users,
  Briefcase,
  Palette,
  ShoppingBag,
  Sparkles,
  BadgeCheck,
  Crown,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { currentUser, logout } from "../../lib/store";
import { BRAND } from "../../lib/brand";

const NAV_ITEMS = [
  { to: "/", label: "Home", icon: HomeIcon, end: true },
  { to: "/marketplace", label: "Marketplace", icon: ShoppingBag },
  { to: "/pricing", label: "Pricing", icon: BadgeCheck },
  {
    to: "/ambassador",
    label: "Ambassadors",
    icon: Crown,
    badge: "New",
  },
  { to: "/about", label: "About", icon: Info },
  { to: "/contact", label: "Contact", icon: Mail },
];

const LEARN_ITEMS = [
  {
    to: "/blog",
    label: "Blog",
    description:
      "Original lessons about making the internet work for your business",
    icon: BookOpen,
  },
];

const COMPANY_ITEMS = [
  { to: "/about", label: "About Us", icon: Users },
  { to: "/careers", label: "Careers", icon: Briefcase },
  { to: "/brand", label: "Brand", icon: Palette },
];

export default function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [learnOpen, setLearnOpen] = useState(false);
  const [companyOpen, setCompanyOpen] = useState(false);
  // Mobile accordion state — separate from desktop dropdowns so opening
  // "Learn" on mobile doesn't affect the desktop open state and vice versa.
  const [mobileLearnOpen, setMobileLearnOpen] = useState(false);
  const [mobileCompanyOpen, setMobileCompanyOpen] = useState(false);
  const menuRef = useRef(null);
  const learnRef = useRef(null);
  const companyRef = useRef(null);
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [userReady, setUserReady] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const u = await currentUser();
        if (alive) setUser(u);
      } catch {
        if (alive) setUser(null);
      } finally {
        if (alive) setUserReady(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    function handleClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
      if (learnRef.current && !learnRef.current.contains(e.target)) {
        setLearnOpen(false);
      }
      if (companyRef.current && !companyRef.current.contains(e.target)) {
        setCompanyOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  /* ---------------------------------------------------------------
     Body scroll lock while the mobile menu is open.

     Without this, iOS Safari and Chrome Android keep scrolling the
     page underneath the overlay. Restoring `overflow` on close keeps
     the page usable and matches the user's expectation of a
     full-screen modal.
     --------------------------------------------------------------- */
  useEffect(() => {
    if (typeof document === "undefined") return;
    const prev = document.body.style.overflow;
    if (mobileOpen) document.body.style.overflow = "hidden";
    else document.body.style.overflow = prev || "";
    return () => {
      document.body.style.overflow = prev || "";
    };
  }, [mobileOpen]);

  /* Escape key closes the mobile menu (parity with dropdowns). */
  useEffect(() => {
    if (!mobileOpen) return;
    function onKey(e) {
      if (e.key === "Escape") setMobileOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  /* Reset the mobile accordions when the overlay closes so that
     reopening the menu starts in a clean state. */
  useEffect(() => {
    if (!mobileOpen) {
      setMobileLearnOpen(false);
      setMobileCompanyOpen(false);
    }
  }, [mobileOpen]);

  function doLogout() {
    logout();
    setUser(null);
    navigate("/");
    setMenuOpen(false);
    setMobileOpen(false);
  }

  const planLabel =
    user?.role === "admin"
      ? "Admin"
      : user?.role === "ambassador"
      ? "Ambassador"
      : user?.plan === "pro"
      ? "Pro plan"
      : user?.plan === "free"
      ? "Free plan"
      : null;

  const dashboardHref =
    user?.role === "admin"
      ? "/admin"
      : user?.role === "ambassador"
      ? "/ambassador/dashboard"
      : "/seller";

  /* Compact nav styling — 12px labels, small icons, tight padding. */
  const navLinkClass = ({ isActive }) =>
    `relative inline-flex items-center gap-1 h-7 xl:h-8 px-2 xl:px-2.5 rounded-md text-[12px] xl:text-[12.5px] font-medium transition ${
      isActive
        ? "text-brand-700 bg-brand-50"
        : "text-ink-700 hover:text-brand-700 hover:bg-surface-sunken"
    }`;

  const dropdownBtnClass = (open) =>
    `inline-flex items-center gap-1 h-7 xl:h-8 px-2 xl:px-2.5 rounded-md text-[12px] xl:text-[12.5px] font-medium transition ${
      open
        ? "text-brand-700 bg-brand-50"
        : "text-ink-700 hover:text-brand-700 hover:bg-surface-sunken"
    }`;

  const loggedIn = userReady && !!user;

  return (
    <>
      <header
        className={`sticky top-0 z-40 transition-all duration-300 ${
          scrolled
            ? "bg-white/85 backdrop-blur-xl border-b border-line-subtle"
            : "bg-transparent border-b border-transparent"
        }`}
      >
        <div className="max-w-6xl xl:max-w-7xl mx-auto h-13 sm:h-14 xl:h-15 px-3 sm:px-5 lg:px-7 flex items-center justify-between gap-2 xl:gap-4">
          {/* ---------- Brand ---------- */}
          <Link
            to="/"
            className="flex items-center gap-1.5 group flex-shrink-0"
            aria-label={`${BRAND.name} home`}
          >
            <img
              src="/logo1.png"
              alt={`${BRAND.name} logo`}
              className="h-6 sm:h-7 xl:h-8 w-auto object-contain transition-transform group-hover:scale-105"
            />
            <span className="font-display font-semibold text-ink-900 text-[13px] sm:text-[14px] xl:text-[15px] tracking-tight">
              {BRAND.name}
            </span>
          </Link>

          {/* ---------- Desktop nav ---------- */}
          <nav className="hidden lg:flex items-center gap-0.5 h-full">
            {NAV_ITEMS.map(({ to, label, icon: Icon, end, badge }) => (
              <NavLink key={to} to={to} end={end} className={navLinkClass}>
                <Icon
                  className="w-2.5 h-2.5 xl:w-3 xl:h-3 shrink-0"
                  strokeWidth={2.2}
                />
                <span>{label}</span>
                {badge && (
                  <span className="ml-0.5 inline-flex items-center h-[14px] px-1 rounded-full bg-amber-100 text-amber-800 text-[8px] xl:text-[8.5px] font-semibold uppercase tracking-wide">
                    {badge}
                  </span>
                )}
              </NavLink>
            ))}

            {/* Learn dropdown */}
            <div className="relative" ref={learnRef}>
              <button
                onClick={() => {
                  setLearnOpen((v) => !v);
                  setCompanyOpen(false);
                }}
                className={dropdownBtnClass(learnOpen)}
              >
                <BookOpen
                  className="w-2.5 h-2.5 xl:w-3 xl:h-3 shrink-0"
                  strokeWidth={2.2}
                />
                <span>Learn</span>
                <ChevronDown
                  className={`w-2.5 h-2.5 shrink-0 transition-transform ${
                    learnOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {learnOpen && (
                <div className="absolute left-0 top-full mt-1.5 w-64 bg-white rounded-lg border border-line-subtle shadow-modal overflow-hidden animate-fade-in">
                  {LEARN_ITEMS.map(
                    ({ to, label, description, icon: Icon }) => (
                      <Link
                        key={to}
                        to={to}
                        onClick={() => setLearnOpen(false)}
                        className="flex items-start gap-2.5 px-3 py-2.5 text-[12px] transition hover:bg-surface-sunken"
                      >
                        <div className="w-6 h-6 rounded-md bg-brand-50 text-brand-600 grid place-items-center flex-shrink-0 mt-0.5">
                          <Icon className="w-3 h-3" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-ink-900">{label}</p>
                          <p className="text-[11px] text-ink-500 mt-0.5 leading-relaxed">
                            {description}
                          </p>
                        </div>
                      </Link>
                    )
                  )}
                </div>
              )}
            </div>

            {/* Company dropdown */}
            <div className="relative" ref={companyRef}>
              <button
                onClick={() => {
                  setCompanyOpen((v) => !v);
                  setLearnOpen(false);
                }}
                className={dropdownBtnClass(companyOpen)}
              >
                <Info
                  className="w-2.5 h-2.5 xl:w-3 xl:h-3 shrink-0"
                  strokeWidth={2.2}
                />
                <span>Company</span>
                <ChevronDown
                  className={`w-2.5 h-2.5 shrink-0 transition-transform ${
                    companyOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {companyOpen && (
                <div className="absolute left-0 top-full mt-1.5 w-52 bg-white rounded-lg border border-line-subtle shadow-modal overflow-hidden animate-fade-in">
                  {COMPANY_ITEMS.map(({ to, label, icon: Icon }) => (
                    <Link
                      key={to}
                      to={to}
                      onClick={() => setCompanyOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 text-[12px] text-ink-700 transition hover:bg-surface-sunken"
                    >
                      <Icon className="w-3 h-3 text-ink-500" />
                      {label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </nav>

          {/* ---------- Desktop actions ---------- */}
          <div className="hidden lg:flex items-center gap-1 xl:gap-1.5 flex-shrink-0">
            {loggedIn ? (
              <div className="relative" ref={menuRef}>
                <button
                  onClick={() => setMenuOpen((v) => !v)}
                  className="flex items-center gap-1 h-7 xl:h-8 pl-1 pr-1.5 rounded-md hover:bg-surface-sunken transition"
                >
                  <div className="w-5 h-5 xl:w-6 xl:h-6 rounded-full bg-brand-500 text-white grid place-items-center text-[10px] xl:text-[11px] font-semibold">
                    {(user.fullName || user.email || "U")
                      .charAt(0)
                      .toUpperCase()}
                  </div>
                  <span className="text-[12px] xl:text-[12.5px] font-medium text-ink-900 max-w-[80px] xl:max-w-[100px] truncate">
                    {(user.fullName || "").split(" ")[0] ||
                      user.email ||
                      "Account"}
                  </span>
                  <ChevronDown
                    className={`w-2.5 h-2.5 text-ink-500 shrink-0 transition-transform ${
                      menuOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {menuOpen && (
                  <div className="absolute right-0 mt-1.5 w-56 bg-white rounded-lg border border-line-subtle shadow-modal overflow-hidden animate-fade-in">
                    <div className="px-3 py-2 border-b border-line-subtle">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[12px] font-medium text-ink-900 truncate">
                          {user.fullName || user.email || "Account"}
                        </p>
                        {planLabel && (
                          <span className="text-[9px] font-medium bg-brand-50 text-brand-700 px-1.5 h-[16px] rounded-full inline-flex items-center flex-shrink-0">
                            {planLabel}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-ink-500 truncate mt-0.5">
                        {user.email}
                      </p>
                    </div>

                    <Link
                      to={dashboardHref}
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 px-3 py-1.5 text-[12px] text-ink-700 hover:bg-surface-sunken"
                    >
                      <LayoutDashboard className="w-3 h-3 text-ink-500" />
                      Dashboard
                    </Link>

                    {user.role === "seller" && (
                      <>
                        <Link
                          to="/seller/stores"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2 px-3 py-1.5 text-[12px] text-ink-700 hover:bg-surface-sunken"
                        >
                          <Store className="w-3 h-3 text-ink-500" />
                          My stores
                        </Link>
                        <Link
                          to="/seller/payouts"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2 px-3 py-1.5 text-[12px] text-ink-700 hover:bg-surface-sunken"
                        >
                          <Settings className="w-3 h-3 text-ink-500" />
                          Payouts
                        </Link>
                      </>
                    )}

                    <div className="border-t border-line-subtle">
                      <button
                        onClick={doLogout}
                        className="flex items-center gap-2 w-full px-3 py-1.5 text-[12px] text-red-600 hover:bg-red-50"
                      >
                        <LogOut className="w-3 h-3" />
                        Log out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                <a
                  href={`https://wa.me/${BRAND.supportWhatsApp}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 h-7 xl:h-8 px-2 xl:px-2.5 rounded-md text-[12px] xl:text-[12.5px] font-medium text-ink-700 hover:text-brand-700 hover:bg-surface-sunken transition"
                >
                  <FaWhatsapp className="w-3 h-3 text-[#25D366]" />
                  Talk to us
                </a>
                <Link
                  to="/login"
                  className="text-[12px] xl:text-[12.5px] font-medium text-ink-700 hover:text-brand-700 px-2 h-7 xl:h-8 inline-flex items-center rounded-md transition hover:bg-surface-sunken"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="h-7 xl:h-8 px-2.5 xl:px-3 rounded-md bg-brand-500 hover:bg-brand-600 text-white text-[12px] xl:text-[12.5px] font-semibold inline-flex items-center gap-1 shadow-card transition"
                >
                  Start selling
                </Link>
              </>
            )}
          </div>

          {/* ---------- Mobile toggle ---------- */}
          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden w-8 h-8 rounded-md hover:bg-surface-sunken grid place-items-center"
            aria-label="Menu"
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-overlay"
          >
            {mobileOpen ? (
              <X className="w-4 h-4" />
            ) : (
              <Menu className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      {/* ============================================================
          Mobile full-screen overlay menu.

          Rendered as a sibling of <header> so it sits OUTSIDE the
          sticky container's stacking context. `fixed inset-0` covers
          the full viewport, `overflow-y-auto` handles long menus, and
          the body scroll lock (see useEffect above) prevents the page
          behind from scrolling while it's open.

          The header bar itself (the <header> above) stays visible on
          top because the overlay has a slightly higher z-index — so
          the brand stays visible and the X button remains tappable.
          ============================================================ */}
      {mobileOpen && (
        <div
          id="mobile-nav-overlay"
          className="lg:hidden fixed inset-0 z-50 bg-white flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label="Main menu"
        >
          {/* Overlay top bar — mirrors the main header so the
              brand/close stay in the same visual position. */}
          <div className="h-13 sm:h-14 flex items-center justify-between px-3 sm:px-5 border-b border-line-subtle flex-shrink-0">
            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-1.5 flex-shrink-0"
              aria-label={`${BRAND.name} home`}
            >
              <img
                src="/logo1.png"
                alt={`${BRAND.name} logo`}
                className="h-6 sm:h-7 w-auto object-contain"
              />
              <span className="font-display font-semibold text-ink-900 text-[13px] sm:text-[14px] tracking-tight">
                {BRAND.name}
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="w-8 h-8 rounded-md hover:bg-surface-sunken grid place-items-center"
              aria-label="Close menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Scrollable menu body */}
          <div className="flex-1 overflow-y-auto px-3 sm:px-5 py-4">
            <div className="space-y-0.5">
              {NAV_ITEMS.map(({ to, label, icon: Icon, end, badge }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `flex items-center gap-2 py-2 px-2 rounded-md text-[12.5px] font-medium transition ${
                      isActive
                        ? "text-brand-700 bg-brand-50"
                        : "text-ink-700 hover:bg-surface-sunken"
                    }`
                  }
                  onClick={() => setMobileOpen(false)}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
                  {label}
                  {badge && (
                    <span className="ml-1 inline-flex items-center h-[14px] px-1 rounded-full bg-amber-100 text-amber-800 text-[8px] font-semibold uppercase tracking-wide">
                      {badge}
                    </span>
                  )}
                </NavLink>
              ))}
            </div>

            {/* ---------- Learn accordion (mobile) ---------- */}
            <div className="mt-3 pt-3 border-t border-line-subtle">
              <button
                type="button"
                onClick={() => {
                  setMobileLearnOpen((v) => !v);
                  setMobileCompanyOpen(false);
                }}
                aria-expanded={mobileLearnOpen}
                className={`flex items-center justify-between w-full py-2 px-2 rounded-md text-[12.5px] font-medium transition ${
                  mobileLearnOpen
                    ? "text-brand-700 bg-brand-50"
                    : "text-ink-700 hover:bg-surface-sunken"
                }`}
              >
                <span className="flex items-center gap-2">
                  <BookOpen className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
                  Learn
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                    mobileLearnOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {mobileLearnOpen && (
                <div className="mt-1 ml-2 pl-2 border-l border-line-subtle space-y-0.5">
                  {LEARN_ITEMS.map(
                    ({ to, label, description, icon: Icon }) => (
                      <Link
                        key={to}
                        to={to}
                        onClick={() => setMobileOpen(false)}
                        className="flex items-start gap-2.5 py-2 px-2 rounded-md text-[12.5px] text-ink-700 hover:bg-surface-sunken transition"
                      >
                        <div className="w-6 h-6 rounded-md bg-brand-50 text-brand-600 grid place-items-center flex-shrink-0 mt-0.5">
                          <Icon className="w-3 h-3" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-ink-900">{label}</p>
                          <p className="text-[11px] text-ink-500 mt-0.5 leading-relaxed">
                            {description}
                          </p>
                        </div>
                      </Link>
                    )
                  )}
                </div>
              )}
            </div>

            {/* ---------- Company accordion (mobile) ---------- */}
            <div className="mt-2">
              <button
                type="button"
                onClick={() => {
                  setMobileCompanyOpen((v) => !v);
                  setMobileLearnOpen(false);
                }}
                aria-expanded={mobileCompanyOpen}
                className={`flex items-center justify-between w-full py-2 px-2 rounded-md text-[12.5px] font-medium transition ${
                  mobileCompanyOpen
                    ? "text-brand-700 bg-brand-50"
                    : "text-ink-700 hover:bg-surface-sunken"
                }`}
              >
                <span className="flex items-center gap-2">
                  <Info className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
                  Company
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                    mobileCompanyOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {mobileCompanyOpen && (
                <div className="mt-1 ml-2 pl-2 border-l border-line-subtle space-y-0.5">
                  {COMPANY_ITEMS.map(({ to, label, icon: Icon }) => (
                    <Link
                      key={to}
                      to={to}
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-2 py-2 px-2 rounded-md text-[12.5px] text-ink-700 hover:bg-surface-sunken transition"
                    >
                      <Icon className="w-3.5 h-3.5 text-ink-500 flex-shrink-0" />
                      {label}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-4 mt-3 border-t border-line-subtle space-y-1">
              {loggedIn ? (
                <>
                  <div className="flex items-center gap-2 px-2 pb-2">
                    <div className="w-7 h-7 rounded-full bg-brand-500 text-white grid place-items-center text-[10px] font-semibold">
                      {(user.fullName || user.email || "U")
                        .charAt(0)
                        .toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[12.5px] font-medium text-ink-900 truncate">
                        {user.fullName || user.email || "Account"}
                      </p>
                      <p className="text-[11px] text-ink-500 truncate">
                        {user.email}
                      </p>
                    </div>
                  </div>

                  <Link
                    to={dashboardHref}
                    className="flex items-center gap-2 py-2 px-2 rounded-md text-[12.5px] font-medium text-ink-700 hover:bg-surface-sunken"
                    onClick={() => setMobileOpen(false)}
                  >
                    <LayoutDashboard className="w-3.5 h-3.5 text-ink-500" />
                    Dashboard
                  </Link>

                  {user.role === "seller" && (
                    <>
                      <Link
                        to="/seller/stores"
                        className="flex items-center gap-2 py-2 px-2 rounded-md text-[12.5px] font-medium text-ink-700 hover:bg-surface-sunken"
                        onClick={() => setMobileOpen(false)}
                      >
                        <Store className="w-3.5 h-3.5 text-ink-500" />
                        My stores
                      </Link>
                      <Link
                        to="/seller/payouts"
                        className="flex items-center gap-2 py-2 px-2 rounded-md text-[12.5px] font-medium text-ink-700 hover:bg-surface-sunken"
                        onClick={() => setMobileOpen(false)}
                      >
                        <Settings className="w-3.5 h-3.5 text-ink-500" />
                        Payouts
                      </Link>
                    </>
                  )}

                  <button
                    onClick={doLogout}
                    className="flex items-center gap-2 w-full py-2 px-2 rounded-md text-[12.5px] font-medium text-red-600 hover:bg-red-50"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Log out
                  </button>
                </>
              ) : (
                <>
                  <a
                    href={`https://wa.me/${BRAND.supportWhatsApp}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 py-2 px-2 rounded-md text-[12.5px] font-medium text-ink-700 hover:bg-surface-sunken"
                    onClick={() => setMobileOpen(false)}
                  >
                    <FaWhatsapp className="w-3.5 h-3.5 text-[#25D366]" />
                    Talk to us on WhatsApp
                  </a>
                  <Link
                    to="/login"
                    className="flex items-center gap-2 py-2 px-2 rounded-md text-[12.5px] font-medium text-ink-700 hover:bg-surface-sunken"
                    onClick={() => setMobileOpen(false)}
                  >
                    Log in
                  </Link>
                  <Link
                    to="/register"
                    className="block text-center h-9 rounded-md bg-brand-500 hover:bg-brand-600 text-white text-[12.5px] font-semibold leading-9"
                    onClick={() => setMobileOpen(false)}
                  >
                    Start selling
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
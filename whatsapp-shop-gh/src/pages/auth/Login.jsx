// frontend/src/pages/auth/Login.jsx
import { useEffect, useState } from "react";
import {
  Link,
  useNavigate,
  useLocation,
  useSearchParams,
} from "react-router-dom";
import {
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  ShieldOff,
  MessageCircle,
  ArrowUpRight,
} from "lucide-react";
import { login, logout } from "../../lib/store";
import { BRAND } from "../../lib/brand";

const inputBase =
  "w-full h-11 rounded-md border border-line-subtle bg-white px-3 text-[13px] text-ink-900 placeholder:text-ink-400 outline-none transition focus:border-ink-900 focus:ring-1 focus:ring-ink-900/10";

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [blocked, setBlocked] = useState(false);
  const [loading, setLoading] = useState(false);

  const rawRedirect =
    searchParams.get("redirect") || location.state?.redirect || "";
  const wantsAmbassador =
    typeof rawRedirect === "string" &&
    rawRedirect.toLowerCase().startsWith("/ambassador");

  useEffect(() => {
    try {
      const notice = sessionStorage.getItem("blockedNotice");
      if (notice) {
        setBlocked(true);
        setError(notice);
        sessionStorage.removeItem("blockedNotice");
      }
    } catch {
      /* ignore */
    }
  }, []);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBlocked(false);
    setLoading(true);

    try {
      const user = await login(email, password);

      let fallback;
      if (user.role === "admin") fallback = "/admin";
      else if (user.role === "ambassador") fallback = "/ambassador/dashboard";
      else if (!user.plan || user.plan === "pending")
        fallback = "/seller/onboarding";
      else fallback = "/seller";

      let target = fallback;
      const requested = location.state?.from?.pathname || rawRedirect;
      if (requested) {
        const path = String(requested);
        const isAdminPath = path.startsWith("/admin");
        const isAmbassadorPath = path.startsWith("/ambassador");
        const isSellerPath = path.startsWith("/seller");

        const compatible =
          (user.role === "admin" && isAdminPath) ||
          (user.role === "ambassador" &&
            (isAmbassadorPath || path === "/ambassador")) ||
          (user.role === "seller" && isSellerPath);

        if (compatible) target = path;
      }

      navigate(target, { replace: true });
    } catch (err) {
      const msg = err?.message || "Something went wrong. Please try again.";
      const isBlocked =
        err?.status === 403 ||
        err?.isBlocked === true ||
        /blocked/i.test(msg);

      if (isBlocked) {
        try {
          logout();
        } catch {
          /* ignore */
        }
        setBlocked(true);
        setError(
          msg ||
            "Your account has been blocked. Contact support to resolve this."
        );
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }

  const waSupport = BRAND?.supportWhatsApp
    ? `https://wa.me/${BRAND.supportWhatsApp}?text=${encodeURIComponent(
        `Hi ${BRAND.name} support — my account (${email || "…"}) appears to be blocked and I'd like to resolve it.`
      )}`
    : null;

  return (
    <div className="min-h-[100dvh] w-full bg-white text-ink-900">
      <div className="grid min-h-[100dvh] w-full lg:grid-cols-[1fr_0.85fr]">
        {/* ==========================================================
            LEFT — form
            Left-aligned. No bordered card around the form. Inputs
            are 44px, rounded-md, with a subtle dark focus border
            instead of a green glow ring.
            ========================================================== */}
        <div className="flex flex-col px-5 py-10 sm:px-8 md:px-12 lg:px-16 xl:px-24">
          <div className="w-full max-w-sm mx-auto lg:mx-0 flex flex-col flex-1">
            {/* Brand */}
            <Link
              to="/"
              className="inline-flex items-center gap-2 mb-12 self-start"
              aria-label={`${BRAND.name} home`}
            >
              <img
                src="/logo1.png"
                alt={`${BRAND.name} logo`}
                className="h-7 w-auto object-contain"
              />
              <span className="text-[15px] font-semibold tracking-tight text-ink-900">
                {BRAND.name}
              </span>
            </Link>

            {/* Heading */}
            <div className="mb-8">
              {wantsAmbassador && (
                <p className="text-[10.5px] font-medium uppercase tracking-wider text-brand-600 mb-2">
                  Ambassador log in
                </p>
              )}
              <h1 className="text-[22px] sm:text-2xl font-semibold tracking-tight text-ink-900 leading-tight">
                Log in to {BRAND.name}
              </h1>
              <p className="mt-1.5 text-[13px] text-ink-500 leading-relaxed">
                {wantsAmbassador
                  ? "See your ambassador dashboard, referral code, and earnings."
                  : "Manage your products, track orders, and see today's sales."}
              </p>
            </div>

            {/* Blocked banner */}
            {blocked && (
              <div
                role="alert"
                className="mb-5 rounded-md border border-red-200 bg-red-50 px-3.5 py-3 text-[12.5px] text-red-800"
              >
                <div className="flex items-start gap-2">
                  <ShieldOff className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
                  <div className="min-w-0">
                    <p className="font-medium">Account blocked</p>
                    <p className="mt-0.5 leading-relaxed text-red-700">
                      {error}
                    </p>
                    {waSupport && (
                      <a
                        href={waSupport}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-medium text-red-800 underline underline-offset-2 hover:no-underline"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Contact support on WhatsApp
                      </a>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Generic error */}
            {!blocked && error && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12.5px] text-red-800"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span className="leading-relaxed">{error}</span>
              </div>
            )}

            <form onSubmit={submit} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="email"
                  className="block text-[12.5px] font-medium text-ink-700 mb-1.5"
                >
                  Email
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  autoFocus
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className={inputBase}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="password"
                    className="block text-[12.5px] font-medium text-ink-700"
                  >
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-[11.5px] text-ink-500 hover:text-ink-900 hover:underline"
                  >
                    Forgot?
                  </Link>
                </div>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPw ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className={`${inputBase} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 grid h-8 w-8 place-items-center rounded text-ink-400 transition hover:bg-surface-sunken hover:text-ink-700"
                    aria-label={showPw ? "Hide password" : "Show password"}
                  >
                    {showPw ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-md bg-ink-900 text-[13px] font-semibold text-white transition hover:bg-ink-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? "Logging in…" : "Log in"}
              </button>
            </form>

            {/* Plain-text signup links — no cards */}
            <p className="mt-6 text-[12.5px] text-ink-500 leading-relaxed">
              New to {BRAND.name}?{" "}
              <Link
                to="/register"
                className="font-medium text-ink-900 hover:underline"
              >
                Create a seller account
              </Link>{" "}
              or{" "}
              <Link
                to="/ambassador/register"
                className="font-medium text-ink-900 hover:underline"
              >
                apply as an ambassador
              </Link>
              .
            </p>

            {/* Footer micro-nav, plain links */}
            <div className="mt-auto pt-10 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11.5px] text-ink-400">
              <Link
                to="/pricing"
                className="hover:text-ink-700 hover:underline"
              >
                Pricing
              </Link>
              <span className="w-1 h-1 rounded-full bg-line-strong" />
              <Link
                to="/contact"
                className="hover:text-ink-700 hover:underline"
              >
                Contact
              </Link>
              <span className="w-1 h-1 rounded-full bg-line-strong" />
              <span>© {new Date().getFullYear()} {BRAND.name}</span>
            </div>
          </div>
        </div>

        {/* ==========================================================
            RIGHT — type-only dark panel
            No photo, no glass card, no pill badge. Just typographic
            content on ink-900 with a single subtle quote. This is
            the pattern Stripe/Linear/Vercel/Mercury use.
            ========================================================== */}
        <aside className="relative hidden lg:flex flex-col justify-between bg-ink-900 text-white overflow-hidden">
          <div className="absolute inset-0 opacity-15 pointer-events-none">
            <div className="absolute -top-40 -right-32 w-[420px] h-[420px] rounded-full bg-emerald-500 blur-[130px]" />
            <div className="absolute bottom-0 left-0 w-[420px] h-[420px] rounded-full bg-amber-500 blur-[130px]" />
          </div>

          <div className="relative px-12 xl:px-16 pt-16 xl:pt-20">
            <p className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-white/50 mb-6">
              {wantsAmbassador
                ? "Ambassador program"
                : `Welcome back to ${BRAND.name}`}
            </p>

            <h2 className="text-[28px] xl:text-[32px] font-display font-semibold tracking-tight leading-[1.1] max-w-sm">
              {wantsAmbassador ? (
                <>
                  Your audience,{" "}
                  <span className="italic text-amber-300">
                    your income.
                  </span>
                </>
              ) : (
                <>
                  Money first.{" "}
                  <span className="italic text-amber-300">
                    Then dispatch.
                  </span>
                </>
              )}
            </h2>

            <p className="mt-4 text-[13px] text-white/65 max-w-sm leading-relaxed">
              {wantsAmbassador
                ? "50% of every plan your followers buy, paid to your MoMo within 24 hours of a withdrawal."
                : "Payments clear to your MoMo before an order ships. No more fake transfer screenshots. No more chasing buyers."}
            </p>

            {/* Feature rows, plain typography, no cards */}
            <ul className="mt-10 space-y-3 max-w-sm">
              {(wantsAmbassador
                ? [
                    "Admin-approved, unique AMB codes",
                    "50% of every plan, for life",
                    "MoMo payouts within 24 hours",
                    "90-day attribution window",
                  ]
                : [
                    "MoMo and card payments via Paystack",
                    "Settlements straight to your MoMo",
                    "Storefronts that work on any phone",
                    "Commission as low as 1% on Yearly",
                  ]
              ).map((t) => (
                <li
                  key={t}
                  className="flex items-start gap-2.5 text-[12.5px] text-white/75"
                >
                  <span className="mt-1.5 w-1 h-1 rounded-full bg-white/40 shrink-0" />
                  <span className="leading-relaxed">{t}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="relative px-12 xl:px-16 pb-12 xl:pb-16">
            <figure className="border-l-2 border-white/20 pl-4 max-w-sm">
              <blockquote className="text-[13px] leading-relaxed text-white/75">
                “Since {BRAND.name}, I stopped losing money to fake transfer
                screenshots. The money clears first, then I dispatch.”
              </blockquote>
              <figcaption className="mt-3 text-[11.5px] text-white/45">
                Kwame Boateng · Kofi Sneakers, Kumasi
              </figcaption>
            </figure>

            <Link
              to="/pricing"
              className="mt-8 inline-flex items-center gap-1.5 text-[12px] font-medium text-white/70 hover:text-white transition"
            >
              See plans and pricing
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
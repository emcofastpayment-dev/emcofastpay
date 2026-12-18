// src/pages/auth/ResetPassword.jsx
import { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react";
import { resetPassword } from "../../lib/store";
import { BRAND } from "../../lib/brand";

const inputBase =
  "w-full h-10 rounded-md border border-line-subtle bg-white px-3 text-[13px] text-ink-900 placeholder:text-ink-400 outline-none transition focus:border-ink-900 focus:ring-1 focus:ring-ink-900/10";

export default function ResetPassword() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = (params.get("token") || "").trim();

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!token) {
      setError(
        "This reset link is missing its token. Request a new one from the Forgot Password page."
      );
    }
  }, [token]);

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!token) {
      setError("This reset link is invalid. Request a new one.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      await resetPassword(token, password);
      setDone(true);
      // Give them a moment to read the success message, then take them to
      // the dashboard (they're now logged in via the returned JWT).
      setTimeout(() => navigate("/seller", { replace: true }), 1400);
    } catch (err) {
      const msg =
        err?.message ||
        "Could not reset your password. The link may have expired.";
      setError(msg);
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="min-h-[100dvh] w-full bg-white text-ink-900 grid place-items-center px-5">
        <div className="w-full max-w-sm text-center">
          <div className="mx-auto grid h-10 w-10 place-items-center rounded-md bg-brand-50 text-brand-600">
            <Check className="h-4 w-4" />
          </div>
          <h1 className="mt-4 text-[20px] font-semibold tracking-tight text-ink-900">
            Password updated.
          </h1>
          <p className="mt-1.5 text-[12.5px] text-ink-500 leading-relaxed">
            You're logged in. Taking you to your dashboard…
          </p>
          <div className="mt-4 h-px w-40 mx-auto bg-line-subtle overflow-hidden">
            <div className="h-px w-1/2 bg-ink-900 animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] w-full bg-white text-ink-900">
      <div className="grid min-h-[100dvh] w-full lg:grid-cols-[1fr_0.85fr] overflow-hidden">
        <div className="flex flex-col px-5 py-6 sm:px-8 sm:py-8 md:px-12 lg:px-16 xl:px-24">
          <div className="w-full max-w-sm mx-auto lg:mx-0 flex flex-col flex-1">
            <Link
              to="/"
              className="inline-flex items-center gap-2 mb-6 self-start"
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

            <div className="mb-5">
              <p className="text-[10.5px] font-medium uppercase tracking-wider text-brand-600 mb-1.5">
                Set a new password
              </p>
              <h1 className="text-[20px] sm:text-[22px] font-semibold tracking-tight text-ink-900 leading-tight">
                Choose a new password
              </h1>
              <p className="mt-1.5 text-[12.5px] text-ink-500 leading-relaxed">
                Pick something at least 8 characters long. You'll be logged in
                automatically after this.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3.5 py-2 text-[12px] text-red-800"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span className="leading-relaxed">{error}</span>
              </div>
            )}

            <form onSubmit={submit} className="space-y-3" noValidate>
              <div>
                <label
                  htmlFor="password"
                  className="block text-[12px] font-medium text-ink-700 mb-1"
                >
                  New password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPw ? "text" : "password"}
                    autoComplete="new-password"
                    autoFocus
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min. 8 characters"
                    className={`${inputBase} pr-10`}
                    disabled={submitting}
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

              <div>
                <label
                  htmlFor="confirm"
                  className="block text-[12px] font-medium text-ink-700 mb-1"
                >
                  Confirm new password
                </label>
                <input
                  id="confirm"
                  type={showPw ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Type it again"
                  className={inputBase}
                  disabled={submitting}
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !token}
                className="w-full h-10 rounded-md bg-ink-900 text-[13px] font-semibold text-white transition hover:bg-ink-800 disabled:opacity-70 inline-flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Updating password…
                  </>
                ) : (
                  "Update password"
                )}
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-line-subtle">
              <p className="text-[11.5px] text-ink-500 leading-relaxed">
                Link expired or didn't work?{" "}
                <Link
                  to="/forgot-password"
                  className="font-medium text-ink-900 hover:underline"
                >
                  Request a fresh one
                </Link>
                .
              </p>
            </div>

            <Link
              to="/login"
              className="mt-5 inline-flex items-center gap-1.5 text-[11.5px] text-ink-500 hover:text-ink-900 transition self-start"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to login
            </Link>

            <div className="mt-auto pt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-ink-400">
              <Link to="/" className="hover:text-ink-700 hover:underline">
                Home
              </Link>
              <span className="w-1 h-1 rounded-full bg-line-strong" />
              <Link
                to="/pricing"
                className="hover:text-ink-700 hover:underline"
              >
                Pricing
              </Link>
              <span className="w-1 h-1 rounded-full bg-line-strong" />
              <span>
                © {new Date().getFullYear()} {BRAND.name}
              </span>
            </div>
          </div>
        </div>

        <aside className="relative hidden lg:flex flex-col justify-between bg-ink-900 text-white overflow-hidden">
          <div className="absolute inset-0 opacity-15 pointer-events-none">
            <div className="absolute -top-40 -right-32 w-[420px] h-[420px] rounded-full bg-emerald-500 blur-[130px]" />
            <div className="absolute bottom-0 left-0 w-[420px] h-[420px] rounded-full bg-amber-500 blur-[130px]" />
          </div>

          <div className="relative px-12 xl:px-16 pt-12 xl:pt-16">
            <p className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-white/50 mb-5">
              Almost there
            </p>

            <h2 className="text-[26px] xl:text-[30px] font-display font-semibold tracking-tight leading-[1.1] max-w-sm">
              One new password.{" "}
              <span className="italic text-amber-300">Back to selling.</span>
            </h2>

            <p className="mt-3 text-[13px] text-white/65 max-w-sm leading-relaxed">
              Your stores, products, orders, and payouts are exactly as you
              left them. We're only changing the lock on the door.
            </p>

            <ul className="mt-8 space-y-2.5 max-w-sm">
              {[
                "Link works once, then expires",
                "You'll be logged in after this step",
                "All your data stays untouched",
              ].map((t) => (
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

          <div className="relative px-12 xl:px-16 pb-10 xl:pb-14">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-white/70 hover:text-white transition"
            >
              Cancel and go to login
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
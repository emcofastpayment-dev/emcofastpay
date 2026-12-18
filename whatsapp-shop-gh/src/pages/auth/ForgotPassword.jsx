// src/pages/auth/ForgotPassword.jsx
import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, AlertCircle, ArrowUpRight, Loader2 } from "lucide-react";
import { requestPasswordReset } from "../../lib/store";
import { BRAND } from "../../lib/brand";

const inputBase =
  "w-full h-10 rounded-md border border-line-subtle bg-white px-3 text-[13px] text-ink-900 placeholder:text-ink-400 outline-none transition focus:border-ink-900 focus:ring-1 focus:ring-ink-900/10";

export default function ForgotPassword() {
  const [sent, setSent] = useState(false);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!email.includes("@") || !email.includes(".")) {
      setError("Please enter a valid email address.");
      return;
    }
    setError("");
    setSending(true);
    try {
      await requestPasswordReset(email.trim());
      setSent(true);
    } catch (err) {
      // Even on network errors, show the generic success screen —
      // the endpoint is intentionally opaque for account enumeration
      // protection. The user can retry if they really need to.
      console.warn("[forgot-password]", err?.message || err);
      setSent(true);
    } finally {
      setSending(false);
    }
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

            {sent ? (
              <>
                <div className="pt-1">
                  <div className="grid h-10 w-10 place-items-center rounded-md bg-brand-50 text-brand-600">
                    <Check className="h-4 w-4" />
                  </div>
                  <p className="mt-4 text-[10.5px] font-medium uppercase tracking-wider text-brand-600 mb-1.5">
                    Password reset
                  </p>
                  <h1 className="text-[20px] sm:text-[22px] font-semibold tracking-tight text-ink-900 leading-tight">
                    Check your inbox.
                  </h1>
                  <p className="mt-1.5 text-[13px] text-ink-500 leading-relaxed">
                    If{" "}
                    <strong className="text-ink-900 font-medium">{email}</strong>{" "}
                    is registered with {BRAND.name}, you'll receive a password
                    reset link in the next minute or two.
                  </p>

                  <p className="mt-4 text-[11.5px] text-ink-500 leading-relaxed">
                    Can't find it? Check your spam folder, or make sure you
                    entered the same email you signed up with.
                  </p>

                  <Link
                    to="/login"
                    className="mt-5 w-full h-10 rounded-md bg-ink-900 text-[13px] font-semibold text-white inline-flex items-center justify-center transition hover:bg-ink-800"
                  >
                    Back to login
                  </Link>

                  <button
                    onClick={() => setSent(false)}
                    className="mt-3 text-[11.5px] font-medium text-ink-500 hover:text-ink-900 hover:underline"
                  >
                    Use a different email
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="mb-5">
                  <p className="text-[10.5px] font-medium uppercase tracking-wider text-brand-600 mb-1.5">
                    Password reset
                  </p>
                  <h1 className="text-[20px] sm:text-[22px] font-semibold tracking-tight text-ink-900 leading-tight">
                    Forgot your password?
                  </h1>
                  <p className="mt-1.5 text-[12.5px] text-ink-500 leading-relaxed">
                    It happens. Enter your email and we'll send you a reset
                    link.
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
                      htmlFor="email"
                      className="block text-[12px] font-medium text-ink-700 mb-1"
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
                      disabled={sending}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={sending}
                    className="w-full h-10 rounded-md bg-ink-900 text-[13px] font-semibold text-white transition hover:bg-ink-800 disabled:opacity-70 inline-flex items-center justify-center gap-2"
                  >
                    {sending ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Sending link…
                      </>
                    ) : (
                      "Send reset link"
                    )}
                  </button>
                </form>

                <div className="mt-5 pt-4 border-t border-line-subtle">
                  <p className="text-[11.5px] text-ink-500 leading-relaxed">
                    Don't have a {BRAND.name} account yet?{" "}
                    <Link
                      to="/register"
                      className="font-medium text-ink-900 hover:underline"
                    >
                      Create one in 3 minutes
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
              </>
            )}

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
              <Link
                to="/contact"
                className="hover:text-ink-700 hover:underline"
              >
                Contact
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
              Password reset
            </p>

            <h2 className="text-[26px] xl:text-[30px] font-display font-semibold tracking-tight leading-[1.1] max-w-sm">
              We'll get you{" "}
              <span className="italic text-amber-300">back in.</span>
            </h2>

            <p className="mt-3 text-[13px] text-white/65 max-w-sm leading-relaxed">
              Enter the email you signed up with. We'll send a link to reset
              your password — no need to remember the old one.
            </p>

            <ul className="mt-8 space-y-2.5 max-w-sm">
              {[
                "Reset links arrive in under a minute",
                "Link expires in 30 minutes for safety",
                "Your balance and orders stay untouched",
                "Support is a WhatsApp message away",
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
            <figure className="border-l-2 border-white/20 pl-4 max-w-sm">
              <blockquote className="text-[12.5px] leading-relaxed text-white/75">
                “Even my customers who only use WhatsApp can now pay with MoMo.
                It just works.”
              </blockquote>
              <figcaption className="mt-2.5 text-[11px] text-white/45">
                Efua Owusu · Shea & Co, Tema
              </figcaption>
            </figure>

            <Link
              to="/login"
              className="mt-6 inline-flex items-center gap-1.5 text-[12px] font-medium text-white/70 hover:text-white transition"
            >
              Return to login
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
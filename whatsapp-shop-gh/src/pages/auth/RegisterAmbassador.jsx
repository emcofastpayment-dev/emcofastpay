// src/pages/auth/RegisterAmbassador.jsx
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  ArrowUpRight,
  AlertCircle,
} from "lucide-react";
import { registerAmbassador } from "../../lib/store";
import { MOMO_NETWORKS, BRAND } from "../../lib/brand";

/* ================================================================
   Social icons — inline SVG, no lucide deep-tree imports.
   ================================================================ */

function InstagramIcon({ className }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
      strokeLinejoin="round" className={className} aria-hidden="true">
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function FacebookIcon({ className }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
      strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  );
}

function YoutubeIcon({ className }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
      strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
      <path d="m10 15 5-3-5-3z" />
    </svg>
  );
}

function TwitterIcon({ className }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
      strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
    </svg>
  );
}

function TikTokIcon({ className }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
      strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
    </svg>
  );
}

function MessageCircleIcon({ className }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
      strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
    </svg>
  );
}

/* ================================================================
   Constants
   ================================================================ */

const STEPS = ["Account", "Socials", "Payout", "Pitch", "Done"];

const GHANA_REGIONS = [
  "Greater Accra", "Ashanti", "Western", "Central", "Eastern", "Volta",
  "Northern", "Upper East", "Upper West", "Bono", "Ahafo", "Bono East",
  "Oti", "Savannah", "North East", "Western North",
];

const AUDIENCE_SIZES = [
  "Under 1K", "1K – 5K", "5K – 10K", "10K – 50K",
  "50K – 100K", "100K – 500K", "500K+",
];

const SOCIAL_INPUTS = [
  { key: "tiktok", icon: TikTokIcon, label: "TikTok", placeholder: "@yourhandle" },
  { key: "instagram", icon: InstagramIcon, label: "Instagram", placeholder: "@yourhandle" },
  { key: "youtube", icon: YoutubeIcon, label: "YouTube", placeholder: "@yourchannel" },
  { key: "twitter", icon: TwitterIcon, label: "Twitter / X", placeholder: "@yourhandle" },
  { key: "facebook", icon: FacebookIcon, label: "Facebook", placeholder: "facebook.com/yourpage" },
  { key: "whatsapp", icon: MessageCircleIcon, label: "WhatsApp", placeholder: "Group or channel link" },
];

/* Compact input — h-10 (40px) instead of h-11 to save vertical space. */
const inputBase =
  "w-full h-10 rounded-md border border-line-subtle bg-white px-3 text-[13px] text-ink-900 placeholder:text-ink-400 outline-none transition focus:border-ink-900 focus:ring-1 focus:ring-ink-900/10";

function Field({ label, hint, htmlFor, children }) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="block text-[12px] font-medium text-ink-700 mb-1"
      >
        {label}
      </label>
      {children}
      {hint && (
        <p className="mt-1 text-[11px] text-ink-500 leading-relaxed">
          {hint}
        </p>
      )}
    </div>
  );
}

/* ================================================================
   Component
   ================================================================ */

export default function RegisterAmbassador() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
    region: "Greater Accra",
    city: "",
    socials: {
      tiktok: "",
      instagram: "",
      youtube: "",
      twitter: "",
      facebook: "",
      whatsapp: "",
    },
    audience: "",
    pitch: "",
    marketingOptIn: true,
    // ── MoMo payout info (same fields as seller signup) ──
    momoNetwork: "MTN",
    momoNumber: "",
    momoAccountName: "",
  });

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setSocial = (k, v) =>
    setForm((f) => ({ ...f, socials: { ...f.socials, [k]: v } }));

  function validateStep1() {
    if (!form.fullName.trim()) return "Please enter your full name.";
    if (!form.email.includes("@") || !form.email.includes("."))
      return "Please enter a valid email address.";
    if (form.phone.replace(/\D/g, "").length < 9)
      return "Please enter a valid Ghana phone number.";
    if (form.password.length < 8)
      return "Password must be at least 8 characters.";
    if (!form.city.trim()) return "Please enter your city or town.";
    return "";
  }

  function validateStep2() {
    const { socials, audience } = form;
    const anySocial = Object.values(socials).some((v) => v.trim());
    if (!anySocial) return "Please add at least one social media handle.";
    if (!audience) return "Please select your approximate audience size.";
    return "";
  }

  function validateStep3() {
    const cleanMomo = form.momoNumber.replace(/\D/g, "");
    if (cleanMomo.length < 9)
      return "Please enter a valid Ghana MoMo number.";
    if (!form.momoAccountName.trim())
      return "Please enter the name registered on your MoMo.";
    return "";
  }

  function validateStep4() {
    if (form.pitch.trim().length < 30)
      return "Please tell us a bit more about why you want to be an ambassador (at least 30 characters).";
    return "";
  }

  function next(e) {
    e?.preventDefault();
    setError("");
    let msg = "";
    if (step === 1) msg = validateStep1();
    else if (step === 2) msg = validateStep2();
    else if (step === 3) msg = validateStep3();
    else msg = validateStep4();
    if (msg) return setError(msg);
    setStep((s) => Math.min(s + 1, 5));
  }

  function back() {
    setError("");
    setStep((s) => Math.max(s - 1, 1));
  }

  async function finish(e) {
    e?.preventDefault();
    setError("");
    const msg = validateStep4();
    if (msg) return setError(msg);

    setSubmitting(true);
    try {
      await registerAmbassador({
        ...form,
        phone: form.phone.replace(/\D/g, ""),
        momoNumber: form.momoNumber.replace(/\D/g, ""),
      });
      setStep(5);
      setTimeout(() => navigate("/ambassador", { replace: true }), 1600);
    } catch (err) {
      setError(err.message || "Could not submit application. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[100dvh] w-full bg-white text-ink-900">
      {/* overflow-hidden on the grid prevents the tiny blurred glow
          circles (which extend outside the panel by design) from
          introducing a scrollbar on the whole page. */}
      <div className="grid min-h-[100dvh] w-full lg:grid-cols-[1fr_0.85fr] overflow-hidden">
        {/* ==========================================================
            LEFT — form (compact, no-scroll layout)
            ========================================================== */}
        <div className="flex flex-col px-5 py-6 sm:px-8 sm:py-8 md:px-12 lg:px-16 xl:px-24">
          <div className="w-full max-w-sm mx-auto lg:mx-0 flex flex-col flex-1">
            {/* Brand */}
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

            {/* Heading */}
            <div className="mb-5">
              <p className="text-[10.5px] font-medium uppercase tracking-wider text-brand-600 mb-1.5">
                Ambassador program
              </p>
              <h1 className="text-[20px] sm:text-[22px] font-semibold tracking-tight text-ink-900 leading-tight">
                Apply to be an{" "}
                <span className="italic">{BRAND.name} Ambassador</span>
              </h1>
              <p className="mt-1 text-[12.5px] text-ink-500 leading-relaxed">
                Already applied?{" "}
                <Link
                  to="/login?redirect=/ambassador"
                  className="font-medium text-ink-900 hover:underline"
                >
                  Log in
                </Link>
                .
              </p>
            </div>

            {/* Progress — thin bar, left-aligned labels */}
            <div className="mb-5">
              <div className="flex items-baseline justify-between mb-1.5">
                {STEPS.map((label, i) => {
                  const n = i + 1;
                  const active = step >= n;
                  const done = step > n;
                  return (
                    <div key={label} className="flex items-baseline gap-1.5">
                      <span
                        className={`text-[10.5px] font-medium tabular-nums transition ${
                          active ? "text-ink-900" : "text-ink-400"
                        }`}
                      >
                        {done ? (
                          <Check className="inline h-3 w-3 -mt-px" />
                        ) : (
                          String(n).padStart(2, "0")
                        )}
                      </span>
                      <span
                        className={`text-[10.5px] transition ${
                          active ? "text-ink-700 font-medium" : "text-ink-400"
                        }`}
                      >
                        {label}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="h-px w-full bg-line-subtle relative">
                <div
                  className="h-px bg-ink-900 transition-all duration-300"
                  style={{
                    width: `${((step - 1) / (STEPS.length - 1)) * 100}%`,
                  }}
                />
              </div>
            </div>

            {/* Error */}
            {error && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3.5 py-2 text-[12px] text-red-800"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span className="leading-relaxed">{error}</span>
              </div>
            )}

            {/* STEP 1 — ACCOUNT */}
            {step === 1 && (
              <form onSubmit={next} className="space-y-3">
                <Field label="Full name" htmlFor="fullName">
                  <input
                    id="fullName"
                    type="text"
                    value={form.fullName}
                    onChange={(e) => set("fullName", e.target.value)}
                    placeholder="e.g. Akua Owusu"
                    className={inputBase}
                    autoComplete="name"
                    required
                  />
                </Field>

                <Field label="Email" htmlFor="email">
                  <input
                    id="email"
                    type="email"
                    value={form.email}
                    onChange={(e) => set("email", e.target.value)}
                    placeholder="you@example.com"
                    className={inputBase}
                    autoComplete="email"
                    required
                  />
                </Field>

                <Field label="Phone number" htmlFor="phone">
                  <input
                    id="phone"
                    type="tel"
                    inputMode="numeric"
                    value={form.phone}
                    onChange={(e) => set("phone", e.target.value)}
                    placeholder="0244123456"
                    className={inputBase}
                    autoComplete="tel"
                    required
                  />
                </Field>

                <Field
                  label="Password"
                  htmlFor="password"
                  hint="Minimum 8 characters."
                >
                  <div className="relative">
                    <input
                      id="password"
                      type={showPw ? "text" : "password"}
                      value={form.password}
                      onChange={(e) => set("password", e.target.value)}
                      placeholder="Min. 8 characters"
                      className={`${inputBase} pr-10`}
                      autoComplete="new-password"
                      required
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
                </Field>

                <div className="grid grid-cols-2 gap-3">
                  <Field label="Region" htmlFor="region">
                    <select
                      id="region"
                      value={form.region}
                      onChange={(e) => set("region", e.target.value)}
                      className={inputBase}
                    >
                      {GHANA_REGIONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="City / town" htmlFor="city">
                    <input
                      id="city"
                      type="text"
                      value={form.city}
                      onChange={(e) => set("city", e.target.value)}
                      placeholder="e.g. Accra"
                      className={inputBase}
                      required
                    />
                  </Field>
                </div>

                <button
                  type="submit"
                  className="w-full h-10 rounded-md bg-ink-900 text-[13px] font-semibold text-white transition hover:bg-ink-800"
                >
                  Continue
                </button>
              </form>
            )}

            {/* STEP 2 — SOCIALS */}
            {step === 2 && (
              <form onSubmit={next} className="space-y-3">
                <div>
                  <p className="text-[12px] font-medium text-ink-700 mb-1">
                    Your social handles
                  </p>
                  <p className="text-[11px] text-ink-500 mb-2 leading-relaxed">
                    Fill any that apply. At least one required.
                  </p>
                  <div className="space-y-1.5">
                    {SOCIAL_INPUTS.map(
                      ({ key, icon: Icon, label, placeholder }) => (
                        <div key={key} className="relative">
                          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400">
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <input
                            type="text"
                            value={form.socials[key] || ""}
                            onChange={(e) => setSocial(key, e.target.value)}
                            placeholder={`${label} — ${placeholder}`}
                            className={`${inputBase} pl-9`}
                            aria-label={label}
                          />
                        </div>
                      )
                    )}
                  </div>
                </div>

                <Field label="Approximate audience size" htmlFor="audience">
                  <select
                    id="audience"
                    value={form.audience}
                    onChange={(e) => set("audience", e.target.value)}
                    className={inputBase}
                    required
                  >
                    <option value="">Select one</option>
                    {AUDIENCE_SIZES.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </Field>

                <div className="flex gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={back}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 h-10 rounded-md border border-line-strong bg-white text-[13px] font-medium text-ink-700 transition hover:bg-surface-sunken"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> Back
                  </button>
                  <button
                    type="submit"
                    className="inline-flex flex-[2] items-center justify-center gap-1.5 h-10 rounded-md bg-ink-900 text-[13px] font-semibold text-white transition hover:bg-ink-800"
                  >
                    Continue <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </form>
            )}

            {/* STEP 3 — PAYOUT (MoMo, same fields as seller signup) */}
            {step === 3 && (
              <form onSubmit={next} className="space-y-3">
                <div>
                  <p className="block text-[12px] font-medium text-ink-700 mb-1">
                    MoMo payout details
                  </p>
                  <p className="text-[11px] text-ink-500 mb-2 leading-relaxed">
                    Your 50% share is paid to this MoMo number. Paystack
                    settles on the next working day (T+1), so money lands
                    within 24 hours — never the same day.
                  </p>
                </div>

                <div className="grid grid-cols-[110px_1fr] gap-2">
                  <select
                    aria-label="Network"
                    value={form.momoNetwork}
                    onChange={(e) => set("momoNetwork", e.target.value)}
                    className={inputBase}
                  >
                    {MOMO_NETWORKS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label="MoMo number"
                    type="tel"
                    inputMode="numeric"
                    required
                    value={form.momoNumber}
                    onChange={(e) => set("momoNumber", e.target.value)}
                    placeholder="0244123456"
                    className={inputBase}
                  />
                </div>
                <input
                  aria-label="MoMo account name"
                  type="text"
                  required
                  value={form.momoAccountName}
                  onChange={(e) => set("momoAccountName", e.target.value)}
                  placeholder="Name on your MoMo wallet"
                  className={inputBase}
                />

                <div className="flex gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={back}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 h-10 rounded-md border border-line-strong bg-white text-[13px] font-medium text-ink-700 transition hover:bg-surface-sunken"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> Back
                  </button>
                  <button
                    type="submit"
                    className="inline-flex flex-[2] items-center justify-center gap-1.5 h-10 rounded-md bg-ink-900 text-[13px] font-semibold text-white transition hover:bg-ink-800"
                  >
                    Continue <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </form>
            )}

            {/* STEP 4 — PITCH */}
            {step === 4 && (
              <form onSubmit={finish} className="space-y-3">
                <Field
                  label="Why do you want to be an ambassador?"
                  htmlFor="pitch"
                  hint="Tell us how you'd promote Emco to your audience."
                >
                  <textarea
                    id="pitch"
                    rows={5}
                    value={form.pitch}
                    onChange={(e) => set("pitch", e.target.value)}
                    placeholder="Example: I run a TikTok account teaching young Ghanaians how to sell online. My audience is 45k and highly engaged with e-commerce content. I'd introduce Emco as the tool they can start with today."
                    className="w-full rounded-md border border-line-subtle bg-white px-3 py-2 text-[13px] text-ink-900 placeholder:text-ink-400 outline-none transition resize-none focus:border-ink-900 focus:ring-1 focus:ring-ink-900/10"
                    required
                  />
                </Field>

                <label className="flex items-start gap-2 cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={form.marketingOptIn}
                    onChange={(e) => set("marketingOptIn", e.target.checked)}
                    className="mt-0.5 h-3.5 w-3.5 rounded border-line-strong text-ink-900 focus:ring-1 focus:ring-ink-900/10"
                  />
                  <span className="text-[11px] text-ink-600 leading-relaxed">
                    I agree to be contacted about my application and to receive
                    tips, updates, and offers from {BRAND.name}.
                  </span>
                </label>

                <div className="flex gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={back}
                    disabled={submitting}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 h-10 rounded-md border border-line-strong bg-white text-[13px] font-medium text-ink-700 transition hover:bg-surface-sunken disabled:opacity-60"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> Back
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex flex-[2] items-center justify-center gap-1.5 h-10 rounded-md bg-ink-900 text-[13px] font-semibold text-white transition hover:bg-ink-800 disabled:opacity-70"
                  >
                    {submitting ? (
                      <>
                        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                        Submitting…
                      </>
                    ) : (
                      "Submit application"
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* STEP 5 — DONE */}
            {step === 5 && (
              <div className="pt-1">
                <div className="grid h-10 w-10 place-items-center rounded-md bg-brand-50 text-brand-600">
                  <Check className="h-4 w-4" />
                </div>
                <h2 className="mt-3 text-[18px] font-semibold tracking-tight text-ink-900">
                  Application received
                </h2>
                <p className="mt-1 text-[12.5px] text-ink-500 leading-relaxed max-w-sm">
                  We review every application personally. You'll get an email
                  once approved — usually within 48 hours.
                </p>
                <div className="mt-4 h-px w-40 bg-line-subtle overflow-hidden">
                  <div className="h-px w-1/2 bg-ink-900 animate-pulse" />
                </div>
              </div>
            )}

            {/* Footer micro-nav — mt-auto pushes it to the bottom of
                the column, and pt-6 keeps it from crowding the form. */}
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

        {/* ==========================================================
            RIGHT — type-only dark panel (same as Login).
            overflow-hidden here prevents the glow circles from
            causing a scrollbar on the page.
            ========================================================== */}
        <aside className="relative hidden lg:flex flex-col justify-between bg-ink-900 text-white overflow-hidden">
          <div className="absolute inset-0 opacity-15 pointer-events-none">
            <div className="absolute -top-40 -right-32 w-[420px] h-[420px] rounded-full bg-emerald-500 blur-[130px]" />
            <div className="absolute bottom-0 left-0 w-[420px] h-[420px] rounded-full bg-amber-500 blur-[130px]" />
          </div>

          <div className="relative px-12 xl:px-16 pt-12 xl:pt-16">
            <p className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-white/50 mb-5">
              Ambassador program · 50% revenue share
            </p>

            <h2 className="text-[26px] xl:text-[30px] font-display font-semibold tracking-tight leading-[1.1] max-w-sm">
              Your audience,{" "}
              <span className="italic text-amber-300">your income.</span>
            </h2>

            <p className="mt-3 text-[13px] text-white/65 max-w-sm leading-relaxed">
              Ambassadors earn 50% of every plan their referrals buy — for
              life. Paid to your MoMo on the next working day (T+1).
            </p>

            <ul className="mt-8 space-y-2.5 max-w-sm">
              {[
                "Admin-approved, unique AMB codes",
                "50% of every plan, for life",
                "MoMo payouts on the next working day (T+1)",
                "90-day attribution window",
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
                “The referral code is what sold me. My followers just type it
                at signup, and I see every plan they buy on my dashboard.”
              </blockquote>
              <figcaption className="mt-2.5 text-[11px] text-white/45">
                Ama Serwaa · Lifestyle creator, Accra
              </figcaption>
            </figure>

            <Link
              to="/ambassador"
              className="mt-6 inline-flex items-center gap-1.5 text-[12px] font-medium text-white/70 hover:text-white transition"
            >
              See how the program works
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
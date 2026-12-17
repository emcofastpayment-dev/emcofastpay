// src/pages/auth/RegisterSeller.jsx
import { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Eye,
  EyeOff,
  ArrowLeft,
  ArrowRight,
  Check,
  AlertCircle,
  MessageCircle,
  Music2,
  Store,
  ShoppingBag,
  Globe,
  Sparkles,
  ArrowUpRight,
} from "lucide-react";
import { registerSeller } from "../../lib/store";
import { MOMO_NETWORKS, BRAND } from "../../lib/brand";

/* ----------------------------- constants ----------------------------- */

const InstagramIcon = ({ className }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
);

const STEPS = ["Account", "Business", "Goals", "Done"];

const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "tw", label: "Twi" },
  { value: "ga", label: "Ga" },
  { value: "ee", label: "Ewe" },
  { value: "ha", label: "Hausa" },
];

const CATEGORIES = [
  "Fashion & clothing",
  "Shoes & bags",
  "Phones & electronics",
  "Beauty & skincare",
  "Food & groceries",
  "Home & kitchen",
  "Baby & kids",
  "Jewelry & accessories",
  "Books & stationery",
  "Health & wellness",
  "Sports & fitness",
  "Other",
];

const SELLING_EXPERIENCE = [
  { value: "new", label: "Just starting out" },
  { value: "lt1", label: "Less than 1 year" },
  { value: "1to3", label: "1 – 3 years" },
  { value: "3to5", label: "3 – 5 years" },
  { value: "5plus", label: "5+ years" },
];

const MONTHLY_SALES = [
  { value: "0", label: "No sales yet" },
  { value: "1to10", label: "1 – 10 orders" },
  { value: "11to50", label: "11 – 50 orders" },
  { value: "51to200", label: "51 – 200 orders" },
  { value: "200plus", label: "200+ orders" },
];

const CURRENT_CHANNELS = [
  { value: "whatsapp", label: "WhatsApp", icon: MessageCircle },
  { value: "instagram", label: "Instagram", icon: InstagramIcon },
  { value: "tiktok", label: "TikTok", icon: Music2 },
  { value: "facebook", label: "Facebook", icon: Globe },
  { value: "physical", label: "Physical shop", icon: Store },
  { value: "market", label: "Market stall", icon: ShoppingBag },
  { value: "other", label: "Other", icon: Sparkles },
];

const GHANA_REGIONS = [
  "Greater Accra",
  "Ashanti",
  "Western",
  "Central",
  "Eastern",
  "Volta",
  "Northern",
  "Upper East",
  "Upper West",
  "Bono",
  "Ahafo",
  "Bono East",
  "Oti",
  "Savannah",
  "North East",
  "Western North",
];

const CHALLENGES = [
  "Getting more customers",
  "Managing orders & DMs",
  "Delivering to buyers",
  "Pricing my products",
  "Taking good product photos",
  "Getting paid reliably",
  "Building trust with buyers",
  "Keeping track of stock",
];

const FIRST_GOALS = [
  "Set up my storefront",
  "Add my first products",
  "Share my store link",
  "Get my first online order",
  "Learn how to price",
  "Understand payouts",
];

const REFERRAL_SOURCES = [
  "A friend or family member",
  "WhatsApp group",
  "Instagram or TikTok",
  "Facebook",
  "Google search",
  "A seller I follow",
  "Radio or TV",
  "Other",
];

/* ----------------------------- helpers ----------------------------- */

const inputBase =
  "w-full h-10 rounded-md border border-line-subtle bg-white px-3 text-[13px] text-ink-900 placeholder:text-ink-400 outline-none transition focus:border-ink-900 focus:ring-1 focus:ring-ink-900/10";

const REFERRAL_CODE_PATTERN = /^SIKA[A-Z0-9]{4,12}$/;

function looksLikeReferralCode(code) {
  return REFERRAL_CODE_PATTERN.test(String(code || "").trim().toUpperCase());
}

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
        <p className="mt-1 text-[11px] text-ink-500 leading-relaxed">{hint}</p>
      )}
    </div>
  );
}

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 h-7 text-[11.5px] font-medium transition ${
        active
          ? "border-ink-900 bg-ink-900 text-white"
          : "border-line-strong bg-white text-ink-700 hover:border-ink-400"
      }`}
    >
      {children}
    </button>
  );
}

/* ----------------------------- component ----------------------------- */

export default function RegisterSeller() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [step, setStep] = useState(1);
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Pull `?ref=` from the URL — this is the referral code from a shared link.
  const urlRefCode = (searchParams.get("ref") || "").trim().toUpperCase();

  const [form, setForm] = useState({
    // account
    fullName: "",
    email: "",
    phone: "",
    password: "",
    language: "en",
    // business
    businessName: "",
    category: "Fashion & clothing",
    experience: "new",
    monthlySales: "0",
    channels: [],
    region: "Greater Accra",
    city: "",
    description: "",
    momoNetwork: "MTN",
    momoNumber: "",
    momoAccountName: "",
    // goals
    challenges: [],
    firstGoals: [],
    /*
      referralSource = the "How did you hear about us?" marketing
                       dropdown value. This is NOT a code and must
                       never be treated as one by the backend.

      referralCode   = the code this user is signing up WITH. It's
                       the referrer's code, not the new user's own
                       code (the new user's own code is generated
                       server-side from their _id).
    */
    referralSource: "",
    referralCode: urlRefCode,
    marketingOptIn: true,
  });

  // If the URL changes after mount (e.g. user pastes a new link), sync it.
  useEffect(() => {
    if (urlRefCode && urlRefCode !== form.referralCode) {
      setForm((f) => ({ ...f, referralCode: urlRefCode }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlRefCode]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const toggle = (k, v) =>
    setForm((f) => ({
      ...f,
      [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v],
    }));

  /* ----------------------------- validation ----------------------------- */

  function validateStep1() {
    if (!form.fullName.trim()) return "Please enter your full name.";
    if (!form.email.includes("@") || !form.email.includes("."))
      return "Please enter a valid email address.";
    const phone = form.phone.replace(/\D/g, "");
    if (phone.length < 9)
      return "Please enter a valid Ghana phone number (e.g. 0244123456).";
    if (form.password.length < 8)
      return "Password must be at least 8 characters.";
    return "";
  }

  function validateStep2() {
    if (!form.businessName.trim()) return "Please enter your store name.";
    if (!form.category) return "Please choose what you sell.";
    if (!form.region) return "Please choose your region.";
    if (!form.city.trim()) return "Please enter your city or town.";
    const cleanMomo = form.momoNumber.replace(/\D/g, "");
    if (cleanMomo.length < 9)
      return "Please enter a valid Ghana MoMo number.";
    if (!form.momoAccountName.trim())
      return "Please enter the name registered on your MoMo.";
    return "";
  }

  function validateStep3() {
    if (form.challenges.length === 0)
      return "Please pick at least one challenge so we can help you.";
    if (form.firstGoals.length === 0)
      return "Please pick at least one first goal.";
    if (form.referralCode.trim() && !looksLikeReferralCode(form.referralCode)) {
      return "That referral code doesn't look right. Codes start with SIKA and are 8–16 characters. Clear the field if you don't have one.";
    }
    return "";
  }

  /* ----------------------------- navigation ----------------------------- */

  function next(e) {
    e?.preventDefault();
    setError("");
    const msg =
      step === 1
        ? validateStep1()
        : step === 2
        ? validateStep2()
        : validateStep3();
    if (msg) return setError(msg);
    setStep((s) => Math.min(s + 1, 4));
  }

  function back() {
    setError("");
    setStep((s) => Math.max(s - 1, 1));
  }

  async function finish(e) {
    e?.preventDefault();
    setError("");
    const msg = validateStep3();
    if (msg) return setError(msg);

    setSubmitting(true);
    try {
      /*
        IMPORTANT:
          - `referralCode` is the code the user is signing up WITH.
            It maps to Referral.code + User.referralSource on the
            backend. The backend generates the user's OWN code from
            their _id — we never send that.
          - `referralSource` is the marketing dropdown ("A friend
            or family member", etc.). It is sent as-is for analytics
            and MUST NOT be interpreted as a code.
      */
      const incomingReferralCode = String(
        form.referralCode || urlRefCode || ""
      )
        .trim()
        .toUpperCase();

      await registerSeller({
        ...form,
        phone: form.phone.replace(/\D/g, ""),
        momoNumber: form.momoNumber.replace(/\D/g, ""),

        // Incoming referrer code — sanitized, uppercase, or omitted.
        referralCode: incomingReferralCode || undefined,

        // Marketing attribution dropdown — never a code.
        referralSource: form.referralSource || undefined,

        onboardingCompletedAt: Date.now(),
      });
      setStep(4);
      setTimeout(() => navigate("/seller/onboarding"), 1600);
    } catch (err) {
      setError(err.message || "Could not create account. Please try again.");
      setSubmitting(false);
    }
  }

  /* ----------------------------- render ----------------------------- */

  const referralLocked = Boolean(urlRefCode);

  return (
    <div className="min-h-[100dvh] w-full bg-white text-ink-900">
      <div className="grid min-h-[100dvh] w-full lg:grid-cols-[1fr_0.85fr] overflow-hidden">
        {/* ==========================================================
            LEFT — form
            ========================================================== */}
        <div className="flex flex-col px-5 py-6 sm:px-8 sm:py-8 md:px-12 lg:px-16 xl:px-24 overflow-y-auto">
          <div className="w-full max-w-sm mx-auto lg:mx-0 flex flex-col flex-1">
            {/* Brand */}
            <Link
              to="/"
              className="inline-flex items-center gap-2 mb-5 self-start"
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
            <div className="mb-4">
              <p className="text-[10.5px] font-medium uppercase tracking-wider text-brand-600 mb-1.5">
                Seller signup
              </p>
              <h1 className="text-[20px] sm:text-[22px] font-semibold tracking-tight text-ink-900 leading-tight">
                Create your <span className="italic">seller account</span>
              </h1>
              <p className="mt-1 text-[12.5px] text-ink-500 leading-relaxed">
                Already have one?{" "}
                <Link
                  to="/login"
                  className="font-medium text-ink-900 hover:underline"
                >
                  Log in
                </Link>
                .
              </p>
            </div>

            {/* Referral line — plain text, no box */}
            {urlRefCode && (
              <p className="mb-4 text-[11.5px] text-ink-600 leading-relaxed">
                You were invited with code{" "}
                <span className="font-mono font-semibold text-ink-900">
                  {urlRefCode}
                </span>
                . Your referrer earns a share of platform fees — at no extra
                cost to you.
              </p>
            )}

            {/* Progress — thin 1px bar with labels */}
            <div className="mb-4">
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

            {/* ============ STEP 1 — ACCOUNT ============ */}
            {step === 1 && (
              <form onSubmit={next} className="space-y-3" noValidate>
                <Field label="Full name" htmlFor="fullName">
                  <input
                    id="fullName"
                    name="fullName"
                    type="text"
                    required
                    autoComplete="name"
                    value={form.fullName}
                    onChange={(e) => set("fullName", e.target.value)}
                    placeholder="e.g. Ama Mensah"
                    className={inputBase}
                  />
                </Field>

                <Field label="Email" htmlFor="email">
                  <input
                    id="email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={form.email}
                    onChange={(e) => set("email", e.target.value)}
                    placeholder="you@example.com"
                    className={inputBase}
                  />
                </Field>

                <Field
                  label="Phone number"
                  htmlFor="phone"
                  hint="For order alerts and MoMo payouts."
                >
                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    inputMode="numeric"
                    required
                    autoComplete="tel"
                    value={form.phone}
                    onChange={(e) => set("phone", e.target.value)}
                    placeholder="0244123456"
                    className={inputBase}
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
                      name="password"
                      type={showPw ? "text" : "password"}
                      required
                      autoComplete="new-password"
                      value={form.password}
                      onChange={(e) => set("password", e.target.value)}
                      placeholder="Min. 8 characters"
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
                </Field>

                <Field
                  label="Preferred language"
                  htmlFor="language"
                  hint="We'll send tips and support in this language when possible."
                >
                  <select
                    id="language"
                    value={form.language}
                    onChange={(e) => set("language", e.target.value)}
                    className={inputBase}
                  >
                    {LANGUAGES.map((l) => (
                      <option key={l.value} value={l.value}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </Field>

                <button
                  type="submit"
                  className="w-full h-10 rounded-md bg-ink-900 text-[13px] font-semibold text-white transition hover:bg-ink-800"
                >
                  Continue
                </button>
              </form>
            )}

            {/* ============ STEP 2 — BUSINESS ============ */}
            {step === 2 && (
              <form onSubmit={next} className="space-y-3" noValidate>
                <Field label="Store name" htmlFor="businessName">
                  <input
                    id="businessName"
                    type="text"
                    required
                    value={form.businessName}
                    onChange={(e) => set("businessName", e.target.value)}
                    placeholder="e.g. Ama's Kitchen"
                    className={inputBase}
                  />
                </Field>

                <Field label="What do you sell?" htmlFor="category">
                  <select
                    id="category"
                    value={form.category}
                    onChange={(e) => set("category", e.target.value)}
                    className={inputBase}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </Field>

                <div className="grid grid-cols-2 gap-3">
                  <Field label="Selling experience" htmlFor="experience">
                    <select
                      id="experience"
                      value={form.experience}
                      onChange={(e) => set("experience", e.target.value)}
                      className={inputBase}
                    >
                      {SELLING_EXPERIENCE.map((x) => (
                        <option key={x.value} value={x.value}>
                          {x.label}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Monthly orders" htmlFor="monthlySales">
                    <select
                      id="monthlySales"
                      value={form.monthlySales}
                      onChange={(e) => set("monthlySales", e.target.value)}
                      className={inputBase}
                    >
                      {MONTHLY_SALES.map((x) => (
                        <option key={x.value} value={x.value}>
                          {x.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>

                <div>
                  <p className="block text-[12px] font-medium text-ink-700 mb-1.5">
                    Where do you sell today?{" "}
                    <span className="text-ink-400 font-normal">
                      (select all)
                    </span>
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {CURRENT_CHANNELS.map((c) => {
                      const Icon = c.icon;
                      return (
                        <Chip
                          key={c.value}
                          active={form.channels.includes(c.value)}
                          onClick={() => toggle("channels", c.value)}
                        >
                          <Icon className="h-3 w-3" />
                          {c.label}
                        </Chip>
                      );
                    })}
                  </div>
                </div>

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
                      required
                      value={form.city}
                      onChange={(e) => set("city", e.target.value)}
                      placeholder="e.g. Kumasi"
                      className={inputBase}
                    />
                  </Field>
                </div>

                <Field
                  label="Tell us about your store"
                  htmlFor="description"
                  hint="A short line buyers will see. Optional but recommended."
                >
                  <textarea
                    id="description"
                    rows={2}
                    value={form.description}
                    onChange={(e) => set("description", e.target.value)}
                    placeholder="e.g. Handmade kente bags and accessories, delivered across Ghana."
                    className="w-full rounded-md border border-line-subtle bg-white px-3 py-2 text-[13px] text-ink-900 placeholder:text-ink-400 outline-none transition resize-none focus:border-ink-900 focus:ring-1 focus:ring-ink-900/10"
                  />
                </Field>

                {/* MoMo payout — flat group, no bordered sub-card */}
                <div>
                  <p className="block text-[12px] font-medium text-ink-700 mb-1.5">
                    MoMo payouts
                  </p>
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
                    className={`${inputBase} mt-2`}
                  />
                </div>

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

            {/* ============ STEP 3 — GOALS ============ */}
            {step === 3 && (
              <form onSubmit={finish} className="space-y-3" noValidate>
                <div>
                  <p className="block text-[12px] font-medium text-ink-700 mb-1.5">
                    What are your biggest challenges?{" "}
                    <span className="text-ink-400 font-normal">
                      (select all)
                    </span>
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {CHALLENGES.map((c) => (
                      <Chip
                        key={c}
                        active={form.challenges.includes(c)}
                        onClick={() => toggle("challenges", c)}
                      >
                        {c}
                      </Chip>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="block text-[12px] font-medium text-ink-700 mb-1.5">
                    What do you want to achieve first?{" "}
                    <span className="text-ink-400 font-normal">
                      (select all)
                    </span>
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {FIRST_GOALS.map((g) => (
                      <Chip
                        key={g}
                        active={form.firstGoals.includes(g)}
                        onClick={() => toggle("firstGoals", g)}
                      >
                        {g}
                      </Chip>
                    ))}
                  </div>
                </div>

                {/*
                  Marketing attribution dropdown. The value here is a
                  description ("A friend or family member"), NOT a code.
                  It is sent to the backend as `referralSource` only.
                */}
                <Field
                  label="How did you hear about us?"
                  htmlFor="referralSource"
                >
                  <select
                    id="referralSource"
                    value={form.referralSource}
                    onChange={(e) => set("referralSource", e.target.value)}
                    className={inputBase}
                  >
                    <option value="">Select one (optional)</option>
                    {REFERRAL_SOURCES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </Field>

                {/*
                  Referral code field. When a `?ref=` code is in the URL,
                  the field is LOCKED so the referred seller can't
                  accidentally overwrite the code they arrived with.
                  They can still click "Use a different code" to clear
                  it and type their own.
                */}
                <Field
                  label="Referral code"
                  htmlFor="referralCode"
                  hint={
                    referralLocked
                      ? `Code ${urlRefCode} was applied from your invite link. This is the code you'll be credited to.`
                      : "Have a friend's code? Enter it so they earn a share of platform fees."
                  }
                >
                  <input
                    id="referralCode"
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    value={form.referralCode}
                    onChange={(e) =>
                      set("referralCode", e.target.value.toUpperCase())
                    }
                    readOnly={referralLocked}
                    placeholder="SIKAXXXXXXXX"
                    className={`${inputBase} font-mono placeholder:font-sans ${
                      referralLocked
                        ? "bg-surface-sunken text-ink-600 cursor-not-allowed"
                        : ""
                    }`}
                  />
                  {referralLocked && (
                    <button
                      type="button"
                      onClick={() => set("referralCode", "")}
                      className="mt-1 text-[11px] font-medium text-brand-600 hover:underline"
                    >
                      Use a different code
                    </button>
                  )}
                </Field>

                <label className="flex items-start gap-2 cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={form.marketingOptIn}
                    onChange={(e) => set("marketingOptIn", e.target.checked)}
                    className="mt-0.5 h-3.5 w-3.5 rounded border-line-strong text-ink-900 focus:ring-1 focus:ring-ink-900/10"
                  />
                  <span className="text-[11px] text-ink-600 leading-relaxed">
                    Send me tips, product updates, and occasional offers to
                    help me grow my store.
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
                        Creating account…
                      </>
                    ) : (
                      "Create account"
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* ============ STEP 4 — DONE ============ */}
            {step === 4 && (
              <div className="pt-1">
                <div className="grid h-10 w-10 place-items-center rounded-md bg-brand-50 text-brand-600">
                  <Check className="h-4 w-4" />
                </div>
                <h2 className="mt-3 text-[18px] font-semibold tracking-tight text-ink-900">
                  Welcome to {BRAND.name}
                </h2>
                <p className="mt-1 text-[12.5px] text-ink-500 leading-relaxed max-w-sm">
                  Your seller account is ready. Taking you to your onboarding
                  checklist…
                </p>
                <div className="mt-4 h-px w-40 bg-line-subtle overflow-hidden">
                  <div className="h-px w-1/2 bg-ink-900 animate-pulse" />
                </div>
              </div>
            )}

            {/* Footer micro-nav */}
            <div className="mt-auto pt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-ink-400">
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
            RIGHT — type-only dark panel
            ========================================================== */}
        <aside className="relative hidden lg:flex flex-col justify-between bg-ink-900 text-white overflow-hidden">
          <div className="absolute inset-0 opacity-15 pointer-events-none">
            <div className="absolute -top-40 -right-32 w-[420px] h-[420px] rounded-full bg-emerald-500 blur-[130px]" />
            <div className="absolute bottom-0 left-0 w-[420px] h-[420px] rounded-full bg-amber-500 blur-[130px]" />
          </div>

          <div className="relative px-12 xl:px-16 pt-12 xl:pt-16">
            <p className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-white/50 mb-5">
              Seller signup · free to start
            </p>

            <h2 className="text-[26px] xl:text-[30px] font-display font-semibold tracking-tight leading-[1.1] max-w-sm">
              Sell across Ghana.{" "}
              <span className="italic text-amber-300">
                Get paid to your MoMo.
              </span>
            </h2>

            <p className="mt-3 text-[13px] text-white/65 max-w-sm leading-relaxed">
              Build a storefront in minutes, share one link, and let buyers pay
              you securely. Payouts land directly in your MoMo wallet.
            </p>

            <ul className="mt-8 space-y-2.5 max-w-sm">
              {[
                "Your own store link",
                "Secure Paystack payments",
                "MoMo payouts within 24 hours",
                "Sales insights and analytics",
                "Marketing tools built-in",
                "Real support from real people",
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
            <div className="max-w-sm">
              <p className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-white/50 mb-2">
                Refer sellers, earn too
              </p>
              <p className="text-[12.5px] leading-relaxed text-white/75">
                Share your code. Earn 1% of order fees and 30% of plan fees
                from every seller you bring, for 90 days.
              </p>
            </div>

            <Link
              to="/login"
              className="mt-6 inline-flex items-center gap-1.5 text-[12px] font-medium text-white/70 hover:text-white transition"
            >
              Already have an account? Log in
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
import { useEffect, useMemo, useState } from "react";
import {
  User,
  Mail,
  Lock,
  Shield,
  Smartphone,
  Building2,
  Save,
  AlertTriangle,
  LogOut,
  Check,
  Eye,
  EyeOff,
  MapPin,
  Store,
  MessageCircle,
  Heart,
  Target,
  HelpCircle,
  Gift,
  Trash2,
  Languages,
  Sparkles,
  LifeBuoy,
  BadgeCheck,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Toast from "../../components/ui/Toast";
import Modal from "../../components/ui/Modal";
import {
  currentUser,
  updateUser,
  updateSellerProfile,
  changePassword,
  deleteAccount,
  logout,
} from "../../lib/store";
import { normalizeGhPhone } from "../../lib/format";
import { BRAND } from "../../lib/brand";

/* ---------- constants ---------- */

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

const MOMO_NETWORKS = ["MTN", "Telecel", "AirtelTigo"];

/* ================================================================
   COMPONENT
   ================================================================ */

export default function AccountSettings() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [toast, setToast] = useState({ msg: "", type: "success" });

  /* ---- Profile ---- */
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [language, setLanguage] = useState("en");
  const [businessName, setBusinessName] = useState("");
  const [category, setCategory] = useState("");
  const [region, setRegion] = useState("");
  const [city, setCity] = useState("");
  const [description, setDescription] = useState("");

  /* ---- Payout ---- */
  const [momoNetwork, setMomoNetwork] = useState("MTN");
  const [momoNumber, setMomoNumber] = useState("");
  const [momoAccountName, setMomoAccountName] = useState("");

  /* ---- Goals / support ---- */
  const [challenges, setChallenges] = useState([]);
  const [firstGoals, setFirstGoals] = useState([]);
  const [marketingOptIn, setMarketingOptIn] = useState(true);

  /* ---- Security ---- */
  const [showPw, setShowPw] = useState(false);
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");

  /* ---- Danger ---- */
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");

  /* ---- Boot: load user ---- */
  useEffect(() => {
    let alive = true;
    (async () => {
      const u = await currentUser();
      if (!alive) return;
      if (!u) {
        navigate("/login", { replace: true });
        return;
      }
      setUser(u);
      setFullName(u.fullName || "");
      setPhone(u.phone || "");
      setLanguage(u.language || "en");
      setBusinessName(u.businessName || "");
      setCategory(u.category || "");
      setRegion(u.region || "");
      setCity(u.city || "");
      setDescription(u.description || "");
      setMomoNetwork(u.momoNetwork || "MTN");
      setMomoNumber(u.momoNumber || "");
      setMomoAccountName(u.momoAccountName || "");
      setChallenges(Array.isArray(u.challenges) ? u.challenges : []);
      setFirstGoals(Array.isArray(u.firstGoals) ? u.firstGoals : []);
      setMarketingOptIn(u.marketingOptIn !== false);
      setBooting(false);
    })();
    return () => {
      alive = false;
    };
  }, [navigate]);

  /* ---- Completion ---- */
  const completion = useMemo(() => {
    if (!user) return { done: 0, total: 0, pct: 0 };
    const checks = [
      { ok: !!user.fullName?.trim() },
      { ok: !!user.phone },
      { ok: !!user.businessName?.trim() },
      { ok: !!user.category },
      { ok: !!user.region },
      { ok: !!user.city },
      { ok: !!user.description },
      { ok: !!user.momoNumber },
      { ok: !!user.momoAccountName },
      { ok: Array.isArray(user.challenges) && user.challenges.length > 0 },
      { ok: Array.isArray(user.firstGoals) && user.firstGoals.length > 0 },
    ];
    const done = checks.filter((c) => c.ok).length;
    return {
      done,
      total: checks.length,
      pct: Math.round((done / checks.length) * 100),
    };
  }, [user]);

  if (booting) {
    return (
      <div className="max-w-3xl py-16 text-center">
        <p className="text-sm text-ink-500">Loading settings…</p>
      </div>
    );
  }
  if (!user) return null;

  /* ---- Helpers ---- */
  function showToast(msg, type = "success") {
    setToast({ msg, type });
  }

  function toggleInList(list, value, setter) {
    setter(
      list.includes(value) ? list.filter((x) => x !== value) : [...list, value]
    );
  }

  /* ---- Save handlers (async) ---- */

  async function saveProfile() {
    if (!fullName.trim()) return showToast("Full name is required.", "error");
    const normalizedPhone = phone ? normalizeGhPhone(phone) : "";
    if (phone && !normalizedPhone)
      return showToast("Enter a valid Ghana phone number.", "error");

    const patch = {
      fullName: fullName.trim(),
      phone: normalizedPhone,
      language,
      businessName: businessName.trim(),
      category,
      region,
      city: city.trim(),
      description: description.trim().slice(0, 280),
    };

    try {
      const updated = await updateSellerProfile(user.email, patch);
      if (updated) setUser(updated);
      setPhone(normalizedPhone);
      showToast("Profile updated.");
    } catch (err) {
      showToast(err.message || "Could not update profile.", "error");
    }
  }

  async function savePayout() {
    const normalized = normalizeGhPhone(momoNumber);
    if (!normalized) return showToast("Invalid Ghana MoMo number.", "error");
    if (!momoAccountName.trim())
      return showToast("MoMo account name is required.", "error");

    const patch = {
      momoNetwork,
      momoNumber: normalized,
      momoAccountName: momoAccountName.trim(),
    };
    try {
      const updated = await updateSellerProfile(user.email, patch);
      if (updated) setUser(updated);
      setMomoNumber(normalized);
      showToast("Payout details updated.");
    } catch (err) {
      showToast(err.message || "Could not update payout details.", "error");
    }
  }

  async function savePreferences() {
    const patch = { challenges, firstGoals, marketingOptIn };
    try {
      const updated = await updateSellerProfile(user.email, patch);
      if (updated) setUser(updated);
      showToast("Preferences saved.");
    } catch (err) {
      showToast(err.message || "Could not save preferences.", "error");
    }
  }

  async function savePassword() {
    if (newPw.length < 8)
      return showToast("New password must be at least 8 characters.", "error");
    if (newPw !== confirmPw)
      return showToast("Passwords do not match.", "error");
    try {
      await changePassword(user.email, currentPw, newPw);
      setCurrentPw("");
      setNewPw("");
      setConfirmPw("");
      showToast("Password changed.");
    } catch (e) {
      showToast(e.message || "Could not change password.", "error");
    }
  }

  function doLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  async function doDeleteAccount() {
    if (deleteConfirm !== "DELETE") {
      return showToast("Type DELETE to confirm.", "error");
    }
    try {
      await deleteAccount();
      navigate("/", { replace: true });
    } catch (err) {
      showToast(err.message || "Could not delete account.", "error");
    }
  }

  /* ---- Render ---- */
  return (
    <div className="max-w-3xl space-y-6">
      <Toast
        message={toast.msg}
        type={toast.type}
        onClose={() => setToast({ msg: "" })}
      />

      {/* HEADER + COMPLETION */}
      <div>
        <h1 className="text-2xl font-display font-semibold text-ink-900">
          Account settings
        </h1>
        <p className="text-sm text-ink-500 mt-0.5">
          Everything you told us during signup — editable anytime.
        </p>
      </div>

      <Card className="p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-ink-900 text-white grid place-items-center font-display font-semibold text-lg">
              {(user.fullName || "U").charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="font-display font-semibold text-ink-900">
                {user.fullName}
              </p>
              <p className="text-xs text-ink-500">{user.email}</p>
              <div className="flex items-center gap-1.5 mt-1">
                {user.plan === "free" ? (
                  <span className="text-[10px] font-medium bg-surface-sunken text-ink-700 px-2 h-5 rounded-full inline-flex items-center">
                    Free · 5% commission
                  </span>
                ) : user.plan === "pending" ? (
                  <span className="text-[10px] font-medium bg-amber-50 text-amber-800 border border-amber-200 px-2 h-5 rounded-full inline-flex items-center">
                    Plan pending
                  </span>
                ) : (
                  <span className="text-[10px] font-medium bg-brand-50 text-brand-700 border border-brand-200 px-2 h-5 rounded-full inline-flex items-center gap-1">
                    <BadgeCheck className="w-3 h-3" />
                    {user.plan} plan
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="text-right flex-shrink-0">
            <p className="text-[10px] uppercase tracking-wider text-ink-400">
              Profile
            </p>
            <p className="font-display font-semibold text-lg text-ink-900">
              {completion.pct}%
            </p>
          </div>
        </div>
        <div className="mt-4">
          <div className="w-full h-1.5 bg-surface-sunken rounded-full overflow-hidden">
            <div
              className="h-full bg-brand-500 transition-all"
              style={{ width: `${completion.pct}%` }}
            />
          </div>
          <p className="text-[11px] text-ink-500 mt-1.5">
            {completion.done} of {completion.total} sections complete. A fuller
            profile helps buyers trust your store faster.
          </p>
        </div>
      </Card>

      {/* PROFILE */}
      <Card className="p-5">
        <SectionHeader
          icon={User}
          title="Profile"
          subtitle="How buyers and admins see you."
        />
        <div className="grid sm:grid-cols-2 gap-3 mt-4">
          <Field label="Full name">
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="Business / store name">
            <input
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="Phone number" hint="For order alerts and MoMo payouts.">
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0244123456"
              className={inputCls}
            />
          </Field>
          <Field
            label="Preferred language"
            hint="We'll send tips in this language when possible."
          >
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className={inputCls}
            >
              {LANGUAGES.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Email" hint="Contact support to change your email.">
            <input
              value={user.email}
              disabled
              className={`${inputCls} bg-surface-sunken text-ink-500`}
            />
          </Field>
        </div>
        <div className="flex justify-end mt-4">
          <Button size="sm" onClick={saveProfile}>
            <Save className="w-3.5 h-3.5" />
            Save profile
          </Button>
        </div>
      </Card>

      {/* BUSINESS DETAILS */}
      <Card className="p-5">
        <SectionHeader
          icon={Store}
          title="Business details"
          subtitle="What buyers see when they visit your store."
        />
        <div className="grid sm:grid-cols-2 gap-3 mt-4">
          <Field label="What do you sell?">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={inputCls}
            >
              <option value="">Choose a category</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Region">
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className={inputCls}
            >
              <option value="">Choose a region</option>
              {GHANA_REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </Field>
          <Field label="City / town">
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Kumasi"
              className={inputCls}
            />
          </Field>
        </div>
        <div className="mt-3">
          <Field
            label="Store description"
            hint="A short line buyers will see. Max 280 characters."
          >
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value.slice(0, 280))}
              placeholder="e.g. Handmade kente bags and accessories, delivered across Ghana."
              className="w-full rounded-lg border border-line-subtle bg-white px-3 py-2 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-brand-500/30 resize-none"
            />
            <p className="text-[11px] text-ink-400 mt-1 text-right">
              {description.length}/280
            </p>
          </Field>
        </div>
        <div className="flex justify-end mt-2">
          <Button size="sm" onClick={saveProfile}>
            <Save className="w-3.5 h-3.5" />
            Save business details
          </Button>
        </div>
      </Card>

      {/* PAYOUT */}
      <Card className="p-5">
        <SectionHeader
          icon={Smartphone}
          title="Payout details"
          subtitle="Where your sales settle. We never hold your money."
        />
        <div className="grid sm:grid-cols-2 gap-3 mt-4">
          <Field label="MoMo network">
            <select
              value={momoNetwork}
              onChange={(e) => setMomoNetwork(e.target.value)}
              className={inputCls}
            >
              {MOMO_NETWORKS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </Field>
          <Field label="MoMo number" hint="Every sale settles here.">
            <input
              value={momoNumber}
              onChange={(e) => setMomoNumber(e.target.value)}
              placeholder="0244123456"
              className={inputCls}
            />
          </Field>
          <Field
            label="MoMo account name"
            hint="The name registered on this MoMo number."
          >
            <input
              value={momoAccountName}
              onChange={(e) => setMomoAccountName(e.target.value)}
              className={inputCls}
            />
          </Field>
        </div>
        <div className="flex justify-end mt-4">
          <Button size="sm" onClick={savePayout}>
            <Save className="w-3.5 h-3.5" />
            Save payout details
          </Button>
        </div>
      </Card>

      {/* GOALS */}
      <Card className="p-5">
        <SectionHeader
          icon={Target}
          title="Goals & support"
          subtitle="These shape the tips and help you get from us."
        />

        <div className="mt-4 space-y-5">
          <div>
            <p className="text-xs font-medium text-ink-700 mb-2">
              What's your biggest challenge right now?{" "}
              <span className="text-ink-400 font-normal">(select all)</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {CHALLENGES.map((c) => (
                <Toggle
                  key={c}
                  active={challenges.includes(c)}
                  onClick={() => toggleInList(challenges, c, setChallenges)}
                  icon={HelpCircle}
                >
                  {c}
                </Toggle>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-ink-700 mb-2">
              What do you want to focus on?{" "}
              <span className="text-ink-400 font-normal">(select all)</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {FIRST_GOALS.map((g) => (
                <Toggle
                  key={g}
                  active={firstGoals.includes(g)}
                  onClick={() => toggleInList(firstGoals, g, setFirstGoals)}
                  icon={Target}
                >
                  {g}
                </Toggle>
              ))}
            </div>
          </div>

          <label className="flex items-start gap-3 rounded-lg border border-line-subtle bg-surface-base p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={marketingOptIn}
              onChange={(e) => setMarketingOptIn(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-brand-600"
            />
            <span className="text-xs text-ink-700 leading-relaxed">
              Send me helpful tips, product ideas, and seller updates via SMS,
              email, or WhatsApp. You can turn this off anytime.
            </span>
          </label>
        </div>

        <div className="flex justify-end mt-4">
          <Button size="sm" onClick={savePreferences}>
            <Save className="w-3.5 h-3.5" />
            Save preferences
          </Button>
        </div>
      </Card>

      {/* SECURITY */}
      <Card className="p-5">
        <SectionHeader
          icon={Shield}
          title="Security"
          subtitle="Change your account password."
        />
        <div className="grid sm:grid-cols-3 gap-3 mt-4">
          <Field label="Current password">
            <input
              type={showPw ? "text" : "password"}
              value={currentPw}
              onChange={(e) => setCurrentPw(e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="New password" hint="Min 8 characters.">
            <input
              type={showPw ? "text" : "password"}
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="Confirm new password">
            <input
              type={showPw ? "text" : "password"}
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              className={inputCls}
            />
          </Field>
        </div>
        <div className="flex items-center justify-between mt-3">
          <button
            onClick={() => setShowPw((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-600 hover:underline"
          >
            {showPw ? (
              <>
                <EyeOff className="w-3.5 h-3.5" />
                Hide passwords
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5" />
                Show passwords
              </>
            )}
          </button>
          <Button size="sm" onClick={savePassword}>
            <Lock className="w-3.5 h-3.5" />
            Update password
          </Button>
        </div>
      </Card>

      {/* SUPPORT */}
      <Card className="p-5">
        <SectionHeader
          icon={LifeBuoy}
          title="Support & referral"
          subtitle="We're here. And so are your friends."
        />
        <div className="grid sm:grid-cols-2 gap-3 mt-4">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(
              `Hi ${BRAND.name} support — my store is ${
                user.businessName || ""
              }`
            )}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-3 p-3 rounded-lg border border-line-subtle hover:border-brand-200 bg-white"
          >
            <div className="w-9 h-9 rounded-lg bg-[#25D366]/10 text-[#128C7E] grid place-items-center flex-shrink-0">
              <MessageCircle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink-900">
                Chat with support
              </p>
              <p className="text-[11px] text-ink-500">
                WhatsApp · Usually replies within an hour
              </p>
            </div>
          </a>

          <a
            href={`mailto:support@${BRAND.domain || "sikashop.com"}`}
            className="flex items-center gap-3 p-3 rounded-lg border border-line-subtle hover:border-brand-200 bg-white"
          >
            <div className="w-9 h-9 rounded-lg bg-brand-50 text-brand-600 grid place-items-center flex-shrink-0">
              <Mail className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink-900">Email support</p>
              <p className="text-[11px] text-ink-500">
                For receipts, disputes, and account help
              </p>
            </div>
          </a>
        </div>

        <div className="mt-4 rounded-lg border border-brand-100 bg-brand-50/60 p-3 flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-white text-brand-600 grid place-items-center flex-shrink-0">
            <Gift className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink-900">Refer a seller</p>
            <p className="text-[11px] text-ink-500 mt-0.5">
              Invite a friend — you both get benefits when they open their
              store.
            </p>
            <button
              onClick={() => {
                const code =
                  user.referralCode ||
                  (user.email || "")
                    .split("@")[0]
                    .replace(/[^a-z0-9]/gi, "")
                    .slice(0, 6)
                    .toUpperCase() ||
                  "SELLER";
                const link = `${window.location.origin}/register?ref=${code}`;
                navigator.clipboard.writeText(link);
                showToast("Invite link copied.");
              }}
              className="mt-2 text-[11px] font-semibold text-brand-700 hover:underline"
            >
              Copy invite link
            </button>
          </div>
        </div>
      </Card>

      {/* DANGER ZONE */}
      <Card className="p-5 border-red-200">
        <SectionHeader
          icon={AlertTriangle}
          title="Danger zone"
          subtitle="Sign out of this device, or permanently close your seller account."
          tone="danger"
        />
        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-surface-base border border-line-subtle">
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink-900">Sign out</p>
              <p className="text-[11px] text-ink-500">
                You'll need to sign in again on this device.
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setLogoutOpen(true)}
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </Button>
          </div>
          <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-red-50 border border-red-200">
            <div className="min-w-0">
              <p className="text-sm font-medium text-red-800">
                Delete account
              </p>
              <p className="text-[11px] text-red-700">
                Permanently remove your account, stores, and data. This cannot
                be undone.
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setDeleteOpen(true)}
              className="!border-red-300 !text-red-700 hover:!bg-red-100"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </Button>
          </div>
        </div>
      </Card>

      {/* LOGOUT MODAL */}
      <Modal
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        title="Sign out?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setLogoutOpen(false)}>
              Cancel
            </Button>
            <Button onClick={doLogout}>Sign out</Button>
          </>
        }
      >
        <p className="text-sm text-ink-700">
          You'll need to sign in again to access your seller console.
        </p>
      </Modal>

      {/* DELETE MODAL */}
      <Modal
        open={deleteOpen}
        onClose={() => {
          setDeleteOpen(false);
          setDeleteConfirm("");
        }}
        title="Delete your account?"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setDeleteOpen(false);
                setDeleteConfirm("");
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={doDeleteAccount}
              className="!bg-red-600 hover:!bg-red-700"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete forever
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-sm text-ink-700">This will permanently remove:</p>
          <ul className="text-xs text-ink-600 space-y-1 list-disc pl-5">
            <li>Your seller account and login</li>
            <li>All your stores and products</li>
            <li>Any pending payouts you haven't received</li>
          </ul>
          <div>
            <label className="block text-xs font-medium text-ink-700 mb-1">
              Type <span className="font-mono text-red-700">DELETE</span> to
              confirm
            </label>
            <input
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
              placeholder="DELETE"
              className={inputCls}
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}

/* ================================================================
   Sub-components — unchanged
   ================================================================ */

const inputCls =
  "w-full h-9 px-3 rounded-lg border border-line-subtle bg-white text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-brand-500/30";

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-ink-700 mb-1">
        {label}
      </span>
      {children}
      {hint && (
        <span className="block text-[11px] text-ink-400 mt-1">{hint}</span>
      )}
    </label>
  );
}

function SectionHeader({ icon: Icon, title, subtitle, tone = "default" }) {
  return (
    <div className="flex items-start gap-3">
      <div
        className={`w-9 h-9 rounded-lg grid place-items-center flex-shrink-0 ${
          tone === "danger"
            ? "bg-red-50 text-red-600"
            : "bg-brand-50 text-brand-600"
        }`}
      >
        <Icon className="w-4 h-4" />
      </div>
      <div>
        <h2 className="font-display font-semibold text-ink-900">{title}</h2>
        <p className="text-xs text-ink-500 mt-0.5">{subtitle}</p>
      </div>
    </div>
  );
}

function Toggle({ active, onClick, icon: Icon, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 h-7 text-[11px] font-medium transition ${
        active
          ? "border-brand-600 bg-brand-50 text-brand-700"
          : "border-line-subtle bg-white text-ink-700 hover:border-line-strong"
      }`}
    >
      {Icon && <Icon className="w-3 h-3" />}
      {children}
    </button>
  );
}
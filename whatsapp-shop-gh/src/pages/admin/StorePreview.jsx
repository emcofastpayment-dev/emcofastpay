// src/pages/admin/StorePreview.jsx
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  Loader2,
  ExternalLink,
  MapPin,
  Phone,
  Tag,
  Shield,
  Truck,
  PackageCheck,
  Zap,
  BadgeCheck,
  Star,
  MessageCircle,
  Info,
  Image as ImageIcon,
  Package,
  Copy,
  Check,
  Share2,
  Camera,
  Layers,
  Palette,
  Ruler,
  ShoppingBag,
  Wrench,
  Stethoscope,
  Home as HomeIcon,
  Baby,
  Gem,
  Dumbbell,
  Shirt,
  GraduationCap,
  BookOpen,
  Sparkles,
  Utensils,
  Smartphone,
  Wifi,
} from "lucide-react";
import { FaWhatsapp, FaXTwitter, FaInstagram, FaTiktok, FaFacebook } from "react-icons/fa6";
import {
  getStoreForAdminPreview,
  adminApproveStore,
  adminRejectStore,
} from "../../lib/store";
import { ghs, normalizeGhPhone } from "../../lib/format";
import { STORE_CATEGORIES } from "../../lib/brand";

/* ================================================================
   CATEGORY PROFILES — mirror of seller/buyer side
   ================================================================ */
const CATEGORY_PROFILES = {
  food: {
    icon: Utensils, noun: "dish", nounPlural: "dishes",
    helperTitle: "Food & Beverage",
    helperBody: "Customers want to know how long prep takes and what to expect.",
    productFields: [
      { key: "prepTime", label: "Prep time" },
      { key: "spiceLevel", label: "Spice level" },
      { key: "portion", label: "Portion size" },
    ],
    requiresStock: false, allowsVariants: false,
  },
  fashion: {
    icon: Shirt, noun: "item", nounPlural: "items",
    helperTitle: "Fashion & Apparel",
    helperBody: "Buyers want to know sizes and colours before they order.",
    productFields: [
      { key: "sizes", label: "Available sizes" },
      { key: "colors", label: "Colours" },
      { key: "fabric", label: "Fabric / material" },
    ],
    requiresStock: true, allowsVariants: true,
  },
  shoes: {
    icon: Layers, noun: "pair", nounPlural: "pairs",
    helperTitle: "Shoes & Bags",
    helperBody: "Shoe buyers need sizes and stock per size.",
    productFields: [
      { key: "sizes", label: "Available sizes" },
      { key: "colors", label: "Colours" },
      { key: "material", label: "Material" },
    ],
    requiresStock: true, allowsVariants: true,
  },
  electronics: {
    icon: Smartphone, noun: "device", nounPlural: "devices",
    helperTitle: "Phones & Electronics",
    helperBody: "Buyers compare condition, model, and warranty.",
    productFields: [
      { key: "brand", label: "Brand" },
      { key: "model", label: "Model" },
      { key: "condition", label: "Condition" },
      { key: "warranty", label: "Warranty" },
    ],
    requiresStock: true, allowsVariants: false,
  },
  digital: {
    icon: Wifi, noun: "bundle", nounPlural: "bundles",
    helperTitle: "Data & Airtime",
    helperBody: "Sell MTN, Telecel, AirtelTigo bundles without a shipping address.",
    productFields: [
      { key: "network", label: "Network" },
      { key: "bundleSize", label: "Bundle size" },
      { key: "validity", label: "Validity" },
      { key: "deliveryMode", label: "Delivery method" },
    ],
    requiresStock: false, allowsVariants: false, digital: true,
  },
  beauty: {
    icon: Sparkles, noun: "product", nounPlural: "products",
    helperTitle: "Beauty & Skincare",
    helperBody: "Customers want to know skin type, ingredients, and shades.",
    productFields: [
      { key: "shades", label: "Shades / tones" },
      { key: "skinType", label: "Best for" },
      { key: "expiry", label: "Expiry date" },
    ],
    requiresStock: true, allowsVariants: true,
  },
  health: {
    icon: Stethoscope, noun: "product", nounPlural: "products",
    helperTitle: "Health & Wellness",
    helperBody: "Health buyers care about trust. Add clear dosages and expiry dates.",
    productFields: [
      { key: "dosage", label: "Dosage / usage" },
      { key: "expiry", label: "Expiry date" },
      { key: "certification", label: "Certification" },
    ],
    requiresStock: true, allowsVariants: false,
  },
  home: {
    icon: HomeIcon, noun: "item", nounPlural: "items",
    helperTitle: "Home & Kitchen",
    helperBody: "Buyers want dimensions and whether an item is fragile.",
    productFields: [
      { key: "dimensions", label: "Dimensions" },
      { key: "material", label: "Material" },
      { key: "fragile", label: "Delivery care" },
    ],
    requiresStock: true, allowsVariants: false,
  },
  baby: {
    icon: Baby, noun: "item", nounPlural: "items",
    helperTitle: "Baby & Kids",
    helperBody: "Parents filter fast by age range.",
    productFields: [
      { key: "ageRange", label: "Suitable age" },
      { key: "safety", label: "Safety note" },
    ],
    requiresStock: true, allowsVariants: true,
  },
  jewelry: {
    icon: Gem, noun: "piece", nounPlural: "pieces",
    helperTitle: "Jewelry & Accessories",
    helperBody: "Jewellery buyers want to know material and finish.",
    productFields: [
      { key: "material", label: "Material" },
      { key: "finish", label: "Finish" },
      { key: "length", label: "Length / size" },
    ],
    requiresStock: true, allowsVariants: false,
  },
  sports: {
    icon: Dumbbell, noun: "item", nounPlural: "items",
    helperTitle: "Sports & Fitness",
    helperBody: "Show sizes, weight, and ideal use.",
    productFields: [
      { key: "sizes", label: "Sizes" },
      { key: "weight", label: "Weight" },
      { key: "useCase", label: "Best for" },
    ],
    requiresStock: true, allowsVariants: true,
  },
  books: {
    icon: BookOpen, noun: "book", nounPlural: "books",
    helperTitle: "Books & Stationery",
    helperBody: "Readers filter by author, edition, and language.",
    productFields: [
      { key: "author", label: "Author" },
      { key: "language", label: "Language" },
      { key: "format", label: "Format" },
    ],
    requiresStock: true, allowsVariants: false,
  },
  services: {
    icon: Wrench, noun: "service", nounPlural: "services",
    helperTitle: "Services",
    helperBody: "Describe what you do, how long it takes, and how it's delivered.",
    productFields: [
      { key: "duration", label: "Duration" },
      { key: "mode", label: "Mode" },
      { key: "whatYouGet", label: "What the buyer gets" },
    ],
    requiresStock: false, allowsVariants: false,
  },
  medical: {
    icon: Stethoscope, noun: "session", nounPlural: "sessions",
    helperTitle: "Doctors & Consultation",
    helperBody: "Patients need clear consultation details.",
    productFields: [
      { key: "specialty", label: "Specialty" },
      { key: "duration", label: "Session duration" },
      { key: "mode", label: "Consultation mode" },
    ],
    requiresStock: false, allowsVariants: false,
  },
  education: {
    icon: GraduationCap, noun: "course", nounPlural: "courses",
    helperTitle: "Education & Training",
    helperBody: "Students want to know level, duration, and delivery.",
    productFields: [
      { key: "level", label: "Level" },
      { key: "duration", label: "Duration" },
      { key: "delivery", label: "Delivery" },
    ],
    requiresStock: false, allowsVariants: false,
  },
  other: {
    icon: ShoppingBag, noun: "item", nounPlural: "items",
    helperTitle: "General",
    helperBody: "You can sell anything here.",
    productFields: [],
    requiresStock: true, allowsVariants: false,
  },
};

function profileFor(category) {
  return CATEGORY_PROFILES[category] || CATEGORY_PROFILES.other;
}

function categoryLabel(value) {
  return STORE_CATEGORIES.find((c) => c.value === value)?.label || "Other";
}

function starAverage(reviews) {
  if (!reviews || reviews.length === 0) return 0;
  const sum = reviews.reduce((s, r) => s + Number(r.rating || 0), 0);
  return Math.round((sum / reviews.length) * 10) / 10;
}

function getPricing(product) {
  const price = Number(product.price) || 0;
  const oldPrice = Number(product.oldPrice || product.compareAtPrice) || 0;
  const hasDiscount = oldPrice > price && price > 0;
  const discountPct = hasDiscount ? Math.round(((oldPrice - price) / oldPrice) * 100) : 0;
  return { price, oldPrice, hasDiscount, discountPct };
}

const DAY_LABELS = {
  mon: "Monday", tue: "Tuesday", wed: "Wednesday",
  thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday",
};

function checkOpenNow(hours) {
  if (!hours) return false;
  const now = new Date();
  const dayKey = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][now.getDay()];
  const h = hours[dayKey];
  if (!h || !h.open || !h.close) return false;
  const [openH, openM] = h.open.split(":").map(Number);
  const [closeH, closeM] = h.close.split(":").map(Number);
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  const minutesOpen = openH * 60 + (openM || 0);
  const minutesClose = closeH * 60 + (closeM || 0);
  return minutesNow >= minutesOpen && minutesNow <= minutesClose;
}

/* ================================================================
   STATUS PILL
   ================================================================ */
function statusPill(status) {
  if (status === "approved") {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
        <CheckCircle2 className="w-3 h-3" /> Approved
      </span>
    );
  }
  if (status === "rejected") {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
        <XCircle className="w-3 h-3" /> Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
      <Clock className="w-3 h-3" /> Pending
    </span>
  );
}

/* ================================================================
   TRUST BADGE
   ================================================================ */
function TrustBadge({ icon: Icon, label, tone = "default" }) {
  const toneCls =
    tone === "success"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : "bg-surface-base text-ink-700 border-line-subtle";
  return (
    <span className={`inline-flex items-center gap-1 px-2 h-6 rounded-full border text-[11px] font-medium ${toneCls}`}>
      <Icon className="w-3 h-3" />
      {label}
    </span>
  );
}

/* ================================================================
   SOCIAL LINKS (same visual as buyer page)
   ================================================================ */
function SocialRow({ socials, whatsapp }) {
  const items = [];
  const wa = socials?.whatsapp || whatsapp;
  if (wa) items.push({ key: "whatsapp", icon: FaWhatsapp, href: `https://wa.me/${normalizeGhPhone(wa)}`, label: "WhatsApp", color: "text-[#25D366]" });
  if (socials?.instagram) items.push({ key: "instagram", icon: FaInstagram, href: socials.instagram, label: "Instagram", color: "text-pink-600" });
  if (socials?.tiktok) items.push({ key: "tiktok", icon: FaTiktok, href: socials.tiktok, label: "TikTok", color: "text-ink-900" });
  if (socials?.facebook) items.push({ key: "facebook", icon: FaFacebook, href: socials.facebook, label: "Facebook", color: "text-blue-600" });
  if (socials?.twitter) items.push({ key: "twitter", icon: FaXTwitter, href: socials.twitter, label: "X", color: "text-ink-900" });
  if (items.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map(({ key, icon: Icon, href, label, color }) => (
        <a
          key={key}
          href={href}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 h-7 px-2 rounded-full border border-line-subtle text-[11px] text-ink-700 hover:bg-surface-sunken"
        >
          <Icon className={`w-3 h-3 ${color}`} />
          {label}
        </a>
      ))}
    </div>
  );
}

/* ================================================================
   PRODUCT CARD — full detail (all fields, gallery thumbs, variants)
   ================================================================ */
function ProductReviewCard({ product, profile }) {
  const images = [product.image, ...(product.gallery || [])].filter(Boolean);
  const [activeImg, setActiveImg] = useState(0);
  const pricing = getPricing(product);
  const stock = product.stock;
  const inStock = stock === undefined || stock === null || Number(stock) > 0;
  const fields = product.fields || {};
  const sizes = product.sizes || [];
  const colors = product.colors
    ? Array.isArray(product.colors)
      ? product.colors
      : String(product.colors).split(",").map((c) => c.trim()).filter(Boolean)
    : [];
  const variants = Array.isArray(product.variants) ? product.variants : [];

  const attributeEntries = profile.productFields
    .filter((f) => f.key !== "sizes" && f.key !== "colors")
    .map((f) => {
      const val = fields[f.key];
      if (val === undefined || val === null || val === "") return null;
      return { label: f.label, value: Array.isArray(val) ? val.join(", ") : String(val) };
    })
    .filter(Boolean);

  return (
    <div className="rounded-xl border border-line-subtle bg-white overflow-hidden">
      <div className="grid grid-cols-1 sm:grid-cols-[180px_minmax(0,1fr)] gap-0">
        {/* Image column */}
        <div className="bg-surface-sunken">
          <div className="aspect-square relative">
            {images[activeImg] ? (
              <img
                src={images[activeImg]}
                alt={product.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full grid place-items-center text-ink-400">
                <ImageIcon className="w-10 h-10" />
              </div>
            )}
            {pricing.hasDiscount && (
              <span className="absolute top-2 left-2 bg-red-500 text-white px-1.5 h-5 rounded-full text-[10px] font-semibold inline-flex items-center">
                −{pricing.discountPct}%
              </span>
            )}
            {!inStock && (
              <span className="absolute top-2 right-2 bg-ink-900 text-white px-1.5 h-5 rounded-full text-[10px] font-semibold inline-flex items-center">
                Out of stock
              </span>
            )}
          </div>
          {images.length > 1 && (
            <div className="grid grid-cols-4 gap-1 p-1.5 bg-white border-t border-line-subtle">
              {images.slice(0, 4).map((src, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActiveImg(i)}
                  className={`aspect-square rounded overflow-hidden border ${
                    i === activeImg ? "border-brand-500" : "border-line-subtle"
                  }`}
                >
                  <img src={src} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info column */}
        <div className="p-3 sm:p-4 space-y-2 min-w-0">
          <div>
            <h3 className="font-medium text-ink-900 text-sm leading-snug">
              {product.name}
            </h3>
            {product.category && (
              <span className="inline-flex items-center gap-1 mt-1 bg-surface-sunken px-2 h-5 rounded-full text-[10px] text-ink-700">
                <Tag className="w-3 h-3" /> {product.category}
              </span>
            )}
          </div>

          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="font-display font-semibold text-ink-900 text-base">
              {ghs(pricing.price)}
            </span>
            {pricing.hasDiscount && (
              <>
                <span className="text-xs text-ink-400 line-through">
                  {ghs(pricing.oldPrice)}
                </span>
                <span className="bg-red-50 text-red-700 border border-red-200 px-1.5 h-5 rounded-full text-[10px] font-semibold inline-flex items-center">
                  Save {ghs(pricing.oldPrice - pricing.price)}
                </span>
              </>
            )}
            {profile.requiresStock && (
              <span
                className={`px-1.5 h-5 rounded-full text-[10px] font-semibold inline-flex items-center ${
                  inStock
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-rose-50 text-rose-700 border border-rose-200"
                }`}
              >
                {inStock ? `${stock ?? "In"} in stock` : "Out of stock"}
              </span>
            )}
          </div>

          {product.description && (
            <p className="text-xs text-ink-600 leading-relaxed whitespace-pre-line line-clamp-4">
              {product.description}
            </p>
          )}

          {attributeEntries.length > 0 && (
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              {attributeEntries.map((a) => (
                <div key={a.label} className="rounded bg-surface-base border border-line-subtle px-2 py-1">
                  <p className="text-[9px] uppercase tracking-wide text-ink-500">{a.label}</p>
                  <p className="text-[11px] text-ink-900 font-medium truncate">{a.value}</p>
                </div>
              ))}
            </div>
          )}

          {sizes.length > 0 && (
            <div>
              <p className="text-[10px] font-medium text-ink-700 flex items-center gap-1 mb-1">
                <Ruler className="w-3 h-3" /> Sizes
              </p>
              <div className="flex flex-wrap gap-1">
                {sizes.map((s) => (
                  <span
                    key={s}
                    className="px-1.5 h-5 rounded border border-line-strong bg-white text-[10px] font-medium text-ink-700 inline-flex items-center"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}

          {colors.length > 0 && (
            <div>
              <p className="text-[10px] font-medium text-ink-700 flex items-center gap-1 mb-1">
                <Palette className="w-3 h-3" /> Colours
              </p>
              <div className="flex flex-wrap gap-1">
                {colors.map((c) => (
                  <span
                    key={c}
                    className="px-1.5 h-5 rounded border border-line-strong bg-white text-[10px] font-medium text-ink-700 inline-flex items-center"
                  >
                    {c}
                  </span>
                ))}
              </div>
            </div>
          )}

          {variants.length > 0 && (
            <div className="pt-1">
              <p className="text-[10px] font-medium text-ink-700 flex items-center gap-1 mb-1">
                <Package className="w-3 h-3" /> Variants ({variants.length})
              </p>
              <div className="rounded border border-line-subtle overflow-hidden">
                <table className="w-full text-[10px]">
                  <thead className="bg-surface-base text-ink-600">
                    <tr>
                      <th className="text-left px-2 py-1 font-medium">Combo</th>
                      <th className="text-right px-2 py-1 font-medium">Stock</th>
                    </tr>
                  </thead>
                  <tbody>
                    {variants.map((v, i) => (
                      <tr key={i} className="border-t border-line-subtle">
                        <td className="px-2 py-1 text-ink-900">
                          {[v.size, v.color].filter(Boolean).join(" / ") || "Standard"}
                        </td>
                        <td
                          className={`px-2 py-1 text-right font-medium ${
                            Number(v.stock) > 0 ? "text-emerald-700" : "text-rose-700"
                          }`}
                        >
                          {Number(v.stock) > 0 ? v.stock : "0"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ================================================================
   MAIN
   ================================================================ */
export default function StorePreview() {
  const { slug } = useParams();
  const navigate = useNavigate();

  const [store, setStore] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState("");
  const [copied, setCopied] = useState(false);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const s = await getStoreForAdminPreview(slug);
      if (!s) throw new Error("Store not found");
      setStore(s);
    } catch (e) {
      setError(e.message || "Could not load store.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  async function handleApprove() {
    if (!store?._id) return;
    setBusy(true);
    try {
      await adminApproveStore(store._id);
      await load();
    } catch (e) {
      setError(e.message || "Approval failed");
    } finally {
      setBusy(false);
    }
  }

  async function submitReject() {
    if (!store?._id) return;
    const reason = rejectReason.trim();
    if (reason.length < 10) {
      setRejectError("Please write at least 10 characters.");
      return;
    }
    setBusy(true);
    setRejectError("");
    try {
      await adminRejectStore(store._id, reason);
      setRejecting(false);
      await load();
    } catch (e) {
      setRejectError(e.message || "Rejection failed");
    } finally {
      setBusy(false);
    }
  }

  async function copySlug() {
    try {
      await navigator.clipboard.writeText(store.slug);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* ignore */ }
  }

  if (loading) {
    return (
      <div className="grid place-items-center py-24 text-ink-500">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }

  if (error || !store) {
    return (
      <div className="max-w-xl mx-auto p-6">
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">Could not open preview</p>
            <p className="mt-0.5">{error || "Store not found."}</p>
            <Link to="/admin/stores" className="inline-block mt-3 text-rose-700 underline text-xs">
              Back to approvals
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const profile = profileFor(store.category);
  const products = store.products || [];
  const hours = store.hours || {};
  const isOpenNow = checkOpenNow(hours);
  const storeRating = {
    avg: products.length ? 0 : 0,
    count: 0,
  };

  return (
    <div className="space-y-5 pb-24">
      {/* Sticky admin action bar */}
      <div className="sticky top-0 z-30 -mx-3 sm:-mx-4 lg:-mx-8 px-3 sm:px-4 lg:px-8 py-2 bg-white/95 backdrop-blur border-b border-line-subtle">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={() => navigate("/admin/stores")}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-line-subtle text-sm text-ink-700 hover:bg-surface-sunken"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <div className="min-w-0 hidden sm:block">
              <p className="text-[10px] uppercase tracking-wide text-ink-500 font-semibold">
                Reviewing
              </p>
              <p className="text-sm font-medium text-ink-900 truncate">
                {store.shopName}
              </p>
            </div>
            {statusPill(store.status)}
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {store.status !== "approved" && (
              <button
                onClick={handleApprove}
                disabled={busy}
                className="inline-flex items-center gap-1 h-9 px-3 rounded-lg bg-emerald-600 text-white text-sm hover:bg-emerald-700 disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" /> Approve
              </button>
            )}
            {store.status !== "rejected" && (
              <button
                onClick={() => {
                  setRejecting(true);
                  setRejectReason("");
                  setRejectError("");
                }}
                disabled={busy}
                className="inline-flex items-center gap-1 h-9 px-3 rounded-lg bg-rose-600 text-white text-sm hover:bg-rose-700 disabled:opacity-50"
              >
                <XCircle className="w-4 h-4" /> Reject
              </button>
            )}
            {store.status === "approved" && (
              <Link
                to={`/s/${store.slug}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 h-9 px-3 rounded-lg border border-line-subtle text-sm text-ink-700 hover:bg-surface-sunken"
              >
                <ExternalLink className="w-4 h-4" /> Public page
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Preview mode banner */}
      <div className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900 flex items-start gap-2.5">
        <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold">Admin preview — full data</p>
          <p className="text-xs text-brand-800/80 mt-0.5">
            This is the complete store exactly as buyers will see it once approved.
            {store.status === "pending" && " It is not live yet."}
            {store.status === "rejected" && " It has been rejected and is currently hidden."}
            {store.status === "approved" && !store.isPublic && " It is approved but currently hidden by the seller."}
          </p>
        </div>
      </div>

      {/* Store identity card */}
      <div className="rounded-2xl border border-line-subtle bg-white overflow-hidden">
        <div className="relative h-40 sm:h-52 bg-surface-sunken">
          {store.cover ? (
            <img src={store.cover} alt="" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-brand-500 via-brand-600 to-brand-700" />
          )}
        </div>

        <div className="p-4 sm:p-5">
          <div className="flex items-end gap-3 -mt-12 relative">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden bg-brand-500 text-white grid place-items-center font-display font-bold text-2xl border-4 border-white shadow-card flex-shrink-0">
              {store.avatar ? (
                <img src={store.avatar} alt="" className="w-full h-full object-cover" />
              ) : (
                store.shopName.charAt(0).toUpperCase()
              )}
            </div>
            <div className="min-w-0 flex-1 pb-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display font-semibold text-lg sm:text-xl text-ink-900 truncate">
                  {store.shopName}
                </h1>
                {store.verified && <BadgeCheck className="w-5 h-5 text-brand-600" />}
                {statusPill(store.status)}
              </div>
              <button
                onClick={copySlug}
                className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-ink-500 hover:text-brand-600"
              >
                /s/{store.slug}
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              </button>
            </div>
          </div>

          {store.bio && (
            <p className="text-sm text-ink-600 mt-3 leading-relaxed">{store.bio}</p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-600">
            <span className="inline-flex items-center gap-1">
              <Tag className="w-3 h-3" /> {categoryLabel(store.category)}
            </span>
            {store.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3 h-3" /> {store.location}
              </span>
            )}
            {store.whatsapp && (
              <span className="inline-flex items-center gap-1">
                <FaWhatsapp className="w-3 h-3 text-[#25D366]" /> {store.whatsapp}
              </span>
            )}
            {store.phone && (
              <span className="inline-flex items-center gap-1">
                <Phone className="w-3 h-3" /> {store.phone}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Package className="w-3 h-3" /> {products.length} {profile.nounPlural}
            </span>
            {storeRating.count > 0 && (
              <span className="inline-flex items-center gap-1">
                <Star className="w-3 h-3 fill-amber-400 text-amber-400" /> {storeRating.avg} ({storeRating.count})
              </span>
            )}
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            <TrustBadge icon={Shield} label="Secure checkout" />
            <TrustBadge icon={Truck} label={`Delivery ${Number(store.deliveryFeeGHS) > 0 ? ghs(store.deliveryFeeGHS) : "Free"}`} />
            <TrustBadge icon={PackageCheck} label="Buyer protection" />
            {store.verified && <TrustBadge icon={BadgeCheck} label="Verified" tone="success" />}
            {profile.digital && <TrustBadge icon={Zap} label="Instant delivery" tone="success" />}
          </div>

          <div className="mt-3">
            <SocialRow socials={store.socials} whatsapp={store.whatsapp} />
          </div>

          {store.status === "rejected" && store.rejectionReason && (
            <div className="mt-3 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              <strong>Rejection reason:</strong> {store.rejectionReason}
            </div>
          )}
        </div>
      </div>

      {/* Business hours + contact summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-2xl border border-line-subtle bg-white p-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-display font-semibold text-sm text-ink-900 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-ink-500" /> Business hours
            </h3>
            <span
              className={`text-[10px] font-semibold px-2 h-5 rounded-full inline-flex items-center ${
                isOpenNow
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-rose-50 text-rose-700 border border-rose-200"
              }`}
            >
              {isOpenNow ? "OPEN NOW" : "CLOSED"}
            </span>
          </div>
          <div className="space-y-1 text-[11px]">
            {["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((day) => {
              const h = hours[day];
              return (
                <div key={day} className="flex items-center justify-between text-ink-700">
                  <span>{DAY_LABELS[day]}</span>
                  <span className={h ? "text-ink-900" : "text-ink-400"}>
                    {h ? `${h.open} – ${h.close}` : "Closed"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-line-subtle bg-white p-4">
          <h3 className="font-display font-semibold text-sm text-ink-900 mb-2 flex items-center gap-1.5">
            <MessageCircle className="w-4 h-4 text-ink-500" /> Contact & delivery
          </h3>
          <div className="space-y-1.5 text-[11px] text-ink-700">
            <div className="flex items-start justify-between gap-2">
              <span className="text-ink-500">WhatsApp</span>
              <span className="text-ink-900 font-medium text-right break-all">
                {store.whatsapp || "—"}
              </span>
            </div>
            <div className="flex items-start justify-between gap-2">
              <span className="text-ink-500">Phone</span>
              <span className="text-ink-900 font-medium text-right break-all">
                {store.phone || "—"}
              </span>
            </div>
            <div className="flex items-start justify-between gap-2">
              <span className="text-ink-500">Location</span>
              <span className="text-ink-900 font-medium text-right break-all">
                {store.location || "—"}
              </span>
            </div>
            <div className="flex items-start justify-between gap-2">
              <span className="text-ink-500">Delivery fee</span>
              <span className="text-ink-900 font-medium text-right">
                {Number(store.deliveryFeeGHS) > 0 ? ghs(store.deliveryFeeGHS) : "Free"}
              </span>
            </div>
            <div className="flex items-start justify-between gap-2">
              <span className="text-ink-500">Category</span>
              <span className="text-ink-900 font-medium text-right">
                {categoryLabel(store.category)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Products — full detail per product */}
      <div className="rounded-2xl border border-line-subtle bg-white p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display font-semibold text-base text-ink-900 flex items-center gap-1.5">
            <ShoppingBag className="w-4 h-4 text-ink-500" />
            Products ({products.length})
          </h2>
          <span className="text-[11px] text-ink-500">
            {profile.nounPlural.charAt(0).toUpperCase() + profile.nounPlural.slice(1)} ·{" "}
            {profile.requiresStock ? "stock-tracked" : "no stock field"}
            {profile.allowsVariants ? " · variants allowed" : ""}
          </span>
        </div>

        {products.length === 0 ? (
          <div className="text-center py-8 text-sm text-ink-500 border border-dashed border-line-subtle rounded-xl">
            This store has no products yet.
          </div>
        ) : (
          <div className="space-y-3">
            {products.map((p, idx) => (
              <ProductReviewCard
                key={p.id || p._id || idx}
                product={p}
                profile={profile}
              />
            ))}
          </div>
        )}
      </div>

      {/* Meta footer */}
      <div className="rounded-2xl border border-line-subtle bg-white p-4 text-[11px] text-ink-600">
        <p className="font-semibold text-ink-900 mb-1">Submission metadata</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div>
            <p className="text-ink-500">Status</p>
            <p className="text-ink-900 font-medium capitalize">{store.status}</p>
          </div>
          <div>
            <p className="text-ink-500">Requested</p>
            <p className="text-ink-900 font-medium">
              {store.approvalRequestedAt
                ? new Date(store.approvalRequestedAt).toLocaleDateString()
                : "—"}
            </p>
          </div>
          <div>
            <p className="text-ink-500">Approved</p>
            <p className="text-ink-900 font-medium">
              {store.approvedAt
                ? new Date(store.approvedAt).toLocaleDateString()
                : "—"}
            </p>
          </div>
          <div>
            <p className="text-ink-500">Rejected</p>
            <p className="text-ink-900 font-medium">
              {store.rejectedAt
                ? new Date(store.rejectedAt).toLocaleDateString()
                : "—"}
            </p>
          </div>
        </div>
      </div>

      {/* Reject modal */}
      {rejecting && (
        <div
          className="fixed inset-0 z-50 bg-black/50 grid place-items-center p-3"
          onClick={() => setRejecting(false)}
        >
          <div
            className="bg-white w-full max-w-md rounded-xl p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display font-semibold text-ink-900 text-base">
              Reject "{store.shopName}"
            </h3>
            <p className="text-xs text-ink-500 mt-1">
              Give a clear reason so the seller knows what to fix.
            </p>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              rows={4}
              className="mt-3 w-full rounded-lg border border-line-subtle text-sm p-2 focus:outline-none focus:ring-2 focus:ring-brand-200"
              placeholder="e.g. Product images are missing prices and the WhatsApp number looks invalid."
            />
            {rejectError && (
              <div className="text-xs text-rose-700 mt-1">{rejectError}</div>
            )}
            <div className="flex items-center justify-end gap-2 mt-3">
              <button
                onClick={() => setRejecting(false)}
                className="h-9 px-3 rounded-lg border border-line-subtle text-sm text-ink-700 hover:bg-surface-sunken"
              >
                Cancel
              </button>
              <button
                onClick={submitReject}
                disabled={busy}
                className="h-9 px-3 rounded-lg bg-rose-600 text-white text-sm hover:bg-rose-700 disabled:opacity-50"
              >
                {busy ? "Rejecting…" : "Reject"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
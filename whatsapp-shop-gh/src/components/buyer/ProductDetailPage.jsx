// src/components/buyer/ProductDetailPage.jsx
import { useState } from "react";
import {
  ShoppingBag,
  Image as ImageIcon,
  Tag,
  Share2,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
  Phone,
  Shield,
  Truck,
  PackageCheck,
  MessageCircle,
  Zap,
  Heart,
  AlertCircle,
  QrCode,
  Minus,
  Plus,
  ArrowLeft,
  CreditCard,
  Palette,
  Ruler,
  Layers,
  Utensils,
  Smartphone,
  Wifi,
  Wrench,
  Stethoscope,
  Baby,
  Dumbbell,
  Shirt,
  GraduationCap,
  Home as HomeIcon,
  Gem,
  BookOpen,
  Sparkles,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa6";
import { ghs, normalizeGhPhone } from "../../lib/format";
import { STORE_CATEGORIES } from "../../lib/brand";
import Image from "../ui/Image";
import BuyerOrdersLink from "../ui/BuyerOrdersLink";

/* ================================================================
   CATEGORY PROFILES — same map used across the app.
   ================================================================ */
const CATEGORY_PROFILES = {
  food: {
    icon: Utensils, noun: "dish", nounPlural: "dishes",
    helperTitle: "Food & Beverage",
    helperBody: "Customers want to know how long prep takes and what to expect.",
    productFields: [
      { key: "prepTime", label: "Prep time", type: "select", options: ["15 min", "30 min", "45 min", "1 hour", "2+ hours"] },
      { key: "spiceLevel", label: "Spice level", type: "select", options: ["Mild", "Medium", "Hot", "Extra hot", "Not spicy"] },
      { key: "portion", label: "Portion size", type: "select", options: ["Small", "Regular", "Large", "Family size"] },
    ],
    requiresStock: false, allowsVariants: false,
  },
  fashion: {
    icon: Shirt, noun: "item", nounPlural: "items",
    helperTitle: "Fashion & Apparel",
    helperBody: "Buyers want to know sizes and colours before they order.",
    productFields: [
      { key: "sizes", label: "Available sizes", type: "multi", options: ["XS", "S", "M", "L", "XL", "XXL", "Free size"] },
      { key: "colors", label: "Colours", type: "tags" },
      { key: "fabric", label: "Fabric / material", type: "text" },
    ],
    requiresStock: true, allowsVariants: true,
  },
  shoes: {
    icon: Layers, noun: "pair", nounPlural: "pairs",
    helperTitle: "Shoes & Bags",
    helperBody: "Shoe buyers need sizes and stock per size.",
    productFields: [
      { key: "sizes", label: "Available sizes", type: "multi", options: ["36","37","38","39","40","41","42","43","44","45"] },
      { key: "colors", label: "Colours", type: "tags" },
      { key: "material", label: "Material", type: "text" },
    ],
    requiresStock: true, allowsVariants: true,
  },
  electronics: {
    icon: Smartphone, noun: "device", nounPlural: "devices",
    helperTitle: "Phones & Electronics",
    helperBody: "Buyers compare condition, model, and warranty.",
    productFields: [
      { key: "brand", label: "Brand", type: "text" },
      { key: "model", label: "Model", type: "text" },
      { key: "condition", label: "Condition", type: "select", options: ["Brand new", "Like new", "Used - excellent", "Used - good", "For parts"] },
      { key: "warranty", label: "Warranty", type: "select", options: ["No warranty", "1 month", "3 months", "6 months", "1 year"] },
    ],
    requiresStock: true, allowsVariants: false,
  },
  digital: {
    icon: Wifi, noun: "bundle", nounPlural: "bundles",
    helperTitle: "Data & Airtime",
    helperBody: "Sell MTN, Telecel, AirtelTigo bundles without a shipping address.",
    productFields: [
      { key: "network", label: "Network", type: "select", options: ["MTN", "Telecel", "AirtelTigo", "All networks"] },
      { key: "bundleSize", label: "Bundle size", type: "text" },
      { key: "validity", label: "Validity", type: "select", options: ["Daily", "Weekly", "Monthly", "Non-expiry"] },
      { key: "deliveryMode", label: "Delivery method", type: "select", options: ["Instant (by SMS)", "Within 1 hour", "Manual (by request)"] },
    ],
    requiresStock: false, allowsVariants: false, digital: true,
  },
  beauty: {
    icon: Sparkles, noun: "product", nounPlural: "products",
    helperTitle: "Beauty & Skincare",
    helperBody: "Customers want to know skin type, ingredients, and shades.",
    productFields: [
      { key: "shades", label: "Shades / tones", type: "tags" },
      { key: "skinType", label: "Best for", type: "select", options: ["All skin types", "Oily", "Dry", "Combination", "Sensitive"] },
      { key: "expiry", label: "Expiry date", type: "text" },
    ],
    requiresStock: true, allowsVariants: true,
  },
  health: {
    icon: Stethoscope, noun: "product", nounPlural: "products",
    helperTitle: "Health & Wellness",
    helperBody: "Health buyers care about trust.",
    productFields: [
      { key: "dosage", label: "Dosage / usage", type: "text" },
      { key: "expiry", label: "Expiry date", type: "text" },
      { key: "certification", label: "Certification", type: "text" },
    ],
    requiresStock: true, allowsVariants: false,
  },
  home: {
    icon: HomeIcon, noun: "item", nounPlural: "items",
    helperTitle: "Home & Kitchen",
    helperBody: "Buyers want dimensions and whether an item is fragile.",
    productFields: [
      { key: "dimensions", label: "Dimensions", type: "text" },
      { key: "material", label: "Material", type: "text" },
      { key: "fragile", label: "Delivery care", type: "select", options: ["Standard", "Fragile - handle with care"] },
    ],
    requiresStock: true, allowsVariants: false,
  },
  baby: {
    icon: Baby, noun: "item", nounPlural: "items",
    helperTitle: "Baby & Kids",
    helperBody: "Parents filter fast by age range.",
    productFields: [
      { key: "ageRange", label: "Suitable age", type: "select", options: ["0-3 months","3-6 months","6-12 months","1-2 years","2-4 years","5+ years"] },
      { key: "safety", label: "Safety note", type: "text" },
    ],
    requiresStock: true, allowsVariants: true,
  },
  jewelry: {
    icon: Gem, noun: "piece", nounPlural: "pieces",
    helperTitle: "Jewelry & Accessories",
    helperBody: "Jewellery buyers want to know material and finish.",
    productFields: [
      { key: "material", label: "Material", type: "select", options: ["Gold plated","925 silver","Stainless steel","Brass","Beads","Other"] },
      { key: "finish", label: "Finish", type: "select", options: ["Matte","Glossy","Antique","Handmade"] },
      { key: "length", label: "Length / size", type: "text" },
    ],
    requiresStock: true, allowsVariants: false,
  },
  sports: {
    icon: Dumbbell, noun: "item", nounPlural: "items",
    helperTitle: "Sports & Fitness",
    helperBody: "Show sizes, weight, and ideal use.",
    productFields: [
      { key: "sizes", label: "Sizes", type: "multi", options: ["XS","S","M","L","XL","XXL"] },
      { key: "weight", label: "Weight", type: "text" },
      { key: "useCase", label: "Best for", type: "text" },
    ],
    requiresStock: true, allowsVariants: true,
  },
  books: {
    icon: BookOpen, noun: "book", nounPlural: "books",
    helperTitle: "Books & Stationery",
    helperBody: "Readers filter by author, edition, and language.",
    productFields: [
      { key: "author", label: "Author", type: "text" },
      { key: "language", label: "Language", type: "select", options: ["English","Twi","Ga","Ewe","Hausa","French","Other"] },
      { key: "format", label: "Format", type: "select", options: ["Paperback","Hardcover","E-book"] },
    ],
    requiresStock: true, allowsVariants: false,
  },
  services: {
    icon: Wrench, noun: "service", nounPlural: "services",
    helperTitle: "Services",
    helperBody: "Describe what you do, how long it takes, and how it's delivered.",
    productFields: [
      { key: "duration", label: "Duration", type: "text" },
      { key: "mode", label: "Mode", type: "select", options: ["In-person","Online","Mobile (I come to you)"] },
      { key: "whatYouGet", label: "What the buyer gets", type: "text" },
    ],
    requiresStock: false, allowsVariants: false,
  },
  medical: {
    icon: Stethoscope, noun: "session", nounPlural: "sessions",
    helperTitle: "Doctors & Consultation",
    helperBody: "Patients need clear consultation details.",
    productFields: [
      { key: "specialty", label: "Specialty", type: "text" },
      { key: "duration", label: "Session duration", type: "select", options: ["15 min","30 min","45 min","1 hour"] },
      { key: "mode", label: "Consultation mode", type: "select", options: ["In-person","Virtual (video)","Phone call"] },
    ],
    requiresStock: false, allowsVariants: false,
  },
  education: {
    icon: GraduationCap, noun: "course", nounPlural: "courses",
    helperTitle: "Education & Training",
    helperBody: "Students want to know level, duration, and delivery.",
    productFields: [
      { key: "level", label: "Level", type: "select", options: ["Beginner","Intermediate","Advanced"] },
      { key: "duration", label: "Duration", type: "text" },
      { key: "delivery", label: "Delivery", type: "select", options: ["Online (live)","Online (recorded)","In-person"] },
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
  const discountPct = hasDiscount
    ? Math.round(((oldPrice - price) / oldPrice) * 100)
    : 0;
  return { price, oldPrice, hasDiscount, discountPct };
}

function Stars({ value = 0, size = "sm" }) {
  const total = 5;
  const filled = Math.round(Number(value) || 0);
  const cls =
    size === "xs" ? "w-3 h-3" : size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4";
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: total }).map((_, i) => (
        <span
          key={i}
          className={cls}
          aria-hidden="true"
          style={{ display: "inline-block" }}
        >
          <svg
            viewBox="0 0 20 20"
            fill={i < filled ? "currentColor" : "none"}
            stroke="currentColor"
            strokeWidth="1.4"
            className={i < filled ? "text-amber-400" : "text-ink-300"}
            style={{ width: "100%", height: "100%" }}
          >
            <path d="M10 1.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.6 7.7l5.8-.8L10 1.6z" />
          </svg>
        </span>
      ))}
    </div>
  );
}

function MiniTrust({ icon: Icon, label }) {
  return (
    <div className="flex flex-col items-center gap-1 p-2 rounded-lg border border-line-subtle bg-white">
      <Icon className="w-4 h-4 text-brand-600" />
      <span className="text-[10px] text-ink-600 font-medium text-center leading-tight">
        {label}
      </span>
    </div>
  );
}

function SpecRow({ label, value }) {
  return (
    <div className="p-2.5 rounded-lg bg-white border border-line-subtle">
      <p className="text-[10px] text-ink-500 uppercase tracking-wide">{label}</p>
      <p className="text-sm font-medium text-ink-900 truncate">{value}</p>
    </div>
  );
}

function PolicyCard({ icon: Icon, title, body }) {
  return (
    <div className="bg-white rounded-2xl border border-line-subtle p-4">
      <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 grid place-items-center mb-2">
        <Icon className="w-4 h-4" />
      </div>
      <p className="font-medium text-ink-900 text-sm">{title}</p>
      <p className="text-xs text-ink-500 mt-1 leading-relaxed">{body}</p>
    </div>
  );
}

function ReviewForm({ onSubmit }) {
  const [rating, setRating] = useState(5);
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  function submit(e) {
    e.preventDefault();
    if (!body.trim()) return;
    onSubmit({
      id: `r_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      name: name.trim() || "Anonymous",
      rating,
      title: title.trim(),
      body: body.trim(),
      createdAt: Date.now(),
    });
  }

  return (
    <form onSubmit={submit} className="bg-white rounded-2xl border border-line-subtle p-4 mb-4 space-y-2">
      <div className="grid sm:grid-cols-2 gap-2">
        <input
          className="h-9 px-2 rounded-md border border-line-strong text-sm bg-white"
          placeholder="Your name (optional)"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-ink-600">Rating</span>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              type="button"
              key={n}
              onClick={() => setRating(n)}
              className={`w-6 h-6 grid place-items-center rounded ${
                n <= rating ? "text-amber-500" : "text-ink-300"
              }`}
              aria-label={`${n} star${n === 1 ? "" : "s"}`}
            >
              ★
            </button>
          ))}
        </div>
      </div>
      <input
        className="w-full h-9 px-2 rounded-md border border-line-strong text-sm bg-white"
        placeholder="Review title (optional)"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <textarea
        rows={3}
        className="w-full px-2 py-1.5 rounded-md border border-line-strong text-sm bg-white resize-none"
        placeholder="What did you like or dislike?"
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      <div className="flex justify-end">
        <button
          type="submit"
          className="h-9 px-4 rounded-lg bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold"
        >
          Submit review
        </button>
      </div>
    </form>
  );
}

function formatDate(ts) {
  if (!ts) return "";
  try {
    return new Date(ts).toLocaleDateString();
  } catch {
    return "";
  }
}

/* ================================================================
   MAIN COMPONENT — exported default
   ================================================================ */
export default function ProductDetailPage({
  store,
  storeProfile,
  product,
  reviews = [],
  wishlist = [],
  onToggleWishlist,
  onAddReview,
  onBack,
  onShare,
  onCopyLink,
  copied,
  onBuyNow,
  onScanPay,
  related = [],
  onOpenProduct,
}) {
  const { price, oldPrice, hasDiscount, discountPct } = getPricing(product);
  const [activeImg, setActiveImg] = useState(0);
  const [qty, setQty] = useState(1);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [activeSection, setActiveSection] = useState("description");
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedColor, setSelectedColor] = useState("");

  const profile = storeProfile || profileFor(store.category);
  const images = [product.image, ...(product.gallery || [])].filter(Boolean);
  const avg = starAverage(reviews);
  const saved = wishlist.includes(product.id);
  const fields = product.fields || {};
  const sizes = product.sizes || [];
  const colors = product.colors
    ? Array.isArray(product.colors)
      ? product.colors
      : String(product.colors)
          .split(",")
          .map((c) => c.trim())
          .filter(Boolean)
    : [];
  const stock = product.stock;
  const variants = product.variants || [];
  const inStock = stock === undefined || stock === null || Number(stock) > 0;

  function scrollTo(id) {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    setActiveSection(id);
  }

  const attributeEntries = profile.productFields
    .map((f) => {
      const val = fields[f.key];
      if (val === undefined || val === null || val === "") return null;
      return {
        label: f.label,
        value: Array.isArray(val) ? val.join(", ") : String(val),
      };
    })
    .filter(Boolean);

  const activeVariants = variants.length > 0
    ? variants.filter((v) => {
        if (selectedSize && v.size && v.size !== selectedSize) return false;
        if (selectedColor && v.color && v.color !== selectedColor) return false;
        return true;
      })
    : [];

  return (
    <div className="min-h-screen bg-surface-base pb-24 md:pb-0">
      {/* Sticky header */}
      <div className="sticky top-0 z-30 bg-white/95 backdrop-blur-xl border-b border-line-subtle">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg hover:bg-surface-sunken text-sm font-medium text-ink-700"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to {store.shopName}
          </button>
          <div className="flex items-center gap-1.5">
            <BuyerOrdersLink
              compact
              className="w-9 h-9 rounded-lg border border-line-strong hover:bg-surface-sunken text-ink-700"
              iconClassName="w-4 h-4"
            />
            <button
              type="button"
              onClick={onShare}
              className="w-9 h-9 rounded-lg border border-line-strong hover:bg-surface-sunken grid place-items-center text-ink-700"
              aria-label="Share"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onToggleWishlist && onToggleWishlist(product.id)}
              className={`w-9 h-9 rounded-lg border grid place-items-center transition ${
                saved
                  ? "bg-red-50 border-red-200 text-red-600"
                  : "border-line-strong text-ink-700 hover:bg-surface-sunken"
              }`}
              aria-label="Save"
            >
              <Heart className={`w-4 h-4 ${saved ? "fill-red-500" : ""}`} />
            </button>
            <button
              type="button"
              onClick={() => onScanPay(qty)}
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-ink-900 text-white text-sm font-medium hover:bg-ink-800"
            >
              <QrCode className="w-4 h-4" />
              Pay via QR
            </button>
          </div>
        </div>
      </div>

      {/* Breadcrumb */}
      <div className="max-w-7xl mx-auto px-4 pt-4 pb-2">
        <nav className="flex items-center gap-1.5 text-xs text-ink-500 flex-wrap">
          <a href="/" className="hover:text-brand-600">Home</a>
          <ChevronRight className="w-3 h-3" />
          <a href="/marketplace" className="hover:text-brand-600">Marketplace</a>
          <ChevronRight className="w-3 h-3" />
          <a href={`/s/${store.slug}`} className="hover:text-brand-600">{store.shopName}</a>
          <ChevronRight className="w-3 h-3" />
          <span className="text-ink-900 font-medium truncate max-w-[200px]">
            {product.name}
          </span>
        </nav>
      </div>

      {/* Main grid */}
      <div className="max-w-7xl mx-auto px-4 py-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10">
          {/* GALLERY */}
          <div>
            <div className="relative aspect-square bg-white rounded-2xl border border-line-subtle overflow-hidden">
              {images.length > 0 ? (
                <Image
                  src={images[activeImg]}
                  alt={product.name}
                  className="w-full h-full object-cover"
                  fallback={
                    <div className="w-full h-full grid place-items-center">
                      <ImageIcon className="w-16 h-16 text-ink-300" />
                    </div>
                  }
                />
              ) : (
                <div className="w-full h-full grid place-items-center">
                  <ImageIcon className="w-16 h-16 text-ink-300" />
                </div>
              )}

              {hasDiscount && (
                <div className="absolute top-3 left-3 bg-red-500 text-white px-2.5 h-7 rounded-full inline-flex items-center text-xs font-semibold shadow-card">
                  −{discountPct}% OFF
                </div>
              )}

              {!inStock && (
                <div className="absolute inset-0 bg-black/50 grid place-items-center">
                  <span className="bg-white text-ink-900 px-4 py-2 rounded-full text-sm font-semibold">
                    Out of stock
                  </span>
                </div>
              )}

              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveImg((i) => (i === 0 ? images.length - 1 : i - 1))
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/95 backdrop-blur grid place-items-center shadow-card hover:bg-white"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveImg((i) =>
                        i === images.length - 1 ? 0 : i + 1
                      )
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/95 backdrop-blur grid place-items-center shadow-card hover:bg-white"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <div className="absolute bottom-3 right-3 bg-black/60 backdrop-blur text-white px-2 h-6 rounded-full inline-flex items-center text-xs font-medium">
                    {activeImg + 1} / {images.length}
                  </div>
                </>
              )}
            </div>

            {images.length > 1 && (
              <div className="mt-3 grid grid-cols-6 gap-2">
                {images.map((src, i) => (
                  <button
                    type="button"
                    key={i}
                    onClick={() => setActiveImg(i)}
                    className={`aspect-square rounded-lg overflow-hidden border-2 transition ${
                      i === activeImg
                        ? "border-brand-500"
                        : "border-line-subtle hover:border-brand-300"
                    }`}
                  >
                    <Image
                      src={src}
                      alt={`${product.name} ${i + 1}`}
                      className="w-full h-full object-cover"
                      fallback={
                        <div className="w-full h-full bg-surface-sunken" />
                      }
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* INFO PANEL */}
          <div>
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              {product.category && (
                <span className="inline-flex items-center gap-1 bg-surface-sunken px-2 h-6 rounded-full text-[11px] text-ink-700">
                  <Tag className="w-3 h-3" />
                  {product.category}
                </span>
              )}
              {store.verified && (
                <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 h-6 rounded-full text-[11px] font-medium">
                  <BadgeCheck className="w-3 h-3" />
                  Verified seller
                </span>
              )}
              {!inStock && (
                <span className="inline-flex items-center gap-1 bg-red-50 text-red-700 border border-red-200 px-2 h-6 rounded-full text-[11px] font-medium">
                  <AlertCircle className="w-3 h-3" />
                  Out of stock
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-display font-semibold text-ink-900 leading-tight">
              {product.name}
            </h1>

            {reviews.length > 0 ? (
              <button
                type="button"
                onClick={() => scrollTo("reviews")}
                className="flex items-center gap-2 mt-2 group"
              >
                <Stars value={avg} size="sm" />
                <span className="text-xs text-ink-700 font-medium">{avg}</span>
                <span className="text-xs text-ink-500 group-hover:text-brand-600">
                  ({reviews.length} review{reviews.length === 1 ? "" : "s"})
                </span>
              </button>
            ) : (
              <p className="text-xs text-ink-500 mt-2">
                No reviews yet — be the first
              </p>
            )}

            <div className="mt-4 flex items-baseline gap-3 flex-wrap">
              <span className="font-display font-semibold text-3xl text-ink-900">
                {ghs(price)}
              </span>
              {hasDiscount && (
                <>
                  <span className="text-lg text-ink-400 line-through">
                    {ghs(oldPrice)}
                  </span>
                  <span className="bg-red-50 text-red-700 border border-red-200 px-2 h-7 rounded-full inline-flex items-center text-xs font-semibold">
                    Save {ghs(oldPrice - price)}
                  </span>
                </>
              )}
            </div>

            {hasDiscount && (
              <p className="text-xs text-red-600 mt-1 font-medium">
                ⚡ Limited-time offer · {discountPct}% off
              </p>
            )}

            {product.description && (
              <p className="text-sm text-ink-600 leading-relaxed mt-4 line-clamp-3">
                {product.description}
              </p>
            )}

            {attributeEntries.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-2">
                {attributeEntries.map((a) => (
                  <div
                    key={a.label}
                    className="p-2.5 rounded-lg bg-surface-base border border-line-subtle"
                  >
                    <p className="text-[10px] text-ink-500 uppercase tracking-wide">
                      {a.label}
                    </p>
                    <p className="text-sm font-medium text-ink-900 truncate">
                      {a.value}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-3 text-xs text-ink-600">
              <span className="inline-flex items-center gap-1">
                <Truck className="w-3.5 h-3.5 text-brand-600" />
                {store.deliveryFeeGHS > 0
                  ? `Delivery ${ghs(store.deliveryFeeGHS)}`
                  : "Free delivery"}
              </span>
              {inStock && (
                <span className="inline-flex items-center gap-1">
                  <PackageCheck className="w-3.5 h-3.5 text-brand-600" />
                  {stock ? `${stock} in stock` : "In stock"}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <Shield className="w-3.5 h-3.5 text-brand-600" />
                Buyer protection
              </span>
              {profile.digital && (
                <span className="inline-flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5 text-brand-600" />
                  Instant delivery
                </span>
              )}
            </div>

            {sizes.length > 0 && (
              <div className="mt-4">
                <label className="block text-xs font-medium text-ink-700 mb-1.5">
                  Size
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {sizes.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() =>
                        setSelectedSize(s === selectedSize ? "" : s)
                      }
                      className={`h-9 min-w-[44px] px-3 rounded-lg border text-sm font-medium transition ${
                        selectedSize === s
                          ? "bg-ink-900 text-white border-ink-900"
                          : "border-line-strong text-ink-700 hover:bg-surface-sunken"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {colors.length > 0 && (
              <div className="mt-3">
                <label className="block text-xs font-medium text-ink-700 mb-1.5">
                  Colour
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {colors.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() =>
                        setSelectedColor(c === selectedColor ? "" : c)
                      }
                      className={`h-9 px-3 rounded-lg border text-sm font-medium transition ${
                        selectedColor === c
                          ? "bg-ink-900 text-white border-ink-900"
                          : "border-line-strong text-ink-700 hover:bg-surface-sunken"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeVariants.length > 0 && (
              <div className="mt-3 p-3 rounded-lg bg-surface-base border border-line-subtle">
                <p className="text-[10px] text-ink-500 uppercase tracking-wide font-semibold mb-1.5">
                  Available combinations
                </p>
                <div className="space-y-1">
                  {activeVariants.map((v, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between text-xs"
                    >
                      <span className="text-ink-700">
                        {[v.size, v.color].filter(Boolean).join(" / ") ||
                          "Standard"}
                      </span>
                      <span
                        className={`font-medium ${
                          Number(v.stock) > 0
                            ? "text-emerald-700"
                            : "text-red-600"
                        }`}
                      >
                        {Number(v.stock) > 0
                          ? `${v.stock} in stock`
                          : "Out of stock"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-4">
              <label className="block text-xs font-medium text-ink-700 mb-1.5">
                Quantity
              </label>
              <div className="inline-flex items-center rounded-lg border border-line-strong">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="w-9 h-9 grid place-items-center text-ink-700 hover:bg-surface-sunken rounded-l-lg"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-12 text-center text-sm font-medium text-ink-900">
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() => setQty((q) => q + 1)}
                  className="w-9 h-9 grid place-items-center text-ink-700 hover:bg-surface-sunken rounded-r-lg"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onBuyNow(qty)}
                disabled={!inStock}
                className="h-12 rounded-xl bg-brand-500 hover:bg-brand-600 disabled:bg-ink-300 disabled:cursor-not-allowed text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition"
              >
                <ShoppingBag className="w-4 h-4" />
                {inStock ? `Buy now · ${ghs(price * qty)}` : "Out of stock"}
              </button>
              <button
                type="button"
                onClick={() => onScanPay(qty)}
                disabled={!inStock}
                className="h-12 rounded-xl bg-ink-900 hover:bg-ink-800 disabled:bg-ink-300 disabled:cursor-not-allowed text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition"
              >
                <QrCode className="w-4 h-4" />
                Pay via QR
              </button>
            </div>

            <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {store.whatsapp && (
                <a
                  href={`https://wa.me/${normalizeGhPhone(
                    store.whatsapp
                  )}?text=${encodeURIComponent(
                    `Hello ${store.shopName}! I'm interested in: ${product.name} (${ghs(
                      price
                    )} x ${qty}${
                      selectedSize ? `, Size: ${selectedSize}` : ""
                    }${selectedColor ? `, Colour: ${selectedColor}` : ""})`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="h-11 rounded-xl bg-[#25D366]/10 hover:bg-[#25D366]/20 text-[#1a9c4a] border border-[#25D366]/30 text-sm font-semibold inline-flex items-center justify-center gap-2 transition"
                >
                  <FaWhatsapp className="w-4 h-4" />
                  Ask seller
                </a>
              )}
              {store.phone && (
                <a
                  href={`tel:${normalizeGhPhone(store.phone)}`}
                  className="h-11 rounded-xl border border-line-strong hover:bg-surface-sunken text-ink-900 text-sm font-semibold inline-flex items-center justify-center gap-2 transition"
                >
                  <Phone className="w-4 h-4" />
                  Call seller
                </a>
              )}
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2">
              <MiniTrust icon={Shield} label="Secure" />
              <MiniTrust icon={Truck} label="Fast ship" />
              <MiniTrust icon={PackageCheck} label="Guaranteed" />
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-10">
          <div className="border-b border-line-subtle flex items-center gap-1 overflow-x-auto scrollbar-hide">
            {[
              { id: "description", label: "Description" },
              { id: "reviews", label: `Reviews (${reviews.length})` },
              { id: "delivery", label: "Delivery & returns" },
            ].map((t) => (
              <button
                type="button"
                key={t.id}
                onClick={() => scrollTo(t.id)}
                className={`h-11 px-4 text-sm font-medium whitespace-nowrap transition border-b-2 -mb-px ${
                  activeSection === t.id
                    ? "text-ink-900 border-ink-900"
                    : "text-ink-500 border-transparent hover:text-ink-900"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div id="description" className="py-6">
            <h2 className="font-display font-semibold text-lg text-ink-900 mb-3">
              Product details
            </h2>
            <p className="text-sm text-ink-600 leading-relaxed whitespace-pre-line">
              {product.description || "No description provided by the seller."}
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
              <SpecRow
                label="Category"
                value={product.category || categoryLabel(store.category)}
              />
              <SpecRow label="Seller" value={store.shopName} />
              <SpecRow
                label="Delivery"
                value={
                  store.deliveryFeeGHS > 0 ? ghs(store.deliveryFeeGHS) : "Free"
                }
              />
              <SpecRow label="Location" value={store.location || "Ghana"} />
            </div>

            {attributeEntries.length > 0 && (
              <div className="mt-4">
                <h3 className="font-display font-semibold text-sm text-ink-900 mb-2">
                  Specifications
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {attributeEntries.map((a) => (
                    <SpecRow key={a.label} label={a.label} value={a.value} />
                  ))}
                </div>
              </div>
            )}
          </div>

          <div id="reviews" className="py-6 border-t border-line-subtle">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display font-semibold text-lg text-ink-900">
                Customer reviews
              </h2>
              <button
                type="button"
                onClick={() => setShowReviewForm((v) => !v)}
                className="text-sm text-brand-600 font-medium hover:underline"
              >
                {showReviewForm ? "Cancel" : "Write a review"}
              </button>
            </div>

            {showReviewForm && (
              <ReviewForm
                onSubmit={(r) => {
                  onAddReview && onAddReview(r);
                  setShowReviewForm(false);
                }}
              />
            )}

            {reviews.length === 0 ? (
              <div className="text-center py-8 bg-white rounded-2xl border border-line-subtle">
                <MessageCircle className="w-8 h-8 text-ink-300 mx-auto mb-2" />
                <p className="text-sm text-ink-500">
                  No reviews yet — be the first to share your experience.
                </p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="sm:col-span-1 bg-white rounded-2xl border border-line-subtle p-5">
                  <p className="font-display font-semibold text-4xl text-ink-900">
                    {avg}
                  </p>
                  <Stars value={avg} size="sm" />
                  <p className="text-xs text-ink-500 mt-1">
                    {reviews.length} review{reviews.length === 1 ? "" : "s"}
                  </p>
                </div>
                <div className="sm:col-span-2 space-y-2">
                  {reviews.map((r) => (
                    <div
                      key={r.id}
                      className="bg-white rounded-2xl border border-line-subtle p-4"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-brand-100 text-brand-700 grid place-items-center text-xs font-medium">
                            {(r.name || "A").charAt(0).toUpperCase()}
                          </div>
                          <p className="text-sm font-medium text-ink-900">
                            {r.name || "Anonymous"}
                          </p>
                        </div>
                        <Stars value={r.rating} size="xs" />
                      </div>
                      {r.title && (
                        <p className="text-sm font-medium text-ink-900 mt-1">
                          {r.title}
                        </p>
                      )}
                      <p className="text-sm text-ink-600 leading-relaxed">
                        {r.body}
                      </p>
                      <p className="text-[10px] text-ink-400 mt-1.5">
                        {formatDate(r.createdAt)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div id="delivery" className="py-6 border-t border-line-subtle">
            <h2 className="font-display font-semibold text-lg text-ink-900 mb-4">
              Delivery & returns
            </h2>
            <div className="grid sm:grid-cols-3 gap-3">
              <PolicyCard
                icon={Truck}
                title="Delivery"
                body={
                  store.deliveryFeeGHS > 0
                    ? `Flat ${ghs(
                        store.deliveryFeeGHS
                      )} delivery across Ghana.`
                    : "Free delivery across Ghana."
                }
              />
              <PolicyCard
                icon={PackageCheck}
                title="Returns"
                body="Contact the seller within 48 hours of delivery for returns or exchanges."
              />
              <PolicyCard
                icon={Shield}
                title="Buyer protection"
                body="Payments held until delivery is confirmed. Report issues within 7 days."
              />
            </div>
          </div>
        </div>

        {related.length > 0 && (
          <div className="mt-6">
            <h2 className="font-display font-semibold text-lg text-ink-900 mb-3">
              You may also like
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {related.map((r) => {
                const pr = getPricing(r);
                return (
                  <button
                    type="button"
                    key={r.id}
                    onClick={() => onOpenProduct && onOpenProduct(r)}
                    className="group text-left bg-white rounded-xl border border-line-subtle overflow-hidden hover:border-brand-200 hover:shadow-pop transition"
                  >
                    <div className="aspect-square bg-surface-sunken relative">
                      {r.image ? (
                        <Image
                          src={r.image}
                          alt={r.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          fallback={
                            <div className="w-full h-full grid place-items-center">
                              <ImageIcon className="w-6 h-6 text-ink-300" />
                            </div>
                          }
                        />
                      ) : (
                        <div className="w-full h-full grid place-items-center">
                          <ImageIcon className="w-6 h-6 text-ink-300" />
                        </div>
                      )}
                      {pr.hasDiscount && (
                        <span className="absolute top-1.5 left-1.5 bg-red-500 text-white px-1.5 h-5 rounded-full text-[10px] font-semibold">
                          −{pr.discountPct}%
                        </span>
                      )}
                    </div>
                    <div className="p-2">
                      <p className="text-xs font-medium text-ink-900 line-clamp-2 min-h-[2rem]">
                        {r.name}
                      </p>
                      <div className="flex items-center gap-1 mt-1">
                        <span className="text-xs font-semibold text-ink-900">
                          {ghs(pr.price)}
                        </span>
                        {pr.hasDiscount && (
                          <span className="text-[10px] text-ink-400 line-through">
                            {ghs(pr.oldPrice)}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Sticky buy bar mobile */}
      <div className="fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-line-subtle shadow-modal md:hidden">
        <div className="px-4 py-2.5 flex items-center gap-2">
          <div className="flex-1 min-w-0">
            <p className="text-[10px] text-ink-500 truncate">{product.name}</p>
            <div className="flex items-baseline gap-1.5">
              <p className="font-display font-semibold text-ink-900">
                {ghs(price * qty)}
              </p>
              {hasDiscount && (
                <p className="text-[11px] text-ink-400 line-through">
                  {ghs(oldPrice * qty)}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onBuyNow(qty)}
            disabled={!inStock}
            className="h-10 px-4 rounded-lg bg-brand-500 hover:bg-brand-600 disabled:bg-ink-300 text-white text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <ShoppingBag className="w-4 h-4" />
            {inStock ? "Buy" : "Out of stock"}
          </button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 pb-8">
        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={onCopyLink}
            className="inline-flex items-center gap-1.5 text-ink-500 hover:text-brand-600"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-brand-600" /> Link copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" /> Copy product link
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
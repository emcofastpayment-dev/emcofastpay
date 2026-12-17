// src/pages/buyer/BuyerStorePage.jsx
import { useMemo, useState, useEffect, useCallback } from "react";
import { useParams } from "react-router-dom";
import {
  ShoppingBag,
  Store as StoreIcon,
  Image as ImageIcon,
  MapPin,
  BadgeCheck,
  Tag,
  Search,
  X,
  ArrowUpDown,
  Share2,
  Copy,
  Check,
  Filter,
  ChevronDown,
  Star,
  Phone,
  Shield,
  Truck,
  PackageCheck,
  MessageCircle,
  Info,
  Camera,
  Zap,
  Heart,
  AlertCircle,
  QrCode,
  LayoutGrid,
  ArrowRight,
  Loader2,
  Utensils,
  Shirt,
  Layers,
  Smartphone,
  Wifi,
  Wrench,
  Stethoscope,
  Baby,
  Dumbbell,
  Gem,
  BookOpen,
  Sparkles,
  Package,
  GraduationCap,
  Home as HomeIcon,
} from "lucide-react";
import { FaWhatsapp, FaXTwitter } from "react-icons/fa6";
import { findStore, loadStoreStrict } from "../../lib/store";
import { ghs, normalizeGhPhone } from "../../lib/format";
import { STORE_CATEGORIES } from "../../lib/brand";
import SocialLinks from "../../components/ui/SocialLinks";
import BuyerOrdersLink from "../../components/ui/BuyerOrdersLink";
import Image from "../../components/ui/Image";
import ProductDetailPage from "../../components/buyer/ProductDetailPage";
import ScanPayModal from "../../components/buyer/ScanPayModal";

/* ================================================================
   CATEGORY PROFILES
   ================================================================ */
const CATEGORY_PROFILES = {
  food: {
    icon: Utensils,
    noun: "dish",
    nounPlural: "dishes",
    helperTitle: "Food & Beverage",
    helperBody:
      "Customers want to know how long prep takes and what to expect.",
    productFields: [
      { key: "prepTime", label: "Prep time", type: "select", options: ["15 min", "30 min", "45 min", "1 hour", "2+ hours"] },
      { key: "spiceLevel", label: "Spice level", type: "select", options: ["Mild", "Medium", "Hot", "Extra hot", "Not spicy"] },
      { key: "portion", label: "Portion size", type: "select", options: ["Small", "Regular", "Large", "Family size"] },
    ],
    requiresStock: false,
    allowsVariants: false,
  },
  fashion: {
    icon: Shirt,
    noun: "item",
    nounPlural: "items",
    helperTitle: "Fashion & Apparel",
    helperBody: "Buyers want to know sizes and colours before they order.",
    productFields: [
      { key: "sizes", label: "Available sizes", type: "multi", options: ["XS", "S", "M", "L", "XL", "XXL", "Free size"] },
      { key: "colors", label: "Colours", type: "tags" },
      { key: "fabric", label: "Fabric / material", type: "text" },
    ],
    requiresStock: true,
    allowsVariants: true,
  },
  shoes: {
    icon: Layers,
    noun: "pair",
    nounPlural: "pairs",
    helperTitle: "Shoes & Bags",
    helperBody: "Shoe buyers need sizes and stock per size.",
    productFields: [
      { key: "sizes", label: "Available sizes", type: "multi", options: ["36", "37", "38", "39", "40", "41", "42", "43", "44", "45"] },
      { key: "colors", label: "Colours", type: "tags" },
      { key: "material", label: "Material", type: "text" },
    ],
    requiresStock: true,
    allowsVariants: true,
  },
  electronics: {
    icon: Smartphone,
    noun: "device",
    nounPlural: "devices",
    helperTitle: "Phones & Electronics",
    helperBody: "Buyers compare condition, model, and warranty.",
    productFields: [
      { key: "brand", label: "Brand", type: "text" },
      { key: "model", label: "Model", type: "text" },
      { key: "condition", label: "Condition", type: "select", options: ["Brand new", "Like new", "Used - excellent", "Used - good", "For parts"] },
      { key: "warranty", label: "Warranty", type: "select", options: ["No warranty", "1 month", "3 months", "6 months", "1 year"] },
    ],
    requiresStock: true,
    allowsVariants: false,
  },
  digital: {
    icon: Wifi,
    noun: "bundle",
    nounPlural: "bundles",
    helperTitle: "Data & Airtime",
    helperBody: "Sell MTN, Telecel, AirtelTigo bundles without a shipping address.",
    productFields: [
      { key: "network", label: "Network", type: "select", options: ["MTN", "Telecel", "AirtelTigo", "All networks"] },
      { key: "bundleSize", label: "Bundle size", type: "text" },
      { key: "validity", label: "Validity", type: "select", options: ["Daily", "Weekly", "Monthly", "Non-expiry"] },
      { key: "deliveryMode", label: "Delivery method", type: "select", options: ["Instant (by SMS)", "Within 1 hour", "Manual (by request)"] },
    ],
    requiresStock: false,
    allowsVariants: false,
    digital: true,
  },
  beauty: {
    icon: Sparkles,
    noun: "product",
    nounPlural: "products",
    helperTitle: "Beauty & Skincare",
    helperBody: "Customers want to know skin type, ingredients, and shades.",
    productFields: [
      { key: "shades", label: "Shades / tones", type: "tags" },
      { key: "skinType", label: "Best for", type: "select", options: ["All skin types", "Oily", "Dry", "Combination", "Sensitive"] },
      { key: "expiry", label: "Expiry date", type: "text" },
    ],
    requiresStock: true,
    allowsVariants: true,
  },
  health: {
    icon: Stethoscope,
    noun: "product",
    nounPlural: "products",
    helperTitle: "Health & Wellness",
    helperBody: "Health buyers care about trust.",
    productFields: [
      { key: "dosage", label: "Dosage / usage", type: "text" },
      { key: "expiry", label: "Expiry date", type: "text" },
      { key: "certification", label: "Certification", type: "text" },
    ],
    requiresStock: true,
    allowsVariants: false,
  },
  home: {
    icon: HomeIcon,
    noun: "item",
    nounPlural: "items",
    helperTitle: "Home & Kitchen",
    helperBody: "Buyers want dimensions and whether an item is fragile.",
    productFields: [
      { key: "dimensions", label: "Dimensions", type: "text" },
      { key: "material", label: "Material", type: "text" },
      { key: "fragile", label: "Delivery care", type: "select", options: ["Standard", "Fragile - handle with care"] },
    ],
    requiresStock: true,
    allowsVariants: false,
  },
  baby: {
    icon: Baby,
    noun: "item",
    nounPlural: "items",
    helperTitle: "Baby & Kids",
    helperBody: "Parents filter fast by age range.",
    productFields: [
      { key: "ageRange", label: "Suitable age", type: "select", options: ["0-3 months", "3-6 months", "6-12 months", "1-2 years", "2-4 years", "5+ years"] },
      { key: "safety", label: "Safety note", type: "text" },
    ],
    requiresStock: true,
    allowsVariants: true,
  },
  jewelry: {
    icon: Gem,
    noun: "piece",
    nounPlural: "pieces",
    helperTitle: "Jewelry & Accessories",
    helperBody: "Jewellery buyers want to know material and finish.",
    productFields: [
      { key: "material", label: "Material", type: "select", options: ["Gold plated", "925 silver", "Stainless steel", "Brass", "Beads", "Other"] },
      { key: "finish", label: "Finish", type: "select", options: ["Matte", "Glossy", "Antique", "Handmade"] },
      { key: "length", label: "Length / size", type: "text" },
    ],
    requiresStock: true,
    allowsVariants: false,
  },
  sports: {
    icon: Dumbbell,
    noun: "item",
    nounPlural: "items",
    helperTitle: "Sports & Fitness",
    helperBody: "Show sizes, weight, and ideal use.",
    productFields: [
      { key: "sizes", label: "Sizes", type: "multi", options: ["XS", "S", "M", "L", "XL", "XXL"] },
      { key: "weight", label: "Weight", type: "text" },
      { key: "useCase", label: "Best for", type: "text" },
    ],
    requiresStock: true,
    allowsVariants: true,
  },
  books: {
    icon: BookOpen,
    noun: "book",
    nounPlural: "books",
    helperTitle: "Books & Stationery",
    helperBody: "Readers filter by author, edition, and language.",
    productFields: [
      { key: "author", label: "Author", type: "text" },
      { key: "language", label: "Language", type: "select", options: ["English", "Twi", "Ga", "Ewe", "Hausa", "French", "Other"] },
      { key: "format", label: "Format", type: "select", options: ["Paperback", "Hardcover", "E-book"] },
    ],
    requiresStock: true,
    allowsVariants: false,
  },
  services: {
    icon: Wrench,
    noun: "service",
    nounPlural: "services",
    helperTitle: "Services",
    helperBody: "Describe what you do, how long it takes, and how it's delivered.",
    productFields: [
      { key: "duration", label: "Duration", type: "text" },
      { key: "mode", label: "Mode", type: "select", options: ["In-person", "Online", "Mobile (I come to you)"] },
      { key: "whatYouGet", label: "What the buyer gets", type: "text" },
    ],
    requiresStock: false,
    allowsVariants: false,
  },
  medical: {
    icon: Stethoscope,
    noun: "session",
    nounPlural: "sessions",
    helperTitle: "Doctors & Consultation",
    helperBody: "Patients need clear consultation details.",
    productFields: [
      { key: "specialty", label: "Specialty", type: "text" },
      { key: "duration", label: "Session duration", type: "select", options: ["15 min", "30 min", "45 min", "1 hour"] },
      { key: "mode", label: "Consultation mode", type: "select", options: ["In-person", "Virtual (video)", "Phone call"] },
    ],
    requiresStock: false,
    allowsVariants: false,
  },
  education: {
    icon: GraduationCap,
    noun: "course",
    nounPlural: "courses",
    helperTitle: "Education & Training",
    helperBody: "Students want to know level, duration, and delivery.",
    productFields: [
      { key: "level", label: "Level", type: "select", options: ["Beginner", "Intermediate", "Advanced"] },
      { key: "duration", label: "Duration", type: "text" },
      { key: "delivery", label: "Delivery", type: "select", options: ["Online (live)", "Online (recorded)", "In-person"] },
    ],
    requiresStock: false,
    allowsVariants: false,
  },
  other: {
    icon: ShoppingBag,
    noun: "item",
    nounPlural: "items",
    helperTitle: "General",
    helperBody: "You can sell anything here.",
    productFields: [],
    requiresStock: true,
    allowsVariants: false,
  },
};

function profileFor(category) {
  return CATEGORY_PROFILES[category] || CATEGORY_PROFILES.other;
}

function categoryLabel(value) {
  return STORE_CATEGORIES.find((c) => c.value === value)?.label || "Other";
}

/* ================================================================
   CONSTANTS
   ================================================================ */
const SORT_OPTIONS = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low → high" },
  { value: "price-desc", label: "Price: high → low" },
  { value: "rating", label: "Top rated" },
  { value: "name", label: "Name A–Z" },
];

const TABS = [
  { id: "products", label: "Products", icon: ShoppingBag },
  { id: "about", label: "About", icon: Info },
  { id: "reviews", label: "Reviews", icon: Star },
];

const REVIEWS_KEY = (slug) => `sika_reviews_${slug}`;

function readReviews(slug) {
  try {
    return JSON.parse(localStorage.getItem(REVIEWS_KEY(slug))) || {};
  } catch {
    return {};
  }
}

function writeReviews(slug, data) {
  try {
    localStorage.setItem(REVIEWS_KEY(slug), JSON.stringify(data));
  } catch {}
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

function readInitialTab() {
  if (typeof window === "undefined") return "products";
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get("tab") || "products";
  } catch {
    return "products";
  }
}

/* ================================================================
   MAIN PAGE
   ================================================================ */
export default function BuyerStorePage() {
  const { slug } = useParams();

  const cachedStore = findStore(slug);
  const [store, setStore] = useState(cachedStore || null);
  const [status, setStatus] = useState(cachedStore ? "ready" : "loading");
  const [loadError, setLoadError] = useState("");

  const reload = useCallback(async () => {
    if (!slug) {
      setStatus("missing");
      return;
    }
    setStatus("loading");
    setLoadError("");
    try {
      const fresh = await loadStoreStrict(slug);
      setStore(fresh);
      setStatus("ready");
    } catch (err) {
      const httpStatus = err?.status;
      const freshCached = findStore(slug);
      if (httpStatus === 403) {
        setStatus("hidden");
      } else if (httpStatus === 404) {
        setStatus("missing");
      } else if (freshCached) {
        setStore(freshCached);
        setStatus("ready");
      } else {
        setStatus("error");
        setLoadError(err?.message || "Could not load this store.");
      }
    }
  }, [slug]);

  useEffect(() => {
    reload();
  }, [reload]);

  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [sort, setSort] = useState("featured");
  const [detailProduct, setDetailProduct] = useState(null);
  const [showShare, setShowShare] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [scanProduct, setScanProduct] = useState(null);
  const [scanQuantity, setScanQuantity] = useState(1);
  const [copied, setCopied] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [reviews, setReviews] = useState({});
  const [activeTab, setActiveTab] = useState(readInitialTab);
  const [wishlist, setWishlist] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(`sika_wish_${slug}`)) || [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (!slug) {
      setReviews({});
      return;
    }
    setReviews(readReviews(slug));
  }, [slug]);

  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 240;
      setScrolled((prev) => (prev === next ? prev : next));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(`sika_wish_${slug}`, JSON.stringify(wishlist));
    } catch {}
  }, [wishlist, slug]);

  const categories = useMemo(() => {
    if (!store?.products) return [];
    const set = new Set();
    store.products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [store?.products]);

  const storeRating = useMemo(() => {
    const all = Object.values(reviews).flat();
    if (all.length === 0) return { avg: 0, count: 0 };
    return { avg: starAverage(all), count: all.length };
  }, [reviews]);

  const filtered = useMemo(() => {
    if (!store?.products) return [];
    let list = [...store.products];

    if (activeCategory !== "all") {
      list = list.filter((p) => p.category === activeCategory);
    }

    if (search.trim()) {
      const q = search.toLowerCase().trim();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.description || "").toLowerCase().includes(q) ||
          (p.fields?.brand || "").toLowerCase().includes(q) ||
          (p.fields?.model || "").toLowerCase().includes(q) ||
          (p.fields?.author || "").toLowerCase().includes(q) ||
          (p.fields?.network || "").toLowerCase().includes(q)
      );
    }

    switch (sort) {
      case "price-asc":
        list.sort((a, b) => Number(a.price) - Number(b.price));
        break;
      case "price-desc":
        list.sort((a, b) => Number(b.price) - Number(a.price));
        break;
      case "name":
        list.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case "newest":
        list.sort((a, b) => (b.id || "").localeCompare(a.id || ""));
        break;
      case "rating":
        list.sort((a, b) => {
          const ra = starAverage(reviews[a.id] || []);
          const rb = starAverage(reviews[b.id] || []);
          return rb - ra;
        });
        break;
      default:
        break;
    }
    return list;
  }, [store?.products, activeCategory, search, sort, reviews]);

  if (status === "loading") {
    return (
      <div className="min-h-screen grid place-items-center bg-surface-base p-6">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-brand-500 animate-spin mx-auto" />
          <p className="text-sm text-ink-500 mt-3">Loading store…</p>
        </div>
      </div>
    );
  }

  if (status === "hidden") {
    return (
      <div className="min-h-screen grid place-items-center bg-surface-base p-6">
        <div className="text-center max-w-sm">
          <StoreIcon className="w-12 h-12 text-ink-300 mx-auto mb-3" />
          <h1 className="font-display font-semibold text-xl mb-1">
            Store is private
          </h1>
          <p className="text-sm text-ink-500">
            The seller has hidden this store for now. Check back later.
          </p>
          <a
            href="/stores"
            className="text-brand-600 underline text-sm mt-4 inline-block"
          >
            Browse other stores
          </a>
        </div>
      </div>
    );
  }

  if (status === "missing") {
    return (
      <div className="min-h-screen grid place-items-center bg-surface-base p-6">
        <div className="text-center max-w-sm">
          <StoreIcon className="w-12 h-12 text-ink-300 mx-auto mb-3" />
          <h1 className="font-display font-semibold text-xl mb-1">
            Store not found
          </h1>
          <p className="text-sm text-ink-500">
            This link may be broken or the store was removed.
          </p>
          <a
            href="/stores"
            className="text-brand-600 underline text-sm mt-4 inline-block"
          >
            Browse all stores
          </a>
        </div>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="min-h-screen grid place-items-center bg-surface-base p-6">
        <div className="text-center max-w-sm">
          <AlertCircle className="w-12 h-12 text-amber-500 mx-auto mb-3" />
          <h1 className="font-display font-semibold text-xl mb-1">
            Couldn't load this store
          </h1>
          <p className="text-sm text-ink-500 break-words">{loadError}</p>
          <button
            type="button"
            onClick={reload}
            className="mt-4 inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-ink-900 hover:bg-ink-800 text-white text-sm font-medium"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!store || !store.isPublic) {
    return (
      <div className="min-h-screen grid place-items-center bg-surface-base p-6">
        <div className="text-center max-w-sm">
          <StoreIcon className="w-12 h-12 text-ink-300 mx-auto mb-3" />
          <h1 className="font-display font-semibold text-xl mb-1">
            Store not found
          </h1>
          <p className="text-sm text-ink-500">
            This link may be broken or the store was removed.
          </p>
          <a
            href="/stores"
            className="text-brand-600 underline text-sm mt-4 inline-block"
          >
            Browse all stores
          </a>
        </div>
      </div>
    );
  }

  const storeCategoryLabel = categoryLabel(store.category);
  const storeProfile = profileFor(store.category);
  const hasSocials =
    store.socials && Object.values(store.socials).some((v) => v);
  const shareUrl = typeof window !== "undefined" ? window.location.href : "";

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {}
  }

  async function nativeShare() {
    if (navigator.share) {
      try {
        await navigator.share({
          title: store.shopName,
          text: `Check out ${store.shopName} on Emco`,
          url: shareUrl,
        });
      } catch {}
    } else {
      setShowShare(true);
    }
  }

  function addReview(productId, review) {
    const next = {
      ...reviews,
      [productId]: [review, ...(reviews[productId] || [])],
    };
    setReviews(next);
    writeReviews(store.slug, next);
  }

  function toggleWishlist(productId) {
    setWishlist((list) =>
      list.includes(productId)
        ? list.filter((id) => id !== productId)
        : [...list, productId]
    );
  }

  function selectTab(tab) {
    setActiveTab(tab);
    const base = `/s/${store.slug}`;
    window.history.replaceState(
      null,
      "",
      tab === "products" ? base : `${base}?tab=${tab}`
    );
  }

  function buyNow(product, qty = 1) {
    window.location.href = `/buy/${store.slug}/${product.id}?qty=${qty}`;
  }

  if (detailProduct) {
    return (
      <>
        <ProductDetailPage
          store={store}
          storeProfile={storeProfile}
          product={detailProduct}
          reviews={reviews[detailProduct.id] || []}
          wishlist={wishlist}
          onToggleWishlist={toggleWishlist}
          onAddReview={(r) => addReview(detailProduct.id, r)}
          onBack={() => setDetailProduct(null)}
          onShare={nativeShare}
          onCopyLink={copyLink}
          copied={copied}
          onBuyNow={(qty) => buyNow(detailProduct, qty)}
          onScanPay={(qty = 1) => {
            setScanProduct(detailProduct);
            setScanQuantity(Math.max(1, Number(qty) || 1));
            setShowScanner(true);
          }}
          related={store.products
            .filter(
              (p) =>
                p.id !== detailProduct.id &&
                p.category === detailProduct.category
            )
            .slice(0, 6)}
          onOpenProduct={(p) => setDetailProduct(p)}
        />

        {showScanner && (
          <ScanPayModal
            store={store}
            products={store.products}
            initialProduct={scanProduct || detailProduct}
            initialQuantity={scanQuantity}
            onClose={() => setShowScanner(false)}
            onOpenCheckout={(product, quantity) => {
              setShowScanner(false);
              if (product) {
                window.location.href = `/buy/${store.slug}/${product.id}?qty=${quantity}&src=qr`;
              } else {
                window.location.href = `/s/${store.slug}?src=qr`;
              }
            }}
          />
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-surface-base pb-24 md:pb-0">
      {/* STICKY MINI HEADER */}
      <div
        className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 ${
          scrolled
            ? "translate-y-0 opacity-100"
            : "-translate-y-full opacity-0 pointer-events-none"
        }`}
      >
        <div className="bg-white/90 backdrop-blur-xl border-b border-line-subtle shadow-card">
          <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              {store.avatar ? (
                <Image
                  src={store.avatar}
                  alt={store.shopName}
                  className="w-8 h-8 rounded-full object-cover border border-line-subtle flex-shrink-0"
                  fallback={
                    <div className="w-8 h-8 rounded-full bg-brand-500 text-white grid place-items-center font-display font-semibold text-xs flex-shrink-0">
                      {store.shopName.charAt(0).toUpperCase()}
                    </div>
                  }
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-brand-500 text-white grid place-items-center font-display font-semibold text-xs flex-shrink-0">
                  {store.shopName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink-900 truncate">
                  {store.shopName}
                </p>
                <p className="text-[10px] text-ink-500 truncate">
                  {store.products.length} {storeProfile.nounPlural} · ⭐{" "}
                  {storeRating.avg || "New"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <BuyerOrdersLink
                compact
                className="relative w-8 h-8 rounded-lg border border-line-strong text-ink-700 hover:bg-surface-sunken"
                iconClassName="w-4 h-4"
              />
              <button
                type="button"
                onClick={() => setShowScanner(true)}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-ink-900 text-white text-xs font-medium hover:bg-ink-800"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Pay via QR</span>
              </button>
              {store.whatsapp && (
                <a
                  href={`https://wa.me/${normalizeGhPhone(
                    store.whatsapp
                  )}?text=${encodeURIComponent(
                    `Hello ${store.shopName}! I'd like to ask about your products.`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#25D366] hover:bg-[#1eb055] text-white text-xs font-medium"
                >
                  <FaWhatsapp className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Chat</span>
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* COVER */}
      <div className="relative h-44 sm:h-60 md:h-72 bg-surface-sunken overflow-hidden">
        {store.cover ? (
          <Image
            src={store.cover}
            alt={`${store.shopName} cover`}
            className="w-full h-full object-cover"
            fallback={
              <div className="w-full h-full bg-gradient-to-br from-brand-500 via-brand-600 to-brand-700 relative">
                <div
                  className="absolute inset-0 opacity-20"
                  style={{
                    backgroundImage:
                      "radial-gradient(circle at 20% 30%, rgba(255,255,255,0.4) 0, transparent 40%), radial-gradient(circle at 80% 70%, rgba(255,255,255,0.3) 0, transparent 45%)",
                  }}
                />
              </div>
            }
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-brand-500 via-brand-600 to-brand-700 relative">
            <div
              className="absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 20% 30%, rgba(255,255,255,0.4) 0, transparent 40%), radial-gradient(circle at 80% 70%, rgba(255,255,255,0.3) 0, transparent 45%)",
              }}
            />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-ink-900/70 via-transparent to-transparent" />

        <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
          <a
            href="/marketplace"
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-white/95 backdrop-blur text-ink-900 text-xs font-medium hover:bg-white shadow-card"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Marketplace</span>
          </a>
          <div className="flex items-center gap-2">
            <BuyerOrdersLink
              compact
              className="w-8 h-8 rounded-full bg-white/95 backdrop-blur text-ink-900 shadow-card hover:bg-white"
              iconClassName="w-4 h-4"
            />
            <button
              type="button"
              onClick={nativeShare}
              className="w-8 h-8 rounded-full bg-white/95 backdrop-blur text-ink-900 grid place-items-center hover:bg-white shadow-card"
              aria-label="Share"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* IDENTITY */}
      <div className="max-w-6xl mx-auto px-4 -mt-16 sm:-mt-20 relative">
        <div className="bg-white rounded-2xl border border-line-subtle shadow-card p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-start gap-4 sm:gap-5">
            {store.avatar ? (
              <Image
                src={store.avatar}
                alt={store.shopName}
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover border-4 border-white shadow-card flex-shrink-0"
                fallback={
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-brand-500 text-white grid place-items-center font-display font-semibold text-3xl border-4 border-white shadow-card flex-shrink-0">
                    {store.shopName.charAt(0).toUpperCase()}
                  </div>
                }
              />
            ) : (
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-brand-500 text-white grid place-items-center font-display font-semibold text-3xl border-4 border-white shadow-card flex-shrink-0">
                {store.shopName.charAt(0).toUpperCase()}
              </div>
            )}

            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h1 className="text-xl sm:text-2xl font-display font-semibold text-ink-900 truncate">
                      {store.shopName}
                    </h1>
                    {store.verified && (
                      <BadgeCheck className="w-5 h-5 text-brand-600 flex-shrink-0" />
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500 mt-1.5">
                    <span className="inline-flex items-center gap-1">
                      <Tag className="w-3 h-3" /> {storeCategoryLabel}
                    </span>
                    {store.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {store.location}
                      </span>
                    )}
                    <span>
                      {store.products.length} {storeProfile.nounPlural}
                    </span>
                    {storeRating.count > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        {storeRating.avg} ({storeRating.count})
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  {store.phone && (
                    <a
                      href={`tel:${normalizeGhPhone(store.phone)}`}
                      className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-line-strong hover:bg-surface-sunken text-ink-900 text-sm font-medium"
                    >
                      <Phone className="w-4 h-4" /> Call
                    </a>
                  )}
                  {store.whatsapp && (
                    <a
                      href={`https://wa.me/${normalizeGhPhone(
                        store.whatsapp
                      )}?text=${encodeURIComponent(
                        `Hello ${store.shopName}! I'd like to ask about your products.`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="hidden sm:inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#25D366] hover:bg-[#1eb055] text-white text-sm font-medium"
                    >
                      <FaWhatsapp className="w-4 h-4" /> Chat
                    </a>
                  )}
                </div>
              </div>

              {store.bio && (
                <p className="text-sm text-ink-600 leading-relaxed mt-3">
                  {store.bio}
                </p>
              )}

              <div className="mt-3 flex flex-wrap gap-2">
                <TrustBadge icon={Shield} label="Secure checkout" />
                <TrustBadge icon={Truck} label="Fast delivery" />
                <TrustBadge icon={PackageCheck} label="Buyer protection" />
                {store.verified && (
                  <TrustBadge
                    icon={BadgeCheck}
                    label="Verified seller"
                    tone="success"
                  />
                )}
                {storeProfile.digital && (
                  <TrustBadge
                    icon={Zap}
                    label="Instant delivery"
                    tone="success"
                  />
                )}
              </div>

              {hasSocials && (
                <div className="mt-3">
                  <SocialLinks
                    socials={{
                      ...store.socials,
                      whatsapp: store.socials?.whatsapp || store.whatsapp,
                    }}
                    size="sm"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* TAB BAR */}
      <div className="max-w-6xl mx-auto px-4 mt-4">
        <div className="bg-white rounded-2xl border border-line-subtle shadow-card p-1 flex items-center gap-1 overflow-x-auto scrollbar-hide">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => selectTab(t.id)}
              className={`inline-flex items-center gap-1.5 h-10 px-4 rounded-lg text-sm font-medium whitespace-nowrap transition ${
                activeTab === t.id
                  ? "bg-ink-900 text-white"
                  : "text-ink-700 hover:bg-surface-sunken"
              }`}
            >
              <t.icon className="w-4 h-4" />
              {t.label}
              {t.id === "reviews" && storeRating.count > 0 && (
                <span
                  className={`text-[10px] px-1.5 rounded-full ${
                    activeTab === t.id
                      ? "bg-white/20"
                      : "bg-surface-sunken text-ink-600"
                  }`}
                >
                  {storeRating.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* TAB CONTENT */}
      <div className="max-w-6xl mx-auto px-4 py-6">
        {activeTab === "products" && (
          <ProductsTab
            store={store}
            storeProfile={storeProfile}
            search={search}
            setSearch={setSearch}
            activeCategory={activeCategory}
            setActiveCategory={setActiveCategory}
            sort={sort}
            setSort={setSort}
            categories={categories}
            filtered={filtered}
            reviews={reviews}
            wishlist={wishlist}
            onToggleWishlist={toggleWishlist}
            setDetailProduct={setDetailProduct}
            onScan={() => setShowScanner(true)}
            onBuyNow={buyNow}
          />
        )}

        {activeTab === "about" && (
          <AboutTab
            store={store}
            categoryLabel={storeCategoryLabel}
            rating={storeRating}
            profile={storeProfile}
          />
        )}

        {activeTab === "reviews" && (
          <ReviewsTab
            store={store}
            reviews={reviews}
            storeRating={storeRating}
            profile={storeProfile}
          />
        )}
      </div>

      {/* EXPLORE MORE */}
      <div className="max-w-6xl mx-auto px-4 pb-4">
        <div className="bg-white rounded-2xl border border-line-subtle shadow-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-brand-50 text-brand-600 grid place-items-center flex-shrink-0">
              <LayoutGrid className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-semibold text-ink-900">
                Didn't find what you're looking for?
              </h3>
              <p className="text-sm text-ink-500 mt-0.5">
                Explore more sellers on Emco and discover what's fresh.
              </p>
            </div>
          </div>
          <a
            href="/marketplace"
            className="inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded-lg bg-ink-900 hover:bg-ink-800 text-white text-sm font-semibold flex-shrink-0"
          >
            Browse marketplace
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      </div>

      {/* FOOTER */}
      <div className="max-w-6xl mx-auto px-4 pb-8 text-center">
        <p className="text-xs text-ink-400">
          Made with{" "}
          <a href="/" className="text-brand-600 hover:underline font-medium">
            Emco
          </a>{" "}
          — the storefront for Ghanaian sellers
        </p>
      </div>

      {/* STICKY MOBILE CTA */}
      <div className="fixed bottom-0 left-0 right-0 z-30 md:hidden bg-white border-t border-line-subtle shadow-modal">
        <div className="px-4 py-2.5 flex items-center gap-2">
          <button
            type="button"
            onClick={nativeShare}
            className="w-10 h-10 rounded-lg border border-line-strong grid place-items-center text-ink-700 flex-shrink-0"
            aria-label="Share"
          >
            <Share2 className="w-4 h-4" />
          </button>
          <BuyerOrdersLink
            compact
            className="w-10 h-10 rounded-lg border border-line-strong text-ink-700 flex-shrink-0"
            iconClassName="w-4 h-4"
          />
          <button
            type="button"
            onClick={() => setShowScanner(true)}
            className="w-10 h-10 rounded-lg bg-ink-900 text-white grid place-items-center flex-shrink-0"
            aria-label="Pay via QR"
          >
            <QrCode className="w-4 h-4" />
          </button>
          {store.phone && (
            <a
              href={`tel:${normalizeGhPhone(store.phone)}`}
              className="w-10 h-10 rounded-lg border border-line-strong grid place-items-center text-ink-700 flex-shrink-0"
              aria-label="Call"
            >
              <Phone className="w-4 h-4" />
            </a>
          )}
          {store.whatsapp && (
            <a
              href={`https://wa.me/${normalizeGhPhone(
                store.whatsapp
              )}?text=${encodeURIComponent(
                `Hello ${store.shopName}! I'd like to ask about your products.`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-2 h-10 rounded-lg bg-[#25D366] hover:bg-[#1eb055] text-white text-sm font-semibold"
            >
              <FaWhatsapp className="w-4 h-4" />
              Chat
            </a>
          )}
        </div>
      </div>

      {showShare && (
        <ShareModal
          store={store}
          shareUrl={shareUrl}
          copied={copied}
          onCopy={copyLink}
          onClose={() => setShowShare(false)}
        />
      )}

      {showScanner && (
        <ScanPayModal
          store={store}
          products={store.products}
          initialProduct={scanProduct}
          initialQuantity={scanQuantity}
          onClose={() => setShowScanner(false)}
          onOpenCheckout={(product, quantity) => {
            setShowScanner(false);
            if (product) {
              window.location.href = `/buy/${store.slug}/${product.id}?qty=${quantity}&src=qr`;
            } else {
              window.location.href = `/s/${store.slug}?src=qr`;
            }
          }}
        />
      )}
    </div>
  );
}

/* ================================================================
   TrustBadge
   ================================================================ */
function TrustBadge({ icon: Icon, label, tone = "default" }) {
  const toneCls =
    tone === "success"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : "bg-surface-base text-ink-700 border-line-subtle";
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 h-6 rounded-full border text-[11px] font-medium ${toneCls}`}
    >
      <Icon className="w-3 h-3" />
      {label}
    </span>
  );
}

/* ================================================================
   ShareModal
   ================================================================ */
function ShareModal({ store, shareUrl, copied, onCopy, onClose }) {
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center p-4"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-ink-900/50 backdrop-blur-sm" />
      <div
        className="relative w-full max-w-sm bg-white rounded-2xl shadow-modal p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display font-semibold text-ink-900">
            Share this store
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded grid place-items-center hover:bg-surface-sunken"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(
              `Check out ${store.shopName} on Emco: ${shareUrl}`
            )}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-3 w-full h-11 px-3 rounded-lg border border-line-subtle hover:border-brand-200 transition text-sm"
          >
            <FaWhatsapp className="w-4 h-4 text-[#25D366]" />
            Share on WhatsApp
          </a>
          <a
            href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(
              `Check out ${store.shopName} on Emco`
            )}&url=${encodeURIComponent(shareUrl)}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-3 w-full h-11 px-3 rounded-lg border border-line-subtle hover:border-brand-200 transition text-sm"
          >
            <FaXTwitter className="w-4 h-4 text-ink-900" />
            Share on X
          </a>
          <button
            type="button"
            onClick={onCopy}
            className="flex items-center gap-3 w-full h-11 px-3 rounded-lg border border-line-subtle hover:border-brand-200 transition text-sm"
          >
            {copied ? (
              <Check className="w-4 h-4 text-brand-600" />
            ) : (
              <Copy className="w-4 h-4 text-ink-500" />
            )}
            {copied ? "Link copied" : "Copy link"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ================================================================
   ProductsTab
   ================================================================ */
function ProductsTab({
  store,
  storeProfile,
  search,
  setSearch,
  activeCategory,
  setActiveCategory,
  sort,
  setSort,
  categories,
  filtered,
  reviews,
  wishlist,
  onToggleWishlist,
  setDetailProduct,
  onScan,
  onBuyNow,
}) {
  return (
    <>
      <div className="bg-white rounded-2xl border border-line-subtle shadow-card p-3 sm:p-4 space-y-3 mb-6">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${storeProfile.nounPlural}...`}
              className="w-full h-10 pl-9 pr-9 rounded-lg border border-line-strong text-sm bg-white focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/10 transition"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded grid place-items-center text-ink-400 hover:text-ink-700"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="relative">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="h-10 pl-9 pr-8 rounded-lg border border-line-strong text-sm bg-white focus:outline-none focus:border-brand-500 appearance-none cursor-pointer min-w-[160px] w-full sm:w-auto"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <ArrowUpDown className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-400 pointer-events-none" />
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ink-400 pointer-events-none" />
          </div>

          <button
            type="button"
            onClick={onScan}
            className="h-10 px-3 rounded-lg bg-ink-900 hover:bg-ink-800 text-white text-sm font-medium inline-flex items-center justify-center gap-1.5 flex-shrink-0"
          >
            <QrCode className="w-4 h-4" />
            <span className="hidden sm:inline">Pay via QR</span>
          </button>
        </div>

        {categories.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-hide">
            <CategoryChip
              active={activeCategory === "all"}
              onClick={() => setActiveCategory("all")}
            >
              All
            </CategoryChip>
            {categories.map((c) => (
              <CategoryChip
                key={c}
                active={activeCategory === c}
                onClick={() => setActiveCategory(c)}
              >
                {c}
              </CategoryChip>
            ))}
          </div>
        )}
      </div>

      {store.products.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-line-subtle">
          <ImageIcon className="w-10 h-10 text-ink-300 mx-auto mb-3" />
          <p className="text-ink-500 text-sm">
            This store hasn't added {storeProfile.nounPlural} yet.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-line-subtle">
          <Filter className="w-10 h-10 text-ink-300 mx-auto mb-3" />
          <p className="font-medium text-ink-900 mb-1">
            No {storeProfile.nounPlural} match
          </p>
          <p className="text-sm text-ink-500 mb-4">
            Try a different search or category.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setActiveCategory("all");
            }}
            className="text-sm text-brand-600 font-medium hover:underline"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between mb-4 text-xs text-ink-500">
            <span>
              {filtered.length}{" "}
              {filtered.length === 1
                ? storeProfile.noun
                : storeProfile.nounPlural}
              {search && ` matching "${search}"`}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {filtered.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                storeProfile={storeProfile}
                reviews={reviews[p.id] || []}
                saved={wishlist.includes(p.id)}
                onToggleSave={() => onToggleWishlist(p.id)}
                onOpen={() => setDetailProduct(p)}
                onBuy={() => onBuyNow(p, 1)}
              />
            ))}
          </div>
        </>
      )}
    </>
  );
}

function CategoryChip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center h-7 px-3 rounded-full text-xs font-medium whitespace-nowrap transition ${
        active
          ? "bg-ink-900 text-white"
          : "bg-white border border-line-subtle text-ink-700 hover:bg-surface-sunken"
      }`}
    >
      {children}
    </button>
  );
}

function ProductCard({
  product,
  storeProfile,
  reviews,
  saved,
  onToggleSave,
  onOpen,
  onBuy,
}) {
  const avg = starAverage(reviews);
  const { price, oldPrice, hasDiscount, discountPct } = getPricing(product);
  const stock = product.stock;
  const inStock =
    stock === undefined || stock === null || Number(stock) > 0;
  const fields = product.fields || {};
  const previewAttribute = storeProfile.productFields
    .map((f) => fields[f.key])
    .find((v) => v !== undefined && v !== null && v !== "");

  return (
    <article
      className="group bg-white rounded-2xl border border-line-subtle overflow-hidden hover:border-brand-200 hover:shadow-pop transition-all cursor-pointer"
      onClick={onOpen}
    >
      <div className="relative aspect-square bg-surface-sunken overflow-hidden">
        {product.image ? (
          <Image
            src={product.image}
            alt={product.name}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            loading="lazy"
            fallback={
              <div className="w-full h-full grid place-items-center">
                <ImageIcon className="w-8 h-8 text-ink-300" />
              </div>
            }
          />
        ) : (
          <div className="w-full h-full grid place-items-center">
            <ImageIcon className="w-8 h-8 text-ink-300" />
          </div>
        )}

        {hasDiscount && (
          <div className="absolute top-2 left-2 bg-red-500 text-white px-1.5 h-6 rounded-full inline-flex items-center text-[10px] font-bold shadow-card">
            −{discountPct}%
          </div>
        )}

        {!inStock && (
          <div className="absolute inset-0 bg-black/40 grid place-items-center">
            <span className="bg-white text-ink-900 px-2 py-1 rounded-full text-[10px] font-semibold">
              Out of stock
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSave();
          }}
          className={`absolute top-2 right-2 w-7 h-7 rounded-full grid place-items-center transition shadow-card ${
            saved
              ? "bg-red-500 text-white"
              : "bg-white/90 backdrop-blur text-ink-700 hover:bg-white"
          }`}
          aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
        >
          <Heart className={`w-3.5 h-3.5 ${saved ? "fill-white" : ""}`} />
        </button>

        {product.gallery && product.gallery.length > 0 && (
          <div className="absolute bottom-2 left-2 bg-white/90 backdrop-blur px-1.5 h-6 rounded-full inline-flex items-center gap-1 text-[10px] font-medium text-ink-700">
            <Camera className="w-3 h-3" />
            {product.gallery.length + 1}
          </div>
        )}
      </div>

      <div className="p-3 sm:p-4">
        <h3 className="font-medium text-ink-900 text-sm leading-snug line-clamp-2 min-h-[2.5rem]">
          {product.name}
        </h3>
        {reviews.length > 0 ? (
          <div className="flex items-center gap-1 mt-1">
            <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
            <span className="text-[11px] text-ink-700 font-medium">{avg}</span>
            <span className="text-[10px] text-ink-500">
              ({reviews.length})
            </span>
          </div>
        ) : previewAttribute ? (
          <p className="text-[10px] text-ink-500 mt-0.5 line-clamp-1">
            {String(previewAttribute)}
          </p>
        ) : (
          product.description && (
            <p className="text-xs text-ink-500 mt-0.5 line-clamp-1">
              {product.description}
            </p>
          )
        )}
        <div className="mt-2 flex items-end justify-between gap-1.5">
          <div className="min-w-0">
            <p className="font-display font-semibold text-ink-900 text-sm">
              {ghs(price)}
            </p>
            {hasDiscount && (
              <p className="text-[10px] text-ink-400 line-through">
                {ghs(oldPrice)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onBuy();
            }}
            disabled={!inStock}
            className="h-7 px-2 rounded-md bg-brand-500 hover:bg-brand-600 disabled:bg-ink-300 disabled:cursor-not-allowed text-white text-[11px] font-medium inline-flex items-center gap-1 flex-shrink-0"
          >
            <ShoppingBag className="w-3 h-3" />
            {inStock ? "Buy" : "Sold"}
          </button>
        </div>
      </div>
    </article>
  );
}

/* ================================================================
   AboutTab
   ================================================================ */
function AboutTab({ store, categoryLabel, rating, profile }) {
  const hours = store.hours || {};
  const isOpenNow = checkOpenNow(hours);
  const enabledDays = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
  const dayLabels = {
    mon: "Mon",
    tue: "Tue",
    wed: "Wed",
    thu: "Thu",
    fri: "Fri",
    sat: "Sat",
    sun: "Sun",
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="lg:col-span-2 space-y-4">
        <div className="bg-white rounded-2xl border border-line-subtle shadow-card p-5">
          <h2 className="font-display font-semibold text-lg text-ink-900 mb-2">
            About {store.shopName}
          </h2>
          <p className="text-sm text-ink-600 leading-relaxed">
            {store.bio || "This seller hasn't added a bio yet."}
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
            <MiniStat
              label={
                profile.nounPlural.charAt(0).toUpperCase() +
                profile.nounPlural.slice(1)
              }
              value={store.products.length}
              icon={Package}
            />
            <MiniStat label="Category" value={categoryLabel} icon={Tag} />
            <MiniStat
              label="Rating"
              value={rating.count > 0 ? `${rating.avg} ★` : "New"}
              icon={Star}
            />
            <MiniStat
              label="Since"
              value={
                store.createdAt
                  ? new Date(store.createdAt).getFullYear()
                  : "—"
              }
              icon={Zap}
            />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-line-subtle shadow-card p-5">
          <h2 className="font-display font-semibold text-base text-ink-900 mb-3">
            Delivery & returns
          </h2>
          <div className="space-y-3 text-sm text-ink-700">
            <PolicyRow
              icon={Truck}
              title="Delivery"
              body={
                store.deliveryFeeGHS > 0
                  ? `Flat fee of ${ghs(
                      store.deliveryFeeGHS
                    )} within Ghana. Buyer can choose pickup at checkout.`
                  : "Free delivery within Ghana. Buyer can choose pickup at checkout."
              }
            />
            {profile.digital && (
              <PolicyRow
                icon={Zap}
                title="Instant delivery"
                body={`Digital ${profile.nounPlural} are delivered automatically after payment — no shipping address needed.`}
              />
            )}
            <PolicyRow
              icon={PackageCheck}
              title="Returns"
              body="Contact the seller within 48 hours of delivery for returns or exchanges."
            />
            <PolicyRow
              icon={Shield}
              title="Buyer protection"
              body="All payments are held until delivery is confirmed. Report issues within 7 days."
            />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-line-subtle shadow-card p-5">
          <h2 className="font-display font-semibold text-base text-ink-900 mb-3">
            What to expect from this {categoryLabel.toLowerCase()} store
          </h2>
          <p className="text-sm text-ink-600 leading-relaxed mb-3">
            {profile.helperBody}
          </p>
          {profile.productFields.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {profile.productFields.map((f) => (
                <span
                  key={f.key}
                  className="inline-flex items-center gap-1 bg-surface-sunken px-2 h-6 rounded-full text-[11px] text-ink-700"
                >
                  <profile.icon className="w-3 h-3" />
                  {f.label}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="space-y-4">
        <div className="bg-white rounded-2xl border border-line-subtle shadow-card p-5">
          <h3 className="font-display font-semibold text-base text-ink-900 mb-3">
            Contact {store.shopName}
          </h3>
          <div className="space-y-2">
            {store.phone && (
              <a
                href={`tel:${normalizeGhPhone(store.phone)}`}
                className="flex items-center gap-3 w-full h-11 px-3 rounded-lg border border-line-subtle hover:border-brand-200 transition text-sm"
              >
                <Phone className="w-4 h-4 text-brand-600" />
                <div className="flex-1 text-left">
                  <p className="font-medium text-ink-900">Call seller</p>
                  <p className="text-xs text-ink-500">{store.phone}</p>
                </div>
              </a>
            )}
            {store.whatsapp && (
              <a
                href={`https://wa.me/${normalizeGhPhone(
                  store.whatsapp
                )}?text=${encodeURIComponent(
                  `Hello ${store.shopName}! I'd like to ask about your products.`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 w-full h-11 px-3 rounded-lg border border-line-subtle hover:border-brand-200 transition text-sm"
              >
                <FaWhatsapp className="w-4 h-4 text-[#25D366]" />
                <div className="flex-1 text-left">
                  <p className="font-medium text-ink-900">WhatsApp</p>
                  <p className="text-xs text-ink-500">Chat with seller</p>
                </div>
              </a>
            )}
            {store.location && (
              <div className="flex items-center gap-3 w-full h-11 px-3 rounded-lg bg-surface-base text-sm">
                <MapPin className="w-4 h-4 text-brand-600" />
                <div className="flex-1 text-left">
                  <p className="font-medium text-ink-900">Location</p>
                  <p className="text-xs text-ink-500">{store.location}</p>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-line-subtle shadow-card p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display font-semibold text-base text-ink-900">
              Business hours
            </h3>
            <span
              className={`text-[10px] font-semibold px-2 h-5 rounded-full inline-flex items-center ${
                isOpenNow
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-red-50 text-red-700 border border-red-200"
              }`}
            >
              {isOpenNow ? "OPEN NOW" : "CLOSED"}
            </span>
          </div>
          <div className="space-y-1.5 text-xs">
            {enabledDays.map((day) => {
              const h = hours[day];
              return (
                <div
                  key={day}
                  className="flex items-center justify-between text-ink-700"
                >
                  <span>{dayLabels[day]}</span>
                  <span className="text-ink-500">
                    {h ? `${h.open} – ${h.close}` : "Closed"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function MiniStat({ label, value, icon: Icon }) {
  return (
    <div className="p-3 rounded-lg bg-surface-base border border-line-subtle">
      <div className="flex items-center gap-1.5 text-ink-500 mb-1">
        <Icon className="w-3.5 h-3.5" />
        <p className="text-[10px] uppercase tracking-wide">{label}</p>
      </div>
      <p className="font-display font-semibold text-ink-900">{value}</p>
    </div>
  );
}

function PolicyRow({ icon: Icon, title, body }) {
  return (
    <div className="flex items-start gap-2.5">
      <div className="w-7 h-7 rounded-lg bg-brand-50 text-brand-600 grid place-items-center flex-shrink-0 mt-0.5">
        <Icon className="w-3.5 h-3.5" />
      </div>
      <div>
        <p className="text-sm font-medium text-ink-900">{title}</p>
        <p className="text-xs text-ink-500 mt-0.5 leading-relaxed">{body}</p>
      </div>
    </div>
  );
}

function checkOpenNow(hours) {
  if (!hours) return false;
  const now = new Date();
  const dayKey = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][
    now.getDay()
  ];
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
   ReviewsTab
   ================================================================ */
function ReviewsTab({ store, reviews, storeRating, profile }) {
  const all = Object.values(reviews).flat();
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="bg-white rounded-2xl border border-line-subtle shadow-card p-5">
        <p className="font-display font-semibold text-4xl text-ink-900">
          {storeRating.count > 0 ? storeRating.avg : "—"}
        </p>
        <div className="flex items-center gap-0.5 mt-1">
          {[1, 2, 3, 4, 5].map((i) => (
            <Star
              key={i}
              className={`w-4 h-4 ${
                i <= Math.round(storeRating.avg)
                  ? "fill-amber-400 text-amber-400"
                  : "text-ink-300"
              }`}
            />
          ))}
        </div>
        <p className="text-xs text-ink-500 mt-1">
          {storeRating.count} review{storeRating.count === 1 ? "" : "s"}
        </p>
      </div>
      <div className="lg:col-span-2 space-y-2">
        {all.length === 0 ? (
          <div className="text-center py-8 bg-white rounded-2xl border border-line-subtle">
            <MessageCircle className="w-8 h-8 text-ink-300 mx-auto mb-2" />
            <p className="text-sm text-ink-500">
              No reviews yet — be the first to share your experience.
            </p>
          </div>
        ) : (
          all.map((r) => (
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
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Star
                      key={i}
                      className={`w-3 h-3 ${
                        i <= Number(r.rating)
                          ? "fill-amber-400 text-amber-400"
                          : "text-ink-300"
                      }`}
                    />
                  ))}
                </div>
              </div>
              {r.title && (
                <p className="text-sm font-medium text-ink-900 mt-1">
                  {r.title}
                </p>
              )}
              <p className="text-sm text-ink-600 leading-relaxed">{r.body}</p>
              <p className="text-[10px] text-ink-400 mt-1.5">
                {r.createdAt ? new Date(r.createdAt).toLocaleDateString() : ""}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
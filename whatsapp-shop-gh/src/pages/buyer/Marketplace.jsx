// src/pages/buyer/Marketplace.jsx
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Search,
  X,
  ArrowUpDown,
  ChevronDown,
  ShoppingBag,
  Store as StoreIcon,
  Image as ImageIcon,
  MapPin,
  BadgeCheck,
  Shield,
  Truck,
  PackageCheck,
  Zap,
  Loader2,
  AlertCircle,
  RefreshCw,
  ArrowRight,
  LayoutGrid,
  TrendingUp,
  Sparkles,
  Utensils,
  Shirt,
  Layers,
  Smartphone,
  Wifi,
  Wrench,
  Stethoscope,
  Baby,
  Dumbbell,
  BookOpen,
  GraduationCap,
  Home as HomeIcon,
  Gem,
  Heart,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa6";
import {
  listMarketplaceProducts,
  getMarketplaceSummary,
  listPublicStores,
} from "../../lib/store";
import { ghs } from "../../lib/format";
import { STORE_CATEGORIES, BRAND } from "../../lib/brand";
import Image from "../../components/ui/Image";

const CATEGORY_ICONS = {
  food: Utensils,
  fashion: Shirt,
  shoes: Layers,
  electronics: Smartphone,
  digital: Wifi,
  beauty: Sparkles,
  health: Stethoscope,
  home: HomeIcon,
  baby: Baby,
  jewelry: Gem,
  sports: Dumbbell,
  books: BookOpen,
  services: Wrench,
  medical: Stethoscope,
  education: GraduationCap,
  other: ShoppingBag,
};

const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "price-asc", label: "Price: low → high" },
  { value: "price-desc", label: "Price: high → low" },
  { value: "name", label: "Name A–Z" },
];

function categoryLabel(value) {
  return STORE_CATEGORIES.find((c) => c.value === value)?.label || "Other";
}

function categoryIcon(value) {
  return CATEGORY_ICONS[value] || ShoppingBag;
}

function getPricing(product) {
  const price = Number(product.price) || 0;
  const oldPrice = Number(product.oldPrice) || 0;
  const hasDiscount = oldPrice > price && price > 0;
  const discountPct = hasDiscount
    ? Math.round(((oldPrice - price) / oldPrice) * 100)
    : 0;
  return { price, oldPrice, hasDiscount, discountPct };
}

/* ================================================================
   PRODUCT CARD — click → detail, "Buy" → checkout
   ================================================================ */
function ProductCard({ product, onSave, saved }) {
  const { price, oldPrice, hasDiscount, discountPct } = getPricing(product);
  const stock = product.stock;
  const inStock = stock === undefined || stock === null || Number(stock) > 0;

  const detailUrl = `/marketplace/${product.storeSlug}/${product.id}`;
  const buyUrl = `/buy/${product.storeSlug}/${product.id}`;
  const storeUrl = `/s/${product.storeSlug}`;

  return (
    <article className="group bg-white rounded-2xl border border-line-subtle overflow-hidden hover:border-brand-200 hover:shadow-pop transition-all flex flex-col">
      <div className="relative aspect-square bg-surface-sunken overflow-hidden">
        <Link to={detailUrl} className="block w-full h-full">
          {product.image ? (
            <Image
              src={product.image}
              alt={product.name}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              loading="lazy"
              fallback={
                <div className="w-full h-full grid place-items-center">
                  <ImageIcon className="w-10 h-10 text-ink-300" />
                </div>
              }
            />
          ) : (
            <div className="w-full h-full grid place-items-center">
              <ImageIcon className="w-10 h-10 text-ink-300" />
            </div>
          )}
        </Link>

        {hasDiscount && (
          <div className="absolute top-2 left-2 bg-red-500 text-white px-2 h-6 rounded-full inline-flex items-center text-[10px] font-bold shadow-card">
            −{discountPct}%
          </div>
        )}

        {!inStock && (
          <div className="absolute inset-0 bg-black/40 grid place-items-center pointer-events-none">
            <span className="bg-white text-ink-900 px-2.5 py-1 rounded-full text-[10px] font-semibold">
              Out of stock
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onSave(product.id);
          }}
          className={`absolute top-2 right-2 w-7 h-7 rounded-full grid place-items-center shadow-card transition ${
            saved
              ? "bg-red-500 text-white"
              : "bg-white/95 backdrop-blur text-ink-700 hover:bg-white"
          }`}
          aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
        >
          <Heart className={`w-3.5 h-3.5 ${saved ? "fill-white" : ""}`} />
        </button>
      </div>

      <div className="p-3 flex-1 flex flex-col">
        <Link
          to={storeUrl}
          className="inline-flex items-center gap-1.5 text-[11px] text-ink-500 hover:text-brand-600 mb-1 min-w-0"
        >
          <span className="w-4 h-4 rounded-full overflow-hidden bg-brand-500 text-white grid place-items-center text-[8px] font-semibold flex-shrink-0">
            {product.storeAvatar ? (
              <img
                src={product.storeAvatar}
                alt=""
                className="w-full h-full object-cover"
              />
            ) : (
              product.storeName.charAt(0).toUpperCase()
            )}
          </span>
          <span className="truncate">{product.storeName}</span>
          {product.storeVerified && (
            <BadgeCheck className="w-3 h-3 text-brand-600 flex-shrink-0" />
          )}
        </Link>

        <Link to={detailUrl} className="block">
          <h3 className="font-medium text-ink-900 text-sm leading-snug line-clamp-2 min-h-[2.5rem] hover:text-brand-700">
            {product.name}
          </h3>
        </Link>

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
          <Link
            to={buyUrl}
            className={`h-7 px-2 rounded-md text-[11px] font-medium inline-flex items-center gap-1 flex-shrink-0 ${
              inStock
                ? "bg-brand-500 hover:bg-brand-600 text-white"
                : "bg-ink-200 text-ink-500 cursor-not-allowed pointer-events-none"
            }`}
            aria-disabled={!inStock}
          >
            <ShoppingBag className="w-3 h-3" />
            {inStock ? "Buy" : "Sold"}
          </Link>
        </div>

        {product.storeLocation && (
          <p className="mt-1 text-[10px] text-ink-400 inline-flex items-center gap-1 truncate">
            <MapPin className="w-2.5 h-2.5" />
            {product.storeLocation}
          </p>
        )}
      </div>
    </article>
  );
}

/* ================================================================
   SELLER CARD
   ================================================================ */
function SellerCard({ store }) {
  return (
    <Link
      to={`/s/${store.slug}`}
      className="group block rounded-2xl border border-line-subtle bg-white overflow-hidden hover:border-brand-200 hover:shadow-pop transition-all"
    >
      <div className="relative h-20 bg-surface-sunken">
        {store.cover ? (
          <Image
            src={store.cover}
            alt=""
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            fallback={
              <div className="w-full h-full bg-gradient-to-br from-brand-500 to-brand-700" />
            }
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-brand-500 to-brand-700" />
        )}
      </div>
      <div className="px-3 pb-3 -mt-6 relative">
        <div className="w-12 h-12 rounded-xl overflow-hidden bg-brand-500 text-white grid place-items-center font-display font-bold text-lg border-2 border-white shadow-card">
          {store.avatar ? (
            <Image
              src={store.avatar}
              alt=""
              className="w-full h-full object-cover"
              fallback={store.shopName.charAt(0).toUpperCase()}
            />
          ) : (
            store.shopName.charAt(0).toUpperCase()
          )}
        </div>
        <div className="mt-1.5 min-w-0">
          <div className="flex items-center gap-1">
            <p className="text-sm font-semibold text-ink-900 truncate">
              {store.shopName}
            </p>
            {store.verified && (
              <BadgeCheck className="w-3.5 h-3.5 text-brand-600 flex-shrink-0" />
            )}
          </div>
          <p className="text-[11px] text-ink-500 truncate">
            {store.products.length} item
            {store.products.length === 1 ? "" : "s"} · {categoryLabel(store.category)}
          </p>
        </div>
      </div>
    </Link>
  );
}

/* ================================================================
   EMPTY STATE
   ================================================================ */
function EmptyState({ title, body, action }) {
  return (
    <div className="text-center py-16 bg-white rounded-2xl border border-line-subtle">
      <div className="w-14 h-14 rounded-2xl bg-brand-50 text-brand-600 grid place-items-center mx-auto mb-4">
        <ShoppingBag className="w-6 h-6" />
      </div>
      <h3 className="font-display font-semibold text-ink-900 text-lg">
        {title}
      </h3>
      <p className="text-sm text-ink-500 mt-1 max-w-md mx-auto">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* ================================================================
   MAIN PAGE
   ================================================================ */
export default function Marketplace() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [summary, setSummary] = useState({ sellers: 0, products: 0, categories: [] });
  const [stores, setStores] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [error, setError] = useState("");
  const [wishlist, setWishlist] = useState(() => {
    try {
      const raw = localStorage.getItem("sika_marketplace_wish");
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const search = searchParams.get("q") || "";
  const category = searchParams.get("category") || "all";
  const sort = searchParams.get("sort") || "newest";

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      setError("");
      try {
        const [s, sellers, prod] = await Promise.all([
          getMarketplaceSummary(),
          listPublicStores({ limit: 8 }),
          listMarketplaceProducts({ limit: 60 }),
        ]);
        if (!alive) return;
        setSummary(s);
        setStores(sellers.slice(0, 8));
        setProducts(prod);
      } catch (e) {
        if (alive) setError(e.message || "Could not load marketplace.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const filterKey = `${search}|${category}|${sort}`;
  const [firstFilterRun, setFirstFilterRun] = useState(true);
  useEffect(() => {
    if (firstFilterRun) {
      setFirstFilterRun(false);
      return;
    }
    let alive = true;
    (async () => {
      setLoadingProducts(true);
      try {
        const list = await listMarketplaceProducts({
          q: search,
          category,
          sort,
          limit: 120,
        });
        if (alive) setProducts(list);
      } catch {
        if (alive) setProducts([]);
      } finally {
        if (alive) setLoadingProducts(false);
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey]);

  useEffect(() => {
    try {
      localStorage.setItem("sika_marketplace_wish", JSON.stringify(wishlist));
    } catch { /* ignore */ }
  }, [wishlist]);

  function setParam(key, value) {
    const next = new URLSearchParams(searchParams);
    if (value && value !== "all" && value !== "newest") next.set(key, value);
    else next.delete(key);
    setSearchParams(next, { replace: true });
  }

  function toggleWish(id) {
    setWishlist((list) =>
      list.includes(id) ? list.filter((x) => x !== id) : [...list, id]
    );
  }

  const categoriesWithCount = useMemo(() => {
    const map = new Map();
    for (const c of summary.categories || []) map.set(c.value, c.count);
    return STORE_CATEGORIES.map((c) => ({
      ...c,
      count: map.get(c.value) || 0,
    })).filter((c) => c.count > 0);
  }, [summary]);

  if (loading) {
    return (
      <div className="min-h-[70vh] grid place-items-center bg-surface-base">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-brand-500 animate-spin mx-auto" />
          <p className="text-sm text-ink-500 mt-3">Opening the market…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-[70vh] grid place-items-center bg-surface-base p-6">
        <div className="text-center max-w-sm">
          <AlertCircle className="w-12 h-12 text-amber-500 mx-auto mb-3" />
          <h1 className="font-display font-semibold text-xl">
            Couldn't open the marketplace
          </h1>
          <p className="text-sm text-ink-500 mt-1 break-words">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-ink-900 text-white text-sm font-medium"
          >
            <RefreshCw className="w-4 h-4" /> Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-surface-base">
      {/* HERO */}
      <section className="relative overflow-hidden bg-ink-900 text-white">
        <div className="absolute inset-0 opacity-20">
          <div className="absolute top-0 left-1/4 w-72 h-72 bg-brand-500 rounded-full blur-[100px]" />
          <div className="absolute bottom-0 right-1/4 w-72 h-72 bg-amber-500 rounded-full blur-[100px]" />
        </div>

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-12 md:py-20">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 h-7 px-3 rounded-full bg-white/10 border border-white/15 text-[11px] font-medium mb-5">
              <Sparkles className="w-3.5 h-3.5 text-brand-300" />
              Ghana's marketplace for real small businesses
            </div>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-display font-semibold tracking-tight leading-[1.05]">
              Shop small.
              <br />
              <span className="text-brand-300">Buy real.</span>
            </h1>
            <p className="mt-4 text-sm sm:text-base text-white/75 leading-relaxed max-w-xl">
              Every seller here is a real person running a real business in
              Ghana. Pick what you like, pay by Mobile Money or card, and we'll
              arrange delivery — no screenshots, no stress.
            </p>

            <div className="mt-6 flex flex-col sm:flex-row gap-2 max-w-lg">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-400" />
                <input
                  type="text"
                  defaultValue={search}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") setParam("q", e.currentTarget.value);
                  }}
                  onBlur={(e) => {
                    if (e.target.value !== search) {
                      setParam("q", e.target.value);
                    }
                  }}
                  placeholder="Search products, sellers, locations…"
                  className="w-full h-11 pl-10 pr-10 rounded-lg bg-white text-ink-900 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setParam("q", "")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded grid place-items-center text-ink-500 hover:bg-surface-sunken"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={(e) => {
                  const input = e.currentTarget.previousElementSibling?.querySelector("input");
                  setParam("q", input?.value || "");
                }}
                className="h-11 px-5 rounded-lg bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Search className="w-4 h-4" /> Search
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] sm:text-xs text-white/60">
              <span className="inline-flex items-center gap-1.5">
                <BadgeCheck className="w-3.5 h-3.5 text-brand-300" />
                Verified sellers
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-brand-300" />
                Buyer protection
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-brand-300" />
                Delivery across Ghana
              </span>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-3 gap-3 max-w-lg">
            <div className="rounded-xl border border-white/15 bg-white/5 p-3 text-center">
              <p className="text-2xl sm:text-3xl font-display font-semibold">
                {summary.sellers}
              </p>
              <p className="text-[10px] uppercase tracking-wider text-white/60 mt-0.5">
                Sellers
              </p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/5 p-3 text-center">
              <p className="text-2xl sm:text-3xl font-display font-semibold">
                {summary.products}
              </p>
              <p className="text-[10px] uppercase tracking-wider text-white/60 mt-0.5">
                Products
              </p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/5 p-3 text-center">
              <p className="text-2xl sm:text-3xl font-display font-semibold">
                {summary.categories.length}
              </p>
              <p className="text-[10px] uppercase tracking-wider text-white/60 mt-0.5">
                Categories
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CATEGORY RAIL */}
      <section className="border-b border-line-subtle bg-white sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3">
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pb-1">
            <button
              onClick={() => setParam("category", "all")}
              className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-medium whitespace-nowrap transition ${
                category === "all"
                  ? "bg-ink-900 text-white"
                  : "bg-white border border-line-subtle text-ink-700 hover:bg-surface-sunken"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> All
            </button>
            {categoriesWithCount.map((c) => {
              const Icon = categoryIcon(c.value);
              return (
                <button
                  key={c.value}
                  onClick={() => setParam("category", c.value)}
                  className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-medium whitespace-nowrap transition ${
                    category === c.value
                      ? "bg-ink-900 text-white"
                      : "bg-white border border-line-subtle text-ink-700 hover:bg-surface-sunken"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {c.label}
                  <span
                    className={`text-[10px] ${
                      category === c.value ? "text-white/60" : "text-ink-400"
                    }`}
                  >
                    {c.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* FEATURED SELLERS */}
      {stores.length > 0 && (
        <section className="border-b border-line-subtle bg-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
            <div className="flex items-end justify-between gap-3 mb-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-600">
                  Meet the sellers
                </p>
                <h2 className="font-display font-semibold text-lg sm:text-xl text-ink-900">
                  People behind the products
                </h2>
              </div>
              <Link
                to="/stores"
                className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
              >
                See all sellers <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {stores.map((s) => (
                <SellerCard key={s.slug} store={s} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* PRODUCTS */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-600">
              Shop the market
            </p>
            <h2 className="font-display font-semibold text-lg sm:text-xl text-ink-900">
              {category === "all"
                ? "Fresh from our sellers"
                : `In ${categoryLabel(category)}`}
            </h2>
            <p className="text-xs text-ink-500 mt-0.5">
              {products.length} product{products.length === 1 ? "" : "s"} ready
              to ship
              {search && (
                <>
                  {" "}
                  · matching <strong className="text-ink-900">"{search}"</strong>
                </>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <select
                value={sort}
                onChange={(e) => setParam("sort", e.target.value)}
                className="h-9 pl-8 pr-7 rounded-lg border border-line-strong text-xs bg-white appearance-none cursor-pointer"
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <ArrowUpDown className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ink-400 pointer-events-none" />
              <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-ink-400 pointer-events-none" />
            </div>
            {(search || category !== "all") && (
              <button
                onClick={() => {
                  setSearchParams({}, { replace: true });
                }}
                className="h-9 px-3 rounded-lg border border-line-strong text-xs text-ink-700 hover:bg-surface-sunken inline-flex items-center gap-1"
              >
                <X className="w-3 h-3" /> Clear
              </button>
            )}
          </div>
        </div>

        {loadingProducts ? (
          <div className="py-16 text-center">
            <Loader2 className="w-6 h-6 text-brand-500 animate-spin mx-auto" />
            <p className="text-xs text-ink-500 mt-2">Loading products…</p>
          </div>
        ) : products.length === 0 ? (
          <EmptyState
            title={
              search || category !== "all"
                ? "Nothing matched your filters"
                : "The market is just opening up"
            }
            body={
              search || category !== "all"
                ? "Try a different search, or browse all categories."
                : "Sellers are joining every day. Check back soon, or be the first seller here."
            }
            action={
              search || category !== "all" ? (
                <button
                  onClick={() => setSearchParams({}, { replace: true })}
                  className="h-10 px-4 rounded-lg bg-ink-900 text-white text-sm font-medium inline-flex items-center gap-1.5"
                >
                  <X className="w-4 h-4" /> Clear filters
                </button>
              ) : (
                <Link
                  to="/register"
                  className="h-10 px-4 rounded-lg bg-brand-500 text-white text-sm font-medium inline-flex items-center gap-1.5"
                >
                  Become a seller <ArrowRight className="w-4 h-4" />
                </Link>
              )
            }
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {products.map((p) => (
              <ProductCard
                key={`${p.storeSlug}:${p.id}`}
                product={p}
                saved={wishlist.includes(p.id)}
                onSave={toggleWish}
              />
            ))}
          </div>
        )}
      </section>

      {/* TRUST STRIP */}
      <section className="border-y border-line-subtle bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            {
              icon: Shield,
              title: "Payments protected",
              body: "Every order is verified. Report an issue within 7 days and we'll step in.",
            },
            {
              icon: Truck,
              title: "Real delivery",
              body: "Sellers arrange delivery. You can also ask to pick up in person.",
            },
            {
              icon: PackageCheck,
              title: "Buyer protection",
              body: "Payments are held until you confirm delivery. Peace of mind, built-in.",
            },
            {
              icon: Zap,
              title: "Mobile Money & card",
              body: "MTN MoMo, Telecel Cash, AirtelTigo Money, Visa and Mastercard — all welcome.",
            },
          ].map(({ icon: Icon, title, body }) => (
            <div key={title} className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-brand-50 text-brand-600 grid place-items-center flex-shrink-0">
                <Icon className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-ink-900">{title}</p>
                <p className="text-[11px] text-ink-500 mt-0.5 leading-relaxed">
                  {body}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SELLER CTA */}
      <section className="bg-surface-base">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
          <div className="rounded-2xl border border-line-subtle bg-white p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
            <div className="w-12 h-12 rounded-xl bg-brand-50 text-brand-600 grid place-items-center flex-shrink-0">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div className="flex-1">
              <h3 className="font-display font-semibold text-ink-900 text-lg">
                Selling on WhatsApp or Instagram?
              </h3>
              <p className="text-sm text-ink-500 mt-1 leading-relaxed">
                Put your products in front of buyers who are already here.
                Opening a store is free, and your commission is as low as 5% per
                sale — dropping to 1% as you grow.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
              <Link
                to="/register"
                className="h-10 px-4 rounded-lg bg-brand-500 hover:bg-brand-600 text-white text-sm font-medium inline-flex items-center justify-center gap-1.5"
              >
                Open a store <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href={`https://wa.me/${BRAND.supportWhatsApp}`}
                target="_blank"
                rel="noreferrer"
                className="h-10 px-4 rounded-lg border border-line-strong text-ink-900 text-sm font-medium inline-flex items-center justify-center gap-1.5 hover:bg-surface-sunken"
              >
                <FaWhatsapp className="w-4 h-4 text-[#25D366]" /> Ask a question
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-8 text-center">
        <p className="text-xs text-ink-400">
          Made with{" "}
          <Link to="/" className="text-brand-600 hover:underline font-medium">
            {BRAND.name}
          </Link>{" "}
          — the storefront for Ghanaian sellers
        </p>
      </div>
    </div>
  );
}
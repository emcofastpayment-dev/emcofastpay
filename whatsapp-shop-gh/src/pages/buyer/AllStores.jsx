// src/pages/buyer/AllStores.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Store as StoreIcon,
  MapPin,
  BadgeCheck,
  Search,
  Tag,
  ArrowRight,
  Sparkles,
  Package,
  Truck,
  Phone,
  X,
  ChevronRight,
  Loader2,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa6";
import { loadPublicStoresStrict } from "../../lib/store";
import { STORE_CATEGORIES } from "../../lib/brand";
import { ghs } from "../../lib/format";
import BuyerOrdersLink from "../../components/ui/BuyerOrdersLink";

const SORTS = [
  { value: "newest", label: "Newest" },
  { value: "name", label: "Name A–Z" },
  { value: "products", label: "Most products" },
  { value: "delivery", label: "Free delivery first" },
];

export default function AllStores() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [sort, setSort] = useState("newest");
  const [mounted, setMounted] = useState(false);

  const [allStores, setAllStores] = useState([]);
  const [status, setStatus] = useState("loading"); // "loading" | "ready" | "error"
  const [loadError, setLoadError] = useState("");

  const reload = useCallback(async () => {
    setStatus("loading");
    setLoadError("");
    try {
      const rows = await loadPublicStoresStrict();
      setAllStores(Array.isArray(rows) ? rows : []);
      setStatus("ready");
    } catch (err) {
      setAllStores([]);
      setLoadError(err?.message || "Could not load stores.");
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 80);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const visibleStores = useMemo(() => {
    if (!Array.isArray(allStores)) return [];
    return allStores.filter((store) => store.isPublic);
  }, [allStores]);

  const stats = useMemo(() => {
    const totalProducts = visibleStores.reduce(
      (sum, store) => sum + (store.products?.length || 0),
      0
    );
    const verified = visibleStores.filter((store) => store.verified).length;

    return {
      stores: visibleStores.length,
      products: totalProducts,
      verified,
    };
  }, [visibleStores]);

  const categoriesWithStores = useMemo(() => {
    const present = new Set(
      visibleStores.map((store) => store.category).filter(Boolean)
    );
    return STORE_CATEGORIES.filter((category) =>
      present.has(category.value)
    );
  }, [visibleStores]);

  const stores = useMemo(() => {
    let list = [...visibleStores];

    if (cat !== "all") {
      list = list.filter((store) => store.category === cat);
    }

    if (q.trim()) {
      const keyword = q.toLowerCase().trim();

      list = list.filter(
        (store) =>
          (store.shopName || "").toLowerCase().includes(keyword) ||
          (store.bio || "").toLowerCase().includes(keyword) ||
          (store.location || "").toLowerCase().includes(keyword) ||
          (store.products || []).some((product) =>
            (product.name || "").toLowerCase().includes(keyword)
          )
      );
    }

    switch (sort) {
      case "name":
        list.sort((a, b) => a.shopName.localeCompare(b.shopName));
        break;
      case "products":
        list.sort(
          (a, b) =>
            (b.products?.length || 0) - (a.products?.length || 0)
        );
        break;
      case "delivery":
        list.sort(
          (a, b) =>
            Number(a.deliveryFeeGHS || 0) -
            Number(b.deliveryFeeGHS || 0)
        );
        break;
      case "newest":
      default:
        list.sort((a, b) => {
          const at = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const bt = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          return bt - at;
        });
        break;
    }

    return list;
  }, [visibleStores, q, cat, sort]);

  const filtersActive = q.trim() !== "" || cat !== "all";
  const activeFilterCount =
    (cat !== "all" ? 1 : 0) + (q.trim() ? 1 : 0);

  function clearFilters() {
    setQ("");
    setCat("all");
  }

  return (
    <div className="min-h-screen bg-surface-base">
      {/* HERO */}
      <section className="relative overflow-hidden bg-gradient-to-br from-ink-900 via-ink-900 to-brand-700 text-white">
        <div className="absolute inset-0 opacity-30 pointer-events-none">
          <div className="absolute -top-32 -right-32 w-[28rem] h-[28rem] bg-brand-500 rounded-full blur-[120px]" />
          <div className="absolute -bottom-32 -left-32 w-[28rem] h-[28rem] bg-brand-400 rounded-full blur-[120px]" />
        </div>

        <div className="relative max-w-6xl mx-auto px-4 pt-8 pb-10 sm:pt-10 sm:pb-14">
          <div className="flex items-center justify-between gap-3 mb-4">
            <nav className="flex items-center gap-1.5 text-xs text-white/60 min-w-0">
              <Link to="/" className="hover:text-white">
                Emco
              </Link>
              <ChevronRight className="w-3 h-3 flex-shrink-0" />
              <span className="text-white/90 font-medium">Stores</span>
            </nav>

            <BuyerOrdersLink
              className="h-9 px-3 rounded-xl bg-white text-ink-900 hover:bg-white/90 text-xs sm:text-sm font-semibold shadow-card flex-shrink-0"
              iconClassName="w-4 h-4"
            />
          </div>

          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-1.5 bg-white/10 border border-white/20 text-white text-[11px] font-semibold px-2.5 h-6 rounded-full mb-3">
                <Sparkles className="w-3 h-3" />
                {stats.verified > 0
                  ? `${stats.verified} verified seller${stats.verified === 1 ? "" : "s"}`
                  : "Trusted sellers across Ghana"}
              </span>

              <h1 className="text-3xl sm:text-4xl font-display font-semibold leading-tight">
                Discover stores on Emco
              </h1>

              <p className="text-sm sm:text-base text-white/70 mt-2 leading-relaxed">
                Browse authentic Ghanaian sellers — from fashion to food,
                electronics to home goods. Every purchase is protected by
                Emco&apos;s secure checkout.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
                <Stat
                  icon={StoreIcon}
                  label="Stores"
                  value={mounted ? stats.stores : 0}
                />
                <Stat
                  icon={Package}
                  label="Products"
                  value={mounted ? stats.products : 0}
                />
                <Stat
                  icon={BadgeCheck}
                  label="Verified"
                  value={mounted ? stats.verified : 0}
                />
              </div>
            </div>

            <div className="w-full lg:max-w-sm">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-400" />
                <input
                  value={q}
                  onChange={(event) => setQ(event.target.value)}
                  placeholder="Search stores, products, locations…"
                  className="w-full h-12 pl-10 pr-10 rounded-xl border border-white/20 bg-white text-ink-900 text-sm focus:outline-none focus:ring-4 focus:ring-brand-300/30"
                  aria-label="Search stores, products and locations"
                />
                {q && (
                  <button
                    type="button"
                    onClick={() => setQ("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg grid place-items-center text-ink-400 hover:text-ink-700 hover:bg-surface-sunken"
                    aria-label="Clear search"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FILTERS BAR */}
      <section className="sticky top-0 z-30 bg-white/95 backdrop-blur-xl border-b border-line-subtle">
        <div className="max-w-6xl mx-auto px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide flex-1 pb-1 -mx-1 px-1">
              <CategoryChip
                active={cat === "all"}
                onClick={() => setCat("all")}
              >
                All categories
              </CategoryChip>

              {categoriesWithStores.map((category) => (
                <CategoryChip
                  key={category.value}
                  active={cat === category.value}
                  onClick={() => setCat(category.value)}
                >
                  {category.label}
                </CategoryChip>
              ))}
            </div>

            <div className="flex items-center gap-1.5 flex-shrink-0">
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                className="h-9 pl-3 pr-7 rounded-lg border border-line-strong bg-white text-xs font-medium text-ink-700 focus:outline-none focus:border-brand-500 appearance-none cursor-pointer"
                aria-label="Sort stores"
              >
                {SORTS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>

              {filtersActive && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="h-9 px-3 rounded-lg border border-line-subtle text-xs font-medium text-ink-700 hover:bg-surface-sunken inline-flex items-center gap-1.5"
                >
                  <X className="w-3.5 h-3.5" />
                  Clear ({activeFilterCount})
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* STORE RESULTS */}
      <section className="max-w-6xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-5 gap-3">
          <p className="text-sm text-ink-600">
            <strong className="text-ink-900">{stores.length}</strong>{" "}
            {stores.length === 1 ? "store" : "stores"}
            {cat !== "all" && (
              <span className="text-ink-500">
                {" "}in{" "}
                <span className="text-ink-900 font-medium">
                  {STORE_CATEGORIES.find((category) => category.value === cat)?.label}
                </span>
              </span>
            )}
            {q.trim() && (
              <span className="text-ink-500">
                {" "}matching &quot;
                <span className="text-ink-900 font-medium">{q}</span>&quot;
              </span>
            )}
          </p>

          {q.trim() && (
            <button
              type="button"
              onClick={() => setQ("")}
              className="text-xs text-brand-600 font-medium hover:underline"
            >
              Clear search
            </button>
          )}
        </div>

        {status === "loading" && (
          <div className="text-center py-20 bg-white rounded-2xl border border-line-subtle">
            <Loader2 className="w-7 h-7 text-brand-500 animate-spin mx-auto mb-3" />
            <p className="font-display font-semibold text-ink-900 text-lg">
              Loading stores…
            </p>
            <p className="text-sm text-ink-500 mt-1">
              Fetching the latest stores from Emco.
            </p>
          </div>
        )}

        {status === "error" && (
          <div className="text-center py-20 bg-white rounded-2xl border border-line-subtle">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 grid place-items-center mx-auto mb-4">
              <AlertCircle className="w-7 h-7 text-amber-600" />
            </div>

            <p className="font-display font-semibold text-ink-900 text-lg">
              Couldn't load stores
            </p>

            <p className="text-sm text-ink-500 mt-1 max-w-sm mx-auto break-words">
              {loadError}
            </p>

            <button
              type="button"
              onClick={reload}
              className="mt-5 inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-ink-900 text-white text-sm font-medium hover:bg-ink-800"
            >
              <RefreshCw className="w-4 h-4" />
              Try again
            </button>
          </div>
        )}

        {status === "ready" && stores.length === 0 && (
          <div className="text-center py-20 bg-white rounded-2xl border border-line-subtle">
            <div className="w-14 h-14 rounded-2xl bg-surface-sunken grid place-items-center mx-auto mb-4">
              <StoreIcon className="w-7 h-7 text-ink-400" />
            </div>

            <p className="font-display font-semibold text-ink-900 text-lg">
              {allStores.length === 0
                ? "No stores yet"
                : "No stores match your filters"}
            </p>

            <p className="text-sm text-ink-500 mt-1 max-w-sm mx-auto">
              {allStores.length === 0
                ? "There are no sellers on the platform yet. Check back soon — new stores open daily."
                : "Try clearing your filters or searching for something else."}
            </p>

            {allStores.length > 0 && filtersActive && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-5 inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-ink-900 text-white text-sm font-medium hover:bg-ink-800"
              >
                Clear filters
              </button>
            )}

            {allStores.length === 0 && (
              <Link
                to="/"
                className="mt-5 inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-ink-900 text-white text-sm font-medium hover:bg-ink-800"
              >
                Back to Emco
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}
          </div>
        )}

        {status === "ready" && stores.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {stores.map((store, index) => (
              <StoreCard
                key={store.slug}
                store={store}
                featured={index === 0 && !filtersActive}
              />
            ))}
          </div>
        )}

        {/* BECOME A SELLER CTA */}
        <div className="mt-12 bg-gradient-to-br from-brand-500 to-brand-700 rounded-2xl shadow-card p-6 sm:p-8 text-white relative overflow-hidden">
          <div className="absolute inset-0 opacity-20 pointer-events-none">
            <div className="absolute -top-20 -right-20 w-64 h-64 bg-white rounded-full blur-[100px]" />
          </div>

          <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
            <div>
              <h3 className="font-display font-semibold text-xl mb-1">
                Ready to sell on Emco?
              </h3>
              <p className="text-sm text-white/80 max-w-md">
                Open a storefront in minutes. No setup fees, no monthly bills
                on the Free plan. Only pay commission when you sell.
              </p>
            </div>

            <Link
              to="/register"
              className="inline-flex items-center justify-center gap-1.5 h-11 px-6 rounded-xl bg-white text-ink-900 text-sm font-semibold hover:bg-white/90 flex-shrink-0"
            >
              Start selling
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-line-subtle bg-white py-6 mt-8">
        <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ink-500">
          <p>
            Made with{" "}
            <Link to="/" className="text-brand-600 hover:underline font-medium">
              Emco
            </Link>{" "}
            — the storefront for Ghanaian sellers
          </p>

          <div className="flex items-center gap-4">
            <Link to="/about" className="hover:text-brand-600">
              About
            </Link>
            <Link to="/pricing" className="hover:text-brand-600">
              Pricing
            </Link>
            <Link to="/contact" className="hover:text-brand-600">
              Contact
            </Link>
            <BuyerOrdersLink
              compact
              className="w-8 h-8 rounded-lg border border-line-subtle text-ink-600 hover:text-brand-600"
              iconClassName="w-4 h-4"
            />
          </div>
        </div>
      </footer>
    </div>
  );
}

/* ================================================================
   STAT
   ================================================================ */
function Stat({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-2">
      <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/15 grid place-items-center">
        <Icon className="w-4 h-4 text-brand-300" />
      </div>
      <div>
        <p className="text-lg font-display font-semibold leading-none tabular-nums">
          {value}
        </p>
        <p className="text-[10px] uppercase tracking-wider text-white/50 mt-0.5">
          {label}
        </p>
      </div>
    </div>
  );
}

/* ================================================================
   CATEGORY CHIP
   ================================================================ */
function CategoryChip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center h-9 px-3.5 rounded-lg text-xs font-medium whitespace-nowrap transition ${
        active
          ? "bg-ink-900 text-white shadow-sm"
          : "bg-surface-sunken text-ink-700 hover:bg-line-strong"
      }`}
    >
      {children}
    </button>
  );
}

/* ================================================================
   STORE CARD
   ================================================================ */
function StoreCard({ store, featured }) {
  const catLabel =
    STORE_CATEGORIES.find((category) => category.value === store.category)?.label ||
    "Store";
  const productCount = store.products?.length || 0;
  const hasDelivery = Number(store.deliveryFeeGHS) > 0;

  const priceRange = useMemo(() => {
    if (!store.products || store.products.length === 0) return null;

    const prices = store.products
      .map((product) => Number(product.price) || 0)
      .filter((price) => price > 0);

    if (prices.length === 0) return null;

    const min = Math.min(...prices);
    const max = Math.max(...prices);

    return min === max ? ghs(min) : `${ghs(min)}–${ghs(max)}`;
  }, [store.products]);

  return (
    <Link
      to={`/s/${store.slug}`}
      className="group bg-white rounded-2xl border border-line-subtle overflow-hidden hover:border-brand-300 hover:shadow-pop transition-all relative flex flex-col"
    >
      {featured && (
        <div className="absolute top-3 left-3 z-10 inline-flex items-center gap-1 bg-brand-500 text-white text-[10px] font-semibold px-2 h-5 rounded-full shadow-card">
          <Sparkles className="w-2.5 h-2.5" />
          NEW
        </div>
      )}

      {store.verified && (
        <div className="absolute top-3 right-3 z-10 inline-flex items-center gap-1 bg-white/95 backdrop-blur text-emerald-700 text-[10px] font-semibold px-2 h-5 rounded-full shadow-card">
          <BadgeCheck className="w-3 h-3" />
          Verified
        </div>
      )}

      <div className="relative h-36 bg-surface-sunken overflow-hidden">
        {store.cover ? (
          <img
            src={store.cover}
            alt={`${store.shopName} cover`}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-brand-500 via-brand-600 to-brand-700 relative">
            <div
              className="absolute inset-0 opacity-25"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 20% 30%, rgba(255,255,255,0.5) 0, transparent 45%), radial-gradient(circle at 80% 70%, rgba(255,255,255,0.35) 0, transparent 50%)",
              }}
            />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-ink-900/40 via-transparent to-transparent" />
      </div>

      <div className="px-4 pb-4 flex-1 flex flex-col">
        <div className="-mt-8 mb-2">
          {store.avatar ? (
            <img
              src={store.avatar}
              alt={store.shopName}
              className="w-14 h-14 rounded-2xl border-4 border-white object-cover shadow-card bg-white"
            />
          ) : (
            <div className="w-14 h-14 rounded-2xl border-4 border-white bg-brand-500 text-white grid place-items-center font-display font-semibold text-lg shadow-card">
              {(store.shopName || "S").charAt(0).toUpperCase()}
            </div>
          )}
        </div>

        <h3 className="font-display font-semibold text-ink-900 truncate">
          {store.shopName}
        </h3>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500 mt-1">
          <span className="inline-flex items-center gap-1">
            <Tag className="w-3 h-3" />
            {catLabel}
          </span>
          {store.location && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3 h-3" />
              {store.location}
            </span>
          )}
        </div>

        {store.bio && (
          <p className="text-xs text-ink-600 mt-2 line-clamp-2 leading-relaxed">
            {store.bio}
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1 text-ink-600 bg-surface-base px-2 h-6 rounded-md">
            <Package className="w-3 h-3 text-ink-500" />
            {productCount} {productCount === 1 ? "product" : "products"}
          </span>

          {priceRange && (
            <span className="inline-flex items-center gap-1 text-ink-600 bg-surface-base px-2 h-6 rounded-md">
              <span className="text-ink-500">From</span>
              <strong className="text-ink-900 font-semibold">
                {priceRange}
              </strong>
            </span>
          )}

          <span
            className={`inline-flex items-center gap-1 px-2 h-6 rounded-md ${
              hasDelivery
                ? "text-ink-600 bg-surface-base"
                : "text-emerald-700 bg-emerald-50"
            }`}
          >
            <Truck className="w-3 h-3" />
            {hasDelivery ? ghs(store.deliveryFeeGHS) : "Free"}
          </span>
        </div>

        <div className="mt-4 pt-3 border-t border-line-subtle flex items-center justify-between">
          <span className="inline-flex items-center gap-1 text-xs text-brand-600 font-semibold group-hover:gap-2 transition-all">
            Visit store
            <ArrowRight className="w-3.5 h-3.5" />
          </span>

          <div className="flex items-center gap-1">
            {store.whatsapp && (
              <a
                href={`https://wa.me/${store.whatsapp}`}
                target="_blank"
                rel="noreferrer"
                onClick={(event) => event.stopPropagation()}
                className="w-7 h-7 rounded-md bg-[#25D366]/10 text-[#25D366] grid place-items-center hover:bg-[#25D366]/20 transition"
                aria-label="WhatsApp"
                title="Chat on WhatsApp"
              >
                <FaWhatsapp className="w-3.5 h-3.5" />
              </a>
            )}

            {store.phone && (
              <a
                href={`tel:${store.phone}`}
                onClick={(event) => event.stopPropagation()}
                className="w-7 h-7 rounded-md bg-surface-base text-ink-600 grid place-items-center hover:bg-surface-sunken transition"
                aria-label="Call"
                title="Call seller"
              >
                <Phone className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
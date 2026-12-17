// src/pages/buyer/MarketplaceProduct.jsx
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  AlertCircle,
  Loader2,
  LayoutGrid,
  Store as StoreIcon,
} from "lucide-react";
import { getMarketplaceProduct, findStore } from "../../lib/store";
import ProductDetailPage from "../../components/buyer/ProductDetailPage";
import ScanPayModal from "../../components/buyer/ScanPayModal";

export default function MarketplaceProduct() {
  const { slug, productId } = useParams();
  const navigate = useNavigate();

  const cachedStore = findStore(slug);
  const [state, setState] = useState(() => {
    if (cachedStore) {
      const product = (cachedStore.products || []).find(
        (p) => String(p.id) === String(productId)
      );
      if (product) {
        const related = (cachedStore.products || [])
          .filter(
            (p) =>
              String(p.id) !== String(productId) &&
              (!product.category || p.category === product.category)
          )
          .slice(0, 6);
        return {
          status: "ready",
          store: cachedStore,
          product,
          related,
          error: "",
        };
      }
    }
    return {
      status: "loading",
      store: null,
      product: null,
      related: [],
      error: "",
    };
  });

  /* ---------------- QR modal state ---------------- */
  const [showScanner, setShowScanner] = useState(false);
  const [scanProduct, setScanProduct] = useState(null);
  const [scanQuantity, setScanQuantity] = useState(1);

  const load = useCallback(async () => {
    if (!slug || !productId) {
      setState({
        status: "missing",
        store: null,
        product: null,
        related: [],
        error: "",
      });
      return;
    }
    setState((s) => ({ ...s, status: "loading", error: "" }));
    try {
      const { store, product, related } = await getMarketplaceProduct(
        slug,
        productId
      );
      setState({ status: "ready", store, product, related, error: "" });
    } catch (err) {
      const httpStatus = err?.status;
      if (httpStatus === 403) {
        setState({
          status: "hidden",
          store: null,
          product: null,
          related: [],
          error: "",
        });
      } else if (httpStatus === 404) {
        setState({
          status: "missing",
          store: null,
          product: null,
          related: [],
          error: "",
        });
      } else {
        setState({
          status: "error",
          store: null,
          product: null,
          related: [],
          error: err?.message || "Could not load this product.",
        });
      }
    }
  }, [slug, productId]);

  useEffect(() => {
    load();
  }, [load]);

  /* ---------------- gates ---------------- */

  if (state.status === "loading") {
    return (
      <div className="min-h-[70vh] grid place-items-center bg-surface-base p-6">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-brand-500 animate-spin mx-auto" />
          <p className="text-sm text-ink-500 mt-3">Loading product…</p>
        </div>
      </div>
    );
  }

  if (state.status === "hidden") {
    return (
      <div className="min-h-[70vh] grid place-items-center bg-surface-base p-6">
        <div className="text-center max-w-sm">
          <StoreIcon className="w-12 h-12 text-ink-300 mx-auto mb-3" />
          <h1 className="font-display font-semibold text-xl mb-1">
            This seller is hidden
          </h1>
          <p className="text-sm text-ink-500">
            The seller has hidden their store for now. Check back later.
          </p>
          <Link
            to="/marketplace"
            className="text-brand-600 underline text-sm mt-4 inline-block"
          >
            Browse the marketplace
          </Link>
        </div>
      </div>
    );
  }

  if (state.status === "missing") {
    return (
      <div className="min-h-[70vh] grid place-items-center bg-surface-base p-6">
        <div className="text-center max-w-sm">
          <StoreIcon className="w-12 h-12 text-ink-300 mx-auto mb-3" />
          <h1 className="font-display font-semibold text-xl mb-1">
            Product not found
          </h1>
          <p className="text-sm text-ink-500">
            This product may have been removed, or the link is broken.
          </p>
          <Link
            to="/marketplace"
            className="text-brand-600 underline text-sm mt-4 inline-block"
          >
            Browse the marketplace
          </Link>
        </div>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="min-h-[70vh] grid place-items-center bg-surface-base p-6">
        <div className="text-center max-w-sm">
          <AlertCircle className="w-12 h-12 text-amber-500 mx-auto mb-3" />
          <h1 className="font-display font-semibold text-xl mb-1">
            Couldn't load this product
          </h1>
          <p className="text-sm text-ink-500 break-words">{state.error}</p>
          <div className="flex gap-2 justify-center mt-4">
            <button
              type="button"
              onClick={load}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-ink-900 text-white text-sm font-medium"
            >
              Try again
            </button>
            <Link
              to="/marketplace"
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg border border-line-strong text-sm text-ink-700 hover:bg-surface-sunken"
            >
              <LayoutGrid className="w-4 h-4" /> Marketplace
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { store, product, related } = state;

  /* ---------------- ready ---------------- */

  return (
    <div className="bg-surface-base">
      {/* Context bar: Marketplace → Seller → Product */}
      <div className="border-b border-line-subtle bg-white">
        <div className="max-w-7xl mx-auto px-4 h-11 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              to="/marketplace"
              className="inline-flex items-center gap-1.5 h-8 px-2 rounded-md text-xs font-medium text-ink-700 hover:bg-surface-sunken"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Marketplace
            </Link>
            <span className="text-ink-300">/</span>
            <Link
              to={`/s/${store.slug}`}
              className="inline-flex items-center gap-1.5 h-8 px-2 rounded-md text-xs font-medium text-ink-700 hover:bg-surface-sunken truncate"
            >
              <StoreIcon className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="truncate">{store.shopName}</span>
            </Link>
            <span className="text-ink-300 hidden sm:inline">/</span>
            <span className="hidden sm:inline text-xs text-ink-500 truncate">
              {product.name}
            </span>
          </div>
          <Link
            to={`/s/${store.slug}`}
            className="hidden sm:inline-flex items-center gap-1.5 h-8 px-2 rounded-md text-xs font-medium text-brand-600 hover:bg-brand-50"
          >
            Visit seller <StoreIcon className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* The detail view — same component the store page uses */}
      <ProductDetailPage
        store={store}
        storeProfile={null}
        product={product}
        reviews={[]}
        wishlist={[]}
        onToggleWishlist={() => {}}
        onAddReview={() => {}}
        onBack={() => navigate(`/s/${store.slug}`)}
        onShare={() => {}}
        onCopyLink={() => {}}
        copied={false}
        onBuyNow={(qty) => {
          window.location.href = `/buy/${store.slug}/${product.id}?qty=${qty}`;
        }}
        onScanPay={(qty = 1) => {
          setScanProduct(product);
          setScanQuantity(Math.max(1, Number(qty) || 1));
          setShowScanner(true);
        }}
        related={related}
        onOpenProduct={(p) => {
          window.location.href = `/marketplace/${store.slug}/${p.id}`;
        }}
      />

      {showScanner && (
        <ScanPayModal
          store={store}
          products={store.products}
          initialProduct={scanProduct || product}
          initialQuantity={scanQuantity}
          onClose={() => setShowScanner(false)}
          onOpenCheckout={(p, quantity) => {
            setShowScanner(false);
            if (p) {
              window.location.href = `/buy/${store.slug}/${p.id}?qty=${quantity}&src=qr`;
            } else {
              window.location.href = `/s/${store.slug}?src=qr`;
            }
          }}
        />
      )}
    </div>
  );
}
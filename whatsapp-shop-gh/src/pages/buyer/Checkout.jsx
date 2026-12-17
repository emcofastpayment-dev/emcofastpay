// src/pages/buyer/Checkout.jsx
import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ShieldCheck,
  Truck,
  Image as ImageIcon,
  MapPin,
  Navigation,
  Loader2,
  Check,
  AlertCircle,
  Store as StoreIcon,
  Package,
  Phone,
  CreditCard,
  Sparkles,
  Zap,
  Minus,
  Plus,
  Tag,
  Ruler,
  Palette,
  BadgeCheck,
  RefreshCw,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa6";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import {
  loadStoreStrict,
  primeStoresCache,
  initializeOrder,
  verifyOrder,
} from "../../lib/store";
import { PAYSTACK_PUBLIC_KEY, BRAND } from "../../lib/brand";
import { ghs, normalizeGhPhone } from "../../lib/format";

/* ================================================================
   CATEGORY PROFILES
   ================================================================ */
const CATEGORY_PROFILES = {
  food: { requiresStock: false, allowsVariants: false, digital: false, noun: "dish" },
  fashion: { requiresStock: true, allowsVariants: true, digital: false, noun: "item" },
  shoes: { requiresStock: true, allowsVariants: true, digital: false, noun: "pair" },
  electronics: { requiresStock: true, allowsVariants: false, digital: false, noun: "device" },
  digital: { requiresStock: false, allowsVariants: false, digital: true, noun: "bundle" },
  beauty: { requiresStock: true, allowsVariants: true, digital: false, noun: "product" },
  health: { requiresStock: true, allowsVariants: false, digital: false, noun: "product" },
  home: { requiresStock: true, allowsVariants: false, digital: false, noun: "item" },
  baby: { requiresStock: true, allowsVariants: true, digital: false, noun: "item" },
  jewelry: { requiresStock: true, allowsVariants: false, digital: false, noun: "piece" },
  sports: { requiresStock: true, allowsVariants: true, digital: false, noun: "item" },
  books: { requiresStock: true, allowsVariants: false, digital: false, noun: "book" },
  services: { requiresStock: false, allowsVariants: false, digital: false, noun: "service" },
  medical: { requiresStock: false, allowsVariants: false, digital: false, noun: "session" },
  education: { requiresStock: false, allowsVariants: false, digital: false, noun: "course" },
  other: { requiresStock: true, allowsVariants: false, digital: false, noun: "item" },
};
function profileFor(category) {
  return CATEGORY_PROFILES[category] || CATEGORY_PROFILES.other;
}

/* ================================================================
   Helpers
   ================================================================ */
function getStock(product) {
  if (
    product.stock === undefined ||
    product.stock === null ||
    product.stock === ""
  ) {
    return null;
  }
  const n = Number(product.stock);
  return Number.isFinite(n) ? n : null;
}

function parseColors(product) {
  if (!product.colors) return [];
  return Array.isArray(product.colors)
    ? product.colors
    : String(product.colors)
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);
}

function variantStock(variants, size, color) {
  if (!variants || variants.length === 0) return null;
  const match = variants.find(
    (v) =>
      (!size || !v.size || v.size === size) &&
      (!color || !v.color || v.color === color)
  );
  if (!match) return null;
  return Number(match.stock) || 0;
}

/* ================================================================
   CHECKOUT
   ================================================================ */
export default function Checkout() {
  const { slug, productId } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [store, setStore] = useState(null);
  const [storeLoading, setStoreLoading] = useState(true);
  const [storeError, setStoreError] = useState("");
  const [storeErrorText, setStoreErrorText] = useState("");

  const initialQty = Math.max(1, Number(params.get("qty")) || 1);
  const initialSize = params.get("size") || "";
  const initialColor = params.get("color") || "";
  const source = params.get("src") || "";

  const [qty, setQty] = useState(initialQty);
  const [selectedSize, setSelectedSize] = useState(initialSize);
  const [selectedColor, setSelectedColor] = useState(initialColor);
  const [delivery, setDelivery] = useState(false);
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerName, setBuyerName] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [address, setAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [coords, setCoords] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState("");
  const [error, setError] = useState("");
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  useEffect(() => {
    let alive = true;
    setStoreLoading(true);
    setStoreError("");
    setStoreErrorText("");
    (async () => {
      try {
        const s = await loadStoreStrict(slug);
        if (!alive) return;
        primeStoresCache([s]);
        setStore(s);
      } catch (err) {
        if (!alive) return;
        const status = err?.status;
        if (status === 403) {
          setStoreError("hidden");
          setStoreErrorText("This store has been hidden by the seller.");
        } else if (status === 404) {
          setStoreError("missing");
          setStoreErrorText("This store no longer exists.");
        } else {
          setStoreError("network");
          setStoreErrorText(
            err?.message || "Could not reach the server. Check your connection."
          );
        }
        setStore(null);
      } finally {
        if (alive) setStoreLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [slug]);

  const product = useMemo(() => {
    if (!store || !Array.isArray(store.products)) return null;
    const wanted = String(productId || "");
    return (
      store.products.find(
        (p) => String(p._id || p.id || "") === wanted
      ) || null
    );
  }, [store, productId]);

  const productKey = String(product?._id || product?.id || "");

  const profile = useMemo(
    () => (store ? profileFor(store.category) : CATEGORY_PROFILES.other),
    [store]
  );

  useEffect(() => {
    setQty(initialQty);
    setSelectedSize(initialSize);
    setSelectedColor(initialColor);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productKey, initialQty, initialSize, initialColor]);

  const sizes = useMemo(() => product?.sizes || [], [product]);
  const colors = useMemo(() => parseColors(product || {}), [product]);
  const variants = useMemo(() => product?.variants || [], [product]);
  const productStock = useMemo(() => getStock(product || {}), [product]);
  const selectedVariantStock = useMemo(
    () => variantStock(variants, selectedSize, selectedColor),
    [variants, selectedSize, selectedColor]
  );
  const availableStock =
    selectedVariantStock !== null ? selectedVariantStock : productStock;
  const inStock = availableStock === null || availableStock > 0;
  const maxQty =
    availableStock !== null && availableStock > 0 ? availableStock : 99;

  const unitPrice = Number(product?.price) || 0;
  const oldPrice = Number(product?.oldPrice) || 0;
  const hasDiscount = oldPrice > unitPrice && unitPrice > 0;
  const subtotal = unitPrice * qty;
  const oldSubtotal = hasDiscount ? oldPrice * qty : 0;
  const savings = oldSubtotal - subtotal;
  const deliveryFee =
    delivery && !profile.digital ? Number(store?.deliveryFeeGHS || 0) : 0;
  const total = subtotal + deliveryFee;

  const sellerPhone = store?.sellerPhone || store?.phone || null;

  const attributeEntries = useMemo(() => {
    const fields = product?.fields || {};
    return Object.entries(fields)
      .filter(([, v]) => v !== undefined && v !== null && v !== "")
      .map(([key, value]) => ({
        key,
        label: key
          .replace(/([A-Z])/g, " $1")
          .replace(/^./, (s) => s.toUpperCase()),
        value: Array.isArray(value) ? value.join(", ") : String(value),
      }));
  }, [product]);

  function detectLocation() {
    setLocError("");
    if (!navigator.geolocation) {
      setLocError(
        "Your browser doesn't support location. Enter address manually."
      );
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        setLocError(
          err.code === 1
            ? "Location permission denied. Enter address manually."
            : "Couldn't fetch your location. Enter address manually."
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }

  /* ---------------- two-step checkout ----------------
     1) initializeOrder — backend creates a pending order + Paystack
        reference and returns authorizationUrl + reference + payoutMode.
     2) Open Paystack with that reference. The reference and amount
        are decided by the backend, never invented on the browser.
     3) Paystack callback calls verifyOrder, which asks the backend
        to verify with Paystack. The order flips to "paid" only after
        that verify returns.
  */
  async function pay() {
    setError("");

    if (!store || !product) {
      return setError("Something went wrong. Refresh and try again.");
    }
    if (!buyerEmail.trim() || !/^\S+@\S+\.\S+$/.test(buyerEmail)) {
      return setError("Enter a valid email for your receipt.");
    }
    if (!buyerName.trim()) {
      return setError("Enter your full name.");
    }
    if (delivery && !profile.digital) {
      if (!buyerPhone.trim())
        return setError("Enter a phone number so the rider can reach you.");
      if (!address.trim())
        return setError(
          "Enter a delivery address or use the location button."
        );
    }
    if (!inStock)
      return setError("This item is out of stock. Please contact the seller.");
    if (qty > maxQty)
      return setError(
        `Only ${maxQty} available. Reduce quantity to continue.`
      );
    if (!window.PaystackPop)
      return setError("Payment system unavailable. Refresh and try again.");

    setPaying(true);

    let initialized;
    try {
      initialized = await initializeOrder({
        storeSlug: store.slug,
        productId: productKey,
        quantity: qty,
        buyerName: buyerName.trim(),
        buyerEmail: buyerEmail.trim(),
        buyerPhone: buyerPhone.trim(),
        deliverySelected: delivery && !profile.digital,
        deliveryAddress:
          delivery && !profile.digital ? address.trim() : "",
        deliveryLandmark:
          delivery && !profile.digital ? landmark.trim() : "",
        deliveryCoords:
          delivery && !profile.digital ? coords : null,
        size: selectedSize || "",
        color: selectedColor || "",
      });
    } catch (err) {
      setPaying(false);
      return setError(err.message || "Could not start checkout. Try again.");
    }

    const reference = initialized?.reference;
    const amountPesewas =
      initialized?.amountPesewas ||
      Math.round(total * 100);
    const payoutMode =
      initialized?.payoutMode === "split" ? "split" : "escrow_transfer";
    if (!reference) {
      setPaying(false);
      return setError("Backend did not return a payment reference.");
    }

    // Persist a local snapshot BEFORE opening Paystack so the success
    // page has something to paint while the backend verify runs. The
    // snapshot includes paymentModel so the buyer never sees "held in
    // escrow" flash on a split-mode order.
    try {
      const snapshot = {
        storeSlug: store.slug,
        storeName: store.shopName,
        storeCategory: store.category,
        productId: productKey,
        productName: product.name,
        productImage: product.image || null,
        quantity: qty,
        size: selectedSize || null,
        color: selectedColor || null,
        productFields: product.fields || {},
        buyerName,
        buyerEmail,
        buyerPhone: buyerPhone || null,
        deliverySelected: delivery && !profile.digital,
        deliveryAddress:
          delivery && !profile.digital ? address.trim() : null,
        deliveryLandmark:
          delivery && !profile.digital ? landmark.trim() : null,
        deliveryCoords:
          delivery && !profile.digital ? coords : null,
        isDigital: !!profile.digital,
        subtotal,
        deliveryFeeGHS: deliveryFee,
        totalGHS: total,
        paymentModel: payoutMode,
        reference,
        paymentStatus: "pending",
        createdAt: new Date().toISOString(),
      };
      localStorage.setItem(
        `sika_order_${reference}`,
        JSON.stringify(snapshot)
      );
      const history = JSON.parse(
        localStorage.getItem("sika_orders_frontend_v1") || "[]"
      );
      const withoutDuplicate = history.filter(
        (x) => x.reference !== reference
      );
      localStorage.setItem(
        "sika_orders_frontend_v1",
        JSON.stringify([snapshot, ...withoutDuplicate])
      );
    } catch (storageError) {
      console.warn("Could not save local snapshot:", storageError);
    }

    const handler = window.PaystackPop.setup({
      key: PAYSTACK_PUBLIC_KEY,
      email: buyerEmail.trim(),
      amount: amountPesewas,
      currency: "GHS",
      channels: ["mobile_money", "card"],
      ref: reference,
      metadata: {
        custom_fields: [
          {
            display_name: "Store",
            variable_name: "store",
            value: store.shopName,
          },
          {
            display_name: "Product",
            variable_name: "product",
            value: `${product.name} × ${qty}`,
          },
          {
            display_name: "Buyer",
            variable_name: "buyer",
            value: buyerName || "Guest",
          },
        ],
      },
      // Paystack requires a PLAIN function — NOT async.
      callback: function (res) {
        (async () => {
          try {
            await verifyOrder(res.reference);
            navigate(
              `/buy/${slug}/success?ref=${encodeURIComponent(
                res.reference
              )}&delivery=${delivery ? 1 : 0}` +
                `&seller=${encodeURIComponent(store.shopName)}` +
                `&wa=${encodeURIComponent(store.whatsapp || "")}`,
              { state: { order: { reference: res.reference } } }
            );
          } catch (err) {
            console.error("Order verify failed:", err);
            // Still navigate — the success page will retry the verify
            // and show an amber banner instead of a false green state.
            navigate(
              `/buy/${slug}/success?ref=${encodeURIComponent(
                res.reference
              )}&delivery=${delivery ? 1 : 0}`,
              { state: { order: { reference: res.reference } } }
            );
          }
        })();
      },
      onClose: () => {
        setPaying(false);
        setError("Payment window closed. Nothing was charged.");
      },
    });
    handler.openIframe();
  }

  /* ============================================================
     RENDER GATES
     ============================================================ */
  if (storeLoading) {
    return (
      <div className="min-h-screen grid place-items-center bg-surface-base p-4">
        <Loader2 className="w-6 h-6 animate-spin text-brand-600" />
      </div>
    );
  }

  if (storeError || !store || !product) {
    const heading =
      storeError === "hidden"
        ? "Store is private"
        : storeError === "missing"
        ? "Store not found"
        : storeError === "network"
        ? "Couldn't load checkout"
        : "Product not found";
    const body =
      storeErrorText ||
      (store && !product
        ? "This product may have been removed from the store."
        : "The link may be broken or the item is no longer available.");

    return (
      <div className="min-h-screen grid place-items-center bg-surface-base p-4">
        <div className="text-center max-w-sm">
          <Package className="w-12 h-12 text-ink-300 mx-auto mb-3" />
          <h1 className="font-display font-semibold text-lg mb-1">{heading}</h1>
          <p className="text-sm text-ink-500 break-words">{body}</p>

          <div className="mt-4 flex items-center justify-center gap-2">
            {storeError === "network" && (
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-ink-900 text-white text-sm font-medium hover:bg-ink-800"
              >
                <RefreshCw className="w-4 h-4" /> Try again
              </button>
            )}
            <Link
              to={slug ? `/s/${slug}` : "/stores"}
              className="text-brand-600 underline text-sm"
            >
              {slug ? "Back to store" : "Browse stores"}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isDigital = profile.digital;

  return (
    <div className="min-h-screen bg-surface-base pb-10">
      {/* Header */}
      <div className="bg-white border-b border-line-subtle">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <Link
            to={`/s/${slug}`}
            className="inline-flex items-center gap-1.5 text-sm text-ink-700 hover:text-brand-600"
          >
            <ArrowLeft className="w-4 h-4" /> Back to {store.shopName}
          </Link>
          <div className="flex items-center gap-1.5 text-xs text-ink-500">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span className="hidden sm:inline">Secure checkout</span>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-6">
        {/* Steps */}
        <div className="flex items-center gap-2 mb-6 text-xs text-ink-500 flex-wrap">
          <Link to={`/s/${slug}`} className="hover:text-brand-600">
            {store.shopName}
          </Link>
          <span>›</span>
          <span className="text-ink-900 font-medium">Checkout</span>
          <span>›</span>
          <span>Payment</span>
        </div>

        <div className="grid lg:grid-cols-5 gap-6">
          {/* LEFT — form */}
          <div className="lg:col-span-3 space-y-4">
            <section className="bg-white rounded-2xl border border-line-subtle shadow-card p-5">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 grid place-items-center">
                  <CreditCard className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-display font-semibold text-ink-900">
                    Contact details
                  </h2>
                  <p className="text-xs text-ink-500">
                    {isDigital
                      ? "We'll deliver your bundle via SMS to this number."
                      : "We'll send your receipt here."}
                  </p>
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <Input
                  label="Full name"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="Ama Mensah"
                />
                <Input
                  label="Email"
                  type="email"
                  value={buyerEmail}
                  onChange={(e) => setBuyerEmail(e.target.value)}
                  placeholder="you@example.com"
                />
                <Input
                  label={
                    isDigital ? "Phone (for delivery)" : "Phone (for rider)"
                  }
                  value={buyerPhone}
                  onChange={(e) => setBuyerPhone(e.target.value)}
                  placeholder="0244123456"
                  hint={
                    isDigital
                      ? "Bundle is sent to this number."
                      : "Needed if you choose delivery."
                  }
                />
              </div>
            </section>

            {(sizes.length > 0 || colors.length > 0) && (
              <section className="bg-white rounded-2xl border border-line-subtle shadow-card p-5">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 grid place-items-center">
                    <Tag className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="font-display font-semibold text-ink-900">
                      Your selection
                    </h2>
                    <p className="text-xs text-ink-500">
                      {initialSize || initialColor
                        ? "Carried over from the product page. You can change it here."
                        : "Pick the size and colour the seller offers."}
                    </p>
                  </div>
                </div>

                {sizes.length > 0 && (
                  <div className="mb-3">
                    <label className="block text-xs font-medium text-ink-700 mb-1.5">
                      <Ruler className="w-3 h-3 inline mr-1" /> Size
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
                  <div>
                    <label className="block text-xs font-medium text-ink-700 mb-1.5">
                      <Palette className="w-3 h-3 inline mr-1" /> Colour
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

                {selectedVariantStock !== null && (
                  <p
                    className={`mt-3 text-xs font-medium ${
                      selectedVariantStock > 0
                        ? "text-emerald-700"
                        : "text-red-600"
                    }`}
                  >
                    {selectedVariantStock > 0
                      ? `${selectedVariantStock} available in this combination`
                      : "This combination is out of stock"}
                  </p>
                )}
              </section>
            )}

            {!isDigital && (
              <section className="bg-white rounded-2xl border border-line-subtle shadow-card p-5">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 grid place-items-center">
                    <Truck className="w-4 h-4" />
                  </div>
                  <div className="flex-1">
                    <h2 className="font-display font-semibold text-ink-900">
                      Delivery or pickup?
                    </h2>
                    <p className="text-xs text-ink-500">
                      {Number(store.deliveryFeeGHS) > 0
                        ? `Delivery fee: ${ghs(store.deliveryFeeGHS)}`
                        : "This seller delivers for free."}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDelivery(false)}
                    className={`p-3 rounded-xl border-2 text-left transition ${
                      !delivery
                        ? "border-brand-500 bg-brand-50/40"
                        : "border-line-subtle hover:border-brand-200"
                    }`}
                  >
                    <StoreIcon className="w-4 h-4 mb-1 text-ink-700" />
                    <p className="text-sm font-medium text-ink-900">Pickup</p>
                    <p className="text-[11px] text-ink-500">
                      Collect from the seller · Free
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDelivery(true)}
                    className={`p-3 rounded-xl border-2 text-left transition ${
                      delivery
                        ? "border-brand-500 bg-brand-50/40"
                        : "border-line-subtle hover:border-brand-200"
                    }`}
                  >
                    <Truck className="w-4 h-4 mb-1 text-ink-700" />
                    <p className="text-sm font-medium text-ink-900">Delivery</p>
                    <p className="text-[11px] text-ink-500">
                      {Number(store.deliveryFeeGHS) > 0
                        ? ghs(store.deliveryFeeGHS)
                        : "Free"}{" "}
                      · We'll find a rider
                    </p>
                  </button>
                </div>

                {delivery && (
                  <div className="mt-4 space-y-3">
                    <button
                      type="button"
                      onClick={detectLocation}
                      disabled={locating}
                      className={`w-full flex items-center justify-between p-3 rounded-xl border transition ${
                        coords
                          ? "border-emerald-300 bg-emerald-50"
                          : "border-line-strong hover:border-brand-300"
                      } disabled:opacity-60`}
                    >
                      <div className="flex items-center gap-2">
                        {locating ? (
                          <Loader2 className="w-4 h-4 text-brand-600 animate-spin" />
                        ) : coords ? (
                          <Check className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Navigation className="w-4 h-4 text-brand-600" />
                        )}
                        <div className="text-left">
                          <p className="text-sm font-medium text-ink-900">
                            {coords
                              ? "Location captured"
                              : locating
                              ? "Detecting your location…"
                              : "Use my current location"}
                          </p>
                          <p className="text-[11px] text-ink-500">
                            {coords
                              ? `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`
                              : "Helps the rider find you faster"}
                          </p>
                        </div>
                      </div>
                      {coords && (
                        <span className="text-[10px] font-semibold bg-emerald-600 text-white px-2 h-5 rounded-full inline-flex items-center">
                          GPS
                        </span>
                      )}
                    </button>
                    {locError && (
                      <p className="text-xs text-red-600 flex items-start gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />{" "}
                        {locError}
                      </p>
                    )}
                    <div>
                      <label className="block text-[13px] font-medium text-ink-700 mb-1.5">
                        Delivery address
                      </label>
                      <textarea
                        rows={2}
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="House number, street, area, city"
                        className="w-full px-3 py-2 rounded-md border border-line-strong text-sm bg-white focus:outline-none focus:border-brand-500 resize-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[13px] font-medium text-ink-700 mb-1.5">
                        Landmark (optional)
                      </label>
                      <input
                        value={landmark}
                        onChange={(e) => setLandmark(e.target.value)}
                        placeholder="e.g. Opposite the Shell station"
                        className="w-full h-10 px-3 rounded-md border border-line-strong text-sm bg-white focus:outline-none focus:border-brand-500"
                      />
                    </div>
                    {coords && (
                      <div className="flex items-center gap-2 text-[11px] text-emerald-700">
                        <MapPin className="w-3.5 h-3.5" /> GPS will be shared
                        with the rider.
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}

            {isDigital && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-start gap-3">
                <Zap className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-emerald-900">
                    Instant delivery
                  </p>
                  <p className="text-xs text-emerald-700 mt-0.5 leading-relaxed">
                    This is a digital {profile.noun}. No shipping address
                    needed — the seller will deliver it to the phone number
                    you enter above, usually within minutes of payment.
                  </p>
                </div>
              </div>
            )}

            <div className="bg-surface-base rounded-2xl border border-line-subtle p-4 flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-ink-600 leading-relaxed">
                <strong className="text-ink-900">Secure payment.</strong>{" "}
                You'll be redirected to Paystack to pay with MoMo or card.
                Your seller is paid out automatically after the order
                settles — {BRAND.name} never sees your payment details.
              </p>
            </div>
          </div>

          {/* RIGHT — summary */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-2xl border border-line-subtle shadow-card p-5 lg:sticky lg:top-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display font-semibold text-ink-900">
                  Order summary
                </h2>
                {store.verified && (
                  <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 h-6 rounded-full text-[10px] font-medium">
                    <BadgeCheck className="w-3 h-3" /> Verified
                  </span>
                )}
              </div>

              <div className="flex gap-3 pb-4 border-b border-line-subtle">
                <div className="w-16 h-16 rounded-lg overflow-hidden bg-surface-sunken flex-shrink-0">
                  {product.image ? (
                    <img
                      src={product.image}
                      alt={product.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full grid place-items-center">
                      <ImageIcon className="w-5 h-5 text-ink-300" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-ink-900 line-clamp-2">
                    {product.name}
                  </p>
                  <p className="text-xs text-ink-500 mt-0.5">
                    {qty} × {ghs(unitPrice)}
                  </p>
                  {(selectedSize || selectedColor) && (
                    <p className="text-[11px] text-ink-600 mt-0.5">
                      {selectedSize && <span>Size: {selectedSize}</span>}
                      {selectedSize && selectedColor && <span> · </span>}
                      {selectedColor && <span>Colour: {selectedColor}</span>}
                    </p>
                  )}
                </div>
                <p className="font-medium text-sm text-ink-900 flex-shrink-0">
                  {ghs(subtotal)}
                </p>
              </div>

              {attributeEntries.length > 0 && (
                <div className="py-3 border-b border-line-subtle space-y-1">
                  {attributeEntries.map((a) => (
                    <div
                      key={a.key}
                      className="flex items-center justify-between text-[11px]"
                    >
                      <span className="text-ink-500">{a.label}</span>
                      <span className="font-medium truncate max-w-[60%] text-right text-ink-700">
                        {a.value}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between py-3 border-b border-line-subtle">
                <span className="text-xs text-ink-500">Quantity</span>
                <div className="inline-flex items-center rounded-lg border border-line-strong">
                  <button
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    disabled={qty <= 1}
                    className="w-7 h-7 grid place-items-center text-ink-700 hover:bg-surface-sunken rounded-l-lg disabled:opacity-40"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="w-8 text-center text-xs font-medium text-ink-900">
                    {qty}
                  </span>
                  <button
                    onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                    disabled={qty >= maxQty}
                    className="w-7 h-7 grid place-items-center text-ink-700 hover:bg-surface-sunken rounded-r-lg disabled:opacity-40"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {availableStock !== null && availableStock > 0 && (
                <p className="text-[11px] text-ink-500 pt-2">
                  <Package className="w-3 h-3 inline mr-1" /> {availableStock}{" "}
                  in stock
                </p>
              )}

              <div className="py-3 border-b border-line-subtle space-y-1.5 text-sm">
                <Row label="Subtotal" value={ghs(subtotal)} />
                {hasDiscount && (
                  <Row
                    label="You save"
                    value={`−${ghs(savings)}`}
                    tone="success"
                  />
                )}
                <Row
                  label="Delivery"
                  value={
                    isDigital
                      ? "Digital — no fee"
                      : delivery
                      ? ghs(deliveryFee)
                      : "Free (pickup)"
                  }
                />
              </div>

              <div className="flex items-center justify-between py-4">
                <span className="font-medium text-ink-900">Total</span>
                <span className="font-display font-semibold text-xl text-ink-900">
                  {ghs(total)}
                </span>
              </div>

              {error && (
                <div className="mb-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-md p-2.5 flex items-start gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />{" "}
                  {error}
                </div>
              )}

              <Button
                className="w-full h-11"
                onClick={pay}
                disabled={paying || !inStock || qty > maxQty}
              >
                {paying ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Processing…
                  </>
                ) : !inStock ? (
                  <>
                    <AlertCircle className="w-4 h-4" /> Out of stock
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" /> Pay {ghs(total)}
                  </>
                )}
              </Button>

              <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-ink-400">
                <ShieldCheck className="w-3 h-3" /> Secured by Paystack ·
                MoMo, Telecel, AirtelTigo & card
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2">
                {store.whatsapp && (
                  <a
                    href={`https://wa.me/${normalizeGhPhone(
                      store.whatsapp
                    )}?text=${encodeURIComponent(
                      `Hello ${store.shopName}! I have a question about my order for: ${
                        product.name
                      }${selectedSize ? ` (${selectedSize})` : ""}${
                        selectedColor ? ` (${selectedColor})` : ""
                      }`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="h-9 rounded-lg border border-line-subtle hover:border-[#25D366]/40 inline-flex items-center justify-center gap-1.5 text-xs text-ink-700 transition"
                  >
                    <FaWhatsapp className="w-3.5 h-3.5 text-[#25D366]" /> Ask
                    seller
                  </a>
                )}
                {sellerPhone && (
                  <a
                    href={`tel:${normalizeGhPhone(sellerPhone)}`}
                    className="h-9 rounded-lg border border-line-subtle hover:border-brand-200 inline-flex items-center justify-center gap-1.5 text-xs text-ink-700 transition"
                  >
                    <Phone className="w-3.5 h-3.5" /> Call seller
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, tone }) {
  const tones = { default: "text-ink-700", success: "text-emerald-600" };
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-ink-500">{label}</span>
      <span className={`font-medium ${tones[tone] || tones.default}`}>
        {value}
      </span>
    </div>
  );
}
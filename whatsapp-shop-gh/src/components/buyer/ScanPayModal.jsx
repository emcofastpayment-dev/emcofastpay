// src/components/buyer/ScanPayModal.jsx
import { useEffect, useRef, useState } from "react";
import {
  QrCode,
  X,
  ShoppingBag,
  Minus,
  Plus,
  Copy,
  Check,
  CreditCard,
  AlertCircle,
} from "lucide-react";
import { ghs } from "../../lib/format";
import Image from "../ui/Image";

/* ================================================================
   ScanPayModal — shared by BuyerStorePage and MarketplaceProduct
   ================================================================ */
export default function ScanPayModal({
  store,
  products = [],
  initialProduct = null,
  initialQuantity = 1,
  onClose,
  onOpenCheckout,
}) {
  const [selectedProduct, setSelectedProduct] = useState(
    initialProduct || (products.length === 1 ? products[0] : null)
  );
  const [quantity, setQuantity] = useState(
    Math.max(1, Number(initialQuantity) || 1)
  );
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");
  const dialogRef = useRef(null);
  const previouslyFocused = useRef(null);

  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    previouslyFocused.current = document.activeElement;
    dialogRef.current?.focus();
    return () => {
      previouslyFocused.current?.focus?.();
    };
  }, []);

  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
  const safeQuantity = Math.max(1, Number(quantity) || 1);
  const buyUrl = selectedProduct
    ? `${baseUrl}/buy/${store.slug}/${selectedProduct.id}?qty=${safeQuantity}&src=qr`
    : `${baseUrl}/s/${store.slug}?src=qr`;
  const qrDataUrl = `https://api.qrserver.com/v1/create-qr-code/?size=320x320&margin=10&data=${encodeURIComponent(
    buyUrl
  )}`;

  async function copyLink() {
    setCopyError("");
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(buyUrl);
      } else {
        const field = document.createElement("textarea");
        field.value = buyUrl;
        field.setAttribute("readonly", "");
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.appendChild(field);
        field.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(field);
        if (!ok) throw new Error("Copy unavailable");
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopyError(
        "Copy was unavailable. Select the checkout link below and copy it manually."
      );
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center p-4"
      onClick={onClose}
      role="presentation"
    >
      <div className="absolute inset-0 bg-ink-900/70 backdrop-blur-sm" />

      <div
        ref={dialogRef}
        tabIndex={-1}
        className="relative w-full max-w-md max-h-[92vh] overflow-y-auto bg-white rounded-2xl shadow-modal outline-none"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="scan-pay-title"
      >
        <div className="sticky top-0 z-10 p-4 border-b border-line-subtle bg-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-ink-900 text-white grid place-items-center">
              <QrCode className="w-4 h-4" />
            </div>
            <div>
              <h3
                id="scan-pay-title"
                className="font-display font-semibold text-ink-900"
              >
                Pay by QR code
              </h3>
              <p className="text-[11px] text-ink-500">
                Scan the code to open this checkout
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded grid place-items-center hover:bg-surface-sunken"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5">
          {products.length > 1 && (
            <div className="mb-4">
              <label className="block text-xs font-semibold text-ink-700 mb-1.5">
                Product for this QR code
              </label>
              <select
                value={selectedProduct?.id || ""}
                onChange={(e) => {
                  const p = products.find(
                    (x) => String(x.id) === e.target.value
                  );
                  setSelectedProduct(p || null);
                }}
                className="w-full h-11 px-3 rounded-xl border border-line-strong text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
              >
                <option value="">Store home (choose a product)</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {ghs(Number(p.price))}
                  </option>
                ))}
              </select>
            </div>
          )}

          {selectedProduct && (
            <div className="mb-4 rounded-xl border border-line-subtle bg-surface-base p-3">
              <div className="flex items-center gap-3">
                {selectedProduct.image ? (
                  <Image
                    src={selectedProduct.image}
                    alt=""
                    className="w-14 h-14 rounded-lg object-cover bg-white"
                    fallback={
                      <div className="w-14 h-14 rounded-lg bg-white grid place-items-center">
                        <ShoppingBag className="w-5 h-5 text-ink-300" />
                      </div>
                    }
                  />
                ) : (
                  <div className="w-14 h-14 rounded-lg bg-white grid place-items-center">
                    <ShoppingBag className="w-5 h-5 text-ink-300" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink-900 line-clamp-2">
                    {selectedProduct.name}
                  </p>
                  <p className="text-sm text-brand-700 font-semibold mt-0.5">
                    {ghs(Number(selectedProduct.price) * safeQuantity)}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between">
                <label
                  htmlFor="qr-payment-quantity"
                  className="text-xs font-medium text-ink-700"
                >
                  Quantity
                </label>
                <div className="inline-flex items-center rounded-lg border border-line-strong bg-white">
                  <button
                    type="button"
                    onClick={() => setQuantity((v) => Math.max(1, v - 1))}
                    className="w-9 h-9 grid place-items-center rounded-l-lg hover:bg-surface-sunken"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    id="qr-payment-quantity"
                    type="number"
                    min="1"
                    max="99"
                    value={safeQuantity}
                    onChange={(e) =>
                      setQuantity(
                        Math.min(99, Math.max(1, Number(e.target.value) || 1))
                      )
                    }
                    className="w-12 h-9 text-center text-sm font-semibold text-ink-900 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setQuantity((v) => Math.min(99, v + 1))}
                    className="w-9 h-9 grid place-items-center rounded-r-lg hover:bg-surface-sunken"
                    aria-label="Increase quantity"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="bg-surface-base rounded-2xl border border-line-subtle p-5 sm:p-6 flex flex-col items-center">
            <div className="rounded-2xl bg-white p-2 shadow-card">
              <img
                src={qrDataUrl}
                alt={`QR code to open ${
                  selectedProduct ? selectedProduct.name : store.shopName
                } checkout`}
                className="w-56 h-56 sm:w-60 sm:h-60 rounded-xl"
                loading="eager"
              />
            </div>
            <p className="mt-4 text-sm font-semibold text-ink-900 text-center">
              {selectedProduct
                ? "Ready to scan and checkout"
                : `Visit ${store.shopName}`}
            </p>
            <p className="mt-1 text-xs text-ink-600 text-center max-w-[280px]">
              {selectedProduct
                ? `Scan to continue to ${selectedProduct.name} checkout. Your selected quantity is ${safeQuantity}.`
                : "Scan to open the store and choose a product."}
            </p>

            <div className="mt-3 w-full rounded-lg bg-white border border-line-subtle px-3 py-2">
              <p className="text-[10px] uppercase tracking-wide text-ink-400 font-semibold mb-1">
                Checkout link
              </p>
              <p className="text-[11px] text-ink-600 break-all select-all">
                {buyUrl}
              </p>
            </div>

            {copyError && (
              <p
                role="alert"
                className="mt-2 text-[11px] text-red-600 text-center"
              >
                {copyError}
              </p>
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={copyLink}
              className="h-10 rounded-lg border border-line-strong text-sm font-medium text-ink-700 hover:bg-surface-sunken inline-flex items-center justify-center gap-1.5"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-brand-600" /> Copied
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" /> Copy link
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => onOpenCheckout(selectedProduct, safeQuantity)}
              className="h-10 rounded-lg bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <CreditCard className="w-4 h-4" />
              Open checkout
            </button>
          </div>

          <div className="mt-3 flex items-start gap-2 text-[11px] text-ink-500 leading-relaxed">
            <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
            <p>
              This QR code opens the Emco checkout link. The buyer can then
              choose an available payment method, such as Mobile Money or card,
              at checkout.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
// src/pages/seller/StoreQRSheets.jsx
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Printer,
  Download,
  QrCode,
  Package,
  Image as ImageIcon,
  BadgeCheck,
  Store as StoreIcon,
  Info,
  Check,
  Copy,
  AlertCircle,
  X,
  Layers,
  ScanLine,
  CheckSquare,
  Square,
  Images,
  ExternalLink,
  Clock,
  CheckCircle2,
  XCircle,
  Loader2,
} from "lucide-react";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Toast from "../../components/ui/Toast";
import AppImage from "../../components/ui/Image";
import { findStore, findStoreAsync } from "../../lib/store";
import { ghs } from "../../lib/format";
import { BRAND } from "../../lib/brand";
import {
  buildProductCheckoutUrl,
  qrImageUrl,
  formatGHS,
} from "../../lib/paystackSplit";
import { resolveImage } from "../../lib/imageStore";

const LOGO_SRC = "/logo1.png";
const MAX_PREVIEW_GALLERY = 3;
const MAX_PRINT_GALLERY = 3;
const PRINT_MAX_DIM = 900;
const QR_FETCH_TIMEOUT_MS = 2000;
const IMAGE_FETCH_TIMEOUT_MS = 6000;

/* ================================================================
   Helpers
   ================================================================ */
function withTimeout(promise, ms, fallback = null) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => {
      if (done) return;
      done = true;
      resolve(v);
    };
    const t = setTimeout(() => finish(fallback), ms);
    Promise.resolve(promise)
      .then((v) => {
        clearTimeout(t);
        finish(v);
      })
      .catch(() => {
        clearTimeout(t);
        finish(fallback);
      });
  });
}

function productImages(product) {
  if (!product) return [];
  const seen = new Set();
  const out = [];
  const push = (src) => {
    if (!src || typeof src !== "string") return;
    if (seen.has(src)) return;
    seen.add(src);
    out.push(src);
  };
  push(product.image);
  (product.gallery || []).forEach(push);
  return out;
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () =>
      reject(reader.error || new Error("FileReader failed"));
    reader.readAsDataURL(blob);
  });
}

async function fetchUrlAsDataUrl(url, { timeoutMs = QR_FETCH_TIMEOUT_MS } = {}) {
  const task = (async () => {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) return "";
    const blob = await res.blob();
    if (!blob || blob.size === 0) return "";
    return await blobToDataUrl(blob);
  })();
  const result = await withTimeout(task, timeoutMs, "");
  return typeof result === "string" ? result : "";
}

async function downscaleBlob(blob, { maxDim = PRINT_MAX_DIM } = {}) {
  if (!blob || typeof blob.size !== "number") return blob;
  if (blob.size <= 400 * 1024) return blob;
  try {
    const bitmap = await createImageBitmap(blob);
    const nw = bitmap.width || 1;
    const nh = bitmap.height || 1;
    const scale = Math.min(1, maxDim / Math.max(nw, nh));
    if (scale >= 1) {
      bitmap.close?.();
      return blob;
    }
    const w = Math.max(1, Math.round(nw * scale));
    const h = Math.max(1, Math.round(nh * scale));
    if (typeof OffscreenCanvas !== "undefined") {
      const off = new OffscreenCanvas(w, h);
      const ctx = off.getContext("2d");
      if (!ctx) {
        bitmap.close?.();
        return blob;
      }
      ctx.drawImage(bitmap, 0, 0, w, h);
      bitmap.close?.();
      const out = await off.convertToBlob({
        type: "image/jpeg",
        quality: 0.85,
      });
      return out || blob;
    }
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close?.();
      return blob;
    }
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close?.();
    const out = await new Promise((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.85)
    );
    return out || blob;
  } catch {
    return blob;
  }
}

async function toPrintableDataUrl(src, { maxDim = PRINT_MAX_DIM } = {}) {
  if (!src || typeof src !== "string") return "";
  if (src.startsWith("data:")) return src;

  let blob = null;
  if (src.startsWith("idb:")) {
    try {
      const resolved = await withTimeout(
        resolveImage(src),
        IMAGE_FETCH_TIMEOUT_MS,
        ""
      );
      if (resolved && resolved.startsWith("blob:")) {
        const res = await withTimeout(
          fetch(resolved),
          IMAGE_FETCH_TIMEOUT_MS,
          null
        );
        if (res && res.ok) blob = await res.blob();
      } else if (resolved && resolved.startsWith("data:")) {
        return resolved;
      } else if (resolved) {
        const r = await withTimeout(
          fetch(resolved).then((r) => (r.ok ? r : null)),
          IMAGE_FETCH_TIMEOUT_MS,
          null
        );
        if (r) blob = await r.blob();
      }
    } catch {
      blob = null;
    }
  } else if (src.startsWith("blob:")) {
    try {
      const res = await withTimeout(fetch(src), IMAGE_FETCH_TIMEOUT_MS, null);
      if (res && res.ok) blob = await res.blob();
    } catch {
      blob = null;
    }
  } else {
    try {
      const res = await withTimeout(
        fetch(src, { mode: "cors" }),
        IMAGE_FETCH_TIMEOUT_MS,
        null
      );
      if (res && res.ok) blob = await res.blob();
    } catch {
      blob = null;
    }
  }

  if (!blob || blob.size === 0) return "";
  const finalBlob = await downscaleBlob(blob, { maxDim });
  try {
    return await blobToDataUrl(finalBlob);
  } catch {
    return "";
  }
}

/* ================================================================
   StatusBadge
   ================================================================ */
function statusBadge(status) {
  if (status === "approved") {
    return (
      <Badge tone="success">
        <CheckCircle2 className="w-3 h-3 mr-0.5" /> Approved
      </Badge>
    );
  }
  if (status === "rejected") {
    return (
      <Badge tone="danger">
        <XCircle className="w-3 h-3 mr-0.5" /> Rejected
      </Badge>
    );
  }
  return (
    <Badge tone="warning">
      <Clock className="w-3 h-3 mr-0.5" /> In review
    </Badge>
  );
}

/* ================================================================
   QRSheet — on-screen preview only.
   ================================================================ */
function QRSheet({ store, product, compact = false, showExtraPhotos = true }) {
  const checkoutUrl = buildProductCheckoutUrl({
    storeSlug: store.slug,
    productId: product.id,
    source: "print",
  });
  const qrUrl = qrImageUrl(checkoutUrl, compact ? 320 : 480);
  const price = Number(product.price) || 0;
  const oldPrice = Number(product.oldPrice) || 0;
  const hasDiscount = oldPrice > price;
  const images = productImages(product);
  const extraPhotos = images.slice(1, 1 + MAX_PREVIEW_GALLERY);
  const showStrip = showExtraPhotos;

  return (
    <div
      className="qr-sheet bg-white border-2 border-dashed border-ink-300 rounded-2xl p-4 sm:p-6 flex flex-col"
      style={{ breakInside: "avoid", pageBreakInside: "avoid" }}
    >
      <div className="flex items-center justify-center pb-3 border-b border-line-subtle">
        <img
          src={LOGO_SRC}
          alt={BRAND.name}
          className="h-7 w-auto object-contain"
          onError={(e) => {
            e.currentTarget.style.display = "none";
            const fallback = document.createElement("span");
            fallback.textContent = BRAND.name;
            fallback.style.fontWeight = "800";
            fallback.style.fontSize = "14px";
            fallback.style.letterSpacing = "0.02em";
            e.currentTarget.parentElement?.appendChild(fallback);
          }}
        />
      </div>

      <div className="flex items-center justify-between pt-3 pb-3 border-b border-line-subtle">
        <div className="flex items-center gap-2">
          {store.avatar ? (
            <AppImage
              src={store.avatar}
              alt={store.shopName}
              className="w-8 h-8 rounded-full object-cover border border-line-subtle"
              fallback={
                <div className="w-8 h-8 rounded-full bg-brand-500 text-white grid place-items-center text-xs font-display font-semibold">
                  {store.shopName.charAt(0).toUpperCase()}
                </div>
              }
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-brand-500 text-white grid place-items-center text-xs font-display font-semibold">
              {store.shopName.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs font-semibold text-ink-900 truncate">
              {store.shopName}
            </p>
            <p className="text-[10px] text-ink-500 truncate">
              {store.location || "Ghana"}
            </p>
          </div>
        </div>
        {store.verified && (
          <Badge tone="success">
            <BadgeCheck className="w-3 h-3" /> Verified
          </Badge>
        )}
      </div>

      <div className="mt-4 aspect-square bg-surface-sunken rounded-xl overflow-hidden">
        {images[0] ? (
          <AppImage
            src={images[0]}
            alt={product.name}
            className="w-full h-full object-cover"
            fallback={
              <div className="w-full h-full grid place-items-center">
                <ImageIcon className="w-12 h-12 text-ink-300" />
              </div>
            }
          />
        ) : (
          <div className="w-full h-full grid place-items-center">
            <ImageIcon className="w-12 h-12 text-ink-300" />
          </div>
        )}
      </div>

      {showStrip && (
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {[0, 1, 2].map((slotIdx) => {
            const src = extraPhotos[slotIdx];
            return (
              <div key={slotIdx} className="flex flex-col items-center gap-1">
                <div className="w-full aspect-square rounded-lg overflow-hidden bg-surface-sunken border border-line-subtle">
                  {src ? (
                    <AppImage
                      src={src}
                      alt={`${product.name} photo ${slotIdx + 2}`}
                      className="w-full h-full object-cover"
                      fallback={
                        <div className="w-full h-full grid place-items-center">
                          <ImageIcon className="w-4 h-4 text-ink-300" />
                        </div>
                      }
                    />
                  ) : (
                    <div className="w-full h-full grid place-items-center text-ink-300">
                      <ImageIcon className="w-4 h-4" />
                    </div>
                  )}
                </div>
                <p className="text-[8px] uppercase tracking-wide text-ink-400">
                  {src ? `Photo ${slotIdx + 2}` : "—"}
                </p>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-3">
        <h3 className="font-display font-semibold text-ink-900 text-sm sm:text-base leading-snug line-clamp-2">
          {product.name}
        </h3>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="font-display font-semibold text-lg sm:text-xl text-ink-900">
            {ghs(price)}
          </span>
          {hasDiscount && (
            <span className="text-xs text-ink-400 line-through">
              {ghs(oldPrice)}
            </span>
          )}
        </div>
        {product.description && (
          <p className="mt-1 text-[11px] text-ink-600 leading-snug line-clamp-2">
            {product.description}
          </p>
        )}
      </div>

      <div className="mt-4 pt-4 border-t border-line-subtle flex items-start gap-3">
        <div className="flex-shrink-0 rounded-xl overflow-hidden bg-white border border-line-subtle p-1">
          <img
            src={qrUrl}
            alt={`Scan to buy ${product.name}`}
            className="w-28 h-28"
            loading="eager"
            crossOrigin="anonymous"
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="inline-flex items-center gap-1 rounded-full bg-brand-50 text-brand-700 border border-brand-200 px-2 h-6 text-[10px] font-bold uppercase tracking-wide">
            <ScanLine className="w-3 h-3" /> Scan to pay
          </div>
          <p className="mt-1.5 text-[11px] text-ink-700 leading-snug">
            Point your phone camera at this QR, pay securely with Mobile Money or
            card, and the order is delivered to you by{" "}
            <strong>{store.shopName}</strong>.
          </p>
          <p className="mt-1 text-[10px] text-ink-500">
            Powered by {BRAND.name} · Secure checkout
          </p>
        </div>
      </div>
    </div>
  );
}

/* ================================================================
   Printable HTML builder
   ================================================================ */
function escapeHtml(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
}

function buildPrintHTML(
  store,
  products,
  printAssets,
  { includeExtraPhotos = true } = {}
) {
  const count = products.length;
  const columns = count >= 2 ? 2 : 1;
  const safeBrand = escapeHtml(BRAND.name);
  const logoSrc = escapeHtml(LOGO_SRC);

  const cards = products
    .map((p) => {
      const checkoutUrl = buildProductCheckoutUrl({
        storeSlug: store.slug,
        productId: p.id,
        source: "print",
      });
      const assetEntry = printAssets?.get?.(p.id);
      const qrUrl =
        assetEntry?.qrDataUrl ||
        qrImageUrl(checkoutUrl, 500);

      const price = Number(p.price) || 0;
      const oldPrice = Number(p.oldPrice) || 0;
      const hasDiscount = oldPrice > price;
      const desc = (p.description || "").trim();

      const imgsFromAssets = assetEntry?.images;
      const fallbackImgs = productImages(p);
      const imgs =
        Array.isArray(imgsFromAssets) && imgsFromAssets.length > 0
          ? imgsFromAssets
          : fallbackImgs;

      const main = imgs[0] || "";
      const extra = includeExtraPhotos
        ? imgs.slice(1, 1 + MAX_PRINT_GALLERY)
        : [];

      const avatarSrc =
        printAssets?.get?.("__store_avatar__")?.images?.[0] || store.avatar;

      const thumbSlots = [0, 1, 2]
        .map((slotIdx) => {
          const src = extra[slotIdx];
          return `
            <div class="thumb-slot">
              <div class="thumb">
                ${src ? `<img src="${escapeHtml(src)}" alt="" />` : ""}
              </div>
              <p class="thumb-caption">${src ? `Photo ${slotIdx + 2}` : "—"}</p>
            </div>
          `;
        })
        .join("");

      return `
        <section class="card">
          <header class="card-brand">
            <img src="${logoSrc}" alt="${safeBrand}" class="brand-logo" />
          </header>

          <header class="card-head">
            <div class="store">
              ${
                avatarSrc
                  ? `<img class="avatar" src="${escapeHtml(avatarSrc)}" alt="" />`
                  : `<div class="avatar-fallback">${escapeHtml(
                      store.shopName.charAt(0).toUpperCase()
                    )}</div>`
              }
              <div class="store-meta">
                <p class="store-name">${escapeHtml(store.shopName)}</p>
                <p class="store-loc">${escapeHtml(store.location || "Ghana")}</p>
              </div>
            </div>
            ${store.verified ? `<span class="verified">Verified</span>` : ""}
          </header>

          <div class="image">
            ${
              main
                ? `<img src="${escapeHtml(main)}" alt="${escapeHtml(p.name)}" />`
                : `<div class="image-empty">No image</div>`
            }
          </div>

          ${includeExtraPhotos ? `<div class="thumbs">${thumbSlots}</div>` : ""}

          <h2 class="name">${escapeHtml(p.name)}</h2>
          <div class="price-row">
            <span class="price">${escapeHtml(formatGHS(price))}</span>
            ${
              hasDiscount
                ? `<span class="old">${escapeHtml(formatGHS(oldPrice))}</span>`
                : ""
            }
          </div>
          ${desc ? `<p class="desc">${escapeHtml(desc)}</p>` : ""}

          <div class="qr-row">
            <div class="qr-box">
              <img class="qr" src="${escapeHtml(
                qrUrl
              )}" alt="Scan to pay" crossorigin="anonymous" />
            </div>
            <div class="qr-info">
              <span class="badge">Scan to pay</span>
              <p class="instructions">
                Point your phone camera at this QR, pay securely with Mobile Money or
                card, and the order is delivered to you by <strong>${escapeHtml(
                  store.shopName
                )}</strong>.
              </p>
              <p class="powered">Powered by ${safeBrand} · Secure checkout</p>
            </div>
          </div>
        </section>
      `;
    })
    .join("");

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${safeBrand} — ${escapeHtml(store.shopName)} QR sheets</title>
<style>
  @page { size: A4 portrait; margin: 12mm; }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: #ffffff;
    color: #111827;
    font-family: -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
  }
  .page {
    max-width: 186mm;
    margin: 0 auto;
    padding: 0;
    text-align: center;
  }
  .page-brand {
    display: flex; align-items: center; justify-content: center;
    padding-bottom: 4px;
  }
  .page-brand img { height: 30px; width: auto; object-fit: contain; display: block; }
  h1.page-title {
    font-size: 18px; font-weight: 800;
    margin: 4px 0 2px 0; color: #111827; text-align: center;
  }
  p.page-sub {
    font-size: 11px; color: #6b7280;
    margin: 0 0 8mm 0; text-align: center;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(${columns}, minmax(0, 1fr));
    gap: 8mm;
    justify-content: center;
    justify-items: center;
    max-width: ${columns === 1 ? "90mm" : "184mm"};
    margin: 0 auto;
  }
  .card {
    border: 1px dashed #cbd5e1;
    border-radius: 12px;
    padding: 10px;
    background: #ffffff;
    display: flex;
    flex-direction: column;
    break-inside: avoid;
    page-break-inside: avoid;
    width: 100%;
    max-width: 88mm;
  }
  .card-brand {
    display: flex; align-items: center; justify-content: center;
    padding-bottom: 6px; border-bottom: 1px solid #e5e7eb; margin-bottom: 6px;
  }
  .card-brand .brand-logo { height: 20px; width: auto; object-fit: contain; display: block; }
  .card-head {
    display: flex; align-items: center; justify-content: space-between;
    padding-bottom: 6px; border-bottom: 1px solid #e5e7eb; gap: 6px;
  }
  .store { display: flex; align-items: center; gap: 6px; min-width: 0; }
  .avatar {
    width: 26px; height: 26px; border-radius: 999px; object-fit: cover;
    border: 1px solid #e5e7eb; flex-shrink: 0;
  }
  .avatar-fallback {
    width: 26px; height: 26px; border-radius: 999px;
    background: #0f766e; color: #ffffff; display: grid; place-items: center;
    font-size: 10px; font-weight: 700; flex-shrink: 0;
  }
  .store-meta { min-width: 0; line-height: 1.15; }
  .store-name {
    font-size: 10px; font-weight: 700; margin: 0;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    text-align: left;
  }
  .store-loc { font-size: 8px; color: #6b7280; margin: 0; text-align: left; }
  .verified {
    font-size: 8px; font-weight: 700; color: #065f46;
    background: #ecfdf5; border: 1px solid #a7f3d0;
    padding: 1px 5px; border-radius: 999px; white-space: nowrap;
  }
  .image {
    margin-top: 8px;
    aspect-ratio: 1 / 1;
    background: #f3f4f6;
    border-radius: 8px;
    overflow: hidden;
    display: grid; place-items: center;
  }
  .image img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .image-empty { color: #9ca3af; font-size: 10px; }
  .thumbs {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    column-gap: 3px;
    margin-top: 4px;
  }
  .thumb-slot { display: flex; flex-direction: column; align-items: stretch; }
  .thumb {
    width: 100%;
    aspect-ratio: 1 / 1;
    background: #f3f4f6;
    border: 1px solid #e5e7eb;
    border-radius: 4px;
    overflow: hidden;
  }
  .thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .thumb-caption {
    font-size: 5pt;
    color: #9ca3af;
    text-align: center;
    margin: 1px 0 0 0;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    line-height: 1;
  }
  .name {
    font-size: 11px; font-weight: 700; margin: 8px 0 3px 0;
    line-height: 1.2; color: #111827;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
    overflow: hidden; text-align: center;
  }
  .price-row {
    display: flex; align-items: baseline; gap: 6px;
    justify-content: center;
  }
  .price { font-size: 14px; font-weight: 800; color: #111827; }
  .old { font-size: 10px; color: #9ca3af; text-decoration: line-through; }
  .desc {
    font-size: 9px; color: #4b5563; margin: 3px 0 0 0; line-height: 1.3;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
    overflow: hidden; text-align: center;
  }
  .qr-row {
    margin-top: 8px; padding-top: 8px;
    border-top: 1px solid #e5e7eb;
    display: flex; gap: 8px; align-items: flex-start;
  }
  .qr-box {
    flex-shrink: 0; padding: 3px;
    border: 1px solid #e5e7eb; border-radius: 8px; background: #ffffff;
  }
  .qr { width: 92px; height: 92px; display: block; }
  .qr-info { min-width: 0; flex: 1; text-align: left; }
  .badge {
    display: inline-flex; align-items: center; gap: 3px;
    font-size: 8px; font-weight: 800; text-transform: uppercase;
    letter-spacing: 0.04em; color: #0f766e; background: #f0fdfa;
    border: 1px solid #99f6e4; padding: 1px 5px; border-radius: 999px;
  }
  .instructions { font-size: 9px; color: #111827; margin: 4px 0 0 0; line-height: 1.3; }
  .powered { font-size: 8px; color: #6b7280; margin: 3px 0 0 0; }
</style>
</head>
<body>
  <div class="page">
    <div class="page-brand">
      <img src="${logoSrc}" alt="${safeBrand}" />
    </div>
    <h1 class="page-title">${escapeHtml(store.shopName)} — product QR sheets</h1>
    <p class="page-sub">Scan with any phone camera to pay online.</p>
    <div class="grid">${cards}</div>
  </div>
</body>
</html>`;
}

/* ================================================================
   Print helper — mobile-safe.
   Key fixes:
   1. Create a FRESH iframe every time (never reuse — Safari caches
      print context after a cancelled dialog and renders blank on retry).
   2. No setTimeout before print() — mobile browsers reject print()
      calls that aren't synchronous with the iframe load event.
   3. Use visibility:hidden (not display:none) — display:none iframes
      are treated as non-rendered content and refused for printing.
   ================================================================ */
function runIsolatedPrint(html, onError) {
  const id = `emco-print-frame-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const iframe = document.createElement("iframe");
  iframe.id = id;
  // Do NOT use display:none — mobile browsers refuse to print invisible content.
  iframe.setAttribute(
    "style",
    "position:fixed;left:-9999px;top:-9999px;width:0;height:0;border:0;visibility:hidden;pointer-events:none;"
  );
  iframe.setAttribute("aria-hidden", "true");
  iframe.setAttribute("title", "QR print job");
  iframe.setAttribute("tabindex", "-1");

  let cleanedUp = false;
  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    try {
      const stale = document.getElementById(id);
      if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
    } catch {}
  };

  // Wait for iframe content to load, then trigger print IMMEDIATELY.
  // No setTimeout before print() — mobile Safari/Chrome require print()
  // to be synchronous with the load event, otherwise the user-gesture
  // context is lost and the call is silently rejected.
  iframe.onload = () => {
    try {
      const win = iframe.contentWindow;
      if (!win) throw new Error("No contentWindow");
      win.focus();
      win.print();
    } catch (e) {
      if (onError) onError(e);
    } finally {
      // Give the print dialog a moment to appear before cleanup.
      // On iOS the dialog can take longer to render; 1500ms is safer
      // than the previous 500ms.
      setTimeout(cleanup, 1500);
    }
  };

  // Clean up any stale print iframes from previous attempts.
  try {
    document
      .querySelectorAll('iframe[id^="emco-print-frame-"]')
      .forEach((el) => {
        try {
          el.parentNode?.removeChild(el);
        } catch {}
      });
  } catch {}

  // Set srcdoc AFTER attaching onload so the load event isn't missed.
  iframe.srcdoc = html;
  document.body.appendChild(iframe);

  // Safety timeout: if the iframe never fires load (e.g. blocked),
  // clean up so we don't leak DOM nodes.
  setTimeout(() => {
    if (!cleanedUp) cleanup();
  }, 10000);
}

/* ================================================================
   QR download helper — works on all devices including iOS Safari.
   Safari ignores the download attribute for cross-origin/data URLs,
   and opening a new tab is blocked by popup blockers on mobile.
   The reliable path: fetch → Blob → object URL → programmatic click,
   with a native share-sheet fallback on iOS where available.
   ================================================================ */
async function downloadQrImage(url, filename) {
  // Try the native share sheet first on devices that support file sharing
  // (iOS Safari, Android Chrome). This gives users "Save Image" which is
  // the most reliable way to save on iPhone.
  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) throw new Error("fetch failed");
    const blob = await res.blob();
    if (!blob || blob.size === 0) throw new Error("empty blob");

    // Prefer the share sheet when available (iOS, some Android).
    if (typeof navigator !== "undefined" && navigator.canShare) {
      const file = new File([blob], filename, { type: blob.type || "image/png" });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: "QR code",
          text: "Scan to pay",
        });
        return "shared";
      }
    }

    // Fallback: Blob URL + programmatic anchor click.
    // This works on desktop Chrome/Firefox/Edge and most Android browsers.
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = filename;
    a.rel = "noopener";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    // Revoke after a delay so the download has time to start.
    setTimeout(() => {
      try {
        document.body.removeChild(a);
      } catch {}
      URL.revokeObjectURL(objectUrl);
    }, 2000);
    return "downloaded";
  } catch (err) {
    // Last resort: open in a new tab (some desktop browsers still allow it).
    // If the popup is blocked, the caller will show the toast error.
    const win = window.open(url, "_blank", "noopener,noreferrer");
    if (win) return "opened";
    throw err;
  }
}

/* ================================================================
   Page
   ================================================================ */
export default function StoreQRSheets() {
  const { slug } = useParams();

  // ── Async-loaded store (cache first, then backend).
  const [store, setStore] = useState(() => findStore(slug) || null);
  const [loading, setLoading] = useState(!store);
  const [loadError, setLoadError] = useState("");

  const [toast, setToast] = useState({ msg: "", type: "success" });
  const [activeIdx, setActiveIdx] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [includeExtraPhotos, setIncludeExtraPhotos] = useState(true);
  const [printing, setPrinting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const mountedRef = useRef(true);
  const assetsCacheRef = useRef(new Map());

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      try {
        document
          .querySelectorAll('iframe[id^="emco-print-frame-"]')
          .forEach((el) => {
            try {
              el.parentNode?.removeChild(el);
            } catch {}
          });
      } catch {}
    };
  }, []);

  // Fetch store from backend if cache missed (e.g. on hard refresh).
  useEffect(() => {
    let alive = true;
    if (store) {
      setLoading(false);
      return () => {
        alive = false;
      };
    }
    setLoading(true);
    setLoadError("");
    (async () => {
      try {
        const fetched = await findStoreAsync(slug);
        if (!alive) return;
        setStore(fetched || null);
      } catch (err) {
        if (alive) setLoadError(err.message || "Failed to load store.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [slug, store]);

  const products = useMemo(
    () => (store?.products || []).filter(Boolean),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store?.slug, (store?.products || []).map((p) => p?.id).join("|")]
  );

  const productIdsKey = useMemo(
    () => products.map((p) => p.id).join("|"),
    [products]
  );

  useEffect(() => {
    if (activeIdx >= products.length) {
      setActiveIdx(products.length === 0 ? 0 : products.length - 1);
    }
  }, [products.length, activeIdx]);

  useEffect(() => {
    setSelectedIds((prev) => {
      if (prev.size === 0) return prev;
      const valid = new Set(products.map((p) => p.id));
      let changed = false;
      const next = new Set();
      prev.forEach((id) => {
        if (valid.has(id)) next.add(id);
        else changed = true;
      });
      return changed ? next : prev;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productIdsKey]);

  const activeProduct = products[activeIdx] || null;

  /* ── Loading ── */
  if (loading) {
    return (
      <div className="grid place-items-center py-24 text-ink-500">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }

  /* ── Not found / error ── */
  if (!store) {
    return (
      <div className="min-h-[60vh] grid place-items-center p-6">
        <div className="text-center max-w-sm">
          <StoreIcon className="w-12 h-12 text-ink-300 mx-auto mb-3" />
          <h1 className="font-display font-semibold text-lg">Store not found</h1>
          {loadError && (
            <p className="text-xs text-red-600 mt-1">{loadError}</p>
          )}
          <Link
            to="/seller/stores"
            className="text-brand-600 underline text-sm mt-2 inline-block"
          >
            Back to your stores
          </Link>
        </div>
      </div>
    );
  }

  /* ── Approval gate ──
     QR sheets for a non-approved store would lead buyers to a 403 page,
     or worse, to a product that isn't published yet. Block it. */
  if (store.status !== "approved") {
    const rejected = store.status === "rejected";
    return (
      <div className="max-w-xl mx-auto p-6 space-y-4">
        <Toast
          message={toast.msg}
          type={toast.type}
          onClose={() => setToast({ msg: "", type: "success" })}
        />
        <Link
          to={`/seller/stores/${store.slug}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-700 hover:text-brand-600"
        >
          <ArrowLeft className="w-4 h-4" /> Back to store
        </Link>

        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="text-xl sm:text-2xl font-display font-semibold text-ink-900">
            Printable QR sheets
          </h1>
          {statusBadge(store.status)}
        </div>

        <Card className="p-5">
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-lg grid place-items-center flex-shrink-0 ${
                rejected
                  ? "bg-rose-50 text-rose-700"
                  : "bg-amber-50 text-amber-700"
              }`}
            >
              {rejected ? (
                <XCircle className="w-5 h-5" />
              ) : (
                <Clock className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <p className="font-medium text-ink-900 text-sm">
                {rejected
                  ? "This store hasn't been approved yet."
                  : "This store is still in admin review."}
              </p>
              <p className="text-xs text-ink-600 mt-1 leading-relaxed">
                {rejected
                  ? "Fix the noted issues and resubmit for review. QR sheets become available once an admin approves the store."
                  : "We'll publish QR sheets automatically as soon as an admin approves this store. You'll be notified."}
              </p>

              {rejected && store.rejectionReason && (
                <p className="text-xs text-rose-700 mt-2 rounded-md bg-rose-50 border border-rose-200 px-2.5 py-2">
                  <strong>Reason:</strong> {store.rejectionReason}
                </p>
              )}

              <div className="mt-3">
                <Link to={`/seller/stores/${store.slug}`}>
                  <Button variant="secondary">
                    <ArrowLeft className="w-4 h-4" />
                    {rejected ? "Fix & resubmit" : "Back to store"}
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  function toggleSelection(id) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function selectAll() {
    setSelectedIds(new Set(products.map((p) => p.id)));
  }
  function clearSelection() {
    setSelectedIds(new Set());
  }
  function toggleSelectAll() {
    if (selectedIds.size === products.length) clearSelection();
    else selectAll();
  }

  const printableProducts = useMemo(() => {
    if (products.length === 0) return [];
    if (selectedIds.size === 0) return products;
    return products.filter((p) => selectedIds.has(p.id));
  }, [products, selectedIds]);

  async function buildPrintAssets(targets) {
    const map = new Map();

    if (store.avatar) {
      const key = `__avatar__::${store.avatar}`;
      let cached = assetsCacheRef.current.get(key);
      if (!cached) {
        cached = await withTimeout(
          toPrintableDataUrl(store.avatar, { maxDim: 160 }).catch(() => ""),
          IMAGE_FETCH_TIMEOUT_MS,
          ""
        );
        assetsCacheRef.current.set(key, cached);
      }
      if (cached) map.set("__store_avatar__", { images: [cached] });
    }

    await Promise.all(
      targets.map(async (p) => {
        const sources = productImages(p);
        const limit = includeExtraPhotos ? 1 + MAX_PRINT_GALLERY : 1;
        const slice = sources.slice(0, limit);
        const cacheKey = `${p.id}::${slice.join("|")}`;
        const cached = assetsCacheRef.current.get(cacheKey);

        if (cached) {
          map.set(p.id, cached);
          return;
        }

        const resolvedPhotos = await Promise.all(
          slice.map((src) =>
            withTimeout(
              toPrintableDataUrl(src, { maxDim: PRINT_MAX_DIM }).catch(
                () => ""
              ),
              IMAGE_FETCH_TIMEOUT_MS,
              ""
            )
          )
        );

        let qrDataUrl = "";
        try {
          const checkoutUrl = buildProductCheckoutUrl({
            storeSlug: store.slug,
            productId: p.id,
            source: "print",
          });
          const remote = qrImageUrl(checkoutUrl, 500);
          qrDataUrl = await fetchUrlAsDataUrl(remote, {
            timeoutMs: QR_FETCH_TIMEOUT_MS,
          });
        } catch {
          qrDataUrl = "";
        }

        const entry = {
          images: resolvedPhotos.filter(Boolean),
          qrDataUrl,
        };
        assetsCacheRef.current.set(cacheKey, entry);
        map.set(p.id, entry);
      })
    );

    return map;
  }

  async function printSheets(list) {
    const targets = list && list.length > 0 ? list : printableProducts;
    if (targets.length === 0) return;
    if (printing) return;

    setPrinting(true);

    try {
      const assets = await buildPrintAssets(targets);
      const html = buildPrintHTML(store, targets, assets, {
        includeExtraPhotos,
      });

      runIsolatedPrint(html, (err) => {
        console.warn("Print failed:", err);
        if (mountedRef.current) {
          setToast({
            msg: "Printing failed. Try Download QR instead.",
            type: "error",
          });
        }
      });
    } catch (err) {
      console.warn("Print prep failed:", err);
      if (mountedRef.current) {
        setToast({
          msg: "Could not prepare images for printing.",
          type: "error",
        });
      }
    } finally {
      setTimeout(() => {
        if (mountedRef.current) setPrinting(false);
      }, 900);
    }
  }

  function printSelected() {
    printSheets(printableProducts);
  }

  async function downloadSingleQR() {
    if (!activeProduct) return;
    if (downloading) return;
    setDownloading(true);
    try {
      const checkoutUrl = buildProductCheckoutUrl({
        storeSlug: store.slug,
        productId: activeProduct.id,
        source: "print",
      });
      const url = qrImageUrl(checkoutUrl, 900);
      const filename = `qr_${store.slug}_${activeProduct.id}.png`;
      const result = await downloadQrImage(url, filename);
      if (result === "shared") {
        setToast({ msg: "QR image ready — choose Save Image.", type: "success" });
      } else if (result === "downloaded") {
        setToast({ msg: "QR image downloaded.", type: "success" });
      } else {
        setToast({ msg: "QR image opened in a new tab.", type: "success" });
      }
    } catch (err) {
      console.warn("QR download failed:", err);
      setToast({
        msg: "Could not download QR. Long-press the QR image to save it.",
        type: "error",
      });
    } finally {
      setTimeout(() => {
        if (mountedRef.current) setDownloading(false);
      }, 500);
    }
  }

  async function copyCheckoutLink() {
    if (!activeProduct) return;
    try {
      await navigator.clipboard.writeText(
        buildProductCheckoutUrl({
          storeSlug: store.slug,
          productId: activeProduct.id,
          source: "print",
        })
      );
      setToast({ msg: "Checkout link copied.", type: "success" });
    } catch {
      setToast({
        msg: "Copy failed. Long-press or right-click the link below.",
        type: "error",
      });
    }
  }

  const allSelected =
    products.length > 0 && selectedIds.size === products.length;
  const hasSelection = selectedIds.size > 0;
  const printCount = hasSelection ? selectedIds.size : products.length;
  const activeGalleryCount = activeProduct
    ? Math.max(0, productImages(activeProduct).length - 1)
    : 0;

  return (
    <div className="min-h-screen bg-surface-base">
      <Toast
        message={toast.msg}
        type={toast.type}
        onClose={() => setToast({ msg: "", type: "success" })}
      />

      <div className="print:hidden">
        <div className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-line-subtle">
          <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
            <Link
              to={`/seller/stores/${store.slug}`}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-700 hover:text-brand-600"
            >
              <ArrowLeft className="w-4 h-4" /> Back to store
            </Link>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={downloadSingleQR}
                disabled={downloading}
                className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-line-strong text-sm font-medium text-ink-700 hover:bg-surface-sunken disabled:opacity-60"
              >
                {downloading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                Download QR
              </button>
              <Button
                onClick={printSelected}
                disabled={printCount === 0 || printing}
              >
                <Printer
                  className={`w-4 h-4 ${printing ? "animate-pulse" : ""}`}
                />
                {printing
                  ? "Preparing…"
                  : hasSelection
                  ? `Print ${selectedIds.size} selected`
                  : "Print sheets"}
              </Button>
            </div>
          </div>
        </div>

        <div className="max-w-6xl mx-auto px-4 py-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-display font-semibold text-ink-900">
                Printable QR sheets
              </h1>
              <p className="text-sm text-ink-500 mt-0.5">
                Print these and display them at your stall, shop, or notice
                board. Buyers scan with any phone camera to pay online — even if
                they don't have an {BRAND.name} account.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-ink-500">
              <Layers className="w-4 h-4" /> {products.length} product
              {products.length === 1 ? "" : "s"}
            </div>
          </div>

          <div className="bg-brand-50 border border-brand-200 rounded-2xl p-4 flex items-start gap-3">
            <Info className="w-5 h-5 text-brand-700 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-brand-900 leading-relaxed">
              <p className="font-semibold">How this works</p>
              <p className="mt-1">
                Each QR opens the {BRAND.name} checkout page for exactly that
                product. When a buyer pays with Mobile Money or card,{" "}
                <strong>{BRAND.name} automatically settles the payment</strong>:
                our commission is taken out, and{" "}
                <strong>{store.shopName}</strong> receives the rest directly in
                their payout balance. You never have to invoice manually.
              </p>
            </div>
          </div>

          {products.length === 0 ? (
            <Card>
              <div className="p-12 text-center">
                <Package className="w-10 h-10 text-ink-300 mx-auto mb-3" />
                <p className="font-medium text-ink-900">No products yet</p>
                <p className="text-sm text-ink-500 mt-1">
                  Add products to your store to generate printable QR sheets.
                </p>
              </div>
            </Card>
          ) : (
            <div className="grid lg:grid-cols-[300px_minmax(0,1fr)] gap-5">
              <Card className="overflow-hidden">
                <div className="px-3 py-2.5 border-b border-line-subtle bg-white flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">
                    {hasSelection
                      ? `${selectedIds.size} selected`
                      : "Pick products"}
                  </p>
                  <button
                    type="button"
                    onClick={toggleSelectAll}
                    className="inline-flex items-center gap-1 h-6 px-1.5 rounded text-[10px] font-semibold text-brand-600 hover:bg-brand-50"
                  >
                    {allSelected ? (
                      <>
                        <CheckSquare className="w-3 h-3" /> Clear all
                      </>
                    ) : (
                      <>
                        <Square className="w-3 h-3" /> Select all
                      </>
                    )}
                  </button>
                </div>
                <div className="max-h-[70vh] overflow-y-auto divide-y divide-line-subtle">
                  {products.map((p, i) => {
                    const active = i === activeIdx;
                    const checked = selectedIds.has(p.id);
                    const photoCount = productImages(p).length;
                    return (
                      <div
                        key={p.id || i}
                        className={`flex items-center gap-2 px-3 py-2.5 transition ${
                          active ? "bg-brand-50" : "hover:bg-surface-sunken"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleSelection(p.id)}
                          aria-label={
                            checked
                              ? `Deselect ${p.name}`
                              : `Select ${p.name}`
                          }
                          className="w-5 h-5 grid place-items-center flex-shrink-0 text-brand-600"
                        >
                          {checked ? (
                            <CheckSquare className="w-4 h-4" />
                          ) : (
                            <Square className="w-4 h-4 text-ink-400" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveIdx(i)}
                          className="flex items-center gap-2 flex-1 min-w-0 text-left"
                        >
                          <div className="w-9 h-9 rounded-lg overflow-hidden bg-surface-sunken flex-shrink-0 grid place-items-center">
                            {p.image ? (
                              <AppImage
                                src={p.image}
                                alt={p.name}
                                className="w-full h-full object-cover"
                                fallback={
                                  <ImageIcon className="w-4 h-4 text-ink-300" />
                                }
                              />
                            ) : (
                              <ImageIcon className="w-4 h-4 text-ink-300" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-ink-900 truncate">
                              {p.name}
                            </p>
                            <p className="text-[11px] text-ink-500 flex items-center gap-1.5">
                              {formatGHS(p.price)}
                              {photoCount > 1 && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] text-ink-400">
                                  <Images className="w-3 h-3" />
                                  {photoCount}
                                </span>
                              )}
                            </p>
                          </div>
                          {active && (
                            <Check className="w-3.5 h-3.5 text-brand-600 flex-shrink-0" />
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </Card>

              <Card>
                <div className="px-4 py-3 border-b border-line-subtle flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <QrCode className="w-4 h-4 text-brand-600" />
                    <p className="text-sm font-semibold text-ink-900">
                      Sheet preview
                    </p>
                    {activeGalleryCount > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 text-brand-700 border border-brand-200 px-2 h-6 text-[9px] font-semibold">
                        <Images className="w-3 h-3" />
                        {activeGalleryCount} extra photo
                        {activeGalleryCount === 1 ? "" : "s"}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={copyCheckoutLink}
                      className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-line-strong text-xs font-medium text-ink-700 hover:bg-surface-sunken"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy link
                    </button>
                    <button
                      type="button"
                      onClick={downloadSingleQR}
                      disabled={downloading}
                      className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-line-strong text-xs font-medium text-ink-700 hover:bg-surface-sunken disabled:opacity-60"
                    >
                      {downloading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      Download QR
                    </button>
                    <Button
                      size="sm"
                      onClick={printSelected}
                      disabled={printCount === 0 || printing}
                    >
                      <Printer className="w-3.5 h-3.5" />
                      {printing
                        ? "…"
                        : hasSelection
                        ? `Print ${selectedIds.size}`
                        : "Print"}
                    </Button>
                  </div>
                </div>

                <div className="px-4 py-2.5 border-b border-line-subtle bg-surface-base flex items-center justify-between gap-3">
                  <div className="flex items-start gap-2 min-w-0">
                    <Images className="w-4 h-4 text-ink-500 flex-shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ink-900">
                        Include extra photos
                      </p>
                      <p className="text-[11px] text-ink-500 leading-snug">
                        Adds up to {MAX_PRINT_GALLERY} small detail shot
                        {MAX_PRINT_GALLERY === 1 ? "" : "s"} under the main
                        image so buyers see more of the product at a glance.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={includeExtraPhotos}
                    onClick={() => setIncludeExtraPhotos((v) => !v)}
                    className={`w-10 h-6 rounded-full transition relative flex-shrink-0 ${
                      includeExtraPhotos ? "bg-brand-500" : "bg-line-strong"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition ${
                        includeExtraPhotos ? "left-4.5" : "left-0.5"
                      }`}
                    />
                  </button>
                </div>

                <div className="p-4 sm:p-6">
                  {activeProduct ? (
                    <div className="max-w-[420px] mx-auto">
                      <QRSheet
                        store={store}
                        product={activeProduct}
                        showExtraPhotos={includeExtraPhotos}
                      />
                    </div>
                  ) : (
                    <div className="p-10 text-center">
                      <AlertCircle className="w-8 h-8 text-ink-300 mx-auto mb-3" />
                      <p className="text-sm text-ink-500">
                        Select a product on the left to preview its QR sheet.
                      </p>
                    </div>
                  )}
                </div>
              </Card>
            </div>
          )}

          {products.length > 0 && (
            <div className="flex flex-col items-center gap-2">
              <div className="text-xs text-ink-500">
                {hasSelection
                  ? `${selectedIds.size} of ${products.length} selected`
                  : `All ${products.length} product${
                      products.length === 1 ? "" : "s"
                    } will print`}
                {includeExtraPhotos && " · extra photos included"} · 4 sheets per
                A4 page
              </div>
              <Button
                onClick={printSelected}
                disabled={printCount === 0 || printing}
              >
                <Printer className="w-4 h-4" />
                {printing
                  ? "Preparing your print job…"
                  : hasSelection
                  ? `Print ${selectedIds.size} selected sheet${
                      selectedIds.size === 1 ? "" : "s"
                    }`
                  : `Print all ${products.length} sheets`}
              </Button>
              <button
                type="button"
                onClick={downloadSingleQR}
                disabled={downloading}
                className="inline-flex items-center gap-1.5 text-[11px] text-ink-500 hover:text-brand-600 disabled:opacity-60"
                title="If the print dialog doesn't open, download the QR and print from there."
              >
                <ExternalLink className="w-3 h-3" />
                Print dialog not opening? Try Download QR
              </button>
            </div>
          )}
        </div>
      </div>

      {previewOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center p-3 sm:p-6 bg-ink-900/60 backdrop-blur-sm print:hidden"
          onMouseDown={() => setPreviewOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-3xl max-h-[92vh] overflow-y-auto bg-white rounded-2xl shadow-modal"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between p-4 border-b border-line-subtle bg-white/95 backdrop-blur">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-brand-700">
                  Print preview
                </p>
                <p className="text-sm font-semibold text-ink-900">
                  {printCount} QR sheet{printCount === 1 ? "" : "s"}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  onClick={() => {
                    setPreviewOpen(false);
                    setTimeout(() => printSelected(), 50);
                  }}
                  disabled={printing}
                >
                  <Printer className="w-4 h-4" /> Print
                </Button>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  className="w-8 h-8 rounded-lg grid place-items-center hover:bg-surface-sunken"
                  aria-label="Close preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {printableProducts.map((p) => (
                <QRSheet
                  key={p.id}
                  store={store}
                  product={p}
                  compact
                  showExtraPhotos={includeExtraPhotos}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
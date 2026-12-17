// src/lib/imageStore.js
//
// Cloudinary-backed image helpers.
//
// The old IndexedDB store is gone — every image now lives on Cloudinary
// and is referenced by its HTTPS URL. But we keep the same function
// names so every existing import still works:
//
//   compressImage(file, opts)  -> File             (shrinks before upload)
//   putImage(blobOrDataUrl)    -> https://... URL  (uploads to Cloudinary)
//   deleteImage(url)           -> void             (server cleans up on save)
//   resolveImage(ref)          -> string           (identity for HTTPS, "" for legacy)
//   dataUrlToBlob(dataUrl)     -> Blob             (legacy helper, still used)

import { api } from "./api";

/* ================================================================
   LEGACY HELPERS
   ================================================================ */

/** Convert a data URL back to a Blob. */
export function dataUrlToBlob(dataUrl) {
  const [meta, b64] = String(dataUrl).split(",");
  const mime = /data:([^;]+)/.exec(meta)?.[1] || "image/jpeg";
  const bin = atob(b64);
  const len = bin.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

/* ================================================================
   COMPRESS (still useful — smaller upload = faster, cheaper)
   ================================================================ */

/**
 * Shrink an image file before uploading. Keeps resolution up to
 * `maxDim` on the longest side and progressively drops JPEG quality
 * until the blob fits under `maxBytes`.
 *
 * If the browser can't decode the image (or the file is already small
 * enough), it returns the original File untouched.
 */
export async function compressImage(
  file,
  { maxBytes = 1200 * 1024, maxDim = 1600, quality = 0.85 } = {}
) {
  if (!(file instanceof Blob)) return file;

  // Already small enough — skip the canvas round-trip.
  if (file.size <= maxBytes) return file;

  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;

  let { width, height } = bitmap;
  const scale = Math.min(1, maxDim / Math.max(width, height));
  width = Math.round(width * scale);
  height = Math.round(height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(bitmap, 0, 0, width, height);

  let q = quality;
  let blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", q));
  while (blob && blob.size > maxBytes && q > 0.4) {
    q -= 0.1;
    blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", q));
  }
  if (!blob) return file;

  return new File([blob], (file.name || "image") + ".jpg", {
    type: "image/jpeg",
  });
}

/* ================================================================
   UPLOAD / DELETE
   ================================================================ */

/**
 * Upload an image to Cloudinary via the backend.
 *
 * Accepts a Blob, File, or data URL. Returns the full Cloudinary
 * HTTPS URL (secureUrl) that you can store on the document.
 *
 * `kind` tells the backend which Cloudinary folder to use:
 *   "avatar" | "cover" | "product" | "misc"
 */
export async function putImage(input, kind = "product") {
  let file;

  if (input instanceof Blob) {
    // A File is a Blob — accept as-is.
    file = input;
  } else if (typeof input === "string" && input.startsWith("data:")) {
    // Legacy callers still pass data URLs.
    const blob = dataUrlToBlob(input);
    file = new File([blob], "upload.jpg", { type: blob.type || "image/jpeg" });
  } else {
    throw new Error("putImage expects a Blob, File or data: URL");
  }

  const { secureUrl } = await api.uploadImage(file, kind);
  if (!secureUrl) throw new Error("Upload did not return a URL");
  return secureUrl;
}

/**
 * Deleting an image is now the server's job — it removes the
 * Cloudinary asset when a store is saved with a different URL,
 * or when a store is deleted. To keep the old API, this is a no-op.
 */
export async function deleteImage(_url) {
  // Intentionally empty. Cloudinary cleanup happens server-side.
}

/**
 * Resolve any stored reference to something <img> can render.
 *
 * - https:// URLs (Cloudinary) → returned as-is.
 * - data: URLs                 → returned as-is.
 * - idb: refs (legacy)         → "" (nothing to resolve; show fallback)
 * - empty / null               → ""
 */
export async function resolveImage(ref) {
  if (!ref || typeof ref !== "string") return "";
  if (/^(https?:|data:|blob:)/.test(ref)) return ref;
  // Legacy "idb:img/..." refs can't be recovered — the store's photo
  // will simply show its fallback until the seller re-uploads.
  return "";
}
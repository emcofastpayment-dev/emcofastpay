// src/components/ui/ImageUpload.jsx
//
// Same API as before, but now backed by Cloudinary.
//
// Props:
//   value     string | null   — current image URL
//   onChange  (url|null)=>void — called with the Cloudinary URL (or null)
//   label     string           — optional label
//   aspect    "square" | "banner" | "wide"
//   hint      string           — optional helper text
//   kind      "avatar" | "cover" | "product" | "misc"
//                              — which Cloudinary folder to upload into
//
// Behaviour:
//   1. User picks a file.
//   2. We shrink it client-side (compressImage) to keep uploads fast.
//   3. We POST it to /uploads/image; backend stores it on Cloudinary.
//   4. We pass the returned HTTPS URL to onChange.
//
// The preview shows instantly while the upload runs, so the UI feels
// responsive even on slow connections.

import { useEffect, useRef, useState } from "react";
import { Image as ImageIcon, X, Loader2, AlertCircle } from "lucide-react";
import Image from "./Image";
import { compressImage, putImage } from "../../lib/imageStore";

export default function ImageUpload({
  value,
  onChange,
  label = "Image",
  aspect = "square",
  hint,
  kind = "product",
  maxBytes = 1200 * 1024,
}) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [preview, setPreview] = useState(value || null);

  // Keep the preview in sync when the parent changes `value`
  // (e.g. loading an existing store into the editor).
  useEffect(() => {
    setPreview(value || null);
  }, [value]);

  async function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    setErr("");
    setBusy(true);

    // Show the picked file immediately so the user sees progress.
    const localPreview = URL.createObjectURL(file);
    setPreview(localPreview);

    try {
      const compressed = await compressImage(file, { maxBytes });
      const url = await putImage(compressed, kind);
      setPreview(url);
      onChange?.(url);
    } catch (uploadError) {
      setPreview(value || null); // roll back preview
      setErr(uploadError?.message || "Upload failed. Try again.");
    } finally {
      // Free the temporary object URL.
      try {
        URL.revokeObjectURL(localPreview);
      } catch {
        /* ignore */
      }
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function clear(e) {
    e.stopPropagation();
    setPreview(null);
    onChange?.(null);
    // Cloudinary cleanup happens server-side when the store is saved
    // with the image removed — no client action needed.
  }

  const aspectClass =
    aspect === "banner"
      ? "aspect-[3/1] w-full"
      : aspect === "wide"
      ? "aspect-video w-full"
      : "aspect-square w-24";

  return (
    <div className="space-y-1.5">
      {label ? (
        <label className="block text-[13px] font-medium text-ink-700">
          {label}
        </label>
      ) : null}

      <div
        onClick={() => !busy && inputRef.current?.click()}
        className={`relative ${aspectClass} rounded-lg border-2 border-dashed border-line-strong bg-surface-base hover:border-brand-400 transition cursor-pointer overflow-hidden grid place-items-center`}
      >
        {preview ? (
          <>
            <Image
              src={preview}
              alt={label || "upload"}
              className="absolute inset-0 w-full h-full object-cover"
            />
            <button
              type="button"
              onClick={clear}
              className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/60 text-white grid place-items-center hover:bg-black/80"
              aria-label="Remove image"
            >
              <X className="w-3.5 h-3.5" />
            </button>
            {busy && (
              <div className="absolute inset-0 bg-black/40 grid place-items-center text-white">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center gap-1 text-ink-500 text-[11px] text-center px-2">
            {busy ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <ImageIcon className="w-5 h-5" />
            )}
            <span>{busy ? "Uploading…" : "Click to upload"}</span>
          </div>
        )}
      </div>

      {err ? (
        <p className="text-[11px] text-red-600 inline-flex items-center gap-1">
          <AlertCircle className="w-3 h-3" /> {err}
        </p>
      ) : hint ? (
        <p className="text-[11px] text-ink-500">{hint}</p>
      ) : null}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFile}
      />
    </div>
  );
}
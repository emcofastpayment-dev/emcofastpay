// src/components/ui/Image.jsx
//
// Renders an image that might be:
//   • a Cloudinary / http(s) URL   → rendered directly
//   • a data: URL                  → rendered directly
//   • a legacy "idb:img/..." ref   → resolved via imageStore (returns "" for
//                                    old IndexedDB refs, so we show fallback)
//   • null / empty                 → fallback
//
// The `fallback` prop is rendered when there's nothing to show
// (either no `src`, or resolution failed).

import { useEffect, useState } from "react";
import { resolveImage } from "../../lib/imageStore";

function isDirectUrl(src) {
  return (
    typeof src === "string" &&
    (src.startsWith("http://") ||
      src.startsWith("https://") ||
      src.startsWith("data:") ||
      src.startsWith("blob:"))
  );
}

export default function Image({
  src,
  alt = "",
  className,
  fallback = null,
  ...rest
}) {
  // Initial state: if it's already a direct URL, no async needed.
  const [resolved, setResolved] = useState(() =>
    isDirectUrl(src) ? src : ""
  );

  useEffect(() => {
    let alive = true;

    if (!src) {
      setResolved("");
      return;
    }

    // Direct URL — no resolution needed.
    if (isDirectUrl(src)) {
      setResolved(src);
      return;
    }

    // Anything else (legacy idb: ref) — try resolveImage.
    setResolved("");
    resolveImage(src)
      .then((url) => {
        if (alive) setResolved(url || "");
      })
      .catch(() => {
        if (alive) setResolved("");
      });

    return () => {
      alive = false;
    };
  }, [src]);

  if (!resolved) return fallback;

  return <img src={resolved} alt={alt} className={className} {...rest} />;
}
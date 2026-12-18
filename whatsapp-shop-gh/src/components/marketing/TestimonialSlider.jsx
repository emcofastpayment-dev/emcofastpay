// src/components/marketing/TestimonialSlider.jsx
import { useEffect, useMemo, useRef, useState } from "react";
import { Quote, ChevronLeft, ChevronRight, Star } from "lucide-react";
import { TESTIMONIALS } from "../../lib/testimonials";
import { listPublicTestimonials } from "../../lib/store";

/*
  Live testimonials from /api/testimonials/public (approved rows only).
  Falls back to the static TESTIMONIALS array when there are none
  approved yet — so the homepage never shows an empty section before
  the first seller is approved.

  Two shapes to reconcile:
    API row:    { _id, authorName, authorRole, authorAvatar,
                  storeName, storeSlug, quote, createdAt }
    Static row: { quote, name, role, city }
  The normaliser below maps API rows into the static shape, and also
  passes through `avatar` and `storeSlug` so richer cards can use them.
*/

function normaliseFromApi(row) {
  const roleLabel =
    row.authorRole === "ambassador"
      ? "Emco Ambassador"
      : row.storeName
      ? row.storeName
      : "Emco Seller";
  return {
    id: row._id,
    quote: row.quote,
    name: row.authorName || "Emco user",
    role: roleLabel,
    city: row.authorRole === "ambassador" ? "Ghana" : row.storeName || "Ghana",
    avatar: row.authorAvatar || null,
    storeSlug: row.storeSlug || null,
    source: "live",
  };
}

function normaliseFromStatic(row, i) {
  return {
    id: `static-${i}`,
    quote: row.quote,
    name: row.name || "Emco seller",
    role: row.role || "Emco Seller",
    city: row.city || "Ghana",
    avatar: row.avatar || null,
    storeSlug: null,
    source: "static",
  };
}

export default function TestimonialSlider({ items: fallbackItems }) {
  const [live, setLive] = useState([]);
  const [loading, setLoading] = useState(true);
  const [index, setIndex] = useState(0);
  const timerRef = useRef(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const rows = await listPublicTestimonials(20);
        if (!alive) return;
        setLive(Array.isArray(rows) ? rows.map(normaliseFromApi) : []);
      } catch {
        if (alive) setLive([]);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const list = useMemo(() => {
    if (live.length > 0) return live;
    const fallback = Array.isArray(fallbackItems) ? fallbackItems : TESTIMONIALS;
    return (fallback || []).map(normaliseFromStatic);
  }, [live, fallbackItems]);

  const total = list.length;

  /* Auto-advance every 6s. Pauses while the pointer is over the card
     or the tab is hidden so it never steals focus mid-read. */
  useEffect(() => {
    if (total <= 1) return;
    const advance = () => setIndex((i) => (i + 1) % total);
    timerRef.current = setInterval(advance, 6000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [total]);

  function pause() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  function resume() {
    if (total <= 1) return;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(
      () => setIndex((i) => (i + 1) % total),
      6000
    );
  }

  function go(delta) {
    if (total === 0) return;
    setIndex((i) => (i + delta + total) % total);
  }

  if (total === 0 && !loading) return null;

  const active = list[index % total] || list[0];

  return (
    <div
      className="relative"
      onMouseEnter={pause}
      onMouseLeave={resume}
      onFocus={pause}
      onBlur={resume}
    >
      <div className="rounded-md border border-line-subtle bg-white p-5 sm:p-7">
        <Quote className="w-6 h-6 text-ink-300 mb-3" />

        <blockquote className="text-[14px] sm:text-[15px] text-ink-800 leading-relaxed min-h-[110px]">
          {active.quote}
        </blockquote>

        <div className="mt-5 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full bg-ink-900 text-white grid place-items-center text-[12px] font-semibold flex-shrink-0">
              {(active.name || "U").charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-[12.5px] font-medium text-ink-900 truncate">
                {active.name}
              </p>
              <p className="text-[11px] text-ink-500 truncate">
                {active.role}
                {active.city ? ` · ${active.city}` : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-0.5 flex-shrink-0">
            {[1, 2, 3, 4, 5].map((i) => (
              <Star
                key={i}
                className="w-3 h-3 text-amber-400 fill-amber-400"
              />
            ))}
          </div>
        </div>
      </div>

      {/* Controls */}
      {total > 1 && (
        <div className="mt-4 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => go(-1)}
              className="w-8 h-8 rounded-md border border-line-strong bg-white text-ink-700 hover:bg-surface-sunken grid place-items-center transition"
              aria-label="Previous testimonial"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              className="w-8 h-8 rounded-md border border-line-strong bg-white text-ink-700 hover:bg-surface-sunken grid place-items-center transition"
              aria-label="Next testimonial"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1">
            {list.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Go to testimonial ${i + 1}`}
                className={`w-1.5 h-1.5 rounded-full transition ${
                  i === index
                    ? "bg-ink-900 w-4"
                    : "bg-line-strong hover:bg-ink-300"
                }`}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
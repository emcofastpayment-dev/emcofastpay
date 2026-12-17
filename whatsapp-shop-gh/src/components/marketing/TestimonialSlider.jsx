import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Star, Quote } from "lucide-react";

export default function TestimonialSlider({ items }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % items.length);
    }, 7000);
    return () => clearInterval(id);
  }, [paused, items.length]);

  const current = items[index];

  return (
    <div
      className="relative w-full"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="bg-white rounded-2xl border border-line-subtle shadow-pop overflow-hidden">
        <div className="flex flex-col md:flex-row">
          {/* Portrait — fixed size on desktop, wide-on-top on mobile */}
          <div className="relative md:w-64 md:flex-shrink-0 bg-surface-sunken">
            <div className="aspect-[4/3] md:aspect-auto md:h-full md:min-h-[360px]">
              <img
                key={current.id}
                src={current.avatar}
                alt={current.name}
                className="w-full h-full object-cover object-center animate-fade-in"
              />
            </div>
            <div className="absolute top-3 left-3">
              <div className="inline-flex items-center gap-1.5 bg-white/95 backdrop-blur px-2.5 h-6 rounded-full text-[10px] font-medium text-ink-900 shadow-card">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-500" />
                Verified
              </div>
            </div>
          </div>

          {/* Quote */}
          <div className="flex-1 p-5 sm:p-8 md:p-10 flex flex-col justify-between min-h-[300px]">
            <div>
              <Quote className="w-6 h-6 text-brand-200 mb-3" />
              <div className="flex items-center gap-1 mb-4">
                {Array.from({ length: current.rating }).map((_, i) => (
                  <Star
                    key={i}
                    className="w-3.5 h-3.5 text-amber-400 fill-amber-400"
                  />
                ))}
              </div>
              <blockquote className="text-base sm:text-lg md:text-xl text-ink-900 leading-snug font-display mb-6">
                "{current.quote}"
              </blockquote>
            </div>

            <div>
              <div className="inline-flex items-center gap-2 bg-brand-50 text-brand-700 px-3 h-7 rounded-full text-[11px] font-medium mb-4">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-600" />
                {current.metric}
              </div>
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-ink-900 text-sm truncate">
                    {current.name}
                  </p>
                  <p className="text-xs text-ink-500 truncate">
                    {current.role}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    onClick={() =>
                      setIndex((i) => (i - 1 + items.length) % items.length)
                    }
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-line-strong bg-white hover:bg-surface-sunken grid place-items-center text-ink-700 transition"
                    aria-label="Previous"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setIndex((i) => (i + 1) % items.length)}
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-line-strong bg-white hover:bg-surface-sunken grid place-items-center text-ink-700 transition"
                    aria-label="Next"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center gap-1.5 mt-4">
        {items.map((_, i) => (
          <button
            key={i}
            onClick={() => setIndex(i)}
            className={`h-1.5 rounded-full transition-all ${
              i === index
                ? "w-6 bg-brand-500"
                : "w-1.5 bg-line-strong hover:bg-ink-400"
            }`}
            aria-label={`Testimonial ${i + 1}`}
          />
        ))}
      </div>
    </div>
  );
}
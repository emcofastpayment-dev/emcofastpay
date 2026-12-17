import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export default function ImageSlider({
  slides,
  interval = 5000,
  aspect = "aspect-[4/3]",
  showControls = true,
  rounded = "rounded-2xl",
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % slides.length);
    }, interval);
    return () => clearInterval(id);
  }, [paused, slides.length, interval]);

  const go = (dir) => {
    setIndex((i) => (i + dir + slides.length) % slides.length);
  };

  return (
    <div
      className="relative group w-full"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div
        className={`relative ${aspect} ${rounded} overflow-hidden border border-line-subtle shadow-card bg-surface-sunken`}
      >
        {slides.map((s, i) => (
          <div
            key={i}
            className={`absolute inset-0 transition-opacity duration-700 ${
              i === index ? "opacity-100" : "opacity-0 pointer-events-none"
            }`}
          >
            <img
              src={s.image}
              alt={s.title || ""}
              className="w-full h-full object-cover object-center"
              loading={i === 0 ? "eager" : "lazy"}
            />
            {s.overlay && (
              <div className="absolute inset-0 bg-gradient-to-t from-ink-900/80 via-ink-900/15 to-transparent" />
            )}
            {(s.title || s.subtitle) && (
              <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-6 md:p-8 text-white">
                {s.subtitle && (
                  <p className="text-[10px] sm:text-xs uppercase tracking-wider font-medium text-white/80 mb-0.5">
                    {s.subtitle}
                  </p>
                )}
                {s.title && (
                  <h3 className="font-display font-semibold text-base sm:text-lg md:text-xl leading-tight">
                    {s.title}
                  </h3>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {showControls && (
        <>
          <button
            onClick={() => go(-1)}
            className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/90 hover:bg-white text-ink-900 grid place-items-center opacity-0 group-hover:opacity-100 transition shadow-card"
            aria-label="Previous"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => go(1)}
            className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/90 hover:bg-white text-ink-900 grid place-items-center opacity-0 group-hover:opacity-100 transition shadow-card"
            aria-label="Next"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <div className="absolute bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
            {slides.map((_, i) => (
              <button
                key={i}
                onClick={() => setIndex(i)}
                className={`h-1 rounded-full transition-all ${
                  i === index
                    ? "w-5 bg-white"
                    : "w-1 bg-white/60 hover:bg-white/90"
                }`}
                aria-label={`Slide ${i + 1}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
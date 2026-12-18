import { useState } from "react";
import { ArrowRight, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import { BRAND } from "../../lib/brand";
import africaMapUrl from "../../assets/africa.svg?url";

/**
 * Percentage position of Ghana on the Africa SVG.
 * Tuned for the standard amCharts "africa-low" projection.
 * If your SVG frames Africa differently, adjust these two numbers.
 */
const GHANA_LEFT = 27.5;
const GHANA_TOP = 46;

export default function AfricaMapHero() {
  const [hovered, setHovered] = useState(false);

  return (
    <div className="relative w-full max-w-[560px] mx-auto select-none">
      {/* Map — sits directly on the page background, no card, no border */}
      <div className="relative">
        <img
          src={africaMapUrl}
          alt="Map of Africa showing Emco live in Ghana"
          className="w-full h-auto block pointer-events-none"
          style={{ maxHeight: "440px" }}
          draggable="false"
        />

        {/* Ghana marker — always rendered, positioned by percentage */}
        <div
          className="absolute z-10"
          style={{
            left: `${GHANA_LEFT}%`,
            top: `${GHANA_TOP}%`,
            transform: "translate(-50%, -50%)",
          }}
        >
          {/* Pulse ring */}
          <span className="absolute inset-0 rounded-full bg-brand-500/30 animate-ping" />

          {/* Logo button */}
          <button
            type="button"
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            onFocus={() => setHovered(true)}
            onBlur={() => setHovered(false)}
            aria-label="Emco is live in Ghana — get paid to your MoMo on the next working day"
            className="relative w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white border-2 border-brand-500 shadow-lg grid place-items-center cursor-pointer transition-transform hover:scale-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/30"
          >
            <img
              src="/logo1.png"
              alt={`${BRAND.name} logo`}
              className="w-6 h-6 sm:w-7 sm:h-7 object-contain"
              draggable="false"
            />
          </button>

          {/* Tooltip */}
          {hovered && (
            <div className="absolute left-1/2 bottom-full mb-3 -translate-x-1/2 w-56 sm:w-64 animate-fade-in">
              <div className="relative bg-ink-900 text-white rounded-xl px-4 py-3 shadow-pop">
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-brand-400 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-semibold leading-snug">
                      Get paid locally.
                    </p>
                    <p className="text-xs text-white/70 mt-1 leading-relaxed">
                      Emco is live in Ghana. Your buyers pay with MoMo. Paystack
                      settles to your MoMo on the next working day (T+1) —
                      never the same day.
                    </p>
                  </div>
                </div>
                <div className="absolute left-1/2 -bottom-1.5 -translate-x-1/2 w-3 h-3 bg-ink-900 rotate-45" />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom label — plain, matching the map's quiet tone */}
      <div className="mt-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-brand-500 animate-pulse" />
          <span className="text-xs text-ink-500">
            Live in Ghana · Payouts on the next working day (T+1)
          </span>
        </div>
        <Link
          to="/register"
          className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
        >
          Start selling <ArrowRight className="w-3 h-3" />
        </Link>
      </div>
    </div>
  );
}
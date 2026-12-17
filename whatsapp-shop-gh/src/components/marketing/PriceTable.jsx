import { Link } from "react-router-dom";
import { Check, ArrowRight, Crown, Sparkles } from "lucide-react";
import { PRICING_PLANS } from "../../lib/brand";

export default function PriceTable() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 max-w-6xl mx-auto">
      {PRICING_PLANS.map((p) => {
        const isFree = p.id === "free";
        const isHighlight = p.highlight;
        const isDark = isHighlight;

        return (
          <div
            key={p.id}
            className={`relative flex flex-col p-5 sm:p-6 rounded-2xl border transition ${
              isDark
                ? "border-ink-900 bg-ink-900 text-white shadow-pop"
                : "border-line-subtle bg-white hover:border-brand-200"
            } ${isHighlight ? "sm:scale-[1.02] sm:shadow-pop" : ""}`}
          >
            {p.badge && (
              <span
                className={`absolute -top-3 left-5 text-[10px] font-semibold tracking-wide px-2.5 h-5 rounded-full inline-flex items-center gap-1 ${
                  isDark
                    ? "bg-brand-500 text-white"
                    : "bg-amber-100 text-amber-800 border border-amber-200"
                }`}
              >
                {isDark ? (
                  <Crown className="w-3 h-3" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}
                {p.badge}
              </span>
            )}

            <div className="mb-4">
              <p
                className={`text-xs font-medium uppercase tracking-wide ${
                  isDark ? "text-white/60" : "text-ink-500"
                }`}
              >
                {p.name}
              </p>

              <div className="mt-2 flex items-baseline gap-2">
                <span
                  className={`font-display font-semibold text-3xl sm:text-4xl ${
                    isDark ? "text-white" : "text-ink-900"
                  }`}
                >
                  GHS {p.priceGHS}
                </span>
                <span
                  className={`text-xs sm:text-sm ${
                    isDark ? "text-white/60" : "text-ink-500"
                  }`}
                >
                  /{p.interval}
                </span>
              </div>

              {p.oldPriceGHS != null && (
                <div className="mt-1 flex items-center gap-2">
                  <span
                    className={`text-xs line-through ${
                      isDark ? "text-white/40" : "text-ink-400"
                    }`}
                  >
                    GHS {p.oldPriceGHS}
                  </span>
                  <span
                    className={`text-[10px] font-semibold px-1.5 h-4 rounded inline-flex items-center ${
                      isDark
                        ? "bg-brand-500/20 text-brand-200"
                        : "bg-brand-50 text-brand-700"
                    }`}
                  >
                    SAVE {Math.round((1 - p.priceGHS / p.oldPriceGHS) * 100)}%
                  </span>
                </div>
              )}

              <p
                className={`text-xs sm:text-sm mt-2 leading-relaxed ${
                  isDark ? "text-white/70" : "text-ink-500"
                }`}
              >
                {isFree
                  ? `${p.commission * 100}% commission per sale. No monthly fee.`
                  : `${p.commission * 100}% commission per sale. ${p.description}`}
              </p>
            </div>

            <ul
              className={`space-y-2 mb-5 text-xs sm:text-sm ${
                isDark ? "text-white/80" : "text-ink-700"
              }`}
            >
              {p.features.map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <Check
                    className={`w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0 mt-0.5 ${
                      isDark ? "text-brand-400" : "text-brand-600"
                    }`}
                  />
                  <span className="leading-snug">{f}</span>
                </li>
              ))}
            </ul>

            <Link
              to="/register"
              className={`mt-auto w-full h-10 rounded-lg font-medium text-sm inline-flex items-center justify-center gap-1.5 transition ${
                isDark
                  ? "bg-brand-500 hover:bg-brand-600 text-white"
                  : isFree
                  ? "bg-ink-900 hover:bg-ink-800 text-white"
                  : "border border-line-strong hover:bg-surface-sunken text-ink-900"
              }`}
            >
              {p.cta}
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        );
      })}
    </div>
  );
}
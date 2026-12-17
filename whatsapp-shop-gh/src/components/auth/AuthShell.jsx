import { Link } from "react-router-dom";
import { BRAND } from "../../lib/brand";

export default function AuthShell({
  image,
  eyebrow,
  title,
  subtitle,
  quote,
  author,
  children,
}) {
  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-surface-base">
      <div className="max-w-6xl mx-auto px-0 sm:px-4 py-0 sm:py-8">
        <div className="grid lg:grid-cols-2 rounded-none sm:rounded-2xl overflow-hidden sm:border sm:border-line-subtle sm:shadow-card bg-white">
          {/* FORM PANEL */}
          <div className="p-6 sm:p-8 lg:p-10">
            {/* Mobile brand mark (hidden on lg) */}
            <Link
              to="/"
              className="inline-flex items-center gap-2 mb-6 lg:hidden"
            >
              <img
                src="/logo1.png"
                alt={BRAND.name}
                className="h-8 w-auto object-contain"
              />
              <span className="font-display font-semibold text-ink-900 text-base">
                {BRAND.name}
              </span>
            </Link>

            {children}
          </div>

          {/* VISUAL PANEL (hidden on mobile) */}
          <div className="relative hidden lg:block bg-ink-900">
            {image ? (
              <img
                src={image}
                alt=""
                className="absolute inset-0 w-full h-full object-cover object-center"
                loading="eager"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-brand-500 via-brand-600 to-brand-700" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-ink-900/85 via-ink-900/40 to-ink-900/20" />

            <div className="relative h-full flex flex-col justify-between p-8 xl:p-10 text-white">
              <Link to="/" className="flex items-center gap-2">
                <img
                  src="/logo1.png"
                  alt={BRAND.name}
                  className="h-9 w-auto object-contain"
                />
                <span className="font-display font-semibold text-[17px]">
                  {BRAND.name}
                </span>
              </Link>

              <div>
                {eyebrow && (
                  <p className="text-[11px] uppercase tracking-wider font-medium text-white/70 mb-2">
                    {eyebrow}
                  </p>
                )}
                {title && (
                  <h2 className="text-2xl xl:text-3xl font-display font-semibold tracking-tight leading-[1.1] mb-3">
                    {title}
                  </h2>
                )}
                {subtitle && (
                  <p className="text-sm text-white/80 leading-relaxed max-w-sm">
                    {subtitle}
                  </p>
                )}
              </div>

              {quote && (
                <div className="bg-white/10 backdrop-blur border border-white/15 rounded-xl p-4 max-w-sm">
                  <p className="text-sm leading-relaxed text-white/95 mb-3">
                    "{quote}"
                  </p>
                  {author && (
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-white/25 grid place-items-center text-xs font-semibold">
                        {author.charAt(0)}
                      </div>
                      <p className="text-xs text-white/70">{author}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
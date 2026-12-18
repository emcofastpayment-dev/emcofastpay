// src/components/marketing/SellerSpotlight.jsx
import { Link } from "react-router-dom";
import { BadgeCheck, ArrowRight, Store } from "lucide-react";

/* Fallback tile when a store has no cover image — a neutral brand
   surface with a Store icon. No external image dependency, no
   human stock photos. */
function StoreFallback({ name }) {
  return (
    <div className="w-full h-full grid place-items-center bg-gradient-to-br from-brand-50 to-surface-sunken">
      <div className="flex flex-col items-center gap-1.5">
        <div className="w-12 h-12 rounded-full bg-white/80 grid place-items-center shadow-sm">
          <Store className="w-5 h-5 text-brand-600" />
        </div>
        <p className="text-[10px] font-medium uppercase tracking-wide text-ink-500">
          {name ? name.charAt(0).toUpperCase() : "Store"}
        </p>
      </div>
    </div>
  );
}

export default function SellerSpotlight({
  sellers = [],
  loading = false,
  error = "",
}) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => (
          <div
            key={i}
            className="rounded-md border border-line-subtle bg-white overflow-hidden animate-pulse"
          >
            <div className="aspect-[4/5] bg-surface-sunken" />
            <div className="p-3 space-y-2">
              <div className="h-3 w-2/3 bg-surface-sunken rounded" />
              <div className="h-2.5 w-1/2 bg-surface-sunken rounded" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <p className="text-[12px] xl:text-[13px] text-ink-500">
        Couldn't load sellers right now — please refresh in a moment.
      </p>
    );
  }

  if (!sellers.length) {
    return (
      <p className="text-[12px] xl:text-[13px] text-ink-500">
        No sellers yet — be the first to open a store on Emco.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {sellers.map((s) => (
        <Link
          key={s.slug}
          to={`/s/${s.slug}`}
          className="group rounded-md border border-line-subtle bg-white overflow-hidden hover:border-line-strong transition-colors"
          aria-label={`Visit ${s.store}`}
        >
          <div className="relative aspect-[4/5] overflow-hidden bg-surface-sunken">
            {s.image ? (
              <img
                src={s.image}
                alt={s.name || s.store}
                loading="lazy"
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
              />
            ) : (
              <StoreFallback name={s.store} />
            )}
            {s.verified && (
              <span className="absolute top-2 left-2 inline-flex items-center gap-1 h-5 px-1.5 rounded-sm bg-white/95 text-brand-700 text-[9.5px] font-medium">
                <BadgeCheck className="w-3 h-3" />
                Verified
              </span>
            )}
          </div>
          <div className="p-3">
            <p className="font-display font-semibold text-ink-900 text-[13px] xl:text-sm leading-tight">
              {s.store}
            </p>
            <p className="text-[10.5px] xl:text-[11px] text-ink-500 mt-0.5">
              {s.category} · {s.city}
            </p>
            <p className="text-[11px] xl:text-[11.5px] text-ink-600 mt-2 leading-snug line-clamp-2">
              {s.quote}
            </p>
            <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-brand-600">
              Visit store <ArrowRight className="w-3 h-3" />
            </span>
          </div>
        </Link>
      ))}
    </div>
  );
}
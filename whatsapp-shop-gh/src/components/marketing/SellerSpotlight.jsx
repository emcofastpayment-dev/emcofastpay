// src/components/marketing/SellerSpotlight.jsx
import { Link } from "react-router-dom";
import { BadgeCheck, ArrowRight } from "lucide-react";

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=600&h=800&fit=crop&crop=faces";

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
            <img
              src={s.image || FALLBACK_IMAGE}
              alt={s.name}
              loading="lazy"
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
            />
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
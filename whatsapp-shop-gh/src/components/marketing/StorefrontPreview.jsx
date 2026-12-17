import { Star, MapPin, BadgeCheck, ShoppingBag } from "lucide-react";

export default function StorefrontPreview() {
  return (
    <div className="relative">
      {/* Floating card — buyer notification */}
      <div className="absolute -left-4 top-20 z-10 bg-white rounded-xl border border-line-subtle shadow-pop px-4 py-3 hidden md:flex items-center gap-3 w-64">
        <div className="w-10 h-10 rounded-full bg-brand-50 grid place-items-center">
          <ShoppingBag className="w-5 h-5 text-brand-600" />
        </div>
        <div className="min-w-0">
          <p className="text-xs text-ink-500">New order</p>
          <p className="text-sm font-medium text-ink-900 truncate">
            Jollof Rice · GHS 45.00
          </p>
        </div>
      </div>

      {/* Floating card — rating */}
      <div className="absolute -right-4 bottom-16 z-10 bg-white rounded-xl border border-line-subtle shadow-pop px-4 py-3 hidden md:flex items-center gap-2 w-48">
        <div className="flex">
          {[1, 2, 3, 4, 5].map((i) => (
            <Star key={i} className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
          ))}
        </div>
        <span className="text-xs text-ink-500">4.9 · 128 reviews</span>
      </div>

      {/* The storefront card */}
      <div className="bg-white rounded-2xl border border-line-subtle shadow-modal overflow-hidden">
        <div className="relative h-28 bg-gradient-to-r from-brand-500 to-brand-700">
          <img
            src="https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800&h=300&fit=crop"
            alt="Store cover"
            className="w-full h-full object-cover opacity-90"
          />
        </div>
        <div className="px-5 -mt-8">
          <img
            src="https://images.unsplash.com/photo-1583394838336-acd977736f90?w=160&h=160&fit=crop&crop=faces"
            alt="Ama's Kitchen"
            className="w-16 h-16 rounded-full object-cover ring-4 ring-white border border-line-subtle"
          />
          <div className="mt-2 mb-4">
            <div className="flex items-center gap-1">
              <h3 className="font-display font-semibold text-ink-900">
                Ama's Kitchen
              </h3>
              <BadgeCheck className="w-4 h-4 text-brand-600" />
            </div>
            <p className="text-xs text-ink-500 inline-flex items-center gap-1 mt-0.5">
              <MapPin className="w-3 h-3" /> Accra, Greater Accra
            </p>
          </div>
        </div>
        <div className="px-5 pb-5 space-y-3">
          {[
            {
              name: "Jollof Rice & Chicken",
              price: "GHS 45.00",
              img: "https://images.unsplash.com/photo-1604329760661-e71dc83f8f26?w=200&h=200&fit=crop",
            },
            {
              name: "Fried Rice & Tilapia",
              price: "GHS 60.00",
              img: "https://images.unsplash.com/photo-1512058564366-18510be2db19?w=200&h=200&fit=crop",
            },
          ].map((p) => (
            <div
              key={p.name}
              className="flex items-center gap-3 p-2.5 rounded-lg border border-line-subtle"
            >
              <img
                src={p.img}
                alt={p.name}
                className="w-12 h-12 rounded-md object-cover"
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-ink-900 truncate">
                  {p.name}
                </p>
                <p className="text-xs text-ink-500">{p.price}</p>
              </div>
              <button className="h-7 px-3 rounded-md bg-brand-500 text-white text-[11px] font-medium">
                Buy
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
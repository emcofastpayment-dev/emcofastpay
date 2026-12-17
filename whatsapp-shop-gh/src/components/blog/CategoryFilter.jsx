import { Link } from "react-router-dom";
import { CATEGORIES } from "../../data/blog";

/**
 * Horizontal category pill row. `active` is a category slug or null
 * (meaning "All"). Renders links so filters are shareable and
 * SEO-crawlable — not JS-only toggles.
 */
export default function CategoryFilter({ active = null }) {
  const items = [
    { slug: null, name: "All" },
    ...Object.values(CATEGORIES).map((c) => ({
      slug: c.slug,
      name: c.name,
    })),
  ];

  return (
    <nav
      aria-label="Blog categories"
      className="flex flex-wrap items-center gap-1.5"
    >
      {items.map(({ slug, name }) => {
        const isActive = slug === active;
        const to = slug ? `/blog/category/${slug}` : "/blog";
        return (
          <Link
            key={slug || "all"}
            to={to}
            aria-current={isActive ? "page" : undefined}
            className={`inline-flex items-center h-7 px-2.5 rounded-md text-[11.5px] font-medium border transition ${
              isActive
                ? "border-ink-900 bg-ink-900 text-white"
                : "border-line-subtle bg-white text-ink-700 hover:border-line-strong"
            }`}
          >
            {name}
          </Link>
        );
      })}
    </nav>
  );
}
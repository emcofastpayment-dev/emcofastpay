import { Link } from "react-router-dom";
import { relatedPosts } from "../../lib/blog/related";
import { CATEGORIES, getAuthor } from "../../data/blog";
import { formatDate } from "../../lib/blog/readingTime";

export default function RelatedPosts({ post }) {
  const posts = relatedPosts(post, 3);
  if (posts.length === 0) return null;

  return (
    <section className="border-t border-line-subtle pt-8 mt-10">
      <p className="text-[10.5px] font-medium uppercase tracking-wider text-brand-600 mb-1">
        Keep reading
      </p>
      <h2 className="font-display font-semibold text-lg text-ink-900 mb-4">
        Related posts
      </h2>
      <div className="grid sm:grid-cols-3 gap-4">
        {posts.map((p) => {
          const category = CATEGORIES[p.category];
          const author = getAuthor(p.author);
          return (
            <Link
              key={p.slug}
              to={`/blog/${p.slug}`}
              className="group block"
            >
              <div className="aspect-[16/9] overflow-hidden rounded-md border border-line-subtle bg-surface-sunken mb-2">
                <img
                  src={p.cover}
                  alt=""
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                />
              </div>
              <p className="text-[10px] font-medium uppercase tracking-wider text-brand-600 mb-1">
                {category.name}
              </p>
              <h3 className="font-display font-semibold text-[13px] text-ink-900 leading-snug mb-1 group-hover:underline">
                {p.title}
              </h3>
              <p className="text-[11px] text-ink-400">
                {author.name} · {formatDate(p.date)}
              </p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
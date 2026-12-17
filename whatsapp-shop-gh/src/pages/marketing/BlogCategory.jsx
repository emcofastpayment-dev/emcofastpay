import { useEffect } from "react";
import { useParams, Navigate, Link } from "react-router-dom";
import {
  CATEGORIES,
  getCategory,
  getPostsByCategory,
} from "../../data/blog";
import { setPageMeta } from "../../lib/blog/seo";
import CategoryFilter from "../../components/blog/CategoryFilter";
import PostCard from "../../components/blog/PostCard";
import NewsletterBox from "../../components/blog/NewsletterBox";

export default function BlogCategory() {
  const { slug } = useParams();
  const category = getCategory(slug);
  const posts = getPostsByCategory(slug);

  useEffect(() => {
    if (!category) return;
    setPageMeta({
      title: `${category.name} · Blog`,
      description: category.description,
      url: `https://emco.shop/blog/category/${category.slug}`,
    });
  }, [category]);

  if (!category) return <Navigate to="/blog" replace />;

  return (
    <div className="bg-surface-base">
      <section className="border-b border-line-subtle bg-white">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-14">
          <Link
            to="/blog"
            className="text-[11.5px] text-ink-500 hover:text-ink-900 transition mb-4 inline-block"
          >
            ← All posts
          </Link>
          <p className="text-[10.5px] font-medium uppercase tracking-wider text-brand-600 mb-1.5">
            Category
          </p>
          <h1 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-2 leading-[1.06]">
            {category.name}
          </h1>
          <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed max-w-2xl">
            {category.description}
          </p>
          <div className="mt-5">
            <CategoryFilter active={category.slug} />
          </div>
        </div>
      </section>

      <section className="border-b border-line-subtle bg-white">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
          <div className="grid lg:grid-cols-[1fr_260px] gap-8 lg:gap-10">
            <div>
              <p className="text-[11px] text-ink-400 mb-4">
                {posts.length} post{posts.length === 1 ? "" : "s"}
              </p>
              {posts.length === 0 ? (
                <p className="text-[13px] text-ink-500">
                  No posts in this category yet.
                </p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-5">
                  {posts.map((p) => (
                    <PostCard key={p.slug} post={p} />
                  ))}
                </div>
              )}
            </div>
            <aside className="space-y-5">
              <NewsletterBox compact />
              <div className="rounded-md border border-line-subtle bg-white p-4">
                <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-400 mb-2.5">
                  Other categories
                </p>
                <ul className="space-y-1">
                  {Object.values(CATEGORIES)
                    .filter((c) => c.slug !== category.slug)
                    .map((c) => (
                      <li key={c.slug}>
                        <Link
                          to={`/blog/category/${c.slug}`}
                          className="text-[12px] text-ink-700 hover:text-ink-900 hover:underline"
                        >
                          {c.name}
                        </Link>
                      </li>
                    ))}
                </ul>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
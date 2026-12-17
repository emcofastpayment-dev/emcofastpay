import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  POSTS,
  CATEGORIES,
  getAllTags,
  getFeaturedPost,
  getAuthor,
} from "../../data/blog";
import { setPageMeta } from "../../lib/blog/seo";
import { formatDate, readingTime } from "../../lib/blog/readingTime";
import CategoryFilter from "../../components/blog/CategoryFilter";
import SearchBar from "../../components/blog/SearchBar";
import PostCard from "../../components/blog/PostCard";
import FeaturedPost from "../../components/blog/FeaturedPost";
import NewsletterBox from "../../components/blog/NewsletterBox";
import Pagination from "../../components/blog/Pagination";
import AuthorAvatar from "../../components/blog/AuthorAvatar";
import { Rss, ArrowUpRight } from "lucide-react";

const PAGE_SIZE = 6;

export default function Blog() {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const featured = getFeaturedPost();
  const allTags = getAllTags();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool = POSTS.filter((p) => p.slug !== featured?.slug);
    if (!q) return pool;
    return pool.filter((p) => {
      const author = getAuthor(p.author);
      return (
        p.title.toLowerCase().includes(q) ||
        p.excerpt.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q)) ||
        (author?.name || "").toLowerCase().includes(q) ||
        CATEGORIES[p.category].name.toLowerCase().includes(q)
      );
    });
  }, [query, featured]);

  useEffect(() => {
    setPage(1);
  }, [query]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => {
    setPageMeta({
      title: "Blog",
      description:
        "Real lessons about selling online in Ghana. Pricing, photos, payments, operations, and seller stories — written for people who actually run a shop.",
      url: "https://emco.shop/blog",
      image:
        "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1600&h=900&fit=crop",
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "Blog",
        name: "Emco Blog",
        url: "https://emco.shop/blog",
        description:
          "Real lessons about selling online in Ghana, from the team and sellers behind Emco.",
        blogPost: POSTS.map((p) => ({
          "@type": "BlogPosting",
          headline: p.title,
          url: `https://emco.shop/blog/${p.slug}`,
          datePublished: p.date,
          author: {
            "@type": "Person",
            name: getAuthor(p.author)?.name,
          },
        })),
      },
    });
  }, []);

  return (
    <div className="bg-surface-base">
      {/* ============================================================
          HERO — same shape as other marketing pages, but shorter
          because the blog index is a working surface, not a sales pitch.
          ============================================================ */}
      <section className="border-b border-line-subtle bg-white">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-14">
          <div className="max-w-2xl">
            <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
              The Emco Blog
            </p>
            <h1 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-2 leading-[1.06]">
              Real lessons about{" "}
              <span className="italic">selling online in Ghana.</span>
            </h1>
            <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed">
              Pricing, photos, payments, operations, and seller stories —
              written for people who actually run a shop, not people who write
              about running one.
            </p>
          </div>

          <div className="mt-5 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="sm:max-w-xs w-full">
              <SearchBar value={query} onChange={setQuery} />
            </div>
            <a
              href="/rss.xml"
              className="inline-flex items-center gap-1.5 text-[11.5px] text-ink-500 hover:text-ink-900 transition self-start sm:self-auto"
              target="_blank"
              rel="noreferrer"
            >
              <Rss className="w-3 h-3" /> RSS feed
            </a>
          </div>
        </div>
      </section>

      {/* ============================================================
          FEATURED POST — only when there's no query, so search
          doesn't get confused by a hero that ignores the filter.
          ============================================================ */}
      {!query && featured && (
        <section className="border-b border-line-subtle bg-surface-base">
          <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10">
            <FeaturedPost post={featured} />
          </div>
        </section>
      )}

      {/* ============================================================
          MAIN INDEX + SIDEBAR
          ============================================================ */}
      <section className="border-b border-line-subtle bg-white">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
          <div className="grid lg:grid-cols-[1fr_260px] gap-8 lg:gap-10">
            {/* Main column */}
            <div>
              <div className="flex items-center justify-between flex-wrap gap-3 mb-5">
                <CategoryFilter active={null} />
                <p className="text-[11px] text-ink-400">
                  {query
                    ? `${filtered.length} result${filtered.length === 1 ? "" : "s"} for "${query}"`
                    : `${POSTS.length} posts`}
                </p>
              </div>

              {visible.length === 0 ? (
                <div className="rounded-md border border-line-subtle bg-surface-base p-6 text-center">
                  <p className="text-[13px] font-medium text-ink-900 mb-1">
                    No posts match "{query}".
                  </p>
                  <p className="text-[12px] text-ink-500 mb-3">
                    Try a different word, or browse by category.
                  </p>
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className="text-[12px] font-medium text-brand-600 hover:underline"
                  >
                    Clear search
                  </button>
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-5">
                  {visible.map((p) => (
                    <PostCard key={p.slug} post={p} />
                  ))}
                </div>
              )}

              <Pagination
                page={page}
                pageCount={pageCount}
                onChange={setPage}
              />
            </div>

            {/* Sidebar */}
            <aside className="space-y-5">
              <NewsletterBox compact />

              <div className="rounded-md border border-line-subtle bg-white p-4">
                <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-400 mb-2.5">
                  Categories
                </p>
                <ul className="space-y-1">
                  {Object.values(CATEGORIES).map((c) => {
                    const count = POSTS.filter(
                      (p) => p.category === c.slug
                    ).length;
                    return (
                      <li key={c.slug}>
                        <Link
                          to={`/blog/category/${c.slug}`}
                          className="flex items-center justify-between text-[12px] text-ink-700 hover:text-ink-900 hover:underline"
                        >
                          <span>{c.name}</span>
                          <span className="text-[10.5px] text-ink-400">
                            {count}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="rounded-md border border-line-subtle bg-white p-4">
                <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-400 mb-2.5">
                  Popular tags
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {allTags.map((t) => (
                    <Link
                      key={t}
                      to={`/blog/tag/${t}`}
                      className="inline-flex items-center h-6 px-2 rounded-sm border border-line-subtle text-[10.5px] text-ink-600 hover:border-line-strong hover:text-ink-900"
                    >
                      #{t}
                    </Link>
                  ))}
                </div>
              </div>

              <div className="rounded-md border border-line-subtle bg-surface-base p-4">
                <p className="text-[10.5px] font-medium uppercase tracking-wider text-brand-600 mb-1.5">
                  From the seller playbook
                </p>
                <p className="text-[11.5px] text-ink-600 leading-relaxed mb-2">
                  Everything you need to open a storefront and start taking
                  orders, in one place.
                </p>
                <Link
                  to="/pricing"
                  className="inline-flex items-center gap-1 text-[11.5px] font-medium text-ink-900 hover:underline"
                >
                  See plans <ArrowUpRight className="w-3 h-3" />
                </Link>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
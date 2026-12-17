import { useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { getPostsByTag, getAllTags } from "../../data/blog";
import { setPageMeta } from "../../lib/blog/seo";
import PostCard from "../../components/blog/PostCard";
import NewsletterBox from "../../components/blog/NewsletterBox";

export default function BlogTag() {
  const { slug } = useParams();
  const posts = getPostsByTag(slug);
  const allTags = getAllTags();

  useEffect(() => {
    setPageMeta({
      title: `#${slug} · Blog`,
      description: `Posts tagged #${slug} on the Emco Blog.`,
      url: `https://emco.shop/blog/tag/${slug}`,
    });
  }, [slug]);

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
            Tag
          </p>
          <h1 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-2 leading-[1.06]">
            #{slug}
          </h1>
          <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed">
            {posts.length} post{posts.length === 1 ? "" : "s"} tagged with this.
          </p>
        </div>
      </section>

      <section className="border-b border-line-subtle bg-white">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
          <div className="grid lg:grid-cols-[1fr_260px] gap-8 lg:gap-10">
            <div>
              {posts.length === 0 ? (
                <p className="text-[13px] text-ink-500">
                  Nothing here yet.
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
                  All tags
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {allTags.map((t) => (
                    <Link
                      key={t}
                      to={`/blog/tag/${t}`}
                      className={`inline-flex items-center h-6 px-2 rounded-sm border text-[10.5px] ${
                        t === slug
                          ? "border-ink-900 bg-ink-900 text-white"
                          : "border-line-subtle text-ink-600 hover:border-line-strong hover:text-ink-900"
                      }`}
                    >
                      #{t}
                    </Link>
                  ))}
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
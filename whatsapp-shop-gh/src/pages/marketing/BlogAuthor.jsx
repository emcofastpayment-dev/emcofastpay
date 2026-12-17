import { useEffect } from "react";
import { useParams, Navigate, Link } from "react-router-dom";
import { getAuthor, getPostsByAuthor } from "../../data/blog";
import { setPageMeta } from "../../lib/blog/seo";
import PostCard from "../../components/blog/PostCard";
import AuthorAvatar from "../../components/blog/AuthorAvatar";
import NewsletterBox from "../../components/blog/NewsletterBox";

export default function BlogAuthor() {
  const { slug } = useParams();
  const author = getAuthor(slug);
  const posts = getPostsByAuthor(slug);

  useEffect(() => {
    if (!author) return;
    setPageMeta({
      title: `${author.name} · Blog`,
      description: author.bio,
      url: `https://emco.shop/blog/author/${author.slug}`,
    });
  }, [author]);

  if (!author) return <Navigate to="/blog" replace />;

  return (
    <div className="bg-surface-base">
      <section className="border-b border-line-subtle bg-white">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-14">
          <Link
            to="/blog"
            className="text-[11.5px] text-ink-500 hover:text-ink-900 transition mb-5 inline-block"
          >
            ← All posts
          </Link>
          <div className="flex items-start gap-4">
            <AuthorAvatar name={author.name} size="lg" />
            <div>
              <p className="text-[10.5px] font-medium uppercase tracking-wider text-brand-600 mb-1.5">
                Author
              </p>
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-display font-semibold tracking-tight text-ink-900 mb-1 leading-[1.06]">
                {author.name}
              </h1>
              <p className="text-[12px] text-ink-500 mb-2">
                {author.role} · {author.location}
              </p>
              <p className="text-[13px] text-ink-600 leading-relaxed max-w-2xl">
                {author.bio}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-line-subtle bg-white">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
          <div className="grid lg:grid-cols-[1fr_260px] gap-8 lg:gap-10">
            <div>
              <p className="text-[11px] text-ink-400 mb-4">
                {posts.length} post{posts.length === 1 ? "" : "s"} by {author.name}
              </p>
              <div className="grid sm:grid-cols-2 gap-5">
                {posts.map((p) => (
                  <PostCard key={p.slug} post={p} />
                ))}
              </div>
            </div>
            <aside className="space-y-5">
              <NewsletterBox compact />
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
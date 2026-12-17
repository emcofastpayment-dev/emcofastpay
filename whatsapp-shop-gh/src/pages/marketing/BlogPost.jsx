import { useEffect } from "react";
import { Link, useParams, Navigate } from "react-router-dom";
import {
  POSTS,
  CATEGORIES,
  getAuthor,
  getPostBySlug,
} from "../../data/blog";
import { setPageMeta } from "../../lib/blog/seo";
import { formatDate, readingTime, slugify } from "../../lib/blog/readingTime";
import CategoryFilter from "../../components/blog/CategoryFilter";
import AuthorBio from "../../components/blog/AuthorBio";
import ShareRow from "../../components/blog/ShareRow";
import TableOfContents from "../../components/blog/TableOfContents";
import RelatedPosts from "../../components/blog/RelatedPosts";
import NewsletterBox from "../../components/blog/NewsletterBox";
import AuthorAvatar from "../../components/blog/AuthorAvatar";
import ReadTimeBadge from "../../components/blog/ReadTimeBadge";
import { ArrowLeft, Calendar, Tag } from "lucide-react";

export default function BlogPost() {
  const { slug } = useParams();
  const post = getPostBySlug(slug);

  useEffect(() => {
    if (!post) return;
    const author = getAuthor(post.author);
    const minutes = post.readTimeFallback || readingTime(post.body);
    setPageMeta({
      title: post.title,
      description: post.excerpt,
      url: `https://emco.shop/blog/${post.slug}`,
      image: post.cover,
      type: "article",
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: post.title,
        description: post.excerpt,
        image: post.cover,
        datePublished: post.date,
        dateModified: post.date,
        author: {
          "@type": "Person",
          name: author?.name,
          url: `https://emco.shop/blog/author/${author?.slug}`,
        },
        publisher: {
          "@type": "Organization",
          name: "Emco",
        },
        mainEntityOfPage: `https://emco.shop/blog/${post.slug}`,
        timeRequired: `PT${minutes}M`,
        keywords: post.tags.join(", "),
      },
    });
  }, [post]);

  if (!post) return <Navigate to="/blog" replace />;

  const category = CATEGORIES[post.category];
  const author = getAuthor(post.author);
  const minutes = post.readTimeFallback || readingTime(post.body);
  const shareUrl =
    typeof window !== "undefined"
      ? window.location.href
      : `https://emco.shop/blog/${post.slug}`;

  return (
    <div className="bg-surface-base">
      {/* ============================================================
          ARTICLE HERO — light, article-focused. No dark card: this is
          the reading surface, not the marketing surface.
          ============================================================ */}
      <section className="border-b border-line-subtle bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
          <Link
            to="/blog"
            className="inline-flex items-center gap-1.5 text-[11.5px] text-ink-500 hover:text-ink-900 transition mb-5"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> All posts
          </Link>

          <div className="mb-3">
            <Link
              to={`/blog/category/${category.slug}`}
              className="text-[10.5px] font-medium uppercase tracking-wider text-brand-600 hover:underline"
            >
              {category.name}
            </Link>
          </div>

          <h1 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-3 leading-[1.06]">
            {post.title}
          </h1>

          <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed mb-5 max-w-2xl">
            {post.excerpt}
          </p>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pb-5 border-b border-line-subtle">
            <div className="flex items-center gap-2">
              <AuthorAvatar name={author?.name} />
              <div>
                <p className="text-[12px] font-medium text-ink-900 leading-tight">
                  {author?.name}
                </p>
                <p className="text-[10.5px] text-ink-500 leading-tight">
                  {author?.role}
                </p>
              </div>
            </div>
            <span className="w-1 h-1 rounded-full bg-line-strong" />
            <span className="inline-flex items-center gap-1 text-[11px] text-ink-400">
              <Calendar className="w-3 h-3" /> {formatDate(post.date)}
            </span>
            <span className="w-1 h-1 rounded-full bg-line-strong" />
            <ReadTimeBadge minutes={minutes} />
          </div>
        </div>
      </section>

      {/* Cover */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 -mt-0 pt-6">
        <div className="aspect-[16/8] overflow-hidden rounded-md border border-line-subtle bg-surface-sunken">
          <img
            src={post.cover}
            alt=""
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {/* ============================================================
          ARTICLE BODY + TOC
          ============================================================ */}
      <section className="border-b border-line-subtle bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
          <div className="grid lg:grid-cols-[200px_1fr] gap-8 lg:gap-10">
            {/* TOC (desktop) */}
            <aside className="hidden lg:block">
              <div className="sticky top-20">
                <TableOfContents body={post.body} />
              </div>
            </aside>

            {/* Article */}
            <article className="max-w-2xl">
              <div className="prose-article">
                {post.body.map((block, i) => {
                  if (block.type === "p") {
                    return (
                      <p
                        key={i}
                        className="text-[14px] xl:text-[15px] text-ink-700 leading-[1.7] mb-4"
                      >
                        {block.text}
                      </p>
                    );
                  }
                  if (block.type === "h2") {
                    const id = block.id || slugify(block.text);
                    return (
                      <h2
                        key={i}
                        id={id}
                        className="font-display font-semibold text-[18px] sm:text-[20px] text-ink-900 mt-7 mb-3 leading-tight scroll-mt-24"
                      >
                        {block.text}
                      </h2>
                    );
                  }
                  if (block.type === "h3") {
                    const id = block.id || slugify(block.text);
                    return (
                      <h3
                        key={i}
                        id={id}
                        className="font-display font-semibold text-[15px] text-ink-900 mt-5 mb-2 leading-tight scroll-mt-24"
                      >
                        {block.text}
                      </h3>
                    );
                  }
                  if (block.type === "quote") {
                    return (
                      <blockquote
                        key={i}
                        className="border-l-2 border-ink-900 pl-4 my-5"
                      >
                        <p className="text-[14px] italic text-ink-700 leading-relaxed">
                          “{block.text}”
                        </p>
                        {block.attribution && (
                          <p className="text-[11.5px] text-ink-500 mt-1.5">
                            — {block.attribution}
                          </p>
                        )}
                      </blockquote>
                    );
                  }
                  if (block.type === "ul" || block.type === "ol") {
                    const Tag = block.type === "ul" ? "ul" : "ol";
                    return (
                      <Tag
                        key={i}
                        className={`mb-4 ml-5 space-y-1.5 text-[13.5px] xl:text-[14px] text-ink-700 leading-relaxed ${
                          block.type === "ul" ? "list-disc" : "list-decimal"
                        }`}
                      >
                        {block.items.map((it, j) => (
                          <li key={j} className="pl-1">
                            {it}
                          </li>
                        ))}
                      </Tag>
                    );
                  }
                  if (block.type === "code") {
                    return (
                      <pre
                        key={i}
                        className="bg-ink-900 text-white rounded-md p-3.5 text-[11.5px] leading-relaxed overflow-x-auto mb-4 font-mono"
                      >
                        <code>{block.code}</code>
                      </pre>
                    );
                  }
                  if (block.type === "callout") {
                    const color =
                      block.variant === "warn"
                        ? "border-amber-400 bg-amber-50"
                        : block.variant === "tip"
                        ? "border-brand-500 bg-brand-50"
                        : "border-line-strong bg-surface-base";
                    return (
                      <div
                        key={i}
                        className={`border-l-2 ${color} pl-3.5 py-3 pr-3 rounded-sm mb-4`}
                      >
                        {block.title && (
                          <p className="text-[11.5px] font-semibold text-ink-900 mb-1">
                            {block.title}
                          </p>
                        )}
                        <p className="text-[12.5px] text-ink-600 leading-relaxed">
                          {block.text}
                        </p>
                      </div>
                    );
                  }
                  if (block.type === "image") {
                    return (
                      <figure key={i} className="my-5">
                        <div className="overflow-hidden rounded-md border border-line-subtle">
                          <img
                            src={block.src}
                            alt={block.alt}
                            loading="lazy"
                            className="w-full h-auto"
                          />
                        </div>
                        {block.caption && (
                          <figcaption className="text-[11px] text-ink-400 mt-2 leading-relaxed">
                            {block.caption}
                          </figcaption>
                        )}
                      </figure>
                    );
                  }
                  return null;
                })}
              </div>

              {/* Tags */}
              <div className="flex items-center flex-wrap gap-1.5 mt-8 pt-6 border-t border-line-subtle">
                <Tag className="w-3 h-3 text-ink-400" />
                {post.tags.map((t) => (
                  <Link
                    key={t}
                    to={`/blog/tag/${t}`}
                    className="inline-flex items-center h-6 px-2 rounded-sm border border-line-subtle text-[10.5px] text-ink-600 hover:border-line-strong hover:text-ink-900"
                  >
                    #{t}
                  </Link>
                ))}
              </div>

              {/* Share */}
              <div className="mt-5">
                <ShareRow url={shareUrl} title={post.title} />
              </div>

              {/* Author bio */}
              <div className="mt-8">
                <AuthorBio authorSlug={post.author} />
              </div>

              {/* Newsletter */}
              <div className="mt-6">
                <NewsletterBox />
              </div>

              {/* Related */}
              <RelatedPosts post={post} />

              {/* Category filter at bottom — encourages browsing */}
              <div className="mt-8 pt-6 border-t border-line-subtle">
                <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-400 mb-2">
                  Browse by category
                </p>
                <CategoryFilter active={post.category} />
              </div>
            </article>
          </div>
        </div>
      </section>
    </div>
  );
}
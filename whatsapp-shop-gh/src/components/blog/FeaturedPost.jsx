import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { CATEGORIES, getAuthor } from "../../data/blog";
import { formatDate, readingTime } from "../../lib/blog/readingTime";
import AuthorAvatar from "./AuthorAvatar";
import ReadTimeBadge from "./ReadTimeBadge";

export default function FeaturedPost({ post }) {
  const category = CATEGORIES[post.category];
  const author = getAuthor(post.author);
  const minutes = post.readTimeFallback || readingTime(post.body);

  return (
    <article className="grid md:grid-cols-2 gap-6 md:gap-8 items-center">
      <Link
        to={`/blog/${post.slug}`}
        className="block overflow-hidden rounded-md border border-line-subtle bg-surface-sunken aspect-[16/10] md:aspect-[4/3]"
      >
        <img
          src={post.cover}
          alt=""
          className="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.02]"
        />
      </Link>

      <div>
        <div className="flex items-center gap-2 mb-2">
          <span className="inline-flex items-center h-5 px-2 rounded-sm bg-brand-50 text-brand-700 text-[10px] font-semibold uppercase tracking-wider">
            Featured
          </span>
          <Link
            to={`/blog/category/${category.slug}`}
            className="text-[10.5px] font-medium uppercase tracking-wider text-brand-600 hover:underline"
          >
            {category.name}
          </Link>
        </div>

        <h2 className="font-display font-semibold text-xl sm:text-2xl md:text-3xl text-ink-900 leading-tight mb-2">
          <Link to={`/blog/${post.slug}`} className="hover:underline">
            {post.title}
          </Link>
        </h2>

        <p className="text-[13px] text-ink-500 leading-relaxed mb-4">
          {post.excerpt}
        </p>

        <div className="flex items-center gap-2.5 mb-4">
          <AuthorAvatar name={author?.name} size="sm" />
          <span className="text-[12px] text-ink-700 font-medium">
            {author?.name}
          </span>
          <span className="w-1 h-1 rounded-full bg-line-strong" />
          <span className="text-[11px] text-ink-400">{formatDate(post.date)}</span>
          <span className="w-1 h-1 rounded-full bg-line-strong" />
          <ReadTimeBadge minutes={minutes} />
        </div>

        <Link
          to={`/blog/${post.slug}`}
          className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-ink-900 hover:underline"
        >
          Read article <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </article>
  );
}
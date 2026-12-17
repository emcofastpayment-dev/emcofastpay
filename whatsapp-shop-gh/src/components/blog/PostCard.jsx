import { Link } from "react-router-dom";
import { CATEGORIES, getAuthor } from "../../data/blog";
import { formatDate, readingTime } from "../../lib/blog/readingTime";
import AuthorAvatar from "./AuthorAvatar";
import ReadTimeBadge from "./ReadTimeBadge";

export default function PostCard({ post, compact = false }) {
  const category = CATEGORIES[post.category];
  const author = getAuthor(post.author);
  const minutes = post.readTimeFallback || readingTime(post.body);

  return (
    <article className="group">
      <Link to={`/blog/${post.slug}`} className="block">
        {!compact && (
          <div className="aspect-[16/9] overflow-hidden rounded-md border border-line-subtle bg-surface-sunken mb-3">
            <img
              src={post.cover}
              alt=""
              loading="lazy"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
          </div>
        )}
      </Link>

      <div className="flex items-center gap-2 mb-1.5">
        <Link
          to={`/blog/category/${category.slug}`}
          className="text-[10.5px] font-medium uppercase tracking-wider text-brand-600 hover:underline"
        >
          {category.name}
        </Link>
        <span className="w-1 h-1 rounded-full bg-line-strong" />
        <ReadTimeBadge minutes={minutes} />
      </div>

      <h3 className="font-display font-semibold text-[15px] sm:text-base text-ink-900 leading-snug mb-1">
        <Link to={`/blog/${post.slug}`} className="hover:underline">
          {post.title}
        </Link>
      </h3>

      <p className="text-[12.5px] text-ink-500 leading-relaxed mb-3 line-clamp-3">
        {post.excerpt}
      </p>

      <div className="flex items-center gap-2">
        <AuthorAvatar name={author?.name} size="sm" />
        <span className="text-[11.5px] text-ink-700 font-medium">
          {author?.name}
        </span>
        <span className="text-[11px] text-ink-400">· {formatDate(post.date)}</span>
      </div>
    </article>
  );
}
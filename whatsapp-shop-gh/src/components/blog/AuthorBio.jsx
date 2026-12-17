import { getAuthor } from "../../data/blog";
import AuthorAvatar from "./AuthorAvatar";

export default function AuthorBio({ authorSlug }) {
  const author = getAuthor(authorSlug);
  if (!author) return null;
  return (
    <div className="rounded-md border border-line-subtle bg-surface-base p-4 flex items-start gap-3">
      <AuthorAvatar name={author.name} size="lg" />
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-ink-900">{author.name}</p>
        <p className="text-[11px] text-ink-500 mt-0.5">
          {author.role} · {author.location}
        </p>
        <p className="text-[12px] text-ink-600 mt-2 leading-relaxed">
          {author.bio}
        </p>
      </div>
    </div>
  );
}
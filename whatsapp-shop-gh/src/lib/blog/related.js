// src/lib/blog/related.js
import { POSTS } from "../../data/blog";

/**
 * Pick up to `count` related posts. Prefer same category, then shared
 * tags, then recency as the tiebreaker. Never returns the current post.
 */
export function relatedPosts(post, count = 3) {
  if (!post) return [];
  const others = POSTS.filter((p) => p.slug !== post.slug);
  const scored = others.map((p) => {
    let score = 0;
    if (p.category === post.category) score += 10;
    const shared = p.tags.filter((t) => post.tags.includes(t)).length;
    score += shared * 3;
    return { post: p, score };
  });
  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return new Date(b.post.date) - new Date(a.post.date);
  });
  return scored.slice(0, count).map((s) => s.post);
}
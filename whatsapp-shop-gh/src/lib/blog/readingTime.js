// src/lib/blog/readingTime.js

/**
 * Compute a reading time in minutes from a post's `body` blocks.
 * Uses 200 words per minute (a standard, slightly conservative rate
 * for a technical/business audience).
 */
export function readingTime(body = []) {
  const words = body.reduce((sum, block) => {
    if (block.type === "p" || block.type === "h2" || block.type === "h3" || block.type === "quote") {
      return sum + (block.text || "").split(/\s+/).length;
    }
    if (block.type === "ul" || block.type === "ol") {
      return sum + (block.items || []).reduce((s, i) => s + i.split(/\s+/).length, 0);
    }
    return sum;
  }, 0);
  return Math.max(1, Math.round(words / 200));
}

export function formatDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}
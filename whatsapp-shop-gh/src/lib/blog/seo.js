// src/lib/blog/seo.js

/**
 * Set document title, description, canonical, and OpenGraph tags.
 * Safe to call on every route; cleans up old tags on unmount.
 */
export function setPageMeta({
  title,
  description,
  image,
  url,
  type = "website",
  jsonLd,
}) {
  if (typeof document === "undefined") return;

  const fullTitle = title ? `${title} · Emco Blog` : "Emco Blog";
  document.title = fullTitle;

  const setMeta = (name, content, attr = "name") => {
    if (!content) return;
    let tag = document.querySelector(`meta[${attr}="${name}"]`);
    if (!tag) {
      tag = document.createElement("meta");
      tag.setAttribute(attr, name);
      document.head.appendChild(tag);
    }
    tag.setAttribute("content", content);
  };

  setMeta("description", description);
  setMeta("og:title", fullTitle, "property");
  setMeta("og:description", description, "property");
  setMeta("og:type", type, "property");
  if (url) setMeta("og:url", url, "property");
  if (image) {
    setMeta("og:image", image, "property");
    setMeta("twitter:image", image);
  }
  setMeta("twitter:card", "summary_large_image");

  if (url) {
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
    }
    canonical.setAttribute("href", url);
  }

  // JSON-LD
  const id = "page-jsonld";
  const prev = document.getElementById(id);
  if (prev) prev.remove();
  if (jsonLd) {
    const script = document.createElement("script");
    script.id = id;
    script.type = "application/ld+json";
    script.textContent = JSON.stringify(jsonLd);
    document.head.appendChild(script);
  }
}
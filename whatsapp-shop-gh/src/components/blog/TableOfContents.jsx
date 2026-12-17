import { useEffect, useState } from "react";
import { slugify } from "../../lib/blog/readingTime";

/**
 * Sticky TOC. Reads h2/h3 blocks from the post body. Tracks the
 * currently visible heading via IntersectionObserver.
 */
export default function TableOfContents({ body }) {
  const headings = body
    .filter((b) => b.type === "h2" || b.type === "h3")
    .map((b) => ({
      id: b.id || slugify(b.text),
      text: b.text,
      level: b.type === "h2" ? 2 : 3,
    }));

  const [activeId, setActiveId] = useState(headings[0]?.id || "");

  useEffect(() => {
    if (headings.length === 0) return;
    const els = headings
      .map((h) => document.getElementById(h.id))
      .filter(Boolean);
    if (els.length === 0) return;

    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) setActiveId(visible[0].target.id);
      },
      { rootMargin: "-80px 0px -70% 0px", threshold: [0, 1] }
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [headings.length]);

  if (headings.length === 0) return null;

  return (
    <nav aria-label="Table of contents" className="text-[12px]">
      <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-400 mb-2">
        On this page
      </p>
      <ul className="space-y-1.5 border-l border-line-subtle">
        {headings.map((h) => {
          const active = activeId === h.id;
          return (
            <li key={h.id}>
              <a
                href={`#${h.id}`}
                aria-current={active ? "location" : undefined}
                className={`block border-l-2 -ml-px pl-3 py-0.5 leading-snug transition ${
                  active
                    ? "border-ink-900 text-ink-900 font-medium"
                    : "border-transparent text-ink-500 hover:text-ink-900"
                } ${h.level === 3 ? "pl-6 text-[11.5px]" : ""}`}
              >
                {h.text}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
// scripts/build-rss.mjs  (run after adding posts)
import fs from "node:fs";
import { POSTS } from "../src/data/blog.js";

const items = POSTS.map(
  (p) => `
    <item>
      <title>${escapeXml(p.title)}</title>
      <link>https://emco.shop/blog/${p.slug}</link>
      <guid>https://emco.shop/blog/${p.slug}</guid>
      <description>${escapeXml(p.excerpt)}</description>
      <pubDate>${new Date(p.date).toUTCString()}</pubDate>
    </item>`
).join("");

fs.writeFileSync(
  "public/rss.xml",
  `<?xml version="1.0" encoding="UTF-8"?>
  <rss version="2.0">
    <channel>
      <title>Emco Blog</title>
      <link>https://emco.shop/blog</link>
      <description>Real lessons about selling online in Ghana.</description>
      ${items}
    </channel>
  </rss>`
);

function escapeXml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
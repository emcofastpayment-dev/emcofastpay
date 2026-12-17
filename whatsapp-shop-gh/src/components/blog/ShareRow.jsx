import { useState } from "react";
import { Link2, Check, Share2 } from "lucide-react";
import { FaWhatsapp, FaXTwitter } from "react-icons/fa6";

export default function ShareRow({ url, title }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* ignore */
    }
  }

  async function nativeShare() {
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch {
        /* user cancelled */
      }
    } else {
      copy();
    }
  }

  const enc = encodeURIComponent;
  const waHref = `https://wa.me/?text=${enc(`${title} — ${url}`)}`;
  const xHref = `https://twitter.com/intent/tweet?text=${enc(title)}&url=${enc(url)}`;

  const btn =
    "inline-flex items-center gap-1.5 h-7 px-2 rounded-md border border-line-subtle bg-white text-[11px] font-medium text-ink-700 hover:border-line-strong transition";

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[10.5px] uppercase tracking-wider text-ink-400 mr-1">
        Share
      </span>
      <button type="button" onClick={copy} className={btn} aria-label="Copy link">
        {copied ? (
          <Check className="w-3 h-3 text-brand-600" />
        ) : (
          <Link2 className="w-3 h-3" />
        )}
        {copied ? "Copied" : "Copy link"}
      </button>
      <a
        href={waHref}
        target="_blank"
        rel="noreferrer"
        className={btn}
        aria-label="Share on WhatsApp"
      >
        <FaWhatsapp className="w-3 h-3 text-[#25D366]" /> WhatsApp
      </a>
      <a
        href={xHref}
        target="_blank"
        rel="noreferrer"
        className={btn}
        aria-label="Share on X"
      >
        <FaXTwitter className="w-3 h-3" /> Post
      </a>
      <button
        type="button"
        onClick={nativeShare}
        className={btn}
        aria-label="Share"
      >
        <Share2 className="w-3 h-3" /> Share
      </button>
    </div>
  );
}
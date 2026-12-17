import { FaWhatsapp, FaInstagram, FaTiktok, FaFacebook, FaXTwitter } from "react-icons/fa6";
import { buildSocialUrl } from "../../lib/format";

const ICONS = {
  whatsapp: { Icon: FaWhatsapp, color: "text-[#25D366]" },
  instagram: { Icon: FaInstagram, color: "text-pink-600" },
  tiktok: { Icon: FaTiktok, color: "text-ink-900" },
  facebook: { Icon: FaFacebook, color: "text-[#1877F2]" },
  twitter: { Icon: FaXTwitter, color: "text-ink-900" },
};

export default function SocialLinks({ socials = {}, size = "md" }) {
  const sizeClass = size === "sm" ? "w-8 h-8" : "w-10 h-10";
  const iconSize = size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4";

  const entries = Object.entries(socials || {})
    .map(([net, handle]) => ({ net, handle: String(handle || "").trim() }))
    .filter((e) => e.handle && ICONS[e.net]);

  if (entries.length === 0) return null;

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {entries.map(({ net, handle }) => {
        const url = buildSocialUrl(net, handle);
        if (!url) return null;
        const { Icon, color } = ICONS[net];
        return (
          <a
            key={net}
            href={url}
            target="_blank"
            rel="noreferrer"
            className={`${sizeClass} rounded-full border border-line-subtle bg-white hover:border-brand-500 grid place-items-center transition ${color}`}
            aria-label={net}
            title={net}
          >
            <Icon className={iconSize} />
          </a>
        );
      })}
    </div>
  );
}
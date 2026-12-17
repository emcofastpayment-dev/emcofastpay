// src/pages/marketing/Brand.jsx
import { useEffect } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Sparkles,
  Download,
  Check,
  X,
  Mail,
  AlertCircle,
} from "lucide-react";
import { BRAND } from "../../lib/brand";
import {
  COLORS,
  TYPEFACES,
  VOICE_PAIRS,
  VOICE_PRINCIPLES,
  LOGO_RULES,
  PHOTO_RULES,
  PRESS_KIT,
} from "../../data/brand-guide";

/* ================================================================
   Document meta — same pattern as Blog / Careers.
   ================================================================ */
function usePageMeta() {
  useEffect(() => {
    const prev = document.title;
    document.title = "Brand · Emco";

    let meta = document.querySelector('meta[name="description"]');
    let createdMeta = false;
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "description");
      document.head.appendChild(meta);
      createdMeta = true;
    }
    const prevDesc = meta.getAttribute("content");
    meta.setAttribute(
      "content",
      "The Emco brand guide — logo usage, colors, typography, voice, and press kit."
    );

    let canonical = document.querySelector('link[rel="canonical"]');
    let createdCanonical = false;
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
      createdCanonical = true;
    }
    const prevHref = canonical.getAttribute("href");
    canonical.setAttribute("href", "https://emco.shop/brand");

    return () => {
      document.title = prev;
      if (createdMeta) meta.remove();
      else if (prevDesc !== null) meta.setAttribute("content", prevDesc);
      if (createdCanonical) canonical.remove();
      else if (prevHref !== null) canonical.setAttribute("href", prevHref);
    };
  }, []);
}

/* ---------------------------------------------------------------
   A single swatch row. Shows the color block, the name in
   font-mono, the hex and RGB, and the usage note. Same row
   rhythm as the Ambassador earnings table.
   --------------------------------------------------------------- */
function Swatch({ swatch }) {
  return (
    <div className="grid grid-cols-[56px_1fr] sm:grid-cols-[56px_180px_1fr] gap-x-4 items-start border-b border-line-subtle py-3">
      <div
        className="w-14 h-10 rounded-md border border-line-subtle shrink-0"
        style={{ backgroundColor: swatch.hex }}
        aria-hidden="true"
      />
      <div>
        <p className="text-[12.5px] font-medium text-ink-900 font-mono leading-tight">
          {swatch.name}
        </p>
        <p className="text-[11px] text-ink-400 mt-0.5 tabular-nums">
          {swatch.hex} · rgb({swatch.rgb})
        </p>
      </div>
      <p className="text-[12px] text-ink-500 leading-relaxed col-span-2 sm:col-span-1 pl-[72px] sm:pl-0">
        {swatch.usage}
      </p>
    </div>
  );
}

/* ---------------------------------------------------------------
   A single typeface block. Live sample, family, weights, usage.
   --------------------------------------------------------------- */
function TypefaceBlock({ typeface }) {
  const isDisplay = typeface.family === "Instrument Serif";
  const isMono = typeface.family.includes("mono");
  const fontClass = isDisplay
    ? "font-display"
    : isMono
    ? "font-mono"
    : "font-sans";

  return (
    <div className="border-b border-line-subtle py-5">
      <div className="flex items-baseline justify-between flex-wrap gap-2 mb-3">
        <div>
          <p className="text-[10.5px] font-medium uppercase tracking-wider text-brand-600 mb-1">
            {typeface.role}
          </p>
          <h3 className="font-display font-semibold text-ink-900 text-[15px]">
            {typeface.family}
          </h3>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {typeface.weights.map((w) => (
            <span
              key={w}
              className="inline-flex items-center h-6 px-2 rounded-sm border border-line-subtle bg-white text-[10.5px] text-ink-600"
            >
              {w}
            </span>
          ))}
        </div>
      </div>

      <div
        className={`rounded-md border border-line-subtle bg-white p-4 mb-3 ${fontClass}`}
      >
        {isDisplay ? (
          <p className="text-[24px] sm:text-[28px] text-ink-900 leading-tight">
            {typeface.sample}
          </p>
        ) : isMono ? (
          <p className="text-[16px] text-ink-900 tabular-nums">
            {typeface.sample}
          </p>
        ) : (
          <p className="text-[15px] text-ink-900 leading-relaxed">
            {typeface.sample}
          </p>
        )}
      </div>

      <div className="grid sm:grid-cols-[1fr_1fr] gap-3 text-[11.5px]">
        <div>
          <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-400 mb-1">
            Used where
          </p>
          <p className="text-ink-500 leading-relaxed">{typeface.usedWhere}</p>
        </div>
        <div>
          <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-400 mb-1">
            Note
          </p>
          <p className="text-ink-500 leading-relaxed">{typeface.note}</p>
        </div>
      </div>
    </div>
  );
}

export default function Brand() {
  usePageMeta();

  return (
    <div className="bg-surface-base">
      {/* ============================================================
          HERO — same dark card as Ambassador / Pricing / About /
          Careers. Left-aligned headline, one italic accent, proof row.
          ============================================================ */}
      <section className="relative overflow-hidden bg-ink-900 text-white">
        <div className="absolute inset-0 opacity-20 pointer-events-none">
          <div className="absolute -top-40 -left-32 w-[440px] h-[440px] rounded-full bg-emerald-500 blur-[130px]" />
          <div className="absolute bottom-0 right-0 w-[440px] h-[440px] rounded-full bg-amber-500 blur-[130px]" />
        </div>

        <div className="relative max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16 xl:py-20">
          <div className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full bg-white/10 text-[10.5px] font-medium mb-4">
            <Sparkles className="w-3 h-3 text-amber-300" />
            {BRAND.name} brand guide
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl xl:text-[52px] font-display font-semibold tracking-[-0.02em] leading-[1.04] mb-4 max-w-2xl">
            How {BRAND.name} looks,{" "}
            <span className="italic text-amber-300">sounds, and shows up.</span>
          </h1>
          <p className="text-[13px] sm:text-sm xl:text-[15px] text-white/75 max-w-xl leading-relaxed mb-6">
            Everything you need to represent {BRAND.name} correctly — logo
            files, colour tokens, typefaces, voice examples, and the press kit.
            For press, partners, designers, and sellers building a store with
            us.
          </p>

          <div className="flex flex-col sm:flex-row gap-2">
            <a
              href={LOGO_RULES.fileSvg}
              download
              className="h-10 sm:h-11 xl:h-12 px-4 sm:px-5 xl:px-6 rounded-md bg-white text-ink-900 font-semibold text-[13px] xl:text-sm inline-flex items-center justify-center gap-2 hover:bg-surface-sunken transition"
            >
              <Download className="w-3.5 h-3.5" />
              Download logo (SVG)
            </a>
            <a
              href={`mailto:${PRESS_KIT.contact}?subject=${encodeURIComponent(
                "Press enquiry"
              )}`}
              className="h-10 sm:h-11 xl:h-12 px-4 sm:px-5 xl:px-6 rounded-md border border-white/25 hover:bg-white/5 text-white font-medium text-[13px] xl:text-sm inline-flex items-center justify-center gap-2 transition"
            >
              <Mail className="w-3.5 h-3.5" />
              Press enquiries
            </a>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] xl:text-xs text-white/70">
            {[
              "Logo · colors · type",
              "Voice & tone",
              "Photo direction",
              "Press kit + boilerplate",
            ].map((label, i) => (
              <span key={label} className="inline-flex items-center gap-2">
                {i > 0 && (
                  <span className="w-1 h-1 rounded-full bg-white/25 -ml-2 mr-1" />
                )}
                <span>{label}</span>
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================
          LOGO — framed panel showing the mark, the download links,
          clearspace rules, minimum size, and the "don't" list.
          ============================================================ */}
      <section className="border-b border-line-subtle bg-white">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="max-w-2xl mb-6 md:mb-8">
            <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
              Logo
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-2 leading-[1.06]">
              The mark.
            </h2>
            <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed">
              Use the logo without modification. Don't redraw it, don't
              recolour it, don't add effects to it.
            </p>
          </div>

          <div className="grid md:grid-cols-[1fr_1fr] gap-6 md:gap-10 items-start">
            {/* Logo preview panel */}
            <div>
              <div className="rounded-md border border-line-subtle bg-surface-base p-8 sm:p-12 grid place-items-center mb-3">
                <div className="flex items-center gap-3">
                  <img
                    src="/logo1.png"
                    alt={`${BRAND.name} logo`}
                    className="h-14 w-auto object-contain"
                  />
                  <span className="font-display font-semibold text-ink-900 text-2xl tracking-tight">
                    {BRAND.name}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-ink-400 leading-relaxed">
                The preferred lockup. Use the SVG file when possible — it scales
                cleanly at any size and stays sharp on high-DPI screens.
              </p>

              <div className="mt-5 space-y-2">
                {PRESS_KIT.logoDownloads.map((d) => (
                  <a
                    key={d.label}
                    href={d.href}
                    download
                    className="flex items-start justify-between gap-3 rounded-md border border-line-subtle bg-white px-3 py-2.5 hover:border-line-strong transition"
                  >
                    <div>
                      <p className="text-[12.5px] font-medium text-ink-900">
                        {d.label}
                      </p>
                      <p className="text-[11px] text-ink-500 mt-0.5 leading-relaxed">
                        {d.note}
                      </p>
                    </div>
                    <Download className="w-3.5 h-3.5 text-ink-400 mt-1 shrink-0" />
                  </a>
                ))}
              </div>
            </div>

            {/* Rules panel */}
            <div className="space-y-5">
              <div>
                <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-400 mb-2">
                  Clearspace
                </p>
                <p className="text-[12.5px] text-ink-600 leading-relaxed">
                  {LOGO_RULES.clearspace}
                </p>
              </div>

              <div>
                <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-400 mb-2">
                  Minimum size
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-md border border-line-subtle bg-white p-3">
                    <p className="text-[10.5px] uppercase tracking-wider text-ink-400 mb-1">
                      Digital
                    </p>
                    <p className="text-[13px] font-medium text-ink-900 tabular-nums">
                      {LOGO_RULES.minimumSize.digital}
                    </p>
                  </div>
                  <div className="rounded-md border border-line-subtle bg-white p-3">
                    <p className="text-[10.5px] uppercase tracking-wider text-ink-400 mb-1">
                      Print
                    </p>
                    <p className="text-[13px] font-medium text-ink-900 tabular-nums">
                      {LOGO_RULES.minimumSize.print}
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-400 mb-2">
                  Don't
                </p>
                <ul className="space-y-1.5">
                  {LOGO_RULES.doNot.map((r) => (
                    <li
                      key={r}
                      className="flex items-start gap-2 text-[12px] text-ink-600 leading-relaxed"
                    >
                      <X className="w-3 h-3 text-red-500 mt-1 shrink-0" />
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          COLORS — framed list, swatch + name + hex/rgb + usage.
          ============================================================ */}
      <section className="border-b border-line-subtle bg-surface-base">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="max-w-2xl mb-6 md:mb-8">
            <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
              Colors
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-2 leading-[1.06]">
              The palette.
            </h2>
            <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed">
              Every colour below is available as a Tailwind utility
              (<code className="font-mono text-[11.5px] text-ink-700 bg-surface-sunken px-1 py-0.5 rounded">bg-brand-500</code>,{" "}
              <code className="font-mono text-[11.5px] text-ink-700 bg-surface-sunken px-1 py-0.5 rounded">text-ink-700</code>
              , etc.). These are the only colours we use.
            </p>
          </div>

          {COLORS.map((group) => (
            <div key={group.group} className="mb-8 last:mb-0">
              <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-400 mb-2">
                {group.group}
              </p>
              <div className="border-t border-line-subtle">
                {group.swatches.map((s) => (
                  <Swatch key={s.name + s.hex} swatch={s} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ============================================================
          TYPOGRAPHY — three typefaces, live samples, usage.
          ============================================================ */}
      <section className="border-b border-line-subtle bg-white">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="max-w-2xl mb-6 md:mb-8">
            <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
              Typography
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-2 leading-[1.06]">
              Three typefaces.
            </h2>
            <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed">
              Sans for UI and body. Serif for display accents. Mono for
              references and codes. That's the whole system.
            </p>
          </div>

          <div className="border-t border-line-subtle">
            {TYPEFACES.map((t) => (
              <TypefaceBlock key={t.family} typeface={t} />
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================
          VOICE — principles + do/don't pairs. Framed table, not cards.
          ============================================================ */}
      <section className="border-b border-line-subtle bg-surface-base">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="max-w-2xl mb-6 md:mb-8">
            <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
              Voice & tone
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-2 leading-[1.06]">
              How we write.
            </h2>
            <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed">
              Direct, specific, warm, Ghanaian English. The principles below
              apply to product copy, marketing, support, and error messages.
            </p>
          </div>

          <div className="grid md:grid-cols-[1fr_1fr] gap-8 md:gap-10">
            {/* Principles */}
            <div>
              <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-400 mb-2">
                Four principles
              </p>
              <div className="border-t border-line-subtle">
                {VOICE_PRINCIPLES.map((p) => (
                  <div
                    key={p.title}
                    className="border-b border-line-subtle py-3.5"
                  >
                    <h3 className="font-display font-semibold text-ink-900 text-[13px] mb-1">
                      {p.title}
                    </h3>
                    <p className="text-[12px] text-ink-500 leading-relaxed">
                      {p.body}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Do / don't */}
            <div>
              <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-400 mb-2">
                We say / We don't say
              </p>
              <div className="border-t border-line-subtle">
                {VOICE_PAIRS.map((pair, i) => (
                  <div
                    key={i}
                    className="border-b border-line-subtle py-3.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2"
                  >
                    <Check className="w-3.5 h-3.5 text-brand-600 mt-0.5 shrink-0" />
                    <p className="text-[12px] text-ink-900 leading-relaxed font-medium">
                      {pair.do}
                    </p>
                    <X className="w-3.5 h-3.5 text-red-500 mt-0.5 shrink-0" />
                    <p className="text-[12px] text-ink-500 leading-relaxed line-through decoration-ink-300">
                      {pair.dont}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          PHOTOGRAPHY — two-column do / don't lists. No image grid.
          ============================================================ */}
      <section className="border-b border-line-subtle bg-white">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="max-w-2xl mb-6 md:mb-8">
            <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
              Photography
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-2 leading-[1.06]">
              What we show.
            </h2>
            <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed">
              Every image we use should look like it could have been taken in
              Ghana by someone who lives here.
            </p>
          </div>

          <div className="grid md:grid-cols-[1fr_1fr] gap-6 md:gap-10">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Check className="w-3.5 h-3.5 text-brand-600" />
                <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-600">
                  Do
                </p>
              </div>
              <ul className="border-t border-line-subtle">
                {PHOTO_RULES.do.map((r) => (
                  <li
                    key={r}
                    className="border-b border-line-subtle py-2.5 text-[12px] text-ink-600 leading-relaxed"
                  >
                    {r}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <div className="flex items-center gap-2 mb-2">
                <X className="w-3.5 h-3.5 text-red-500" />
                <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-600">
                  Don't
                </p>
              </div>
              <ul className="border-t border-line-subtle">
                {PHOTO_RULES.dont.map((r) => (
                  <li
                    key={r}
                    className="border-b border-line-subtle py-2.5 text-[12px] text-ink-600 leading-relaxed"
                  >
                    {r}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          PRESS KIT — boilerplate, fact sheet, contact. Framed panel.
          ============================================================ */}
      <section className="border-b border-line-subtle bg-surface-base">
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 xl:py-20">
          <div className="max-w-2xl mb-6 md:mb-8">
            <p className="text-[10.5px] sm:text-xs xl:text-[13px] font-medium text-brand-600 mb-1.5">
              Press kit
            </p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl xl:text-[42px] font-display font-semibold tracking-tight text-ink-900 mb-2 leading-[1.06]">
              For writers and partners.
            </h2>
            <p className="text-[13px] sm:text-sm xl:text-[15px] text-ink-500 leading-relaxed">
              Use the boilerplate as-is. The fact sheet is the short version of
              everything a journalist would ask.
            </p>
          </div>

          <div className="grid md:grid-cols-[1.1fr_0.9fr] gap-8 md:gap-10 items-start">
            {/* Boilerplate */}
            <div className="rounded-md border border-line-subtle bg-white p-5">
              <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-400 mb-2">
                Boilerplate — short
              </p>
              <p className="text-[13px] text-ink-700 leading-relaxed mb-4">
                {PRESS_KIT.boilerplateShort}
              </p>

              <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-400 mb-2">
                Boilerplate — long
              </p>
              <p className="text-[13px] text-ink-700 leading-relaxed">
                {PRESS_KIT.boilerplateLong}
              </p>

              <div className="mt-4 pt-4 border-t border-line-subtle">
                <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-400 mb-2">
                  Press contact
                </p>
                <a
                  href={`mailto:${PRESS_KIT.contact}`}
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-900 hover:underline"
                >
                  <Mail className="w-3.5 h-3.5" />
                  {PRESS_KIT.contact}
                </a>
              </div>
            </div>

            {/* Fact sheet */}
            <div className="rounded-md border border-line-subtle bg-white p-5">
              <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-400 mb-3">
                Fact sheet
              </p>
              <div className="border-t border-line-subtle">
                {PRESS_KIT.factSheet.map((f) => (
                  <div
                    key={f.label}
                    className="grid grid-cols-[100px_1fr] gap-3 border-b border-line-subtle py-2 text-[12px]"
                  >
                    <span className="text-ink-400">{f.label}</span>
                    <span className="text-ink-900 font-medium">{f.value}</span>
                  </div>
                ))}
              </div>

              <div className="mt-4 pt-4 border-t border-line-subtle">
                <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-400 mb-2">
                  Asset downloads
                </p>
                <div className="space-y-1.5">
                  {PRESS_KIT.logoDownloads.map((d) => (
                    <a
                      key={d.label}
                      href={d.href}
                      download
                      className="flex items-center justify-between gap-3 text-[12px] text-ink-700 hover:text-ink-900 hover:underline"
                    >
                      <span>{d.label}</span>
                      <Download className="w-3 h-3 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Usage note */}
          <div className="mt-6 flex items-start gap-2.5 rounded-md border border-line-subtle bg-white p-3.5">
            <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
            <p className="text-[12px] text-ink-600 leading-relaxed">
              <strong className="text-ink-900">Before you publish.</strong> If
              you're using the logo in a partnership, event, or paid
              placement — even if this guide covers it — email{" "}
              <a
                href={`mailto:${PRESS_KIT.contact}`}
                className="font-medium text-ink-900 hover:underline"
              >
                {PRESS_KIT.contact}
              </a>{" "}
              first. It's not a legal requirement, it's just polite, and it
              means we can send you the right file for your use case.
            </p>
          </div>
        </div>
      </section>

      {/* ============================================================
          FINAL CTA — same dark card as Ambassador / Pricing / About /
          Careers.
          ============================================================ */}
      <section className="relative overflow-hidden bg-ink-900 text-white">
        <div className="absolute inset-0 opacity-15 pointer-events-none">
          <div className="absolute top-0 left-1/3 w-72 sm:w-96 h-72 sm:h-96 bg-brand-500 rounded-full blur-[110px]" />
          <div className="absolute bottom-0 right-1/3 w-72 sm:w-96 h-72 sm:h-96 bg-amber-500 rounded-full blur-[110px]" />
        </div>
        <div className="relative max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16 xl:py-20 text-center">
          <Sparkles className="w-7 h-7 sm:w-8 sm:h-8 text-white/25 mx-auto mb-4" />
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-display font-semibold tracking-tight mb-2.5 leading-[1.06]">
            Something's missing?
          </h2>
          <p className="text-[13px] sm:text-sm xl:text-[15px] text-white/70 mb-5 max-w-md mx-auto leading-relaxed">
            If you need an asset or a format that isn't here, ask. We'd rather
            send you the right file than have you improvise.
          </p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            <a
              href={`mailto:${PRESS_KIT.contact}?subject=${encodeURIComponent(
                "Brand asset request"
              )}`}
              className="h-10 sm:h-11 xl:h-12 px-5 xl:px-6 rounded-md bg-white text-ink-900 font-semibold text-[13px] xl:text-sm inline-flex items-center justify-center gap-2 hover:bg-surface-sunken transition"
            >
              <Mail className="w-3.5 h-3.5" />
              Ask for an asset
            </a>
            <Link
              to="/about"
              className="h-10 sm:h-11 xl:h-12 px-5 xl:px-6 rounded-md border border-white/25 hover:bg-white/5 text-white font-medium text-[13px] xl:text-sm inline-flex items-center justify-center gap-2 transition"
            >
              Read our story
            </Link>
          </div>
          <p className="text-[10.5px] text-white/40 mt-4">
            Every request gets a human reply within 2 working days
          </p>
        </div>
      </section>
    </div>
  );
}
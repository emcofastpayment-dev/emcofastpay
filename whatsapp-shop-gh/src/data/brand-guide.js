// src/data/brand-guide.js

/* ================================================================
   Colors. Each entry is named (used in code via Tailwind tokens)
   and shown on the brand page with hex / rgb / usage guidance.
   The Tailwind config exposes these as `bg-ink-900`, `text-brand-600`,
   etc. — see tailwind.config.js — so what's documented here is what
   ships in the app.
   ================================================================ */
export const COLORS = [
  {
    group: "Ink",
    swatches: [
      {
        name: "ink-900",
        hex: "#0B0F14",
        rgb: "11, 15, 20",
        usage:
          "Primary text, primary buttons, dark surfaces (hero, final CTA).",
      },
      {
        name: "ink-800",
        hex: "#161C23",
        rgb: "22, 28, 35",
        usage: "Hover state for primary buttons, dark sub-headers.",
      },
      {
        name: "ink-700",
        hex: "#2B333D",
        rgb: "43, 51, 61",
        usage: "Body text on light surfaces, form labels.",
      },
      {
        name: "ink-500",
        hex: "#5C6873",
        rgb: "92, 104, 115",
        usage: "Secondary text, captions, helper text.",
      },
      {
        name: "ink-400",
        hex: "#94A0AC",
        rgb: "148, 160, 172",
        usage: "Placeholder text, disabled states, footnotes.",
      },
    ],
  },
  {
    group: "Brand",
    swatches: [
      {
        name: "brand-700",
        hex: "#065F46",
        rgb: "6, 95, 70",
        usage: "Hover state for brand-colored links and pills.",
      },
      {
        name: "brand-600",
        hex: "#047857",
        rgb: "4, 120, 87",
        usage: "Eyebrow labels, active link color, small icon accents.",
      },
      {
        name: "brand-500",
        hex: "#059669",
        rgb: "5, 150, 105",
        usage: "Primary accent, floating pills, small highlights.",
      },
      {
        name: "brand-500 (dark-mode accent)",
        hex: "#10B981",
        rgb: "16, 185, 129",
        usage: "On dark backgrounds only — for text, use brand-300.",
      },
      {
        name: "brand-50",
        hex: "#ECFDF5",
        rgb: "236, 253, 245",
        usage: "Subtle background for success states, active nav link.",
      },
    ],
  },
  {
    group: "Surface & line",
    swatches: [
      {
        name: "surface-base",
        hex: "#F8FAFC",
        rgb: "248, 250, 252",
        usage: "Page background, alternate section background.",
      },
      {
        name: "surface-sunken",
        hex: "#EEF2F6",
        rgb: "238, 242, 246",
        usage: "Table headers, inset panels, hover backgrounds.",
      },
      {
        name: "line-subtle",
        hex: "#E2E8F0",
        rgb: "226, 232, 240",
        usage: "Default 1px border between sections and rows.",
      },
      {
        name: "line-strong",
        hex: "#CBD5E1",
        rgb: "203, 213, 225",
        usage: "Form input borders, secondary buttons, dotted dividers.",
      },
    ],
  },
  {
    group: "Semantic",
    swatches: [
      {
        name: "red-700 (error)",
        hex: "#B91C1C",
        rgb: "185, 28, 28",
        usage: "Error text, blocked-account messaging.",
      },
      {
        name: "amber-700 (warning)",
        hex: "#B45309",
        rgb: "180, 83, 9",
        usage: "Warning notes on pricing, off-platform hints.",
      },
      {
        name: "brand-600 (success)",
        hex: "#047857",
        rgb: "4, 120, 87",
        usage: "Confirmation copy, saved state, success toasts.",
      },
    ],
  },
];

/* ================================================================
   Typography. Two families:
     - Inter for UI / body / headings-in-app
     - Instrument Serif for display accents ("italic" eyebrow copy
       on marketing pages)
   ================================================================ */
export const TYPEFACES = [
  {
    family: "Inter",
    role: "Body, UI, headings in-app",
    weights: ["400 Regular", "500 Medium", "600 Semibold"],
    sample:
      "Sellers should be able to open a store and take their first order in under 10 minutes.",
    usedWhere:
      "Every page in the product — auth, dashboard, settings, marketing sections that aren't the hero display accent.",
    note: "Loaded from Google Fonts. The `font-sans` Tailwind utility maps to this.",
  },
  {
    family: "Instrument Serif",
    role: "Display accents",
    weights: ["400 Regular", "400 Italic"],
    sample: "Real income. Real payouts. Real business.",
    usedWhere:
      "Italic accents in marketing headlines (e.g. \"turn your audience into *real income*\"). Never used for body copy.",
    note: "The `font-display` utility maps to this for headings that need the editorial feel.",
  },
  {
    family: "ui-monospace / JetBrains Mono",
    role: "Codes, references, technical values",
    weights: ["400", "500"],
    sample: "SIKA3F8A2C91",
    usedWhere:
      "Referral codes, payment references, tabular numeric data where alignment matters.",
    note: "Use `font-mono`. Not for body copy — only for values that a user might copy.",
  },
];

/* ================================================================
   Voice & tone. A handful of "we say / we don't say" pairs is
   more useful than an essay.
   ================================================================ */
export const VOICE_PAIRS = [
  {
    do: "Money clears first, then you dispatch.",
    dont: "Frictionless payment solutions for modern commerce.",
  },
  {
    do: "Start free. Upgrade when the commission math works.",
    dont: "Unlock premium features with our flexible pricing tiers.",
  },
  {
    do: "We take 5% and nothing else.",
    dont: "Competitive transaction fees with transparent billing.",
  },
  {
    do: "Your store is your link. Share it anywhere.",
    dont: "Omnichannel storefront distribution infrastructure.",
  },
];

export const VOICE_PRINCIPLES = [
  {
    title: "Direct, not blunt",
    body: "We say what we mean in the smallest number of words. We don't add 'kindly' or 'please note that'. We don't hide behind 'solutions' when we mean 'store'.",
  },
  {
    title: "Specific, not generic",
    body: "'GHS 30/month, 2% commission' beats 'affordable pricing'. 'Clears to your MoMo within 24 hours' beats 'fast payouts'. Numbers and process names.",
  },
  {
    title: "Warm, not cute",
    body: "We can say 'Good morning' and 'Welcome back'. We don't use emoji in product copy, don't use exclamation marks in error messages, and don't use 'oops'.",
  },
  {
    title: "Ghanaian English, not American",
    body: "Colour, not color. Cedi, not dollar. MoMo, not mobile money. We write for the reader in Accra, not the reader in San Francisco.",
  },
];

/* ================================================================
   Logo specs. The actual SVG lives in /public/logo1.svg — the
   page links to it for download. These are the rules for using it.
   ================================================================ */
export const LOGO_RULES = {
  fileSvg: "/logo1.svg",
  filePng: "/logo1.png",
  minimumSize: {
    digital: "24px height",
    print: "12mm height",
  },
  clearspace: "1× the height of the 'E' on all sides. Never crowd it.",
  doNot: [
    "Don't stretch or squash the mark.",
    "Don't rotate it.",
    "Don't put it on a photo without a scrim.",
    "Don't change the fill colour except to pure white on dark surfaces.",
    "Don't add a drop shadow, glow, or outline.",
    "Don't combine it with other logos in a lockup without written approval.",
  ],
};

/* ================================================================
   Photography direction. What to use, what not to use.
   ================================================================ */
export const PHOTO_RULES = {
  do: [
    "Photograph real sellers, in their actual workspace, in natural light.",
    "Show hands, products, and phones — the tools of the trade.",
    "Prefer candid over posed. Sellers mid-task, not smiling at the camera.",
    "Colour grade toward warm daylight. Slight grain is fine.",
  ],
  dont: [
    "No stock photos of smiling office workers in suits.",
    "No images where you can't tell it's Ghana (subtropical light, kente, market stalls, real storefronts).",
    "No heavy filters, no black-and-white.",
    "No photos of people who haven't given written consent.",
  ],
};

/* ================================================================
   Press kit — boilerplate, facts, contact. Used by /brand and by
   anyone writing about Emco.
   ================================================================ */
export const PRESS_KIT = {
  boilerplateShort:
    "Emco is a Ghanaian commerce platform that gives small sellers a real storefront, real payments, and real MoMo payouts — without WhatsApp DMs.",
  boilerplateLong:
    "Emco is a Ghanaian commerce platform founded in Accra. It gives small sellers a professional storefront, verified MoMo and card payments, and settlement directly to the seller's mobile money wallet. Sellers can open a store for free and upgrade to paid plans that reduce their per-sale commission from 5% to 1% as they scale. Emco serves sellers across all 16 regions of Ghana, with a small team based in Accra and Kumasi.",
  founded: "2023",
  headquarters: "East Legon, Accra, Ghana",
  teamSize: "11 full-time, 4 contractors",
  contact: "press@emco.shop",
  logoDownloads: [
    {
      label: "Logo — SVG (dark on white)",
      href: "/logo1.svg",
      note: "Preferred for screens. Scalable, pixel-perfect.",
    },
    {
      label: "Logo — PNG (white on dark)",
      href: "/logo1.png",
      note: "For dark backgrounds where SVG isn't available.",
    },
  ],
  factSheet: [
    { label: "Founded", value: "2023" },
    { label: "Headquarters", value: "Accra, Ghana" },
    { label: "Team", value: "11 full-time, 4 contractors" },
    { label: "Coverage", value: "All 16 regions of Ghana" },
    { label: "Payments", value: "Paystack · MTN MoMo · Telecel Cash · AirtelTigo" },
    { label: "Settlement", value: "T+1 to seller MoMo, no platform hold" },
  ],
};
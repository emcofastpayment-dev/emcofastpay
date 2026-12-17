// src/lib/successPlan.js
// ─────────────────────────────────────────────────────────────────
// Turns what a seller told us at signup into a personalised,
// prioritised action plan. Pure — no async, no side effects.
// ─────────────────────────────────────────────────────────────────

/* ------------------------------------------------------------------ *
 *  PLAYBOOKS — the content library
 *  Each playbook has:
 *    id       — stable key
 *    match    — (ctx) => boolean — decides if this playbook applies
 *    priority — lower runs first (0 = most urgent)
 *    title    — headline the seller sees
 *    why      — one line explaining why this was chosen for them
 *    steps    — array of { label, to? , action? }
 *    iconName — lucide icon name (resolved in the UI layer)
 *    tone     — "brand" | "amber" | "green" | "red"
 * ------------------------------------------------------------------ */

export const PLAYBOOKS = [
  /* ---------- First store ---------- */
  {
    id: "first-store",
    priority: 0,
    tone: "brand",
    iconName: "Store",
    match: ({ stores }) => stores.length === 0,
    title: "Open your store this week",
    why: "You haven't created a store yet — this is the fastest path to your first sale.",
    steps: [
      { label: "Create a store (2 minutes)", to: "/seller/stores" },
      { label: "Add at least 3 products with photos", to: "/seller/stores" },
      {
        label: "Copy your store link and post it on WhatsApp status",
        to: "/seller/stores",
      },
    ],
  },

  /* ---------- First product ---------- */
  {
    id: "first-product",
    priority: 1,
    tone: "brand",
    iconName: "Package",
    match: ({ stores, hasProducts }) => stores.length > 0 && !hasProducts,
    title: "Add your first products",
    why: "Buyers can't buy what isn't there. Add 3 products to make your store feel real.",
    steps: [
      {
        label: "Add 3 products with clear names and prices",
        to: ({ stores }) =>
          stores[0] ? `/seller/stores/${stores[0].slug}` : "/seller/stores",
      },
      {
        label: "Take one clear photo per product (phone camera is fine)",
      },
      {
        label: "Set a stock count so you get low-stock alerts",
      },
    ],
  },

  /* ---------- First order ---------- */
  {
    id: "first-order",
    priority: 2,
    tone: "amber",
    iconName: "ShoppingBag",
    match: ({ hasProducts, orders }) => hasProducts && orders.length === 0,
    title: "Get your first order",
    why: "Your store is ready. Now share it where your buyers already are.",
    steps: [
      { label: "Post your store link on WhatsApp status" },
      { label: "Share it on Instagram or TikTok story" },
      { label: "Send it to 10 friends with a warm message" },
      { label: "Ask one happy buyer for a first review" },
    ],
  },

  /* ---------- Getting more customers ---------- */
  {
    id: "more-customers",
    priority: 3,
    tone: "brand",
    iconName: "TrendingUp",
    match: ({ challenges }) => challenges.includes("Getting more customers"),
    title: "5 ways to get more buyers this week",
    why: "You told us getting more customers is your biggest challenge. Here's exactly what works in Ghana.",
    steps: [
      { label: "Post your store link on WhatsApp status at 6pm" },
      { label: "Post a 15-second product video on TikTok" },
      { label: "Reply to every DM within 10 minutes" },
      { label: "Ask 3 past buyers to tag a friend" },
      {
        label: "Join a Facebook group for your category and share politely",
      },
    ],
  },

  /* ---------- Managing orders & DMs ---------- */
  {
    id: "manage-orders",
    priority: 3,
    tone: "brand",
    iconName: "MessageCircle",
    match: ({ challenges }) =>
      challenges.includes("Managing orders & DMs"),
    title: "Save 2 hours a week on DMs",
    why: "You told us managing orders and DMs slows you down. Here's the exact system busy sellers use.",
    steps: [
      { label: "Set up WhatsApp Business (free) with quick replies" },
      {
        label:
          "Create a saved reply: 'Hi! See everything here: [your store link]'",
      },
      { label: "Turn on email alerts for new orders in Settings" },
      { label: "Batch replies twice a day instead of all day" },
    ],
  },

  /* ---------- Delivery ---------- */
  {
    id: "delivery",
    priority: 3,
    tone: "amber",
    iconName: "Truck",
    match: ({ challenges }) => challenges.includes("Delivering to buyers"),
    title: "Simple delivery without a headache",
    why: "You told us delivery is a challenge. You don't need a courier account to start — you need a system.",
    steps: [
      { label: "Set a flat delivery fee per zone (e.g. GHS 20 in-city)" },
      { label: "Use a trusted biker app (Bolt, Yango) for in-city drops" },
      { label: "For out-of-city, use VIP or OA Travel & Tours" },
      { label: "Always photograph the package before handoff" },
      { label: "Message the buyer the moment it's on the way" },
    ],
  },

  /* ---------- Pricing ---------- */
  {
    id: "pricing",
    priority: 3,
    tone: "amber",
    iconName: "Calculator",
    match: ({ challenges }) => challenges.includes("Pricing my products"),
    title: "Price for profit, not guesswork",
    why: "You told us pricing is tricky. Here's the exact formula top sellers use.",
    steps: [
      { label: "Cost of goods + delivery to you + your time = your floor" },
      {
        label: "Add 30–50% margin on top of the floor (this is your price)",
      },
      {
        label:
          "Remember Emco commission is deducted per sale — your price already covers it",
      },
      {
        label:
          "Update prices in your store when costs change (2-minute edit)",
      },
    ],
  },

  /* ---------- Photos ---------- */
  {
    id: "photos",
    priority: 3,
    tone: "brand",
    iconName: "Camera",
    match: ({ challenges }) =>
      challenges.includes("Taking good product photos"),
    title: "7 photos that sell",
    why: "You told us photos are a challenge. Here's the exact shot list used by sellers who sell out.",
    steps: [
      { label: "1 photo on a plain background (white or wall)" },
      { label: "1 photo in your hand (shows real size)" },
      { label: "1 photo on a person (if clothing or jewelry)" },
      { label: "1 close-up of the material or detail" },
      { label: "1 photo with your other products (bundle feel)" },
      { label: "1 photo of the packaging" },
      {
        label: "1 short video (5 seconds) — most buyers watch this first",
      },
    ],
  },

  /* ---------- Payouts ---------- */
  {
    id: "payouts",
    priority: 3,
    tone: "brand",
    iconName: "Wallet",
    match: ({ challenges, user }) =>
      challenges.includes("Getting paid reliably") ||
      !user.momoNumber ||
      !user.momoAccountName,
    title: "Get every payout, on time",
    why: "You told us reliable payment matters. Two-minute setup fixes it.",
    steps: [
      {
        label: "Add your MoMo number and account name",
        to: "/seller/payouts",
      },
      { label: "Make sure the MoMo name matches your real name" },
      {
        label:
          "Every sale settles directly to your MoMo — we never hold it",
      },
    ],
  },

  /* ---------- Trust ---------- */
  {
    id: "trust",
    priority: 3,
    tone: "amber",
    iconName: "ShieldCheck",
    match: ({ challenges }) =>
      challenges.includes("Building trust with buyers"),
    title: "Look trustworthy in 15 minutes",
    why: "You told us buyers hesitate. Here's the trust checklist that changes minds.",
    steps: [
      { label: "Add a real photo of yourself as your store avatar" },
      { label: "Write a 2-line bio that says what you sell + where" },
      {
        label:
          "Add your WhatsApp and Instagram so buyers know you're real",
      },
      {
        label:
          "After your first sale, ask for a review — reviews triple conversion",
      },
      {
        label:
          "Never sell on 'no refunds' alone — say what you DO guarantee",
      },
    ],
  },

  /* ---------- Stock ---------- */
  {
    id: "stock",
    priority: 3,
    tone: "brand",
    iconName: "Boxes",
    match: ({ challenges }) => challenges.includes("Keeping track of stock"),
    title: "Never sell out by surprise",
    why: "You told us stock is hard to track. This is the lightest way to fix it.",
    steps: [
      {
        label:
          "Set a stock number on every product (that's it — no spreadsheet needed)",
      },
      { label: "We alert you when a product drops to 3 or less" },
      {
        label:
          "Restock the moment you get an alert — don't wait for zero",
      },
    ],
  },

  /* ---------- High-volume scale ---------- */
  {
    id: "scale",
    priority: 4,
    tone: "green",
    iconName: "Rocket",
    match: ({ user, orders }) =>
      ["11to50", "51to200", "200plus"].includes(user.monthlySales) &&
      orders.length >= 10,
    title: "Ready to scale",
    why: "You're selling consistently. These moves 2× revenue without more hours.",
    steps: [
      {
        label: "Upgrade your plan — commission drops from 5% to 2% or 1%",
        to: "/seller/plan",
      },
      {
        label: "Open a second store for a related product line",
        to: "/seller/stores",
      },
      {
        label:
          "Add 5 more products — the biggest lever for buyers is more choice",
      },
      {
        label:
          "Set a weekly goal on your dashboard and hit it 4 weeks in a row",
      },
    ],
  },
];

/* ------------------------------------------------------------------ *
 *  CHANNEL TIPS — one script per channel
 * ------------------------------------------------------------------ */

export const CHANNEL_TIPS = {
  whatsapp: {
    label: "WhatsApp status",
    tip: "Post this at 6pm — that's when most people check statuses.",
    script:
      "🛍️ New in store: [product name]\n💰 GHS [price]\n🚚 Delivery available\n👉 Order here: [your store link]",
  },
  instagram: {
    label: "Instagram story",
    tip: "Use the LINK sticker on your story — it drives 3× more clicks than a bio link.",
    script:
      "Slide 1: product photo + 'New drop 👇'\nSlide 2: close-up + price\nSlide 3: LINK sticker → your store",
  },
  tiktok: {
    label: "TikTok",
    tip: "Post a 15-second video showing the product in use. Mention the link in the caption.",
    script:
      "Hook (2s): 'POV: you need [product]'\nShow product (8s)\nCTA (5s): 'Link in my bio to order'",
  },
  facebook: {
    label: "Facebook",
    tip: "Facebook Marketplace works — post a photo, price, and your store link in the description.",
    script:
      "[Product name] — GHS [price]\nDelivery available across Ghana.\nOrder here: [your store link]",
  },
  physical: {
    label: "In-store",
    tip: "Put a QR code of your store link on your till or receipt. Buyers reorder from home.",
    script:
      "Ask every walk-in: 'Want to reorder later? Scan this and save my store.'",
  },
  market: {
    label: "Market stall",
    tip: "Hand out a small card with your store link and a thank-you line.",
    script:
      "Thank you for buying! Reorder anytime here: [your store link]",
  },
};

/* ------------------------------------------------------------------ *
 *  BUILD THE PLAN — now a PURE function
 *  Caller passes: user, stores, orders
 * ------------------------------------------------------------------ */

export function buildSuccessPlan({ user, stores = [], orders = [] } = {}) {
  if (!user) return [];

  const safeStores = Array.isArray(stores) ? stores : [];
  const safeOrders = Array.isArray(orders) ? orders : [];

  const hasProducts = safeStores.some(
    (s) => (s.products || []).length > 0
  );

  const ctx = {
    user,
    stores: safeStores,
    orders: safeOrders,
    hasProducts,
    challenges: Array.isArray(user.challenges) ? user.challenges : [],
    goals: Array.isArray(user.firstGoals) ? user.firstGoals : [],
    channels: Array.isArray(user.channels) ? user.channels : [],
  };

  const matching = PLAYBOOKS.filter((p) => {
    try {
      return p.match(ctx);
    } catch {
      return false;
    }
  }).sort((a, b) => a.priority - b.priority);

  return matching.slice(0, 4).map((p) => ({
    ...p,
    steps: p.steps.map((s) => ({
      ...s,
      to: typeof s.to === "function" ? s.to(ctx) : s.to,
    })),
  }));
}

/* ------------------------------------------------------------------ *
 *  CHANNEL SUGGESTIONS
 * ------------------------------------------------------------------ */

export function getChannelSuggestions(user) {
  if (!user) return [];
  const channels = Array.isArray(user.channels) ? user.channels : [];
  return channels
    .map((c) => CHANNEL_TIPS[c] && { key: c, ...CHANNEL_TIPS[c] })
    .filter(Boolean);
}

/* ------------------------------------------------------------------ *
 *  REGION TIPS
 * ------------------------------------------------------------------ */

const REGION_TIPS = {
  "Greater Accra": {
    tip: "Buyers in Accra expect same-day or next-day delivery. Offer in-city delivery for GHS 20–30 and you'll win repeat customers.",
  },
  Ashanti: {
    tip: "Kumasi buyers love fashion and food. Post on TikTok at 8pm — that's prime scroll time in Ashanti.",
  },
  Western: {
    tip: "Takoradi buyers respond well to WhatsApp groups. Join local buy-and-sell groups.",
  },
  Central: {
    tip: "Cape Coast has a student market. Price low, ship fast, and post on campus groups.",
  },
  Eastern: {
    tip: "Koforidua sellers do well with seasonal drops (Christmas, Easter). Plan ahead.",
  },
  Volta: {
    tip: "Ho buyers appreciate clear delivery timelines. Give an exact ETA in your posts.",
  },
  Northern: {
    tip: "Tamale buyers value trust. Add your photo and real reviews as soon as you get them.",
  },
};

export function getRegionTip(user) {
  if (!user) return null;
  const tip = REGION_TIPS[user.region];
  return tip ? { region: user.region, ...tip } : null;
}
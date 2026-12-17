/* ================================================================
   Seller dashboard tour steps.
   Each step targets an element with `data-tour="<id>"`.
   If the target is missing on screen, the step is skipped safely.
   ================================================================ */

export const SELLER_TOUR_STEPS = [
  {
    id: "welcome",
    selector: null,
    title: "Welcome to your dashboard 👋",
    body: "Here's a 60-second tour of everything you can do. You can replay it anytime from the Help menu.",
    placement: "center",
  },
  {
    id: "nba",
    selector: '[data-tour="nba"]',
    title: "Your next best action",
    body: "Every time you log in, we show you the single most useful thing to do next — like adding a product, sharing your store, or restocking.",
    placement: "bottom",
  },
  {
    id: "money",
    selector: '[data-tour="money"]',
    title: "Today's money",
    body: "See what's landing in your MoMo today, this week, and how you compare to last week. No spreadsheets needed.",
    placement: "bottom",
  },
  {
    id: "share",
    selector: '[data-tour="share"]',
    title: "Share your store",
    body: "Copy your link or share directly to WhatsApp, X, Instagram, or TikTok. Sharing is the fastest way to get your first order.",
    placement: "left",
  },
  {
    id: "goal",
    selector: '[data-tour="goal"]',
    title: "Set a weekly goal",
    body: "Pick a small target — like 10 orders a week — and we'll track your progress. Small wins add up.",
    placement: "right",
  },
  {
    id: "buddy",
    selector: '[data-tour="buddy"]',
    title: "Your support buddy",
    body: "We remember what you told us at signup. Tap Chat to reach a real human on WhatsApp in your language.",
    placement: "left",
  },
  {
    id: "lowstock",
    selector: '[data-tour="lowstock"]',
    title: "Low stock alerts",
    body: "When a product is running low, we'll flag it here so you never lose a sale from being sold out.",
    placement: "top",
  },
  {
    id: "money-trail",
    selector: '[data-tour="money-trail"]',
    title: "The money trail",
    body: "For each order, see exactly how the money moves: buyer pays, commission is taken, then it settles to your MoMo.",
    placement: "top",
  },
  {
    id: "orders",
    selector: '[data-tour="orders"]',
    title: "Recent orders",
    body: "Your latest orders at a glance. Tap View all for the full list with filters and delivery status.",
    placement: "top",
  },
  {
    id: "finish",
    selector: null,
    title: "You're all set 🎉",
    body: "That's it. If you ever get stuck, the Help menu (bottom of the sidebar) has the tour, tips, and support chat.",
    placement: "center",
  },
];
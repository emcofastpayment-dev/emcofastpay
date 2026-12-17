// src/data/careers.js

/* ================================================================
   Teams — the grouping used in the open-roles section. `slug` is
   stable; `name` is what shows in the UI.

   If you ever add a role to a team that isn't listed here, it won't
   render — that's intentional, so the page can't accidentally show
   orphan roles.
   ================================================================ */
export const TEAMS = [
  {
    slug: "engineering",
    name: "Engineering",
    description:
      "Backend, frontend, mobile, payments, infrastructure. We build for low-bandwidth, mobile-first, offline-tolerant commerce.",
  },
  {
    slug: "design",
    name: "Design",
    description:
      "Product design, brand, and the small details that make a seller's first sale feel possible.",
  },
  {
    slug: "growth",
    name: "Growth & Marketing",
    description:
      "Seller acquisition, content, partnerships, community. We care about the seller who's still on WhatsApp DMs, not the one already on Shopify.",
  },
  {
    slug: "operations",
    name: "Operations & Support",
    description:
      "Seller success, payments ops, trust & safety, and the people who answer the phone when something breaks.",
  },
];

/* ================================================================
   Benefits. Real, honest list — no "unlimited PTO" for a small
   team, no "free snacks" as if that were a benefit. Each entry has
   a title and a short body. `icon` is a lucide-react component.
   ================================================================ */
export const BENEFITS = [
  {
    title: "Health cover for you and your family",
    body: "Private health insurance through a Ghanaian provider, covering you, a spouse, and up to three dependents. Starts on day one.",
    icon: "Heart",
  },
  {
    title: "25 days of paid leave, plus public holidays",
    body: "Not 'unlimited' — an actual number, tracked, and encouraged. We close the office for the last week of December.",
    icon: "CalendarDays",
  },
  {
    title: "Equipment you actually want to use",
    body: "A laptop of your choice up to GHS 12,000, plus a GHS 2,000 home-office setup budget in your first month. Yours to keep after two years.",
    icon: "Laptop",
  },
  {
    title: "Learning budget, no approval needed",
    body: "GHS 4,000 per year for courses, books, conferences, or anything that makes you better at your job. Receipt, done.",
    icon: "BookOpen",
  },
  {
    title: "Real equity, not a lottery ticket",
    body: "Every full-time role gets stock options with a standard four-year vest and a one-year cliff. We'll show you the cap table before you sign.",
    icon: "TrendingUp",
  },
  {
    title: "Hybrid by default, remote when it matters",
    body: "Our office is in Accra. We work from it three days a week and from wherever you are the other two. Fully remote is available for engineering roles.",
    icon: "MapPin",
  },
];

/* ================================================================
   Hiring process. Numbered, in order. Used by the "How we hire"
   section. Keep this honest — candidates notice when a company
   promises four steps and takes nine.
   ================================================================ */
export const HIRING_STEPS = [
  {
    number: "01",
    title: "You apply",
    body: "Fill in the form or email your CV. A real person reads every application — usually within 5 working days.",
  },
  {
    number: "02",
    title: "Intro call (30 min)",
    body: "A conversation with the hiring manager. We tell you what the role is, what it isn't, and what success looks like at 90 days. You ask us anything.",
  },
  {
    number: "03",
    title: "Paid take-home or live session",
    body: "For most roles, a short, paid exercise based on real work you'd do here. Never more than 4 hours. We don't ask for free labour.",
  },
  {
    number: "04",
    title: "Team interviews",
    body: "Two conversations with people you'd work with. One is technical, one is about how you collaborate. No brain teasers, no whiteboard theatre.",
  },
  {
    number: "05",
    title: "Reference and offer",
    body: "Two references, a written offer with salary, equity, and start date. We aim for a decision within 10 working days of your first call.",
  },
];

/* ================================================================
   Open roles. `team` must match a TEAMS slug above.
   `location` is one of: "Accra, Ghana" | "Remote (Ghana)" | "Remote (Africa)"
   `type` is one of: "Full-time" | "Contract" | "Internship"
   `postedAt` is an ISO date; used for the "New" badge if < 14 days.
   `applyUrl` is a mailto: or an external form URL. If empty, the
   card shows an "Email us" mailto with the subject prefilled.
   ================================================================ */
export const ROLES = [
  {
    id: "senior-backend-engineer",
    title: "Senior Backend Engineer",
    team: "engineering",
    location: "Remote (Africa)",
    type: "Full-time",
    postedAt: "2025-03-20",
    summary:
      "Own the payments and payouts backend — Paystack integration, MoMo settlement, reconciliation, and the ledger that keeps sellers' money safe.",
    applyUrl: "",
  },
  {
    id: "product-designer",
    title: "Product Designer",
    team: "design",
    location: "Accra, Ghana",
    type: "Full-time",
    postedAt: "2025-03-15",
    summary:
      "Design the seller dashboard, storefront, and checkout. You'll spend more time watching sellers use the product than in Figma.",
    applyUrl: "",
  },
  {
    id: "seller-success-lead",
    title: "Seller Success Lead",
    team: "operations",
    location: "Accra, Ghana",
    type: "Full-time",
    postedAt: "2025-03-10",
    summary:
      "Run onboarding for new sellers, own the WhatsApp support queue, and turn the top 20 sellers into case studies we can learn from.",
    applyUrl: "",
  },
  {
    id: "content-marketing-manager",
    title: "Content Marketing Manager",
    team: "growth",
    location: "Remote (Ghana)",
    type: "Full-time",
    postedAt: "2025-03-05",
    summary:
      "Own the Emco Blog, the newsletter, and the seller stories we publish. You'll write more than you'll schedule.",
    applyUrl: "",
  },
];

/* ================================================================
   Helpers. Kept here so pages don't need to duplicate the logic.
   ================================================================ */
export const getTeam = (slug) => TEAMS.find((t) => t.slug === slug) || null;

export const rolesByTeam = () => {
  const grouped = {};
  TEAMS.forEach((t) => {
    grouped[t.slug] = ROLES.filter((r) => r.team === t.slug);
  });
  return grouped;
};

export const isNewRole = (role, days = 14) => {
  if (!role?.postedAt) return false;
  const posted = new Date(role.postedAt).getTime();
  if (Number.isNaN(posted)) return false;
  return Date.now() - posted < days * 24 * 60 * 60 * 1000;
};

export const formatPostedDate = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

export const HIRING_EMAIL = "careers@emco.shop";
// src/pages/seller/SellerDashboard.jsx
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Store,
  Package,
  Wallet,
  Truck,
  Plus,
  ArrowRight,
  Crown,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Circle,
  ExternalLink,
  Sparkles,
  Settings,
  BarChart3,
  Copy,
  Check,
  Receipt,
  CreditCard,
  Users,
  TrendingUp,
  Share2,
  X,
  Target,
  ArrowUpRight,
  ArrowDownRight,
  Boxes,
  LifeBuoy,
  MapPin,
  Heart,
  Loader2,
  Zap,
  Banknote,
  CalendarDays,
  CalendarRange,
  CalendarCheck,
  Gift,
  RefreshCw,
  Info,
} from "lucide-react";
import { FaWhatsapp, FaInstagram, FaTiktok, FaXTwitter } from "react-icons/fa6";

import StatCard from "../../components/ui/StatCard";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import EmptyState from "../../components/ui/EmptyState";
import DataTable from "../../components/ui/DataTable";
import Button from "../../components/ui/Button";
import Tour from "../../components/layout/Tour";
import { SELLER_TOUR_STEPS } from "../../lib/tourSteps";
import SuccessPlanCard from "../../components/seller/SuccessPlanCard";
import {
  buildSuccessPlan,
  getChannelSuggestions,
  getRegionTip,
} from "../../lib/successPlan";
import {
  currentUser,
  listStoresBySeller,
  listOrdersBySeller,
  getPaymentHistory,
  getSellerPayoutBalance,
  getSellerGoal,
  setSellerGoal,
  getLowStockProducts,
  getTourState,
  setTourState,
  pushNotification,
  updateStore,
  getReferralSummary,
} from "../../lib/store";
import {
  getPlan,
  planLabel,
  commissionLabel,
  daysRemaining,
  effectivePlanId,
  isPlanExpired,
  BRAND,
} from "../../lib/brand";
import { ghs, relativeTime } from "../../lib/format";

/* ================================================================
   PERIOD MATH — single source of truth
   ================================================================
     Today     : [00:00 today, now)
     This Week : [Monday 00:00 of current week, now)
     This Month: [1st of month 00:00, now)
     This Year : [Jan 1 00:00, now)
   ================================================================ */

function startOfDay(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function startOfWeek(d = new Date()) {
  const x = startOfDay(d);
  const dow = x.getDay();
  const offset = dow === 0 ? 6 : dow - 1;
  x.setDate(x.getDate() - offset);
  return x;
}
function startOfMonth(d = new Date()) {
  const x = startOfDay(d);
  x.setDate(1);
  return x;
}
function startOfYear(d = new Date()) {
  const x = startOfDay(d);
  x.setMonth(0, 1);
  return x;
}

function periodWindows(now = new Date()) {
  const todayStart = startOfDay(now);
  const weekStart = startOfWeek(now);
  const monthStart = startOfMonth(now);
  const yearStart = startOfYear(now);

  const prevTodayStart = new Date(todayStart); prevTodayStart.setDate(prevTodayStart.getDate() - 1);
  const prevWeekStart = new Date(weekStart); prevWeekStart.setDate(prevWeekStart.getDate() - 7);
  const prevMonthStart = new Date(monthStart); prevMonthStart.setMonth(prevMonthStart.getMonth() - 1);
  const prevMonthEnd = new Date(monthStart);
  const prevYearStart = new Date(yearStart); prevYearStart.setFullYear(prevYearStart.getFullYear() - 1);
  const prevYearEnd = new Date(yearStart);

  return {
    today:     { start: todayStart, end: now,  prevStart: prevTodayStart, prevEnd: todayStart },
    week:      { start: weekStart,  end: now,  prevStart: prevWeekStart,  prevEnd: weekStart },
    month:     { start: monthStart, end: now,  prevStart: prevMonthStart, prevEnd: prevMonthEnd },
    year:      { start: yearStart,  end: now,  prevStart: prevYearStart,  prevEnd: prevYearEnd },
  };
}

function inWindow(ts, start, end) {
  const t = new Date(ts).getTime();
  return t >= start.getTime() && t < end.getTime();
}

function summarizeWindow(orders, start, end) {
  let revenue = 0;
  let commission = 0;
  let count = 0;
  for (const o of orders) {
    if (!inWindow(o.createdAt, start, end)) continue;
    count += 1;
    revenue += Number(o.sellerPayoutGHS || 0);
    commission += Number(o.commissionGHS || 0);
  }
  return { revenue, commission, count };
}

function pctDelta(current, previous) {
  const c = Number(current) || 0;
  const p = Number(previous) || 0;
  if (p === 0) return c === 0 ? 0 : 100;
  return Math.round(((c - p) / p) * 100);
}

/* ================================================================
   CHART BUCKETING
   ================================================================ */

function buildDayBuckets(orders, days) {
  const now = new Date();
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const start = startOfDay(new Date(now.getTime() - i * 86_400_000));
    const end = new Date(start.getTime() + 86_400_000);
    out.push({
      label: start.toLocaleDateString("en-GH", { weekday: "short" }).slice(0, 3),
      start, end, revenue: 0, orders: 0,
    });
  }
  for (const o of orders) {
    const t = new Date(o.createdAt).getTime();
    for (const b of out) {
      if (t >= b.start.getTime() && t < b.end.getTime()) {
        b.revenue += Number(o.sellerPayoutGHS || 0);
        b.orders += 1;
        break;
      }
    }
  }
  return out;
}

function buildWeekBuckets(orders, weeks) {
  const now = new Date();
  const currentWeekStart = startOfWeek(now);
  const out = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = new Date(currentWeekStart);
    start.setDate(start.getDate() - i * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    out.push({ label: `W${weeks - i}`, start, end, revenue: 0, orders: 0 });
  }
  for (const o of orders) {
    const t = new Date(o.createdAt).getTime();
    for (const b of out) {
      if (t >= b.start.getTime() && t < b.end.getTime()) {
        b.revenue += Number(o.sellerPayoutGHS || 0);
        b.orders += 1;
        break;
      }
    }
  }
  return out;
}

function buildMonthBuckets(orders, months) {
  const now = new Date();
  const out = [];
  for (let i = months - 1; i >= 0; i--) {
    const start = new Date(now.getFullYear(), now.getMonth() - i, 1, 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1, 0, 0, 0, 0);
    out.push({
      label: start.toLocaleDateString("en-GH", { month: "short" }),
      start, end, revenue: 0, orders: 0,
    });
  }
  for (const o of orders) {
    const t = new Date(o.createdAt).getTime();
    for (const b of out) {
      if (t >= b.start.getTime() && t < b.end.getTime()) {
        b.revenue += Number(o.sellerPayoutGHS || 0);
        b.orders += 1;
        break;
      }
    }
  }
  return out;
}

function buildChannelSplit(orders) {
  const counts = orders.reduce((acc, o) => {
    const k = o.channel || o.source || "Direct";
    acc[k] = (acc[k] || 0) + 1;
    return acc;
  }, {});
  const palette = {
    WhatsApp: "#25D366",
    Instagram: "#E1306C",
    TikTok: "#111111",
    X: "#0f172a",
    Direct: "#0284c7",
    Other: "#64748b",
  };
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([name, value]) => ({ name, value, color: palette[name] || palette.Other }));
}

/* ================================================================
   Plan feature matrix
   ================================================================ */
const PLAN_FEATURES = {
  free: [
    { icon: Store, label: "1 storefront", hint: "Upgrade to open more stores" },
    { icon: Package, label: "Up to 20 products", hint: "More on any paid plan" },
    { icon: Truck, label: "Standard delivery options", hint: "Same on every plan" },
    { icon: Wallet, label: "5% commission per sale", hint: "Drops to 4% on Daily" },
  ],
  daily: [
    { icon: Store, label: "1 storefront", hint: "Same as Free" },
    { icon: Package, label: "Up to 20 products", hint: "" },
    { icon: BarChart3, label: "Order analytics", hint: "See what sells" },
    { icon: Wallet, label: "4% commission", hint: "Save 1% per sale" },
  ],
  weekly: [
    { icon: Store, label: "3 storefronts", hint: "Room to grow" },
    { icon: Package, label: "Up to 50 products", hint: "" },
    { icon: BarChart3, label: "Order analytics", hint: "" },
    { icon: Wallet, label: "3% commission", hint: "You keep 97%" },
  ],
  monthly: [
    { icon: Store, label: "10 storefronts", hint: "" },
    { icon: Package, label: "Unlimited products", hint: "" },
    { icon: BarChart3, label: "Advanced analytics", hint: "Revenue trends" },
    { icon: Sparkles, label: "Priority support", hint: "Faster replies" },
    { icon: Wallet, label: "2% commission", hint: "You keep 98%" },
  ],
  yearly: [
    { icon: Store, label: "10 storefronts", hint: "" },
    { icon: Package, label: "Unlimited products", hint: "" },
    { icon: BarChart3, label: "Full analytics suite", hint: "Export any time" },
    { icon: Users, label: "Dedicated success manager", hint: "" },
    { icon: Wallet, label: "1% commission", hint: "You keep 99%" },
  ],
};

const TONE_CLASSES = {
  brand: "bg-brand-50 text-brand-800 border-brand-200",
  amber: "bg-amber-50 text-amber-800 border-amber-200",
  red: "bg-red-50 text-red-700 border-red-200",
};

/* ================================================================
   HELPERS
   ================================================================ */

function getNextBestAction({ stores, orders, lowStock, thisWeekCount, goal }) {
  if (stores.length === 0) {
    return {
      icon: Store, tone: "brand",
      title: "Create your first store",
      body: "Your storefront is where buyers will shop. It takes about two minutes.",
      cta: "Create store", to: "/seller/stores",
    };
  }
  const hasProducts = stores.some((s) => (s.products || []).length > 0);
  if (!hasProducts) {
    return {
      icon: Package, tone: "brand",
      title: "Add your first product",
      body: "Buyers can't buy what isn't there. Add one product, then share your link.",
      cta: "Add product", to: "#add-product",
    };
  }
  if (orders.length === 0) {
    return {
      icon: Share2, tone: "amber",
      title: "Share your store link",
      body: "Post it on WhatsApp, TikTok or Instagram. One tap and buyers can order.",
      cta: "Share now", to: "#share",
    };
  }
  if (lowStock.length > 0) {
    return {
      icon: Boxes, tone: "red",
      title: `${lowStock.length} product${lowStock.length > 1 ? "s" : ""} running low`,
      body: `${lowStock[0].productName} has ${lowStock[0].stock} left. Restock so you don't miss a sale.`,
      cta: "Update stock", to: `/seller/stores/${lowStock[0].storeSlug}`,
    };
  }
  if (goal && thisWeekCount < goal.orders) {
    const remaining = goal.orders - thisWeekCount;
    return {
      icon: Target, tone: "brand",
      title: `${remaining} more order${remaining > 1 ? "s" : ""} to hit your weekly goal`,
      body: "You're close. A story post or a WhatsApp broadcast can close the gap.",
      cta: "Share store", to: "#share",
    };
  }
  return {
    icon: TrendingUp, tone: "brand",
    title: "Steady week",
    body: "Keep the momentum. Post a fresh product photo this week.",
    cta: "Open store", to: `/seller/stores/${stores[0].slug}`,
  };
}

function getUpgradeHints({ activePlanId, stores, orders, revenue, expired }) {
  const hints = [];
  if (activePlanId === "free" || activePlanId === "daily" || expired) {
    const savedPct = 0.05 - 0.02;
    hints.push({
      icon: Crown,
      title: "Save 3% on every sale",
      body: `You're on 5% commission. Monthly keeps 98% of every sale. On ${ghs(revenue)} of revenue that's ${ghs(revenue * savedPct)} saved.`,
      cta: "Compare plans", to: "/seller/plan",
    });
  }
  if (stores.length >= 1 && (activePlanId === "free" || activePlanId === "daily")) {
    hints.push({
      icon: Store,
      title: "Open more storefronts",
      body: "Free and Daily are limited to one store. Weekly gives you three, Monthly and Yearly give you ten.",
      cta: "See store plans", to: "/seller/plan",
    });
  }
  if (orders.length >= 20 && ["free", "daily", "weekly"].includes(activePlanId)) {
    hints.push({
      icon: BarChart3,
      title: "Deeper analytics",
      body: "You've got real volume. Monthly adds revenue trends, top products and buyer insights.",
      cta: "Upgrade to Monthly", to: "/seller/plan",
    });
  }
  return hints.slice(0, 2);
}

function moneyTrailForOrder(order) {
  if (order.paymentModel === "split") {
    const settled = order.payoutStatus === "released";
    const failed = order.payoutStatus === "failed";
    return [
      {
        label: failed ? "Settlement issue — contact support"
              : settled ? "Settled to your MoMo"
              : "Paying out automatically to your MoMo",
        detail: ghs(order.sellerPayoutGHS || 0),
        tone: failed ? "warn" : settled ? "good" : "muted",
      },
      { label: "Emco commission", detail: ghs(order.commissionGHS || 0), tone: "muted" },
    ];
  }
  return [
    {
      label: order.payoutStatus === "released" ? "Released to your MoMo"
           : order.payoutStatus === "accrued"  ? "In your accrued balance"
           : "Held until delivery",
      detail: ghs(order.sellerPayoutGHS || 0),
      tone: order.payoutStatus === "released" ? "good" : "muted",
    },
    { label: "Emco commission", detail: ghs(order.commissionGHS || 0), tone: "muted" },
  ];
}

/* ================================================================
   MAIN
   ================================================================ */
export default function SellerDashboard() {
  const [user, setUser] = useState(null);
  const [stores, setStores] = useState([]);
  const [orders, setOrders] = useState([]);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [payout, setPayout] = useState({
    payoutMode: "escrow_transfer",
    pendingPayoutGHS: 0,
    minimumTransferGHS: 1,
    canWithdraw: false,
  });
  const [goal, setGoal] = useState({ orders: 10 });
  const [lowStock, setLowStock] = useState([]);
  const [referral, setReferral] = useState(null);
  const [booting, setBooting] = useState(true);
  const [tick, setTick] = useState(0);
  const [chartRange, setChartRange] = useState("7d");

  const [copiedSlug, setCopiedSlug] = useState(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [addProductOpen, setAddProductOpen] = useState(false);
  const [goalDraft, setGoalDraft] = useState(null);
  const [tourRun, setTourRun] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(false);

  /* -------- BOOT -------- */
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const u = await currentUser();
        if (!alive) return;
        if (!u) {
          window.location.href = "/login";
          return;
        }
        setUser(u);

        const [s, o, ph, balance, g, ls, refSum] = await Promise.all([
          listStoresBySeller(),
          listOrdersBySeller(),
          getPaymentHistory().catch(() => []),
          getSellerPayoutBalance().catch(() => null),
          getSellerGoal(u.email),
          getLowStockProducts(u.id, 3),
          getReferralSummary().catch(() => null),
        ]);

        if (!alive) return;
        setStores(s || []);
        setOrders(o || []);
        setPaymentHistory(ph || []);
        if (balance) {
          setPayout({
            payoutMode: balance.payoutMode || "escrow_transfer",
            pendingPayoutGHS: Number(balance.pendingPayoutGHS || 0),
            minimumTransferGHS: Number(balance.minimumTransferGHS || 1),
            canWithdraw: !!balance.canWithdraw,
          });
        }
        setGoal(g || { orders: 10 });
        setLowStock(ls || []);
        setReferral(refSum);
        setBooting(false);
      } catch (err) {
        console.error("Dashboard load error:", err);
        if (!alive) return;
        setBooting(false);
      }
    })();
    return () => { alive = false; };
  }, [tick]);

  /* -------- FAST POLL every 30s -------- */
  useEffect(() => {
    const id = setInterval(async () => {
      try {
        const [o, balance] = await Promise.all([
          listOrdersBySeller().catch(() => null),
          getSellerPayoutBalance().catch(() => null),
        ]);
        if (o) setOrders(o);
        if (balance) {
          setPayout((prev) => ({
            ...prev,
            payoutMode: balance.payoutMode || prev.payoutMode,
            pendingPayoutGHS: Number(balance.pendingPayoutGHS || 0),
            canWithdraw: !!balance.canWithdraw,
          }));
        }
      } catch { /* best effort */ }
    }, 30_000);
    return () => clearInterval(id);
  }, []);

  /* -------- SLOW POLL every 5 min -------- */
  useEffect(() => {
    const id = setInterval(async () => {
      const [refSum, ph] = await Promise.all([
        getReferralSummary().catch(() => null),
        getPaymentHistory().catch(() => null),
      ]);
      if (refSum) setReferral(refSum);
      if (ph) setPaymentHistory(ph);
    }, 5 * 60_000);
    return () => clearInterval(id);
  }, []);

  /* -------- Hooks that need user -------- */
  useEffect(() => {
    if (!user) return;
    const state = getTourState(user.email);
    const shouldAutoStart = !state.dashboardCompletedAt && !state.dashboardSkippedAt;
    if (shouldAutoStart) {
      const t = setTimeout(() => setTourRun(true), 700);
      return () => clearTimeout(t);
    }
    function onStart() { setTourRun(true); }
    window.addEventListener("tour:start", onStart);
    return () => window.removeEventListener("tour:start", onStart);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const key = `seller_welcome_dismissed:${user.email}`;
    if (!localStorage.getItem(key)) {
      const t = setTimeout(() => setWelcomeOpen(true), 400);
      return () => clearTimeout(t);
    }
  }, [user]);

  /* ================================================================
     DERIVED (all hooks must run before early returns)
     ================================================================ */
  const successPlan = useMemo(
    () => (user ? buildSuccessPlan({ user, stores, orders }) : []),
    [user, stores, orders]
  );
  const channelTips = useMemo(() => (user ? getChannelSuggestions(user) : []), [user]);
  const regionTip = useMemo(() => (user ? getRegionTip(user) : null), [user]);

  const now = useMemo(() => new Date(), [tick]);
  const windows = useMemo(() => periodWindows(now), [now]);

  const periodStats = useMemo(() => {
    const today = summarizeWindow(orders, windows.today.start, windows.today.end);
    const todayPrev = summarizeWindow(orders, windows.today.prevStart, windows.today.prevEnd);
    const week = summarizeWindow(orders, windows.week.start, windows.week.end);
    const weekPrev = summarizeWindow(orders, windows.week.prevStart, windows.week.prevEnd);
    const month = summarizeWindow(orders, windows.month.start, windows.month.end);
    const monthPrev = summarizeWindow(orders, windows.month.prevStart, windows.month.prevEnd);
    const year = summarizeWindow(orders, windows.year.start, windows.year.end);
    const yearPrev = summarizeWindow(orders, windows.year.prevStart, windows.year.prevEnd);

    return {
      today: { ...today, revenueDelta: pctDelta(today.revenue, todayPrev.revenue), ordersDelta: pctDelta(today.count, todayPrev.count) },
      week:  { ...week,  revenueDelta: pctDelta(week.revenue, weekPrev.revenue),   ordersDelta: pctDelta(week.count, weekPrev.count) },
      month: { ...month, revenueDelta: pctDelta(month.revenue, monthPrev.revenue), ordersDelta: pctDelta(month.count, monthPrev.count) },
      year:  { ...year,  revenueDelta: pctDelta(year.revenue, yearPrev.revenue),   ordersDelta: pctDelta(year.count, yearPrev.count) },
    };
  }, [orders, windows]);

  const chartBuckets = useMemo(() => {
    if (chartRange === "7d") return buildDayBuckets(orders, 7);
    if (chartRange === "30d") return buildDayBuckets(orders, 30);
    if (chartRange === "12w") return buildWeekBuckets(orders, 12);
    return buildMonthBuckets(orders, 12);
  }, [orders, chartRange]);

  const revenueSeries = useMemo(
    () => chartBuckets.map((b) => ({ label: b.label, value: b.revenue })),
    [chartBuckets]
  );
  const ordersSeries = useMemo(
    () => chartBuckets.map((b) => ({ label: b.label, orders: b.orders })),
    [chartBuckets]
  );

  const channelSplit = useMemo(() => buildChannelSplit(orders), [orders]);

  /* ================================================================
     BILLING SUMMARY — the "plan amount" the dashboard was missing
     ================================================================ */
  const billing = useMemo(() => {
    // Filter out admin overrides and free activations from "paid" sum.
    // Anything with amountGHS > 0 is a real payment.
    const paidPayments = paymentHistory.filter(
      (p) => Number(p.amountGHS || 0) > 0
    );

    const totalPaid = paidPayments.reduce(
      (s, p) => s + Number(p.amountGHS || 0),
      0
    );

    const lastPayment = paidPayments[0] || paymentHistory[0] || null;

    // Payments inside the current year — for the "This year" card.
    const yearStart = windows.year.start.getTime();
    const paidThisYear = paidPayments
      .filter((p) => {
        const t = new Date(p.createdAt || p.paidAt || 0).getTime();
        return t >= yearStart;
      })
      .reduce((s, p) => s + Number(p.amountGHS || 0), 0);

    // Payments inside the current month.
    const monthStart = windows.month.start.getTime();
    const paidThisMonth = paidPayments
      .filter((p) => {
        const t = new Date(p.createdAt || p.paidAt || 0).getTime();
        return t >= monthStart;
      })
      .reduce((s, p) => s + Number(p.amountGHS || 0), 0);

    return {
      totalPaid,
      paidThisYear,
      paidThisMonth,
      lastPayment,
      paymentCount: paidPayments.length,
    };
  }, [paymentHistory, windows]);

  /* -------- Early returns AFTER all hooks -------- */
  if (booting) {
    return (
      <div className="min-h-[60vh] grid place-items-center">
        <div className="flex items-center gap-2 text-xs text-ink-500">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading your dashboard
        </div>
      </div>
    );
  }
  if (!user) return null;

  /* -------- Derived from user -------- */
  const activePlanId = effectivePlanId(user);
  const activePlan = getPlan(activePlanId);
  const expired = isPlanExpired(user);
  const days = daysRemaining(user.planExpiresAt);
  const needsRenewal =
    activePlanId !== "free" && (expired || (days !== null && days <= 3));

  const revenue = orders.reduce((s, o) => s + Number(o.sellerPayoutGHS || 0), 0);
  const commissionPaid = orders.reduce((s, o) => s + Number(o.commissionGHS || 0), 0);
  const pendingDelivery = orders.filter(
    (o) => o.deliverySelected && o.status !== "delivered"
  ).length;

  const checklist = [
    {
      key: "profile",
      label: "Complete your payout details",
      done: !!(user.momoNumber && user.momoAccountName),
      to: "/seller/payouts",
      hint: "Add your MoMo so sales can settle to you.",
    },
    {
      key: "store",
      label: "Create your first store",
      done: stores.length > 0,
      to: "/seller/stores",
      hint: "Your storefront is where buyers shop.",
    },
    {
      key: "product",
      label: "Add at least one product",
      done: stores.some((s) => (s.products || []).length > 0),
      to: stores[0] ? `/seller/stores/${stores[0].slug}` : "/seller/stores",
      hint: "Buyers can't buy what they can't see.",
    },
  ];
  const allDone = checklist.every((c) => c.done);

  const recent = orders.slice(0, 6);
  const upgradeHints = getUpgradeHints({
    activePlanId, stores, orders, revenue, expired,
  });

  const primaryStore = stores[0];
  const primaryStoreUrl = primaryStore
    ? `${window.location.origin}/s/${primaryStore.slug}`
    : "";

  const nba = getNextBestAction({
    stores, orders, lowStock,
    thisWeekCount: periodStats.week.count,
    goal,
  });

  const lastPayment = billing.lastPayment;
  const isSplit = payout.payoutMode === "split";

  // The "plan amount" — how much this seller actually pays/paid.
  // Free plan → 0. Paid plan → plan.priceGHS. This is the number
  // that was missing from the dashboard.
  const planPriceGHS = Number(activePlan?.priceGHS || 0);
  const planInterval = activePlan?.interval || "";
  const isFreePlan = activePlanId === "free";

  /* -------- Handlers -------- */
  function copyStoreLink(slug) {
    const url = `${window.location.origin}/s/${slug}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopiedSlug(slug);
      setTimeout(() => setCopiedSlug(null), 1800);
    });
  }

  async function saveGoal() {
    if (!goalDraft || !user) return;
    try {
      await setSellerGoal(user.email, { orders: Number(goalDraft) });
      setGoal((g) => ({ ...g, orders: Number(goalDraft) }));
    } catch (err) {
      console.error("Save goal error:", err);
    }
    setGoalDraft(null);
    setTick((t) => t + 1);
  }

  function handleNbaAction() {
    if (nba.to === "#share") { setShareOpen(true); return; }
    if (nba.to === "#add-product") { setAddProductOpen(true); return; }
    window.location.href = nba.to;
  }

  function handleTourFinish() {
    if (user) setTourState(user.email, { dashboardCompletedAt: Date.now() });
    setTourRun(false);
  }
  function handleTourSkip() {
    if (user) setTourState(user.email, { dashboardSkippedAt: Date.now() });
    setTourRun(false);
  }

  function dismissWelcome() {
    if (user) localStorage.setItem(`seller_welcome_dismissed:${user.email}`, "1");
    setWelcomeOpen(false);
  }

  async function handleAddProduct(product) {
    if (!primaryStore) return;
    try {
      const { id, ...clean } = product;
      const nextProducts = [...(primaryStore.products || []), clean];
      await updateStore(primaryStore.slug, { products: nextProducts });
      await pushNotification(user.email, {
        title: "Product added",
        body: `${product.name} is now live in your store.`,
        tone: "good",
        href: `/seller/stores/${primaryStore.slug}`,
      });
    } catch (err) {
      console.error("Add product error:", err);
    }
    setAddProductOpen(false);
    setTick((t) => t + 1);
  }

  const cols = buildOrderColumns();

  return (
    <div className="space-y-6 pb-8">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-display font-semibold text-ink-900">
              Hi, {user.fullName.split(" ")[0]}
            </h1>
            <PlanPill planId={activePlanId} expired={expired} />
            <button
              onClick={() => setWelcomeOpen(true)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-600 hover:underline"
            >
              <Sparkles className="w-3 h-3" />
              What's new
            </button>
          </div>
          <p className="text-sm text-ink-500 mt-0.5">
            Here's what's happening with {user.businessName || "your store"} today.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setTick((t) => t + 1)}>
            <RefreshCw className="w-4 h-4" />
            Refresh
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setTourRun(true)}>
            <Sparkles className="w-4 h-4" />
            Tour
          </Button>
          <Link to="/seller/stores">
            <Button size="sm">
              <Plus className="w-4 h-4" />
              New store
            </Button>
          </Link>
        </div>
      </div>

      {/* EXPIRY BANNER */}
      {needsRenewal && (
        <div
          className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 ${
            expired ? "bg-red-50 border-red-200" : "bg-amber-50 border-amber-200"
          }`}
        >
          <div
            className={`w-10 h-10 rounded-full grid place-items-center flex-shrink-0 ${
              expired ? "bg-red-100 text-red-600" : "bg-amber-100 text-amber-600"
            }`}
          >
            {expired ? <AlertTriangle className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
          </div>
          <div className="flex-1 min-w-0">
            <p className={`font-medium text-sm ${expired ? "text-red-800" : "text-amber-900"}`}>
              {expired
                ? `Your ${activePlan.name} plan has expired.`
                : `Your ${activePlan.name} plan expires in ${formatCountdown(days)}.`}
            </p>
            <p className={`text-xs mt-0.5 ${expired ? "text-red-700" : "text-amber-800"}`}>
              {expired
                ? `Commission is now 5% per sale. Renew for ${ghs(planPriceGHS)} to return to ${(activePlan.commission * 100).toFixed(0)}%.`
                : `Renew now for ${ghs(planPriceGHS)} to keep ${(activePlan.commission * 100).toFixed(0)}% commission and avoid downtime.`}
            </p>
          </div>
          <Link to="/seller/plan" className="flex-shrink-0">
            <Button size="sm">
              {expired ? "Renew plan" : "Extend plan"}
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>
      )}

      {/* ============ PERIOD KPI STRIP ============ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <PeriodCard
          icon={CalendarDays}
          label="Today"
          periodStart={windows.today.start}
          revenue={periodStats.today.revenue}
          orders={periodStats.today.count}
          revenueDelta={periodStats.today.revenueDelta}
          ordersDelta={periodStats.today.ordersDelta}
        />
        <PeriodCard
          icon={CalendarRange}
          label="This week"
          periodStart={windows.week.start}
          revenue={periodStats.week.revenue}
          orders={periodStats.week.count}
          revenueDelta={periodStats.week.revenueDelta}
          ordersDelta={periodStats.week.ordersDelta}
          hint="Mon → now"
        />
        <PeriodCard
          icon={CalendarCheck}
          label="This month"
          periodStart={windows.month.start}
          revenue={periodStats.month.revenue}
          orders={periodStats.month.count}
          revenueDelta={periodStats.month.revenueDelta}
          ordersDelta={periodStats.month.ordersDelta}
        />
        <PeriodCard
          icon={TrendingUp}
          label="This year"
          periodStart={windows.year.start}
          revenue={periodStats.year.revenue}
          orders={periodStats.year.count}
          revenueDelta={periodStats.year.revenueDelta}
          ordersDelta={periodStats.year.ordersDelta}
        />
      </div>

      {/* ============ BILLING SUMMARY — the plan amount the dashboard was missing ============ */}
      <BillingSummaryCard
        plan={activePlan}
        planId={activePlanId}
        expired={expired}
        days={days}
        planPriceGHS={planPriceGHS}
        planInterval={planInterval}
        isFreePlan={isFreePlan}
        user={user}
        billing={billing}
      />

      {/* NEXT BEST ACTION */}
      <div
        data-tour="nba"
        className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 ${TONE_CLASSES[nba.tone]}`}
      >
        <div className="w-10 h-10 rounded-full bg-white/70 grid place-items-center flex-shrink-0">
          <nba.icon className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-medium text-sm">{nba.title}</p>
          <p className="text-xs mt-0.5 opacity-80">{nba.body}</p>
        </div>
        {nba.to.startsWith("#") ? (
          <button
            onClick={handleNbaAction}
            className="flex-shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 h-9 text-xs font-semibold shadow-sm hover:shadow"
          >
            {nba.cta}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <Link to={nba.to} className="flex-shrink-0">
            <button className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 h-9 text-xs font-semibold shadow-sm hover:shadow">
              {nba.cta}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </Link>
        )}
      </div>

      {/* SUCCESS PLAN */}
      <SuccessPlanCard plan={successPlan} channelTips={channelTips} regionTip={regionTip} />

      {/* HERO + SHARE */}
      <div className="grid lg:grid-cols-3 gap-4">
        <Card
          data-tour="money"
          className="lg:col-span-2 p-5 relative overflow-hidden bg-gradient-to-br from-brand-600 to-brand-500 text-white border-brand-600"
        >
          <div className="absolute inset-0 opacity-20 pointer-events-none">
            <div className="absolute -top-20 -right-20 w-56 h-56 bg-white rounded-full blur-[80px]" />
          </div>
          <div className="relative">
            <p className="text-[11px] uppercase tracking-wider font-medium text-white/80">
              Today so far
            </p>
            <p className="font-display font-semibold text-3xl sm:text-4xl mt-1">
              {ghs(periodStats.today.revenue)}
            </p>
            <p className="text-xs text-white/80 mt-1">
              {isSplit ? (
                <>
                  Paid out automatically after each sale ·{" "}
                  {user.momoNumber ? maskPhone(user.momoNumber) : "add MoMo"}
                </>
              ) : (
                <>
                  Settling to your {user.momoNetwork || "MoMo"} ·{" "}
                  {maskPhone(user.momoNumber) || "add MoMo"}
                </>
              )}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-white/10 border border-white/15 px-3 py-2">
                <p className="text-[10px] uppercase tracking-wider text-white/70">This week</p>
                <p className="font-semibold text-lg">{ghs(periodStats.week.revenue)}</p>
                <DeltaPill delta={periodStats.week.revenueDelta} label="vs last week" onDark />
              </div>
              <div className="rounded-lg bg-white/10 border border-white/15 px-3 py-2">
                <p className="text-[10px] uppercase tracking-wider text-white/70">
                  Orders this week
                </p>
                <p className="font-semibold text-lg">{periodStats.week.count}</p>
                <DeltaPill delta={periodStats.week.ordersDelta} label="vs last week" onDark />
              </div>
            </div>
          </div>
        </Card>

        <div data-tour="share">
          <ShareCard
            primaryStore={primaryStore}
            primaryStoreUrl={primaryStoreUrl}
            copied={copiedSlug === primaryStore?.slug}
            onCopy={() => primaryStore && copyStoreLink(primaryStore.slug)}
            onOpenShare={() => setShareOpen(true)}
          />
        </div>
      </div>

      {/* CHARTS */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-4 flex items-start justify-between gap-3 flex-wrap">
            <div>
              <h2 className="font-display font-semibold text-ink-900">Revenue</h2>
              <p className="text-xs text-ink-500 mt-0.5">
                Net revenue after Emco commission
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-lg border border-line-subtle p-0.5">
              {[
                { id: "7d", label: "7d" },
                { id: "30d", label: "30d" },
                { id: "12w", label: "12w" },
                { id: "12m", label: "12m" },
              ].map((r) => (
                <button
                  key={r.id}
                  onClick={() => setChartRange(r.id)}
                  className={`px-2 h-6 rounded-md text-[11px] font-medium transition ${
                    chartRange === r.id
                      ? "bg-brand-500 text-white"
                      : "text-ink-500 hover:bg-surface-sunken"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
          <AreaChartSVG data={revenueSeries} height={240} />
        </Card>

        <Card className="p-5">
          <div className="mb-4 flex items-start justify-between">
            <div>
              <h2 className="font-display font-semibold text-ink-900">Orders</h2>
              <p className="text-xs text-ink-500 mt-0.5">
                Order volume across the same range
              </p>
            </div>
            <Badge tone="neutral">
              {ordersSeries.reduce((s, w) => s + w.orders, 0)} total
            </Badge>
          </div>
          <LineChartSVG data={ordersSeries} dataKey="orders" height={240} />
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5">
          <h2 className="font-display font-semibold text-ink-900">
            Where orders come from
          </h2>
          <p className="text-xs text-ink-500 mt-0.5">Buyer channel per order</p>
          <div className="mt-2">
            <DonutSVG data={channelSplit} height={200} />
          </div>
          <ul className="mt-2 space-y-1.5">
            {channelSplit.map((c) => (
              <li key={c.name} className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 text-ink-600">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: c.color }} />
                  {c.name}
                </span>
                <span className="font-medium text-ink-900">{c.value}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card data-tour="goal" className="p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="font-display font-semibold text-ink-900 text-sm">
                Weekly goal
              </h3>
              <p className="text-[11px] text-ink-500 mt-0.5">
                {periodStats.week.count} of {goal.orders} orders this week
              </p>
            </div>
            <Target className="w-4 h-4 text-brand-600" />
          </div>
          <GoalRing current={periodStats.week.count} goal={goal.orders} />
          <div className="mt-3 flex items-center gap-2">
            {goalDraft === null ? (
              <button
                onClick={() => setGoalDraft(goal.orders)}
                className="text-[11px] font-medium text-brand-600 hover:underline"
              >
                Adjust goal
              </button>
            ) : (
              <>
                <input
                  type="number"
                  min="1"
                  value={goalDraft}
                  onChange={(e) => setGoalDraft(e.target.value)}
                  className="w-16 h-7 rounded-md border border-line-subtle px-2 text-xs"
                />
                <button onClick={saveGoal} className="text-[11px] font-semibold text-brand-600">
                  Save
                </button>
                <button onClick={() => setGoalDraft(null)} className="text-[11px] text-ink-500">
                  Cancel
                </button>
              </>
            )}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-brand-50 text-brand-700 grid place-items-center flex-shrink-0">
              <Gift className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-display font-semibold text-ink-900 text-sm">
                Refer & earn
              </h3>
              <p className="text-[11px] text-ink-500 mt-0.5">
                Invite sellers. Earn{" "}
                {referral?.rates?.planRatePct ?? 30}% of their plans and{" "}
                {referral?.rates?.orderRatePct ?? 1}% of their order fees.
              </p>
              {referral ? (
                <div className="mt-3 space-y-2">
                  <div className="rounded-lg border border-line-subtle bg-surface-base px-3 py-2">
                    <p className="text-[10px] uppercase tracking-wider text-ink-400">
                      Your code
                    </p>
                    <p className="font-mono font-semibold text-sm text-ink-900">
                      {referral.code}
                    </p>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-ink-600">
                    <span>Balance</span>
                    <span className="font-semibold text-emerald-700">
                      {ghs(referral.balanceGHS || 0)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-ink-500">
                    <span>{referral.totalReferrals || 0} signups</span>
                    <span>Min withdraw {ghs(referral.minWithdrawGHS || 20)}</span>
                  </div>
                  <Link
                    to="/seller/referrals"
                    className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 hover:underline"
                  >
                    Open referrals <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              ) : (
                <p className="text-[11px] text-ink-400 mt-3">
                  Referral details are loading. Refresh if this persists.
                </p>
              )}
            </div>
          </div>
        </Card>
      </div>

      {/* PLAN + QUICK ACTIONS */}
      <div className="grid lg:grid-cols-3 gap-4">
        <PlanCard user={user} plan={activePlan} expired={expired} days={days} />
        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <QuickAction
            icon={Plus}
            title="Create a store"
            subtitle="Launch a new storefront in minutes."
            to="/seller/stores"
          />
          <QuickAction
            icon={ExternalLink}
            title="Preview storefront"
            subtitle={primaryStore ? `/s/${primaryStore.slug}` : "No store yet. Create one."}
            to={primaryStore ? `/s/${primaryStore.slug}` : "/seller/stores"}
            external={!!primaryStore}
            onSecondary={primaryStore ? () => copyStoreLink(primaryStore.slug) : null}
            secondaryLabel={copiedSlug === primaryStore?.slug ? "Copied" : "Copy link"}
            secondaryIcon={copiedSlug === primaryStore?.slug ? Check : Copy}
          />
          <QuickAction
            icon={BarChart3}
            title="View all orders"
            subtitle={`${orders.length} orders · ${pendingDelivery} pending deliveries`}
            to="/seller/orders"
          />
          <QuickAction
            icon={Wallet}
            title="Payout details"
            subtitle={
              user.momoNumber
                ? `${user.momoNetwork} · ${maskPhone(user.momoNumber)}`
                : "Add your MoMo to receive payouts"
            }
            to="/seller/payouts"
          />
        </div>
      </div>

      {/* SUPPORT */}
      <Card data-tour="buddy" className="p-5">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-full bg-amber-50 text-amber-700 grid place-items-center flex-shrink-0">
            <LifeBuoy className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-display font-semibold text-ink-900 text-sm">
              Support buddy
            </h3>
            <p className="text-[11px] text-ink-500 mt-0.5 mb-3">
              We're one message away if you need anything.
            </p>
            <div className="flex flex-wrap gap-2 mb-3">
              {user.region && (
                <Badge tone="neutral">
                  <MapPin className="w-3 h-3 mr-1" />
                  {user.region}
                </Badge>
              )}
              {user.category && (
                <Badge tone="neutral">
                  <Store className="w-3 h-3 mr-1" />
                  {user.category}
                </Badge>
              )}
              {user.language && user.language !== "en" && (
                <Badge tone="brand">
                  <Heart className="w-3 h-3 mr-1" />
                  {languageName(user.language)}
                </Badge>
              )}
            </div>
            <a
              href={`https://wa.me/${BRAND.supportWhatsApp}?text=${encodeURIComponent(
                `Hi ${BRAND.name} support — my store is ${
                  primaryStore?.shopName || user.businessName || ""
                }`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:underline"
            >
              <FaWhatsapp className="w-3.5 h-3.5" />
              Chat with support
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </Card>

      {/* PLAN FEATURES */}
      <Card>
        <div className="px-5 py-4 border-b border-line-subtle flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-display font-semibold text-ink-900">
              Your {activePlan.name} plan includes
            </h2>
            <p className="text-xs text-ink-500 mt-0.5">
              {expired
                ? "Plan expired. You're on Free limits until you renew."
                : isFreePlan
                ? "Free plan — no monthly fee. We take 5% per sale."
                : `${ghs(planPriceGHS)} / ${planInterval} — locked-in benefits with your current subscription.`}
            </p>
          </div>
          <Link to="/seller/plan">
            <Button variant="secondary" size="sm">
              {expired ? "Renew now" : "Compare plans"}
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>
        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(PLAN_FEATURES[activePlanId] || PLAN_FEATURES.free).map((f) => (
            <div
              key={f.label}
              className="flex items-start gap-2.5 p-3 rounded-lg bg-surface-base border border-line-subtle"
            >
              <div className="w-7 h-7 rounded-md bg-brand-50 text-brand-600 grid place-items-center flex-shrink-0">
                <f.icon className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-ink-900">{f.label}</p>
                {f.hint && <p className="text-[11px] text-ink-500 mt-0.5">{f.hint}</p>}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* LOW STOCK */}
      {lowStock.length > 0 && (
        <Card data-tour="lowstock">
          <div className="px-5 py-4 border-b border-line-subtle flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Boxes className="w-4 h-4 text-amber-600" />
              <h2 className="font-display font-semibold text-ink-900">Running low</h2>
            </div>
            <span className="text-xs text-ink-500">
              {lowStock.length} product{lowStock.length > 1 ? "s" : ""}
            </span>
          </div>
          <div className="divide-y divide-line-subtle">
            {lowStock.slice(0, 4).map((p) => (
              <Link
                key={`${p.storeSlug}-${p.productId}`}
                to={`/seller/stores/${p.storeSlug}`}
                className="flex items-center gap-3 px-5 py-3 hover:bg-surface-base transition"
              >
                <div className="w-8 h-8 rounded-md bg-amber-50 text-amber-700 grid place-items-center flex-shrink-0">
                  <Boxes className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-ink-900 truncate">
                    {p.productName}
                  </p>
                  <p className="text-xs text-ink-500 truncate">{p.storeName}</p>
                </div>
                <Badge tone={p.stock === 0 ? "danger" : "warning"}>
                  {p.stock === 0 ? "Out of stock" : `${p.stock} left`}
                </Badge>
                <ArrowRight className="w-3.5 h-3.5 text-ink-300" />
              </Link>
            ))}
          </div>
        </Card>
      )}

      {/* UPGRADE HINTS */}
      {upgradeHints.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {upgradeHints.map((h) => (
            <Card
              key={h.title}
              className="p-5 relative overflow-hidden bg-ink-900 text-white border-ink-900"
            >
              <div className="absolute inset-0 opacity-20 pointer-events-none">
                <div className="absolute -top-16 -right-16 w-48 h-48 bg-brand-500 rounded-full blur-[70px]" />
              </div>
              <div className="relative">
                <div className="w-9 h-9 rounded-lg bg-white/15 grid place-items-center mb-3">
                  <h.icon className="w-4 h-4 text-brand-300" />
                </div>
                <h3 className="font-display font-semibold text-base mb-1">{h.title}</h3>
                <p className="text-xs text-white/70 leading-relaxed mb-3">{h.body}</p>
                <Link to={h.to}>
                  <button className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white text-ink-900 rounded-lg h-8 px-3 hover:bg-white/90 transition">
                    {h.cta}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* CHECKLIST */}
      {!allDone && (
        <Card>
          <div className="px-5 py-4 border-b border-line-subtle flex items-center justify-between">
            <div>
              <h2 className="font-display font-semibold text-ink-900">Finish setup</h2>
              <p className="text-xs text-ink-500 mt-0.5">
                {checklist.filter((c) => c.done).length} of {checklist.length} complete
              </p>
            </div>
            <div className="w-24 h-1.5 bg-surface-sunken rounded-full overflow-hidden">
              <div
                className="h-full bg-brand-500 transition-all"
                style={{
                  width: `${
                    (checklist.filter((c) => c.done).length / checklist.length) * 100
                  }%`,
                }}
              />
            </div>
          </div>
          <div className="p-3 space-y-1">
            {checklist.map((item) => (
              <ChecklistRow key={item.key} item={item} />
            ))}
          </div>
        </Card>
      )}

      {/* KPI STATS */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <StatCard label="Stores" value={stores.length} icon={Store} />
        <StatCard label="Orders" value={orders.length} icon={Package} />
        <StatCard label="Net revenue" value={ghs(revenue)} icon={Wallet} />
        <StatCard
          label={isSplit ? "Settling" : "Pending payout"}
          value={ghs(payout.pendingPayoutGHS)}
          icon={isSplit ? Zap : Banknote}
        />
        <StatCard label="Pending deliveries" value={pendingDelivery} icon={Truck} />
        <Link to="/seller/payments" className="block">
          <StatCard
            label="Plan paid (lifetime)"
            value={ghs(billing.totalPaid)}
            icon={CreditCard}
          />
        </Link>
      </div>

      {/* LAST PAYMENT */}
      {lastPayment && (
        <Card className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-brand-50 text-brand-600 grid place-items-center flex-shrink-0">
              <Receipt className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink-900">
                Last payment: {ghs(lastPayment.amountGHS)}
              </p>
              <p className="text-xs text-ink-500 truncate">
                {lastPayment.planName || lastPayment.planId || "Plan"} ·{" "}
                {relativeTime(lastPayment.createdAt || lastPayment.paidAt)}
                {lastPayment.reference ? ` · ref ${lastPayment.reference.slice(-8)}` : ""}
              </p>
            </div>
          </div>
          <Link to="/seller/payments">
            <Button variant="secondary" size="sm">
              View history
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </Card>
      )}

      {/* REVENUE BREAKDOWN */}
      {orders.length > 0 && (
        <div className="grid sm:grid-cols-3 gap-4">
          <Card className="p-5">
            <p className="text-xs text-ink-500 mb-1">Gross sales</p>
            <p className="font-display font-semibold text-xl text-ink-900">
              {ghs(revenue + commissionPaid)}
            </p>
            <p className="text-[11px] text-ink-400 mt-1">Total paid by buyers</p>
          </Card>
          <Card className="p-5">
            <p className="text-xs text-ink-500 mb-1">Commission paid</p>
            <p className="font-display font-semibold text-xl text-ink-900">
              {ghs(commissionPaid)}
            </p>
            <p className="text-[11px] text-ink-400 mt-1">{commissionLabel(activePlanId)}</p>
          </Card>
          <Card className="p-5">
            <p className="text-xs text-ink-500 mb-1">You kept</p>
            <p className="font-display font-semibold text-xl text-brand-700">{ghs(revenue)}</p>
            <p className="text-[11px] text-ink-400 mt-1">
              {isSplit ? "Auto-paid by Emco" : "Settled to your MoMo"}
            </p>
          </Card>
        </div>
      )}

      {/* MONEY TRAIL */}
      {recent.length > 0 && (
        <Card data-tour="money-trail">
          <div className="px-5 py-4 border-b border-line-subtle flex items-center justify-between">
            <div>
              <h2 className="font-display font-semibold">Where your money goes</h2>
              <p className="text-xs text-ink-500 mt-0.5">
                Each sale, broken down step by step.
              </p>
            </div>
            <Link
              to="/seller/orders"
              className="text-sm text-brand-600 hover:underline font-medium"
            >
              All orders
            </Link>
          </div>
          <div className="p-5 space-y-4">
            {recent.slice(0, 3).map((o) => (
              <div key={o.id || o._id}>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-medium text-ink-900">{o.productName}</p>
                  <span className="text-[11px] text-ink-400">
                    {relativeTime(o.createdAt)}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {moneyTrailForOrder(o).map((ev, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-xs text-ink-600">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          ev.tone === "warn"
                            ? "bg-amber-500"
                            : ev.tone === "good"
                            ? "bg-brand-500"
                            : "bg-ink-300"
                        }`}
                      />
                      <span className="flex-1">{ev.label}</span>
                      {ev.detail && <span className="text-ink-400">{ev.detail}</span>}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* RECENT ORDERS */}
      <Card data-tour="orders">
        <div className="px-5 py-4 border-b border-line-subtle flex items-center justify-between">
          <h2 className="font-display font-semibold">Recent orders</h2>
          <Link
            to="/seller/orders"
            className="text-sm text-brand-600 hover:underline font-medium"
          >
            View all
          </Link>
        </div>
        {recent.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No orders yet"
            body="Share your store link on Instagram, TikTok or WhatsApp. Your first order is closer than you think."
            action={
              stores.length === 0 ? (
                <Link to="/seller/stores">
                  <Button>Create a store</Button>
                </Link>
              ) : null
            }
          />
        ) : (
          <DataTable columns={cols} rows={recent} />
        )}
      </Card>

      {/* MODALS */}
      {shareOpen && primaryStore && (
        <ShareModal
          url={primaryStoreUrl}
          onClose={() => setShareOpen(false)}
          onCopied={() => {
            setCopiedSlug(primaryStore.slug);
            setTimeout(() => setCopiedSlug(null), 1800);
          }}
          copied={copiedSlug === primaryStore.slug}
          shopName={primaryStore.shopName}
        />
      )}
      {addProductOpen && primaryStore && (
        <AddProductModal
          store={primaryStore}
          onClose={() => setAddProductOpen(false)}
          onAdd={handleAddProduct}
        />
      )}
      {welcomeOpen && (
        <WelcomeModal
          user={user}
          onClose={dismissWelcome}
          onStartTour={() => {
            dismissWelcome();
            setTourRun(true);
          }}
        />
      )}

      <Tour
        steps={SELLER_TOUR_STEPS}
        run={tourRun}
        onFinish={handleTourFinish}
        onSkip={handleTourSkip}
      />
    </div>
  );
}

/* ================================================================
   BILLING SUMMARY CARD — the missing "plan amount" view
   ================================================================ */
function BillingSummaryCard({
  plan,
  planId,
  expired,
  days,
  planPriceGHS,
  planInterval,
  isFreePlan,
  user,
  billing,
}) {
  const isPaid = !isFreePlan && !expired;

  // Price to display on the "current plan" tile.
  const currentPriceLabel = isFreePlan
    ? "Free"
    : expired
    ? "Expired"
    : ghs(planPriceGHS);

  // Renewal display — when the plan will charge again.
  const nextChargeLabel = isFreePlan
    ? "No charge"
    : !user.planExpiresAt
    ? "—"
    : new Date(user.planExpiresAt).toLocaleDateString("en-GH", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3 flex-wrap mb-4">
        <div>
          <h2 className="font-display font-semibold text-ink-900">
            Billing summary
          </h2>
          <p className="text-xs text-ink-500 mt-0.5">
            What you're on, what you've paid, and what's next.
          </p>
        </div>
        <Link to="/seller/plan">
          <Button variant="secondary" size="sm">
            Manage plan
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Current plan amount */}
        <div className="rounded-xl border border-line-subtle bg-surface-base p-4">
          <div className="flex items-center gap-1.5 mb-1.5">
            <Crown
              className={`w-3.5 h-3.5 ${
                isPaid ? "text-brand-600" : "text-ink-400"
              }`}
            />
            <p className="text-[10px] uppercase tracking-wider font-semibold text-ink-500">
              Current plan
            </p>
          </div>
          <p
            className={`font-display font-semibold text-xl ${
              expired
                ? "text-red-600"
                : isPaid
                ? "text-ink-900"
                : "text-ink-700"
            }`}
          >
            {currentPriceLabel}
          </p>
          <p className="text-[11px] text-ink-500 mt-0.5">
            {isFreePlan
              ? `${plan.name} plan · 5% commission`
              : expired
              ? `Was ${plan.name} · ${planPriceGHS > 0 ? ghs(planPriceGHS) : "—"} / ${planInterval}`
              : `${plan.name} plan · ${ghs(planPriceGHS)} / ${planInterval}`}
          </p>
        </div>

        {/* Next renewal */}
        <div className="rounded-xl border border-line-subtle bg-surface-base p-4">
          <div className="flex items-center gap-1.5 mb-1.5">
            <Clock className="w-3.5 h-3.5 text-ink-400" />
            <p className="text-[10px] uppercase tracking-wider font-semibold text-ink-500">
              {expired ? "Expired on" : "Next renewal"}
            </p>
          </div>
          <p className="font-display font-semibold text-xl text-ink-900">
            {nextChargeLabel}
          </p>
          <p className="text-[11px] text-ink-500 mt-0.5">
            {isFreePlan
              ? "Nothing to renew"
              : expired
              ? `Renew for ${ghs(planPriceGHS)} to reactivate`
              : days !== null && days <= 3
              ? `In ${formatCountdown(days)} — renew soon`
              : `${formatCountdown(days)} remaining`}
          </p>
        </div>

        {/* Paid this month / year */}
        <div className="rounded-xl border border-line-subtle bg-surface-base p-4">
          <div className="flex items-center gap-1.5 mb-1.5">
            <Receipt className="w-3.5 h-3.5 text-ink-400" />
            <p className="text-[10px] uppercase tracking-wider font-semibold text-ink-500">
              Paid this month
            </p>
          </div>
          <p className="font-display font-semibold text-xl text-ink-900">
            {ghs(billing.paidThisMonth)}
          </p>
          <p className="text-[11px] text-ink-500 mt-0.5">
            {ghs(billing.paidThisYear)} this year
          </p>
        </div>

        {/* Lifetime */}
        <div className="rounded-xl border border-line-subtle bg-surface-base p-4">
          <div className="flex items-center gap-1.5 mb-1.5">
            <CreditCard className="w-3.5 h-3.5 text-ink-400" />
            <p className="text-[10px] uppercase tracking-wider font-semibold text-ink-500">
              Lifetime plan spend
            </p>
          </div>
          <p className="font-display font-semibold text-xl text-ink-900">
            {ghs(billing.totalPaid)}
          </p>
          <p className="text-[11px] text-ink-500 mt-0.5">
            {billing.paymentCount} payment{billing.paymentCount === 1 ? "" : "s"}
            {billing.lastPayment?.createdAt
              ? ` · last ${relativeTime(billing.lastPayment.createdAt)}`
              : ""}
          </p>
        </div>
      </div>
    </Card>
  );
}

/* ================================================================
   PERIOD CARD
   ================================================================ */
function PeriodCard({
  icon: Icon, label, periodStart, revenue, orders, revenueDelta, ordersDelta, hint,
}) {
  const sub = useMemo(() => {
    if (hint) return hint;
    if (!periodStart) return "";
    const d = new Date(periodStart);
    if (label === "Today") {
      return d.toLocaleDateString("en-GH", { weekday: "short", day: "numeric" });
    }
    if (label === "This month") {
      return d.toLocaleDateString("en-GH", { month: "long" });
    }
    if (label === "This year") {
      return String(d.getFullYear());
    }
    return "";
  }, [periodStart, label, hint]);

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-brand-50 text-brand-600 grid place-items-center">
            <Icon className="w-3.5 h-3.5" />
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider font-semibold text-ink-500">
              {label}
            </p>
            {sub && (
              <p className="text-[10px] text-ink-400 flex items-center gap-1">
                <Info className="w-2.5 h-2.5" />
                {sub}
              </p>
            )}
          </div>
        </div>
      </div>
      <p className="font-display font-semibold text-xl text-ink-900">
        {ghs(revenue)}
      </p>
      <div className="flex items-center gap-2 mt-1">
        <DeltaPill delta={revenueDelta} label="revenue" />
        <span className="text-[10px] text-ink-300">·</span>
        <span className="text-[11px] text-ink-500">
          {orders} order{orders === 1 ? "" : "s"}
        </span>
        <DeltaPill delta={ordersDelta} label="" />
      </div>
    </Card>
  );
}

/* ================================================================
   CHARTS
   ================================================================ */
function AreaChartSVG({ data, height = 240 }) {
  const [hover, setHover] = useState(null);
  const W = 640;
  const H = height;
  const PAD_L = 44;
  const PAD_R = 12;
  const PAD_T = 12;
  const PAD_B = 32;
  const innerW = W - PAD_L - PAD_R;
  const innerH = H - PAD_T - PAD_B;

  const values = data.map((d) => d.value);
  const max = Math.max(...values, 1);
  const niceMax = niceCeil(max);

  const pts = data.map((d, i) => {
    const x = PAD_L + (i / Math.max(1, data.length - 1)) * innerW;
    const y = PAD_T + innerH - (d.value / niceMax) * innerH;
    return [x, y, d];
  });

  const pathD = smoothPath(pts);
  const areaD =
    pts.length > 0
      ? `${pathD} L ${pts[pts.length - 1][0]} ${PAD_T + innerH} L ${pts[0][0]} ${PAD_T + innerH} Z`
      : "";

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    v: niceMax * t,
    y: PAD_T + innerH - t * innerH,
  }));

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.30" />
            <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={PAD_L} x2={W - PAD_R} y1={t.y} y2={t.y} stroke="#e5e7eb" strokeDasharray="3 3" />
            <text x={PAD_L - 6} y={t.y + 4} textAnchor="end" fontSize="10" fill="#94a3b8">
              {compactGHS(t.v)}
            </text>
          </g>
        ))}
        {areaD && <path d={areaD} fill="url(#areaGrad)" />}
        {pathD && (
          <path d={pathD} fill="none" stroke="#0284c7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        )}
        {pts.map((p, i) => (
          <text key={i} x={p[0]} y={H - 10} textAnchor="middle" fontSize="10" fill="#64748b">
            {p[2].label}
          </text>
        ))}
        {pts.map((p, i) => {
          const w = innerW / Math.max(1, data.length);
          const x0 = PAD_L + i * w - w / 2;
          return (
            <rect
              key={`h${i}`} x={Math.max(PAD_L, x0)} y={PAD_T}
              width={Math.min(w, PAD_R + PAD_L + innerW - x0)}
              height={innerH} fill="transparent"
              onMouseEnter={() => setHover(i)}
            />
          );
        })}
        {hover !== null && pts[hover] && (
          <g pointerEvents="none">
            <line x1={pts[hover][0]} x2={pts[hover][0]} y1={PAD_T} y2={PAD_T + innerH}
              stroke="#0284c7" strokeDasharray="3 3" opacity="0.4" />
            <circle cx={pts[hover][0]} cy={pts[hover][1]} r="4" fill="#0284c7" stroke="#ffffff" strokeWidth="2" />
            <TooltipSVG
              x={pts[hover][0]} y={pts[hover][1]}
              text={`${pts[hover][2].label}: ${ghs(pts[hover][2].value)}`}
              W={W}
            />
          </g>
        )}
      </svg>
    </div>
  );
}

function LineChartSVG({ data, dataKey, height = 240 }) {
  const [hover, setHover] = useState(null);
  const W = 640;
  const H = height;
  const PAD_L = 40;
  const PAD_R = 12;
  const PAD_T = 12;
  const PAD_B = 32;
  const innerW = W - PAD_L - PAD_R;
  const innerH = H - PAD_T - PAD_B;

  const values = data.map((d) => d[dataKey] || 0);
  const max = Math.max(...values, 1);
  const niceMax = niceCeil(max);

  const pts = data.map((d, i) => {
    const x = PAD_L + (i / Math.max(1, data.length - 1)) * innerW;
    const y = PAD_T + innerH - ((d[dataKey] || 0) / niceMax) * innerH;
    return [x, y, d];
  });

  const pathD = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p[0]} ${p[1]}`).join(" ");

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    v: niceMax * t,
    y: PAD_T + innerH - t * innerH,
  }));

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" onMouseLeave={() => setHover(null)}>
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={PAD_L} x2={W - PAD_R} y1={t.y} y2={t.y} stroke="#e5e7eb" strokeDasharray="3 3" />
            <text x={PAD_L - 6} y={t.y + 4} textAnchor="end" fontSize="10" fill="#94a3b8">
              {Math.round(t.v)}
            </text>
          </g>
        ))}
        {pathD && (
          <path d={pathD} fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        )}
        {pts.map((p, i) => (
          <circle key={i} cx={p[0]} cy={p[1]} r={3} fill="#10b981" stroke="#ffffff" strokeWidth="1.5" />
        ))}
        {pts.map((p, i) => (
          <text key={i} x={p[0]} y={H - 10} textAnchor="middle" fontSize="10" fill="#64748b">
            {p[2].label}
          </text>
        ))}
        {pts.map((p, i) => {
          const w = innerW / Math.max(1, data.length);
          const x0 = PAD_L + i * w - w / 2;
          return (
            <rect
              key={`h${i}`} x={Math.max(PAD_L, x0)} y={PAD_T}
              width={Math.min(w, PAD_R + PAD_L + innerW - x0)}
              height={innerH} fill="transparent"
              onMouseEnter={() => setHover(i)}
            />
          );
        })}
        {hover !== null && pts[hover] && (
          <g pointerEvents="none">
            <line x1={pts[hover][0]} x2={pts[hover][0]} y1={PAD_T} y2={PAD_T + innerH}
              stroke="#10b981" strokeDasharray="3 3" opacity="0.4" />
            <circle cx={pts[hover][0]} cy={pts[hover][1]} r="5" fill="#10b981" stroke="#ffffff" strokeWidth="2" />
            <TooltipSVG
              x={pts[hover][0]} y={pts[hover][1]}
              text={`${pts[hover][2].label}: ${pts[hover][2][dataKey]} orders`}
              W={W}
            />
          </g>
        )}
      </svg>
    </div>
  );
}

function DonutSVG({ data, height = 200 }) {
  const [hover, setHover] = useState(null);
  const total = data.reduce((s, d) => s + d.value, 0);
  const cx = height / 2;
  const cy = height / 2;
  const R = height / 2 - 12;
  const r = R * 0.62;

  if (total === 0) {
    return (
      <div className="grid place-items-center text-xs text-ink-400" style={{ height }}>
        No channel data yet
      </div>
    );
  }

  let acc = 0;
  const arcs = data.map((d) => {
    const startAngle = (acc / total) * Math.PI * 2 - Math.PI / 2;
    acc += d.value;
    const endAngle = (acc / total) * Math.PI * 2 - Math.PI / 2;
    const gap = 0.02;
    const a0 = startAngle + gap / 2;
    const a1 = endAngle - gap / 2;
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const x0 = cx + R * Math.cos(a0);
    const y0 = cy + R * Math.sin(a0);
    const x1 = cx + R * Math.cos(a1);
    const y1 = cy + R * Math.sin(a1);
    const xi0 = cx + r * Math.cos(a0);
    const yi0 = cy + r * Math.sin(a0);
    const xi1 = cx + r * Math.cos(a1);
    const yi1 = cy + r * Math.sin(a1);
    const d_ = [
      `M ${x0} ${y0}`,
      `A ${R} ${R} 0 ${large} 1 ${x1} ${y1}`,
      `L ${xi1} ${yi1}`,
      `A ${r} ${r} 0 ${large} 0 ${xi0} ${yi0}`,
      "Z",
    ].join(" ");
    return { d: d_, color: d.color, name: d.name, value: d.value };
  });

  const center = hover !== null ? data[hover] : null;

  return (
    <div className="w-full flex justify-center">
      <svg viewBox={`0 0 ${height} ${height}`} style={{ width: height, height }} onMouseLeave={() => setHover(null)}>
        {arcs.map((a, i) => (
          <path
            key={i} d={a.d} fill={a.color}
            opacity={hover === null || hover === i ? 1 : 0.55}
            onMouseEnter={() => setHover(i)}
          />
        ))}
        <text x={cx} y={cy - 2} textAnchor="middle" fontSize="20" fontWeight="600" fill="#0f172a">
          {center ? center.value : total}
        </text>
        <text x={cx} y={cy + 16} textAnchor="middle" fontSize="10" fill="#64748b">
          {center ? center.name : "total orders"}
        </text>
      </svg>
    </div>
  );
}

function TooltipSVG({ x, y, text, W }) {
  const w = Math.max(90, text.length * 6);
  const h = 26;
  const tx = Math.min(Math.max(8, x - w / 2), W - w - 8);
  const ty = Math.max(4, y - h - 12);
  return (
    <g>
      <rect x={tx} y={ty} width={w} height={h} rx={6} fill="#0f172a" opacity="0.92" />
      <text x={tx + w / 2} y={ty + 17} textAnchor="middle" fontSize="11" fill="#ffffff">
        {text}
      </text>
    </g>
  );
}

function smoothPath(pts) {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M ${pts[0][0]} ${pts[0][1]}`;
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const mx = (x0 + x1) / 2;
    d += ` C ${mx} ${y0}, ${mx} ${y1}, ${x1} ${y1}`;
  }
  return d;
}

function niceCeil(n) {
  if (n <= 10) return 10;
  const pow = Math.pow(10, Math.floor(Math.log10(n)));
  const base = n / pow;
  let nice = 1;
  if (base <= 1) nice = 1;
  else if (base <= 2) nice = 2;
  else if (base <= 5) nice = 5;
  else nice = 10;
  return nice * pow;
}

function compactGHS(v) {
  if (v >= 1000) return `${Math.round(v / 100) / 10}k`;
  return String(Math.round(v));
}

/* ================================================================
   SMALL COMPONENTS
   ================================================================ */
function PlanPill({ planId, expired }) {
  if (planId === "free" && !expired) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-surface-sunken text-ink-700 px-2 h-6 rounded-full">
        Free · 5% commission
      </span>
    );
  }
  if (expired) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-red-50 text-red-700 border border-red-200 px-2 h-6 rounded-full">
        <AlertTriangle className="w-3 h-3" />
        Plan expired
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-brand-50 text-brand-700 border border-brand-200 px-2 h-6 rounded-full">
      <Crown className="w-3 h-3" />
      {planLabel(planId)}
    </span>
  );
}

function DeltaPill({ delta, label, onDark }) {
  if (delta === 0) {
    return (
      <p className={`text-[10px] ${onDark ? "text-white/60" : "text-ink-400"} inline-flex items-center gap-1`}>
        {label ? `No change ${label}` : "no change"}
      </p>
    );
  }
  const up = delta > 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <p
      className={`text-[10px] inline-flex items-center gap-1 ${
        onDark
          ? up ? "text-emerald-200" : "text-red-200"
          : up ? "text-emerald-600" : "text-red-600"
      }`}
    >
      <Icon className="w-3 h-3" />
      {Math.abs(delta)}%{label ? ` ${label}` : ""}
    </p>
  );
}

function GoalRing({ current, goal }) {
  const pct = Math.min(100, Math.round((current / Math.max(1, goal)) * 100));
  const size = 96;
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;
  return (
    <div className="relative w-24 h-24 mx-auto">
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="currentColor" strokeWidth={stroke}
          className="text-surface-sunken" fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke="currentColor" strokeWidth={stroke}
          className="text-brand-500 transition-all"
          strokeDasharray={c} strokeDashoffset={offset}
          strokeLinecap="round" fill="none" />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <div className="text-center">
          <p className="font-display font-semibold text-lg text-ink-900">{pct}%</p>
          <p className="text-[10px] text-ink-500">{current}/{goal}</p>
        </div>
      </div>
    </div>
  );
}

function PlanCard({ user, plan, expired, days }) {
  const isFree = plan.id === "free";
  const isPaid = !isFree && !expired;
  const planPriceGHS = Number(plan.priceGHS || 0);

  return (
    <Card
      className={`p-5 relative overflow-hidden ${
        isPaid ? "bg-ink-900 text-white border-ink-900" : ""
      }`}
    >
      {isPaid && (
        <div className="absolute inset-0 opacity-20 pointer-events-none">
          <div className="absolute -top-20 -right-20 w-56 h-56 bg-brand-500 rounded-full blur-[80px]" />
        </div>
      )}
      <div className="relative">
        <div className="flex items-start justify-between mb-3">
          <div>
            <p
              className={`text-[10px] uppercase tracking-wider font-medium ${
                isPaid ? "text-white/60" : "text-ink-500"
              }`}
            >
              Your plan
            </p>
            <h3
              className={`font-display font-semibold text-xl ${
                isPaid ? "text-white" : "text-ink-900"
              }`}
            >
              {plan.name}
            </h3>
          </div>
          {isPaid ? (
            <Crown className="w-5 h-5 text-brand-300" />
          ) : (
            <Sparkles className="w-5 h-5 text-ink-300" />
          )}
        </div>

        {/* PLAN PRICE — the number that was missing */}
        <div
          className={`flex items-baseline gap-1 mb-1 ${
            isPaid ? "text-white" : "text-ink-900"
          }`}
        >
          <span className="font-display font-semibold text-2xl">
            {isFree ? "Free" : expired ? "—" : ghs(planPriceGHS)}
          </span>
          {!isFree && (
            <span className={`text-xs ${isPaid ? "text-white/60" : "text-ink-500"}`}>
              {expired ? "expired" : `/ ${plan.interval}`}
            </span>
          )}
        </div>

        <div
          className={`flex items-baseline gap-1 mb-3 ${
            isPaid ? "text-white" : "text-ink-900"
          }`}
        >
          <span className="font-display font-semibold text-lg">
            {plan.commission * 100}%
          </span>
          <span className={`text-xs ${isPaid ? "text-white/60" : "text-ink-500"}`}>
            commission per sale
          </span>
        </div>

        <p className={`text-xs mb-4 ${isPaid ? "text-white/60" : "text-ink-500"}`}>
          {isFree
            ? "No monthly fee. We take 5% per sale."
            : expired
            ? `Your ${plan.name} plan lapsed. Renew for ${ghs(planPriceGHS)} to restore ${(plan.commission * 100).toFixed(0)}% commission.`
            : `You pay ${ghs(planPriceGHS)} per ${plan.interval}. Keep ${(
                100 - plan.commission * 100
              ).toFixed(0)}% of every sale.`}
        </p>

        {!isFree && (
          <div
            className={`rounded-lg px-3 py-2 mb-4 ${
              isPaid
                ? "bg-white/10 border border-white/15"
                : "bg-surface-base border border-line-subtle"
            }`}
          >
            <div className="flex items-center gap-1.5 mb-0.5">
              <Clock className={`w-3 h-3 ${isPaid ? "text-white/70" : "text-ink-500"}`} />
              <p
                className={`text-[10px] uppercase tracking-wider font-medium ${
                  isPaid ? "text-white/60" : "text-ink-500"
                }`}
              >
                {expired ? "Expired" : "Time remaining"}
              </p>
            </div>
            <p
              className={`font-display font-semibold text-lg ${
                isPaid ? "text-white" : expired ? "text-red-600" : "text-amber-600"
              }`}
            >
              {expired ? "0m" : formatCountdown(days)}
            </p>
            <p className={`text-[10px] mt-0.5 ${isPaid ? "text-white/50" : "text-ink-400"}`}>
              {user.planExpiresAt
                ? new Date(user.planExpiresAt).toLocaleDateString("en-GH", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    hour: "numeric",
                    minute: "numeric",
                  })
                : "—"}
            </p>
          </div>
        )}

        <Link to="/seller/plan" className="block">
          <button
            className={`w-full h-9 rounded-lg text-xs font-semibold transition inline-flex items-center justify-center gap-1.5 ${
              isPaid
                ? "bg-white text-ink-900 hover:bg-white/90"
                : "bg-brand-500 text-white hover:bg-brand-600"
            }`}
          >
            {isFree ? "Upgrade to save on commission" : expired ? "Renew now" : "Manage plan"}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </Link>
      </div>
    </Card>
  );
}

function ShareCard({ primaryStore, primaryStoreUrl, copied, onCopy, onOpenShare }) {
  if (!primaryStore) {
    return (
      <Card className="p-5 flex flex-col justify-between h-full">
        <div>
          <div className="w-9 h-9 rounded-lg bg-brand-50 text-brand-600 grid place-items-center mb-3">
            <Share2 className="w-4 h-4" />
          </div>
          <h3 className="font-display font-semibold text-ink-900 text-sm mb-1">
            Share your store
          </h3>
          <p className="text-xs text-ink-500 leading-relaxed">
            Create a store first, then share your link everywhere.
          </p>
        </div>
        <Link
          to="/seller/stores"
          className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
        >
          Create store <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </Card>
    );
  }

  const enc = encodeURIComponent;
  const wa = `https://wa.me/?text=${enc(`Shop from ${primaryStore.shopName}: ${primaryStoreUrl}`)}`;
  const tw = `https://twitter.com/intent/tweet?text=${enc(`Shop from ${primaryStore.shopName}`)}&url=${enc(primaryStoreUrl)}`;

  return (
    <Card className="p-5 flex flex-col justify-between h-full">
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="w-9 h-9 rounded-lg bg-brand-50 text-brand-600 grid place-items-center">
            <Share2 className="w-4 h-4" />
          </div>
          <button
            onClick={onCopy}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 hover:underline"
          >
            {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            {copied ? "Copied" : "Copy link"}
          </button>
        </div>
        <h3 className="font-display font-semibold text-ink-900 text-sm mb-1">
          Share your store
        </h3>
        <p className="text-[11px] text-ink-500 truncate mb-3">
          {primaryStoreUrl.replace(/^https?:\/\//, "")}
        </p>
      </div>
      <div className="grid grid-cols-4 gap-2">
        <a
          href={wa} target="_blank" rel="noreferrer"
          className="h-9 rounded-lg bg-[#25D366]/10 text-[#128C7E] grid place-items-center hover:bg-[#25D366]/20 transition"
          title="Share on WhatsApp"
        >
          <FaWhatsapp className="w-4 h-4" />
        </a>
        <a
          href={tw} target="_blank" rel="noreferrer"
          className="h-9 rounded-lg bg-ink-900/5 text-ink-800 grid place-items-center hover:bg-ink-900/10 transition"
          title="Share on X"
        >
          <FaXTwitter className="w-4 h-4" />
        </a>
        <button
          onClick={() => {
            navigator.clipboard.writeText(primaryStoreUrl);
            onOpenShare();
          }}
          className="h-9 rounded-lg bg-pink-50 text-pink-600 grid place-items-center hover:bg-pink-100 transition"
          title="Instagram (copy + open share)"
        >
          <FaInstagram className="w-4 h-4" />
        </button>
        <button
          onClick={() => {
            navigator.clipboard.writeText(primaryStoreUrl);
            onOpenShare();
          }}
          className="h-9 rounded-lg bg-ink-900/5 text-ink-800 grid place-items-center hover:bg-ink-900/10 transition"
          title="TikTok (copy + open share)"
        >
          <FaTiktok className="w-4 h-4" />
        </button>
      </div>
    </Card>
  );
}

function ShareModal({ url, onClose, onCopied, copied, shopName }) {
  const enc = encodeURIComponent;
  const options = [
    {
      icon: FaWhatsapp, label: "WhatsApp",
      href: `https://wa.me/?text=${enc(`Shop from ${shopName}: ${url}`)}`,
      color: "text-[#128C7E] bg-[#25D366]/10",
    },
    {
      icon: FaXTwitter, label: "X (Twitter)",
      href: `https://twitter.com/intent/tweet?text=${enc(`Shop from ${shopName}`)}&url=${enc(url)}`,
      color: "text-ink-800 bg-ink-900/5",
    },
    {
      icon: FaInstagram, label: "Instagram (copy)",
      onClick: () => { navigator.clipboard.writeText(url); onCopied(); },
      color: "text-pink-600 bg-pink-50",
    },
    {
      icon: FaTiktok, label: "TikTok (copy)",
      onClick: () => { navigator.clipboard.writeText(url); onCopied(); },
      color: "text-ink-800 bg-ink-900/5",
    },
  ];
  return (
    <div className="fixed inset-0 z-50 bg-black/40 grid place-items-center p-4" onClick={onClose}>
      <div
        className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-display font-semibold text-ink-900 mb-1">
          Share your store
        </h3>
        <p className="text-xs text-ink-500 mb-4 break-all">{url}</p>
        <div className="space-y-2">
          {options.map((o) => {
            const Icon = o.icon;
            const inner = (
              <div className="flex items-center gap-3">
                <div className={`w-9 h-9 rounded-lg grid place-items-center ${o.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-sm font-medium text-ink-900">{o.label}</span>
              </div>
            );
            return o.href ? (
              <a
                key={o.label} href={o.href} target="_blank" rel="noreferrer"
                className="block p-2 rounded-lg hover:bg-surface-base"
                onClick={onClose}
              >
                {inner}
              </a>
            ) : (
              <button
                key={o.label}
                onClick={() => { o.onClick(); onClose(); }}
                className="w-full text-left p-2 rounded-lg hover:bg-surface-base"
              >
                {inner}
              </button>
            );
          })}
        </div>
        <button
          onClick={() => { navigator.clipboard.writeText(url); onCopied(); onClose(); }}
          className="mt-3 w-full h-9 rounded-lg bg-brand-500 text-white text-xs font-semibold"
        >
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
    </div>
  );
}

function AddProductModal({ store, onClose, onAdd }) {
  const [form, setForm] = useState({
    name: "", priceGHS: "", stock: "", description: "", image: "",
  });
  const [error, setError] = useState("");

  function submit(e) {
    e.preventDefault();
    setError("");
    if (!form.name.trim()) return setError("Product name is required.");
    const price = Number(form.priceGHS);
    if (!price || price <= 0) return setError("Enter a valid price in GHS.");
    const stock = Number(form.stock);
    if (Number.isNaN(stock) || stock < 0) return setError("Enter a valid stock number.");
    onAdd({
      name: form.name.trim(),
      priceGHS: price, price, stock,
      description: form.description.trim(),
      image: form.image.trim() || null,
      createdAt: Date.now(),
    });
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 grid place-items-center p-4" onClick={onClose}>
      <div
        className="bg-white rounded-2xl shadow-xl max-w-md w-full overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-line-subtle">
          <div>
            <h3 className="font-display font-semibold text-ink-900">Add a product</h3>
            <p className="text-xs text-ink-500 mt-0.5">Adding to {store.shopName}</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 grid place-items-center rounded-lg text-ink-400 hover:bg-surface-sunken"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-4">
          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-ink-700 mb-1.5">
              Product name
            </label>
            <input
              type="text" value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Kente tote bag"
              className="w-full h-10 rounded-lg border border-line-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-ink-700 mb-1.5">
                Price (GHS)
              </label>
              <input
                type="number" min="0" step="0.01" value={form.priceGHS}
                onChange={(e) => setForm({ ...form, priceGHS: e.target.value })}
                placeholder="120"
                className="w-full h-10 rounded-lg border border-line-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-700 mb-1.5">
                Stock
              </label>
              <input
                type="number" min="0" value={form.stock}
                onChange={(e) => setForm({ ...form, stock: e.target.value })}
                placeholder="10"
                className="w-full h-10 rounded-lg border border-line-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-700 mb-1.5">
              Description (optional)
            </label>
            <textarea
              rows={3} value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Short description buyers will see"
              className="w-full rounded-lg border border-line-strong px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 resize-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-700 mb-1.5">
              Image URL (optional)
            </label>
            <input
              type="url" value={form.image}
              onChange={(e) => setForm({ ...form, image: e.target.value })}
              placeholder="https://"
              className="w-full h-10 rounded-lg border border-line-strong px-3 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10"
            />
          </div>
          <div className="flex gap-2 pt-1">
            <button
              type="button" onClick={onClose}
              className="flex-1 h-10 rounded-lg border border-line-strong text-sm font-medium text-ink-700 hover:bg-surface-sunken"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 h-10 rounded-lg bg-brand-500 text-white text-sm font-semibold hover:bg-brand-600"
            >
              Add product
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function WelcomeModal({ user, onClose, onStartTour }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/50 grid place-items-center p-4" onClick={onClose}>
      <div
        className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-br from-brand-600 to-brand-500 text-white p-5 relative overflow-hidden">
          <div className="absolute inset-0 opacity-30">
            <div className="absolute -top-16 -right-16 w-40 h-40 bg-white rounded-full blur-3xl" />
          </div>
          <div className="relative">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold bg-white/15 px-2 h-6 rounded-full mb-3">
              <Sparkles className="w-3 h-3" />
              Welcome
            </div>
            <h3 className="font-display font-semibold text-xl">
              Hi, {user.fullName.split(" ")[0]}
            </h3>
            <p className="text-sm text-white/85 mt-1 leading-relaxed">
              A quick tour in 60 seconds: how payouts work, how to share your store, and
              how to land your first order.
            </p>
          </div>
        </div>
        <div className="p-5">
          <ul className="space-y-2 text-sm text-ink-700">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-brand-600 mt-0.5" />
              Track today's money in GHS
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-brand-600 mt-0.5" />
              Share your store to WhatsApp, TikTok, Instagram
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-brand-600 mt-0.5" />
              Set a small weekly goal and watch it grow
            </li>
          </ul>
          <div className="flex gap-2 mt-5">
            <button
              onClick={onClose}
              className="flex-1 h-10 rounded-lg border border-line-strong text-sm font-medium text-ink-700 hover:bg-surface-sunken"
            >
              Skip for now
            </button>
            <button
              onClick={onStartTour}
              className="flex-1 h-10 rounded-lg bg-brand-500 text-white text-sm font-semibold hover:bg-brand-600 inline-flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" />
              Start tour
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function QuickAction({
  icon: Icon, title, subtitle, to, external, onSecondary, secondaryLabel, secondaryIcon: SecondaryIcon,
}) {
  const inner = (
    <div className="p-4 bg-white rounded-xl border border-line-subtle hover:border-brand-200 transition h-full flex flex-col">
      <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 grid place-items-center mb-2.5">
        <Icon className="w-4 h-4" />
      </div>
      <p className="font-medium text-ink-900 text-sm mb-0.5">{title}</p>
      <p className="text-xs text-ink-500 truncate">{subtitle}</p>
      {onSecondary && (
        <button
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onSecondary(); }}
          className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-brand-600 hover:underline"
        >
          <SecondaryIcon className="w-3 h-3" />
          {secondaryLabel}
        </button>
      )}
    </div>
  );

  if (external) {
    return (
      <a href={to} target="_blank" rel="noreferrer" className="block focus:outline-none">
        {inner}
      </a>
    );
  }
  return (
    <Link to={to} className="block focus:outline-none">
      {inner}
    </Link>
  );
}

function ChecklistRow({ item }) {
  const Icon = item.done ? CheckCircle2 : Circle;
  return (
    <Link
      to={item.to}
      className="flex items-start gap-3 p-3 rounded-lg hover:bg-surface-sunken transition group"
    >
      <Icon className={`w-4 h-4 mt-0.5 flex-shrink-0 ${item.done ? "text-brand-600" : "text-ink-300"}`} />
      <div className="flex-1 min-w-0">
        <p className={`text-sm ${item.done ? "text-ink-400 line-through" : "text-ink-900 font-medium"}`}>
          {item.label}
        </p>
        {!item.done && <p className="text-xs text-ink-500 mt-0.5">{item.hint}</p>}
      </div>
      {!item.done && (
        <ArrowRight className="w-3.5 h-3.5 text-ink-300 group-hover:text-brand-600 transition flex-shrink-0 mt-1" />
      )}
    </Link>
  );
}

/* ================================================================
   UTILITIES
   ================================================================ */
function buildOrderColumns() {
  return [
    {
      key: "product", label: "Product",
      render: (r) => (
        <div>
          <p className="font-medium text-ink-900">{r.productName}</p>
          <p className="text-xs text-ink-500">/s/{r.storeSlug}</p>
        </div>
      ),
    },
    {
      key: "buyer", label: "Buyer",
      render: (r) => <span className="text-xs text-ink-500">{r.buyerEmail || "—"}</span>,
    },
    { key: "total", label: "Total", align: "right", render: (r) => ghs(r.totalGHS) },
    {
      key: "commission", label: "Commission", align: "right",
      render: (r) => <span className="text-xs text-ink-500">-{ghs(r.commissionGHS)}</span>,
    },
    {
      key: "payout", label: "You keep", align: "right",
      render: (r) => <span className="font-medium text-brand-700">{ghs(r.sellerPayoutGHS)}</span>,
    },
    {
      key: "delivery", label: "Delivery",
      render: (r) => r.deliverySelected
        ? <Badge tone="warning">Required</Badge>
        : <Badge tone="neutral">Pickup</Badge>,
    },
    {
      key: "status", label: "Status",
      render: (r) => r.status === "delivered"
        ? <Badge tone="success">Delivered</Badge>
        : <Badge tone="info">Paid</Badge>,
    },
    {
      key: "createdAt", label: "Date", align: "right",
      render: (r) => <span className="text-ink-500 text-xs">{relativeTime(r.createdAt)}</span>,
    },
  ];
}

function formatCountdown(days) {
  if (days === null) return "—";
  if (days <= 0) return "0m";
  if (days < 1) {
    const hours = Math.floor(days * 24);
    const minutes = Math.floor((days * 24 - hours) * 60);
    if (hours === 0) return `${minutes}m`;
    return `${hours}h ${minutes}m`;
  }
  if (days < 30) {
    const d = Math.floor(days);
    const hours = Math.floor((days - d) * 24);
    return hours > 0 ? `${d}d ${hours}h` : `${d}d`;
  }
  const months = Math.floor(days / 30);
  const remainder = Math.floor(days % 30);
  return remainder > 0 ? `${months}mo ${remainder}d` : `${months}mo`;
}

function maskPhone(phone) {
  if (!phone) return "";
  const p = String(phone);
  if (p.length < 6) return p;
  return `${p.slice(0, 3)}****${p.slice(-3)}`;
}

function languageName(code) {
  const map = { en: "English", tw: "Twi", ga: "Ga", ee: "Ewe", ha: "Hausa" };
  return map[code] || code;
}
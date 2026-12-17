import { listOrdersBySeller } from "./store";

const DAY = 24 * 60 * 60 * 1000;

/** Orders grouped by day-of-week start (Mon–Sun) for the current week. */
export function thisWeekOrders(orders, now = Date.now()) {
  const start = startOfWeek(now);
  return orders.filter((o) => o.createdAt >= start);
}

/** Same window, one week earlier. */
export function lastWeekOrders(orders, now = Date.now()) {
  const start = startOfWeek(now) - 7 * DAY;
  const end = startOfWeek(now);
  return orders.filter((o) => o.createdAt >= start && o.createdAt < end);
}

/** Revenue kept by seller in a window. */
export function revenueOf(orders) {
  return orders.reduce((s, o) => s + Number(o.sellerPayoutGHS || 0), 0);
}

/** % delta between two numbers, safely. */
export function pctDelta(current, previous) {
  if (!previous) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
}

/** Money trail events for a single order, in plain language. */
export function moneyTrailForOrder(order) {
  const events = [];
  events.push({
    at: order.createdAt,
    label: `Buyer paid ${ghs(order.totalGHS)}`,
    detail: order.productName,
    tone: "neutral",
  });
  if (Number(order.commissionGHS) > 0) {
    events.push({
      at: order.createdAt,
      label: `Platform commission ${ghs(order.commissionGHS)}`,
      detail: `${Math.round((order.commissionGHS / order.totalGHS) * 100)}% of sale`,
      tone: "warn",
    });
  }
  events.push({
    at: order.createdAt + 1,
    label: `You keep ${ghs(order.sellerPayoutGHS)}`,
    detail: "Settling to your MoMo",
    tone: "good",
  });
  if (order.status === "delivered") {
    events.push({
      at: order.deliveredAt || order.createdAt,
      label: "Delivered to buyer",
      detail: "",
      tone: "good",
    });
  }
  return events;
}

export function startOfWeek(ts) {
  const d = new Date(ts);
  const day = (d.getDay() + 6) % 7; // Monday = 0
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - day);
  return d.getTime();
}

/* local helper so this file has no UI imports */
function ghs(n) {
  return `GHS ${(Number(n) || 0).toFixed(2)}`;
}
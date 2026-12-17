// frontend/src/pages/admin/AdminSellers.jsx
import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Search, Users, ShieldCheck, ShieldOff, Crown, RefreshCw, Trash2, X,
  Store, ShoppingBag, CreditCard, MapPin, Phone, Calendar, TrendingDown,
  TrendingUp, Mail, Wallet, CircleDollarSign, AlertTriangle, Loader2,
  ChevronLeft, ChevronRight, Clock, Ban, Filter, Gift, Link2, Copy, Check,
  Package, ExternalLink,
} from "lucide-react";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Toast from "../../components/ui/Toast";
import {
  adminListUsers, adminGetUser, adminUpdateRole,
  adminBlockUser, adminUnblockUser, adminDeleteUser,
  adminSetPlan, adminStats, adminPlans,
  adminGetReferralEarnings,
} from "../../lib/store";
import { relativeTime, ghs } from "../../lib/format";

/* ---------------- helpers ---------------- */
const PLAN_META = {
  pending: { label: "Pending", color: "bg-gray-100 text-gray-700 border-gray-200" },
  free:    { label: "Free",    color: "bg-slate-100 text-slate-700 border-slate-200" },
  daily:   { label: "Daily",   color: "bg-sky-100 text-sky-700 border-sky-200" },
  weekly:  { label: "Weekly",  color: "bg-indigo-100 text-indigo-700 border-indigo-200" },
  monthly: { label: "Monthly", color: "bg-violet-100 text-violet-700 border-violet-200" },
  yearly:  { label: "Yearly",  color: "bg-amber-100 text-amber-800 border-amber-200" },
};

const INITIALS = (name = "", email = "") =>
  (name || email || "?").trim().charAt(0).toUpperCase();

function fmtDate(d) {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleDateString(undefined, {
      year: "numeric", month: "short", day: "numeric",
    });
  } catch { return "—"; }
}

function fmtDateTime(d) {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleString(undefined, {
      year: "numeric", month: "short", day: "numeric",
      hour: "2-digit", minute: "2-digit",
    });
  } catch { return "—"; }
}

/* ---------------- component ---------------- */
export default function AdminSellers() {
  const [searchParams] = useSearchParams();

  // list state
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [planFilter, setPlanFilter] = useState("");

  // pagination
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);

  // global stats
  const [stats, setStats] = useState(null);
  const [planCatalog, setPlanCatalog] = useState([]);

  // ui state
  const [busyId, setBusyId] = useState(null);
  const [toast, setToast] = useState({ msg: "", type: "success" });

  // detail drawer
  const [activeUserId, setActiveUserId] = useState(null);
  const [activeUser, setActiveUser] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // referral summary for the active user (as referrer)
  const [activeReferral, setActiveReferral] = useState(null);
  const [referralLoading, setReferralLoading] = useState(false);
  const [copiedKey, setCopiedKey] = useState("");

  // block modal
  const [blockTarget, setBlockTarget] = useState(null);
  const [blockReason, setBlockReason] = useState("");
  const [blocking, setBlocking] = useState(false);

  // delete modal
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);

  // plan modal
  const [planTarget, setPlanTarget] = useState(null);
  const [planId, setPlanId] = useState("monthly");
  const [planDays, setPlanDays] = useState("");
  const [planReason, setPlanReason] = useState("Admin override");
  const [planSaving, setPlanSaving] = useState(false);

  const searchDebounce = useRef(null);

  /* deep-link params */
  useEffect(() => {
    const status = searchParams.get("status");
    const role = searchParams.get("role");
    const plan = searchParams.get("plan");
    if (status) setStatusFilter(status);
    if (role) setRoleFilter(role);
    if (plan) setPlanFilter(plan);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* load catalog + stats once */
  useEffect(() => {
    adminPlans().then((res) => setPlanCatalog(res.plans || [])).catch(() => {});
    refreshStats();
  }, []);

  async function refreshStats() {
    try {
      const s = await adminStats();
      setStats(s);
    } catch { /* non-fatal */ }
  }

  /* main loader */
  const load = useCallback(async (overrides = {}) => {
    setLoading(true);
    try {
      const params = {
        q: overrides.q ?? query,
        role: overrides.role ?? roleFilter,
        status: overrides.status ?? statusFilter,
        plan: overrides.plan ?? planFilter,
        page: overrides.page ?? page,
        limit: 100,
      };
      const res = await adminListUsers(params);
      setUsers(Array.isArray(res.users) ? res.users : []);
      setTotal(res.total ?? 0);
      setPage(res.page ?? 1);
      setPages(res.pages ?? 1);
    } catch (err) {
      setToast({ msg: err.message || "Could not load users.", type: "error" });
    } finally {
      setLoading(false);
    }
  }, [query, roleFilter, statusFilter, planFilter, page]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleFilter, statusFilter, planFilter, page]);

  function onQueryChange(v) {
    setQuery(v);
    if (searchDebounce.current) clearTimeout(searchDebounce.current);
    searchDebounce.current = setTimeout(() => {
      setPage(1);
      load({ q: v, page: 1 });
    }, 400);
  }

  /* page totals */
  const pageTotals = useMemo(() => ({
    page: users.length,
    admins: users.filter((u) => u.role === "admin").length,
    blocked: users.filter((u) => u.isBlocked).length,
    paid: users.filter((u) =>
      ["daily", "weekly", "monthly", "yearly"].includes(u.plan)
    ).length,
    expired: users.filter((u) => u.isExpired).length,
  }), [users]);

  /* ---------------- actions ---------------- */

  async function openDetails(user) {
    setActiveUserId(user._id);
    setActiveUser({ ...user, _loadingDetail: true });
    setDetailLoading(true);
    setActiveReferral(null);
    setReferralLoading(true);

    // Fire both detail + referral earnings in parallel so the drawer
    // fills in quickly, but the referral panel shows a spinner
    // independently.
    Promise.allSettled([
      adminGetUser(user._id).then((detail) => {
        setActiveUser({
          ...detail.user,
          _stores: detail.stores || [],
          _orders: detail.orders || [],
          _payments: detail.payments || [],
          _meta: detail.meta || {},
          joinedAt: detail.user?.joinedAt || detail.user?.createdAt,
        });
        setDetailLoading(false);
      }),
      adminGetReferralEarnings(user._id, { limit: 100 })
        .then((res) => {
          setActiveReferral({
            referrer: res?.referrer || null,
            earnings: Array.isArray(res?.earnings) ? res.earnings : [],
          });
          setReferralLoading(false);
        })
        .catch(() => {
          setActiveReferral({ referrer: null, earnings: [] });
          setReferralLoading(false);
        }),
    ]).catch(() => {
      setDetailLoading(false);
      setReferralLoading(false);
    });
  }

  function closeDrawer() {
    setActiveUserId(null);
    setActiveUser(null);
    setActiveReferral(null);
    setCopiedKey("");
  }

  async function copyText(text, key) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(""), 1800);
    } catch {
      setToast({ msg: "Copy failed — select manually.", type: "error" });
    }
  }

  function askBlock(user) {
    setBlockTarget(user);
    setBlockReason(user.blockedReason || "");
  }

  async function confirmBlock() {
    if (!blockTarget) return;
    const reason = blockReason.trim();
    if (reason.length < 20) {
      setToast({
        msg: "Reason must be at least 20 characters — explain clearly so the seller understands.",
        type: "error",
      });
      return;
    }
    setBlocking(true);
    try {
      const updated = await adminBlockUser(blockTarget._id, reason);
      setUsers((prev) =>
        prev.map((u) => (u._id === updated._id ? { ...u, ...updated } : u))
      );
      if (activeUser?._id === updated._id) {
        setActiveUser((prev) => ({ ...prev, ...updated }));
      }
      setToast({
        msg: `${updated.fullName || updated.email} blocked — kicked out instantly.`,
        type: "success",
      });
      setBlockTarget(null);
      setBlockReason("");
      refreshStats();
    } catch (err) {
      setToast({ msg: err.message || "Block failed.", type: "error" });
    } finally {
      setBlocking(false);
    }
  }

  async function unblock(user) {
    setBusyId(user._id);
    try {
      const updated = await adminUnblockUser(user._id);
      setUsers((prev) =>
        prev.map((u) => (u._id === updated._id ? { ...u, ...updated } : u))
      );
      if (activeUser?._id === updated._id) {
        setActiveUser((prev) => ({ ...prev, ...updated }));
      }
      setToast({
        msg: `${updated.fullName || updated.email} unblocked.`,
        type: "success",
      });
      refreshStats();
    } catch (err) {
      setToast({ msg: err.message || "Unblock failed.", type: "error" });
    } finally {
      setBusyId(null);
    }
  }

  async function toggleRole(user) {
    const next = user.role === "admin" ? "seller" : "admin";
    setBusyId(user._id);
    try {
      const updated = await adminUpdateRole(user._id, next);
      setUsers((prev) =>
        prev.map((u) => (u._id === updated._id ? { ...u, ...updated } : u))
      );
      if (activeUser?._id === updated._id) {
        setActiveUser((prev) => ({ ...prev, ...updated }));
      }
      setToast({
        msg: `${updated.fullName || updated.email} is now ${next}.`,
        type: "success",
      });
      refreshStats();
    } catch (err) {
      setToast({ msg: err.message || "Role change failed.", type: "error" });
    } finally {
      setBusyId(null);
    }
  }

  function askPlan(user) {
    setPlanTarget(user);
    setPlanId(user.plan || "monthly");
    setPlanDays("");
    setPlanReason("Admin override");
  }

  async function confirmPlan() {
    if (!planTarget) return;
    setPlanSaving(true);
    try {
      const days =
        planDays === "" ? undefined : Math.max(0, Number(planDays) || 0);
      const updated = await adminSetPlan(
        planTarget._id,
        planId,
        days,
        planReason
      );
      setUsers((prev) =>
        prev.map((u) => (u._id === updated._id ? { ...u, ...updated } : u))
      );
      if (activeUser?._id === updated._id) {
        setActiveUser((prev) => ({ ...prev, ...updated }));
      }
      setToast({
        msg: `Plan updated for ${updated.fullName || updated.email}.`,
        type: "success",
      });
      setPlanTarget(null);
      refreshStats();
    } catch (err) {
      setToast({ msg: err.message || "Plan change failed.", type: "error" });
    } finally {
      setPlanSaving(false);
    }
  }

  function askDelete(user) {
    setDeleteTarget(user);
    setDeleteConfirm("");
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    if (deleteConfirm.trim().toUpperCase() !== "DELETE") return;
    setDeleting(true);
    try {
      const res = await adminDeleteUser(deleteTarget._id);
      setUsers((prev) => prev.filter((u) => u._id !== deleteTarget._id));
      if (activeUserId === deleteTarget._id) closeDrawer();
      const d = res?.deleted || {};
      setToast({
        msg: `${deleteTarget.fullName || deleteTarget.email} permanently deleted (${d.stores ?? 0} stores, ${d.orders ?? 0} orders, ${d.payments ?? 0} payments).`,
        type: "success",
      });
      setDeleteTarget(null);
      setDeleteConfirm("");
      refreshStats();
    } catch (err) {
      setToast({ msg: err.message || "Delete failed.", type: "error" });
    } finally {
      setDeleting(false);
    }
  }

  /* ---------------- render ---------------- */
  return (
    <div className="space-y-4 sm:space-y-5">
      <Toast
        message={toast.msg}
        type={toast.type}
        onClose={() => setToast({ msg: "" })}
      />

      {/* Header */}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-xl sm:text-2xl font-display font-semibold">Sellers</h1>
          <p className="text-xs sm:text-sm text-ink-500 mt-0.5">
            Full control — view plans, block instantly, delete permanently.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => { load(); refreshStats(); }} disabled={loading}>
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {/* Global stats strip */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
          <StatChip label="Users"     value={stats.users?.total ?? 0} icon={<Users className="w-3.5 h-3.5" />} />
          <StatChip label="Blocked"   value={stats.users?.blocked ?? 0} icon={<Ban className="w-3.5 h-3.5 text-red-600" />} tone="red" />
          <StatChip label="Admins"    value={stats.users?.admins ?? 0} icon={<Crown className="w-3.5 h-3.5 text-brand-600" />} />
          <StatChip label="Paid"      value={stats.plans?.paidSellers ?? 0} icon={<CreditCard className="w-3.5 h-3.5 text-violet-600" />} />
          <StatChip label="Volume"    value={ghs(stats.money?.volumeGHS ?? 0)} icon={<CircleDollarSign className="w-3.5 h-3.5" />} />
          <StatChip label="Rev (30d)" value={ghs(stats.plans?.revenue?.last30GHS ?? 0)} icon={<TrendingUp className="w-3.5 h-3.5 text-emerald-600" />} />
        </div>
      )}

      {/* Filters */}
      <Card className="p-3 sm:p-4">
        <div className="flex flex-col lg:flex-row gap-2">
          <div className="flex items-center gap-1.5 flex-1 min-w-0">
            <Search className="w-4 h-4 text-ink-400 flex-shrink-0" />
            <input
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Search name, email, phone, business…"
              className="flex-1 h-9 px-2 rounded-lg border border-line-subtle text-sm outline-none focus:border-brand-500 min-w-0"
            />
            {query && (
              <button
                onClick={() => { setQuery(""); setPage(1); load({ q: "", page: 1 }); }}
                className="p-1 rounded hover:bg-surface-sunken"
                title="Clear"
              >
                <X className="w-3.5 h-3.5 text-ink-500" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={roleFilter}
              onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
              className="h-9 px-2 rounded-lg border border-line-subtle text-sm bg-white"
            >
              <option value="">All roles</option>
              <option value="seller">Sellers</option>
              <option value="admin">Admins</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              className="h-9 px-2 rounded-lg border border-line-subtle text-sm bg-white"
            >
              <option value="">All status</option>
              <option value="active">Active</option>
              <option value="blocked">Blocked</option>
            </select>
            <select
              value={planFilter}
              onChange={(e) => { setPlanFilter(e.target.value); setPage(1); }}
              className="h-9 px-2 rounded-lg border border-line-subtle text-sm bg-white"
            >
              <option value="">All plans</option>
              {planCatalog.length === 0 && (
                <>
                  <option value="pending">Pending</option>
                  <option value="free">Free</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                </>
              )}
              {planCatalog.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            {(roleFilter || statusFilter || planFilter || query) && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setRoleFilter(""); setStatusFilter(""); setPlanFilter("");
                  setQuery(""); setPage(1);
                  load({ q: "", role: "", status: "", plan: "", page: 1 });
                }}
              >
                <Filter className="w-3.5 h-3.5" />
                Clear
              </Button>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-3 text-[11px] sm:text-xs text-ink-500">
          <span><Users className="w-3.5 h-3.5 inline mr-1" />{pageTotals.page} on page</span>
          <span><Crown className="w-3.5 h-3.5 inline mr-1 text-brand-600" />{pageTotals.admins} admins</span>
          <span><ShieldOff className="w-3.5 h-3.5 inline mr-1 text-red-500" />{pageTotals.blocked} blocked</span>
          <span><CreditCard className="w-3.5 h-3.5 inline mr-1 text-violet-600" />{pageTotals.paid} paid</span>
          {pageTotals.expired > 0 && (
            <span><Clock className="w-3.5 h-3.5 inline mr-1 text-amber-600" />{pageTotals.expired} expired</span>
          )}
          <span className="ml-auto text-ink-400">
            {total} total · page {page} / {pages}
          </span>
        </div>
      </Card>

      {/* Loading / Empty / Grid */}
      {loading ? (
        <div className="p-16 text-center">
          <RefreshCw className="w-7 h-7 animate-spin text-brand-600 mx-auto" />
          <p className="mt-3 text-sm text-ink-500">Loading sellers…</p>
        </div>
      ) : users.length === 0 ? (
        <Card className="p-8 sm:p-12 text-center">
          <p className="text-sm font-medium text-ink-900">No users found.</p>
          <p className="text-xs text-ink-500 mt-1">Try a different search or filter.</p>
        </Card>
      ) : (
        <>
          {/* ---------- RICH CARD GRID ---------- */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
            {users.map((u) => {
              const meta = PLAN_META[u.plan] || PLAN_META.pending;
              const blocked = u.isBlocked;
              const expired = u.isExpired;
              const planExpiry = u.planExpiresAt ? fmtDate(u.planExpiresAt) : "Never";
              const lastActive =
                u.lastLoginAt || u.lastOrderAt
                  ? relativeTime(u.lastLoginAt || u.lastOrderAt)
                  : "—";

              return (
                <div
                  key={u._id}
                  className={`group relative rounded-2xl border bg-white flex flex-col transition hover:shadow-pop overflow-hidden ${
                    blocked ? "border-red-200 bg-red-50/40" : "border-line-subtle"
                  }`}
                >
                  {/* Header */}
                  <div className="p-4 pb-3 border-b border-line-subtle">
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-12 h-12 rounded-full grid place-items-center text-base font-semibold flex-shrink-0 ${
                          u.role === "admin"
                            ? "bg-brand-600 text-white"
                            : blocked
                            ? "bg-red-500 text-white"
                            : "bg-ink-900 text-white"
                        }`}
                      >
                        {INITIALS(u.fullName, u.email)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 flex-wrap">
                          <p className="font-semibold text-ink-900 truncate text-sm">
                            {u.fullName || "—"}
                          </p>
                          {u.role === "admin" && (
                            <Crown className="w-3.5 h-3.5 text-brand-600 flex-shrink-0" />
                          )}
                          {blocked && (
                            <ShieldOff className="w-3.5 h-3.5 text-red-600 flex-shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-ink-500 truncate">{u.email}</p>
                        {u.businessName && (
                          <p className="text-[11px] text-ink-400 truncate flex items-center gap-1">
                            <Store className="w-3 h-3" /> {u.businessName}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 h-5 rounded-full border ${meta.color}`}
                      >
                        {u.plan === "yearly" && <Crown className="w-3 h-3" />}
                        {meta.label}
                      </span>
                      {expired ? (
                        <span className="text-[10px] font-semibold bg-amber-100 text-amber-800 px-2 h-5 rounded-full border border-amber-200 inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" /> Expired
                        </span>
                      ) : (
                        <span className="text-[10px] text-ink-400 flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          Joined {fmtDate(u.joinedAt || u.createdAt)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Plan & activity row */}
                  <div className="px-4 py-2 border-b border-line-subtle bg-surface-sunken/40">
                    <div className="grid grid-cols-1 gap-y-1 text-[10px] text-ink-500">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3 flex-shrink-0" />
                        <span className="truncate">Plan expires: {planExpiry}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <TrendingUp className="w-3 h-3 flex-shrink-0" />
                        <span className="truncate">Last active: {lastActive}</span>
                      </div>
                    </div>
                  </div>

                  {/* Boxes */}
                  <div className="p-3 grid grid-cols-2 gap-2">
                    <div className="rounded-lg border border-line-subtle bg-white p-2">
                      <p className="text-[9px] uppercase tracking-wide text-ink-400 font-semibold">Stores</p>
                      <p className="text-sm font-bold text-ink-900">{u.storeCount ?? 0}</p>
                    </div>
                    <div className="rounded-lg border border-line-subtle bg-white p-2">
                      <p className="text-[9px] uppercase tracking-wide text-ink-400 font-semibold">Orders</p>
                      <p className="text-sm font-bold text-ink-900">{u.orderCount ?? 0}</p>
                    </div>
                    <div className="rounded-lg border border-line-subtle bg-white p-2">
                      <p className="text-[9px] uppercase tracking-wide text-ink-400 font-semibold">Commission</p>
                      <p className="text-sm font-bold text-emerald-700">
                        {ghs(u.commissionEarnedGHS ?? 0)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-line-subtle bg-white p-2">
                      <p className="text-[9px] uppercase tracking-wide text-ink-400 font-semibold">Payouts</p>
                      <p className="text-sm font-bold text-ink-900">
                        {ghs(u.sellerPayoutGHS ?? 0)}
                      </p>
                    </div>
                  </div>

                  <div className="px-3 pb-3 grid grid-cols-2 gap-2">
                    <div className="rounded-lg border border-line-subtle bg-white p-2">
                      <p className="text-[9px] uppercase tracking-wide text-ink-400 font-semibold">Total paid</p>
                      <p className="text-xs font-semibold text-ink-900">
                        {ghs(u.totalPaidGHS ?? 0)}{" "}
                        <span className="text-ink-400 font-normal">({u.paymentCount ?? 0})</span>
                      </p>
                    </div>
                    <div className="rounded-lg border border-line-subtle bg-white p-2">
                      <p className="text-[9px] uppercase tracking-wide text-ink-400 font-semibold">Volume</p>
                      <p className="text-xs font-semibold text-ink-900">
                        {ghs(u.orderVolumeGHS ?? 0)}
                      </p>
                    </div>
                  </div>

                  {blocked && u.blockedReason && (
                    <div className="mx-3 mb-2 text-[10px] text-red-700 bg-red-50 border border-red-200 rounded-md px-2 py-1.5 line-clamp-2">
                      <Ban className="w-3 h-3 inline mr-1" />
                      {u.blockedReason}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="mt-auto p-3 pt-2 border-t border-line-subtle flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="secondary"
                      className="flex-1 !h-8 !text-[11px]"
                      onClick={() => openDetails(u)}
                    >
                      Details
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      className={`!h-8 !text-[11px] ${
                        blocked
                          ? "!text-emerald-700 !border-emerald-300 hover:!bg-emerald-50"
                          : "!text-red-700 !border-red-300 hover:!bg-red-50"
                      }`}
                      onClick={() => (blocked ? unblock(u) : askBlock(u))}
                      disabled={busyId === u._id}
                      title={blocked ? "Unblock" : "Block"}
                    >
                      {blocked ? (
                        <ShieldCheck className="w-3.5 h-3.5" />
                      ) : (
                        <ShieldOff className="w-3.5 h-3.5" />
                      )}
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="!h-8 !text-[11px] !text-red-700 !border-red-300 hover:!bg-red-50"
                      onClick={() => askDelete(u)}
                      disabled={busyId === u._id}
                      title="Delete permanently"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {pages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <Button
                variant="secondary" size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1 || loading}
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Prev
              </Button>
              <span className="text-xs text-ink-600">
                Page {page} of {pages}
              </span>
              <Button
                variant="secondary" size="sm"
                onClick={() => setPage((p) => Math.min(pages, p + 1))}
                disabled={page >= pages || loading}
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          )}
        </>
      )}

      {/* =========================================================
          DETAIL DRAWER
          ========================================================= */}
      {activeUserId && activeUser && (
        <>
          <div className="fixed inset-0 bg-black/40 z-40" onClick={closeDrawer} />
          <aside className="fixed right-0 top-0 bottom-0 w-full sm:w-[520px] bg-white z-50 shadow-2xl flex flex-col animate-slide-in">
            {/* header */}
            <div className="p-4 border-b border-line-subtle flex items-start gap-3">
              <div className={`w-12 h-12 rounded-full grid place-items-center text-base font-semibold ${
                activeUser.isBlocked ? "bg-red-500 text-white" : "bg-ink-900 text-white"
              }`}>
                {INITIALS(activeUser.fullName, activeUser.email)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <p className="font-semibold text-ink-900 truncate">
                    {activeUser.fullName || "—"}
                  </p>
                  {activeUser.role === "admin" && <Crown className="w-4 h-4 text-brand-600" />}
                  {activeUser.isBlocked && (
                    <span className="text-[10px] font-semibold bg-red-100 text-red-700 px-2 h-5 rounded-full border border-red-200">
                      Blocked
                    </span>
                  )}
                  {activeUser.isExpired && (
                    <span className="text-[10px] font-semibold bg-amber-100 text-amber-800 px-2 h-5 rounded-full border border-amber-200">
                      Expired
                    </span>
                  )}
                </div>
                <p className="text-xs text-ink-500 truncate">{activeUser.email}</p>
                <p className="text-[11px] text-ink-400">
                  Joined {fmtDate(activeUser.joinedAt || activeUser.createdAt)}
                  {" · "}
                  Plan {activeUser.planExpiresAt
                    ? `expires ${fmtDate(activeUser.planExpiresAt)}`
                    : "never expires"}
                  {" · "}
                  Last active{" "}
                  {activeUser.lastLoginAt ? relativeTime(activeUser.lastLoginAt) : "—"}
                </p>
              </div>
              <button onClick={closeDrawer} className="p-1 rounded-lg hover:bg-surface-sunken" aria-label="Close">
                <X className="w-5 h-5 text-ink-500" />
              </button>
            </div>

            {/* body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">
              {detailLoading && (
                <div className="flex items-center gap-2 text-xs text-ink-500">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading full profile…
                </div>
              )}

              {/* Account details */}
              <Section title="Account">
                <dl className="grid grid-cols-2 gap-2 text-[11px]">
                  <Info label="Joined" value={fmtDateTime(activeUser.createdAt)} />
                  <Info label="Last login" value={fmtDateTime(activeUser.lastLoginAt)} />
                  <Info label="Phone" value={activeUser.phone || "—"} />
                  <Info label="Email" value={activeUser.email} />
                  <Info label="Role" value={activeUser.role} />
                  <Info label="Onboarded" value={fmtDate(activeUser.onboardingCompletedAt)} />
                </dl>
              </Section>

              {/* Plan */}
              <Section title="Plan & commission">
                <div className="rounded-xl border border-line-subtle p-3">
                  <div className="flex items-center justify-between">
                    <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 h-6 rounded-full border ${
                      (PLAN_META[activeUser.plan] || PLAN_META.pending).color
                    }`}>
                      {(PLAN_META[activeUser.plan] || PLAN_META.pending).label}
                    </span>
                    <span className="text-[11px] text-ink-500">
                      {Math.round((activeUser.commissionRate || 0) * 100)}% commission
                    </span>
                  </div>
                  <dl className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                    <Info label="Activated" value={fmtDate(activeUser.planActivatedAt)} />
                    <Info label="Expires" value={activeUser.planExpiresAt ? fmtDate(activeUser.planExpiresAt) : "Never"} />
                    <Info label="Auto-renew" value={activeUser.autoRenew ? "On" : "Off"} />
                    <Info label="Expired" value={activeUser.isExpired ? "Yes" : "No"} />
                  </dl>
                  <Button
                    size="sm" variant="secondary"
                    className="mt-2 !h-7 !text-[11px] w-full"
                    onClick={() => askPlan(activeUser)}
                  >
                    <Crown className="w-3 h-3 mr-1" /> Override plan
                  </Button>
                </div>
              </Section>

              {/* Referrals */}
              <Section title="Referrals">
                <div className="rounded-xl border border-line-subtle p-3 space-y-2">
                  {/* As referrer: this seller's own code */}
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-ink-400 font-semibold mb-1">
                      This seller's referral code
                    </p>
                    {activeReferral?.referrer?.code || activeUser.referralCode ? (
                      <div className="flex items-center gap-2">
                        <code className="flex-1 min-w-0 h-8 px-2 rounded-lg border border-line-subtle bg-surface-base text-[11px] font-mono text-ink-900 flex items-center">
                          {activeReferral?.referrer?.code || activeUser.referralCode}
                        </code>
                        <button
                          type="button"
                          onClick={() =>
                            copyText(
                              activeReferral?.referrer?.code || activeUser.referralCode,
                              "ownCode"
                            )
                          }
                          className="inline-flex items-center gap-1 h-8 px-2 rounded-lg border border-line-strong text-[10px] font-medium hover:bg-surface-sunken"
                        >
                          {copiedKey === "ownCode" ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          {copiedKey === "ownCode" ? "Copied" : "Copy"}
                        </button>
                      </div>
                    ) : (
                      <p className="text-[11px] text-ink-400">No code yet.</p>
                    )}
                  </div>

                  {/* As referee: who referred this seller */}
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-ink-400 font-semibold mb-1">
                      Referred by
                    </p>
                    {activeUser.referredBy ? (
                      <div className="text-[11px] text-ink-700 space-y-1">
                        <p className="flex items-center gap-1">
                          <Gift className="w-3.5 h-3.5 text-brand-600 flex-shrink-0" />
                          <span className="font-medium truncate">
                            {activeUser.referredByName ||
                              activeUser.referredByBusinessName ||
                              activeUser.referredBy?.name ||
                              "—"}
                          </span>
                        </p>
                        {(activeUser.referredByEmail || activeUser.referredBy?.email) && (
                          <p className="text-ink-500 truncate">
                            {activeUser.referredByEmail || activeUser.referredBy?.email}
                          </p>
                        )}
                        {activeUser.referralSource && (
                          <p className="text-ink-500 font-mono text-[10px]">
                            Code used: {activeUser.referralSource}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-[11px] text-ink-400">
                        Not referred — signed up organically.
                      </p>
                    )}
                  </div>

                  {/* As referrer: earnings summary */}
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-ink-400 font-semibold mb-1">
                      Referral earnings
                    </p>
                    {referralLoading ? (
                      <div className="flex items-center gap-1.5 text-[11px] text-ink-500">
                        <Loader2 className="w-3 h-3 animate-spin" /> Loading…
                      </div>
                    ) : activeReferral?.earnings?.length ? (
                      <ReferralEarningsSummary
                        earnings={activeReferral.earnings}
                        balanceGHS={activeReferral.referrer?.balanceGHS ?? 0}
                      />
                    ) : (
                      <p className="text-[11px] text-ink-400">
                        No referral earnings yet.
                      </p>
                    )}
                  </div>
                </div>
              </Section>

              {/* Business */}
              <Section title="Business">
                <div className="space-y-1.5 text-[12px] text-ink-700">
                  <Row icon={<Store className="w-3.5 h-3.5" />} label="Store" value={activeUser.businessName || "—"} />
                  <Row icon={<ShoppingBag className="w-3.5 h-3.5" />} label="Category" value={activeUser.category || "—"} />
                  <Row icon={<MapPin className="w-3.5 h-3.5" />} label="Location" value={[activeUser.city, activeUser.region].filter(Boolean).join(", ") || "—"} />
                  <Row icon={<Phone className="w-3.5 h-3.5" />} label="Phone" value={activeUser.phone || "—"} />
                  <Row icon={<Mail className="w-3.5 h-3.5" />} label="Email" value={activeUser.email} />
                </div>
                {activeUser.description && (
                  <p className="mt-2 text-[12px] text-ink-600 bg-surface-sunken rounded-lg p-2.5">
                    {activeUser.description}
                  </p>
                )}
              </Section>

              {/* Payouts */}
              <Section title="Payouts (MoMo)">
                <div className="space-y-1.5 text-[12px] text-ink-700">
                  <Row icon={<Wallet className="w-3.5 h-3.5" />} label="Network" value={activeUser.momoNetwork || "—"} />
                  <Row icon={<Phone className="w-3.5 h-3.5" />} label="Number" value={activeUser.momoNumber || "—"} />
                  <Row icon={<UserIcon />} label="Account name" value={activeUser.momoAccountName || "—"} />
                </div>
              </Section>

              {/* Performance */}
              <Section title="Performance">
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <Stat icon={<Store className="w-3.5 h-3.5" />} label="Stores" value={activeUser.storeCount ?? activeUser._meta?.storeCount ?? 0} />
                  <Stat icon={<ShoppingBag className="w-3.5 h-3.5" />} label="Orders" value={activeUser.orderCount ?? activeUser._meta?.orderCount ?? 0} />
                  <Stat icon={<CircleDollarSign className="w-3.5 h-3.5" />} label="Volume" value={ghs(activeUser.orderVolumeGHS ?? 0)} />
                  <Stat icon={<TrendingUp className="w-3.5 h-3.5" />} label="Commission" value={ghs(activeUser.commissionEarnedGHS ?? 0)} />
                  <Stat icon={<TrendingDown className="w-3.5 h-3.5" />} label="Payouts" value={ghs(activeUser.sellerPayoutGHS ?? 0)} />
                  <Stat icon={<CreditCard className="w-3.5 h-3.5" />} label="Total paid" value={ghs(activeUser.totalPaidGHS ?? activeUser._meta?.totalPaidGHS ?? 0)} />
                </div>
                <p className="mt-2 text-[11px] text-ink-500">
                  {activeUser.paymentCount ?? 0} payments · last{" "}
                  {activeUser.lastPaymentAt || activeUser._meta?.lastPayment?.createdAt
                    ? fmtDate(activeUser.lastPaymentAt || activeUser._meta?.lastPayment?.createdAt)
                    : "—"}
                </p>
              </Section>

              {activeUser._stores?.length > 0 && (
                <Section title={`Recent stores (${activeUser._stores.length})`}>
                  <div className="space-y-1.5">
                    {activeUser._stores.slice(0, 5).map((s) => (
                      <div key={s._id || s.slug} className="rounded-lg border border-line-subtle p-2 text-[11px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-ink-900 truncate">{s.shopName || s.slug}</span>
                          <span className="text-ink-400">{fmtDate(s.createdAt)}</span>
                        </div>
                        <p className="text-ink-500 truncate">/{s.slug} · {s.products?.length ?? 0} products</p>
                      </div>
                    ))}
                    {activeUser._stores.length > 5 && (
                      <p className="text-[11px] text-ink-400 text-center">+ {activeUser._stores.length - 5} more</p>
                    )}
                  </div>
                </Section>
              )}

              {activeUser._orders?.length > 0 && (
                <Section title={`Recent orders (${activeUser._orders.length})`}>
                  <div className="space-y-1.5">
                    {activeUser._orders.slice(0, 5).map((o) => (
                      <div key={o._id} className="rounded-lg border border-line-subtle p-2 text-[11px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-ink-900 truncate">{o.productName}</span>
                          <span className="text-ink-900 font-semibold">{ghs(o.totalGHS ?? 0)}</span>
                        </div>
                        <p className="text-ink-500">
                          {o.reference} · {o.status} · {fmtDate(o.createdAt)}
                        </p>
                      </div>
                    ))}
                  </div>
                </Section>
              )}

              {activeUser._payments?.length > 0 && (
                <Section title={`Recent payments (${activeUser._payments.length})`}>
                  <div className="space-y-1.5">
                    {activeUser._payments.slice(0, 5).map((p) => (
                      <div key={p._id} className="rounded-lg border border-line-subtle p-2 text-[11px] flex justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium text-ink-900 truncate">{p.planName || p.planId}</p>
                          <p className="text-ink-500 truncate">{p.action} · {p.reference}</p>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className="font-semibold text-ink-900">{ghs(p.amountGHS ?? 0)}</p>
                          <p className="text-ink-400">{fmtDate(p.createdAt)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </Section>
              )}

              {activeUser.isBlocked && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-[11px] text-red-800">
                  <p className="font-semibold mb-0.5">Blocked</p>
                  <p>Reason: {activeUser.blockedReason || "Blocked by admin"}</p>
                  <p className="mt-0.5 opacity-80">Since {fmtDateTime(activeUser.blockedAt)}</p>
                </div>
              )}
            </div>

            {/* footer */}
            <div className="p-3 border-t border-line-subtle flex gap-2 flex-wrap">
              <Button
                variant="secondary"
                className={`flex-1 !text-[12px] ${
                  activeUser.isBlocked
                    ? "!text-emerald-700 !border-emerald-300 hover:!bg-emerald-50"
                    : "!text-red-700 !border-red-300 hover:!bg-red-50"
                }`}
                onClick={() => (activeUser.isBlocked ? unblock(activeUser) : askBlock(activeUser))}
                disabled={busyId === activeUser._id}
              >
                {activeUser.isBlocked ? "Unblock" : "Block"}
              </Button>
              <Button
                variant="secondary"
                className="flex-1 !text-[12px] !text-red-700 !border-red-300 hover:!bg-red-50"
                onClick={() => askDelete(activeUser)}
                disabled={busyId === activeUser._id}
              >
                <Trash2 className="w-3.5 h-3.5 mr-1" /> Delete
              </Button>
              <Button
                variant="secondary"
                className="!text-[12px]"
                onClick={() => toggleRole(activeUser)}
                disabled={busyId === activeUser._id}
              >
                {activeUser.role === "admin" ? "Make seller" : "Make admin"}
              </Button>
            </div>
          </aside>
        </>
      )}

      {/* =========================================================
          BLOCK MODAL
          ========================================================= */}
      {blockTarget && (
        <>
          <div className="fixed inset-0 bg-black/50 z-[60]" onClick={() => !blocking && setBlockTarget(null)} />
          <div className="fixed inset-0 z-[61] grid place-items-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-5">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-red-100 text-red-600 grid place-items-center flex-shrink-0">
                  <Ban className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-ink-900 text-sm">Block seller</h3>
                  <p className="text-[12px] text-ink-600 mt-1 leading-relaxed">
                    Blocking <strong>{blockTarget.fullName || blockTarget.email}</strong> kicks
                    them out immediately and blocks every API call. Provide a clear, professional
                    reason so they understand what happened and how to resolve it.
                  </p>
                </div>
              </div>
              <div className="mt-4">
                <label className="text-[11px] font-medium text-ink-700 block mb-1">
                  Reason <span className="text-ink-400">(min 20 chars)</span>
                </label>
                <textarea
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                  rows={3}
                  placeholder="e.g. Multiple confirmed fraud reports from buyers regarding undelivered orders."
                  className="w-full px-3 py-2 rounded-lg border border-line-subtle text-sm outline-none focus:border-red-500 resize-none"
                  autoFocus
                />
                <p className={`text-[10px] mt-1 ${blockReason.trim().length < 20 ? "text-red-600" : "text-emerald-600"}`}>
                  {blockReason.trim().length} / 20 chars minimum
                </p>
              </div>
              <div className="mt-4 flex gap-2 justify-end">
                <Button variant="secondary" size="sm" onClick={() => setBlockTarget(null)} disabled={blocking}>
                  Cancel
                </Button>
                <Button
                  size="sm"
                  className="!bg-red-600 hover:!bg-red-700 !text-white"
                  onClick={confirmBlock}
                  disabled={blocking || blockReason.trim().length < 20}
                >
                  {blocking ? (
                    <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Blocking…</>
                  ) : (
                    <><Ban className="w-3.5 h-3.5" /> Block</>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* =========================================================
          PLAN OVERRIDE MODAL
          ========================================================= */}
      {planTarget && (
        <>
          <div className="fixed inset-0 bg-black/50 z-[60]" onClick={() => !planSaving && setPlanTarget(null)} />
          <div className="fixed inset-0 z-[61] grid place-items-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-5">
              <h3 className="font-semibold text-ink-900 text-sm">
                Override plan — {planTarget.fullName || planTarget.email}
              </h3>
              <div className="mt-3 space-y-2">
                <div>
                  <label className="text-[11px] font-medium text-ink-700 block mb-1">Plan</label>
                  <select
                    value={planId}
                    onChange={(e) => setPlanId(e.target.value)}
                    className="w-full h-9 px-2 rounded-lg border border-line-subtle text-sm bg-white"
                  >
                    {(planCatalog.length > 0
                      ? planCatalog
                      : Object.keys(PLAN_META).map((id) => ({ id, name: PLAN_META[id].label }))
                    ).map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-medium text-ink-700 block mb-1">
                    Duration override (days) <span className="text-ink-400">— optional</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={planDays}
                    onChange={(e) => setPlanDays(e.target.value)}
                    placeholder="Leave blank for plan default"
                    className="w-full h-9 px-2 rounded-lg border border-line-subtle text-sm outline-none focus:border-brand-500"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-ink-700 block mb-1">Reason / note</label>
                  <input
                    value={planReason}
                    onChange={(e) => setPlanReason(e.target.value)}
                    className="w-full h-9 px-2 rounded-lg border border-line-subtle text-sm outline-none focus:border-brand-500"
                  />
                </div>
              </div>
              <div className="mt-4 flex gap-2 justify-end">
                <Button variant="secondary" size="sm" onClick={() => setPlanTarget(null)} disabled={planSaving}>
                  Cancel
                </Button>
                <Button size="sm" onClick={confirmPlan} disabled={planSaving}>
                  {planSaving ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving…</> : <><Crown className="w-3.5 h-3.5" /> Apply</>}
                </Button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* =========================================================
          DELETE MODAL
          ========================================================= */}
      {deleteTarget && (
        <>
          <div className="fixed inset-0 bg-black/50 z-[60]" onClick={() => !deleting && setDeleteTarget(null)} />
          <div className="fixed inset-0 z-[61] grid place-items-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-5">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-red-100 text-red-600 grid place-items-center flex-shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-ink-900 text-sm">Delete permanently?</h3>
                  <p className="text-[12px] text-ink-600 mt-1 leading-relaxed">
                    This will <strong>permanently delete</strong>{" "}
                    <strong>{deleteTarget.fullName || deleteTarget.email}</strong> and remove all
                    their stores, orders, and payment history. They will be kicked out instantly.
                    This cannot be undone.
                  </p>
                </div>
              </div>
              <div className="mt-4">
                <label className="text-[11px] font-medium text-ink-700 block mb-1">
                  Type <span className="font-mono text-red-700">DELETE</span> to confirm
                </label>
                <input
                  value={deleteConfirm}
                  onChange={(e) => setDeleteConfirm(e.target.value)}
                  placeholder="DELETE"
                  className="w-full h-10 px-3 rounded-lg border border-line-subtle text-sm outline-none focus:border-red-500 font-mono uppercase"
                  autoFocus
                />
              </div>
              <div className="mt-4 flex gap-2 justify-end">
                <Button variant="secondary" size="sm" onClick={() => setDeleteTarget(null)} disabled={deleting}>
                  Cancel
                </Button>
                <Button
                  size="sm"
                  className="!bg-red-600 hover:!bg-red-700 !text-white"
                  onClick={confirmDelete}
                  disabled={deleting || deleteConfirm.trim().toUpperCase() !== "DELETE"}
                >
                  {deleting ? (
                    <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Deleting…</>
                  ) : (
                    <><Trash2 className="w-3.5 h-3.5" /> Delete</>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/* ---------------- referral earnings summary ---------------- */

function ReferralEarningsSummary({ earnings, balanceGHS }) {
  const totals = useMemo(() => {
    let earned = 0;
    let pending = 0;
    let scheduled = 0;
    let withdrawn = 0;
    let reversed = 0;
    let planCount = 0;
    let orderCount = 0;
    for (const e of earnings) {
      const amt = Number(e.amountGHS || 0);
      if (e.status === "reversed") reversed += amt;
      else if (e.status === "withdrawn") withdrawn += amt;
      else if (e.status === "scheduled") scheduled += amt;
      else pending += amt;
      if (e.status !== "reversed") earned += amt;
      if (e.sourceType === "plan") planCount += 1;
      else if (e.sourceType === "order") orderCount += 1;
    }
    return {
      earned,
      pending,
      scheduled,
      withdrawn,
      reversed,
      planCount,
      orderCount,
      count: earnings.length,
    };
  }, [earnings]);

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-1.5 text-[11px]">
        <MiniStat label="Earned" value={ghs(totals.earned)} tone="emerald" />
        <MiniStat label="Balance" value={ghs(balanceGHS || 0)} tone="ink" />
        <MiniStat label="Pending" value={ghs(totals.pending)} tone="amber" />
        <MiniStat label="Scheduled" value={ghs(totals.scheduled)} tone="sky" />
        <MiniStat label="Withdrawn" value={ghs(totals.withdrawn)} tone="emerald" />
        <MiniStat label="Reversed" value={ghs(totals.reversed)} tone="rose" />
      </div>
      <p className="text-[10px] text-ink-400">
        {totals.count} earning{totals.count === 1 ? "" : "s"} ·{" "}
        {totals.planCount} plan{totals.planCount === 1 ? "" : "s"} ·{" "}
        {totals.orderCount} order{totals.orderCount === 1 ? "" : "s"}
      </p>
    </div>
  );
}

function MiniStat({ label, value, tone }) {
  const toneCls =
    tone === "emerald"
      ? "text-emerald-700"
      : tone === "amber"
      ? "text-amber-700"
      : tone === "sky"
      ? "text-sky-700"
      : tone === "rose"
      ? "text-rose-700"
      : "text-ink-900";
  return (
    <div className="rounded-lg border border-line-subtle bg-white p-1.5">
      <p className="text-[9px] uppercase tracking-wide text-ink-400 font-semibold">
        {label}
      </p>
      <p className={`text-[11px] font-semibold ${toneCls}`}>{value}</p>
    </div>
  );
}

/* ---------------- small UI pieces ---------------- */
function StatChip({ icon, label, value, tone = "default" }) {
  const tones = {
    default: "border-line-subtle",
    red: "border-red-200 bg-red-50/40",
  };
  return (
    <div className={`rounded-xl border bg-white px-2.5 py-2 flex items-center gap-2 ${tones[tone]}`}>
      <span className="text-ink-500 flex-shrink-0">{icon}</span>
      <div className="min-w-0">
        <p className="text-[10px] text-ink-500 truncate">{label}</p>
        <p className="text-[12px] font-semibold text-ink-900 truncate">{value}</p>
      </div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section>
      <h4 className="text-[11px] uppercase tracking-wide text-ink-500 font-semibold mb-1.5">
        {title}
      </h4>
      {children}
    </section>
  );
}

function Row({ icon, label, value }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-ink-400 flex-shrink-0">{icon}</span>
      <span className="text-ink-500 w-24 flex-shrink-0">{label}</span>
      <span className="text-ink-900 truncate font-medium">{value}</span>
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div>
      <dt className="text-ink-400">{label}</dt>
      <dd className="text-ink-900 font-medium truncate">{value}</dd>
    </div>
  );
}

function Stat({ icon, label, value }) {
  return (
    <div className="rounded-lg border border-line-subtle p-2 flex items-center gap-2">
      <span className="text-brand-600 flex-shrink-0">{icon}</span>
      <div className="min-w-0">
        <p className="text-[10px] text-ink-500">{label}</p>
        <p className="text-[12px] font-semibold text-ink-900 truncate">{value}</p>
      </div>
    </div>
  );
}

function UserIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21v-1a6 6 0 0 1 12 0v1" />
    </svg>
  );
}
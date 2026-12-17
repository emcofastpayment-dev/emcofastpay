// src/pages/seller/Referrals.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Copy,
  Check,
  Users,
  Wallet,
  TrendingUp,
  Gift,
  Crown,
  Banknote,
  RefreshCw,
  Loader2,
  Info,
  Share2,
  Download,
  AlertCircle,
  ArrowRight,
  X,
  Clock3,
  MessageCircle,
  Send,
  Mail,
  Music2,
  Smartphone,
  Link2,
  Package,
} from "lucide-react";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Toast from "../../components/ui/Toast";
import EmptyState from "../../components/ui/EmptyState";
import DataTable from "../../components/ui/DataTable";
import {
  currentUser,
  getReferralSummary,
  listReferees,
  listReferralEarnings,
  withdrawReferralEarnings,
} from "../../lib/store";
import { ghs, relativeTime } from "../../lib/format";

/* ================================================================
   Brand icons
   ================================================================ */

function FacebookIcon({ className }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  );
}

function InstagramIcon({ className }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

/* ================================================================
   Share platforms
   ================================================================ */

function buildSharePlatforms(summary, copyText) {
  if (!summary) return [];

  const enc = encodeURIComponent;
  const link = summary.link;
  const fullText = `Join me on Emco — the easiest way to sell online in Ghana. Sign up with my link: ${link}`;
  const shortText = "Join me on Emco — sell online in Ghana";
  const subject = "Join me on Emco";

  return [
    {
      key: "whatsapp",
      label: "WhatsApp",
      icon: MessageCircle,
      color: "bg-[#25D366]/10 text-[#128C7E] hover:bg-[#25D366]/20",
      href: `https://wa.me/?text=${enc(fullText)}`,
    },
    {
      key: "x",
      label: "X (Twitter)",
      icon: X,
      color: "bg-slate-100 text-slate-800 hover:bg-slate-200",
      href: `https://twitter.com/intent/tweet?text=${enc(
        shortText
      )}&url=${enc(link)}`,
    },
    {
      key: "facebook",
      label: "Facebook",
      icon: FacebookIcon,
      color: "bg-[#1877F2]/10 text-[#1877F2] hover:bg-[#1877F2]/20",
      href: `https://www.facebook.com/sharer/sharer.php?u=${enc(link)}`,
    },
    {
      key: "telegram",
      label: "Telegram",
      icon: Send,
      color: "bg-[#26A5E4]/10 text-[#26A5E4] hover:bg-[#26A5E4]/20",
      href: `https://t.me/share/url?url=${enc(link)}&text=${enc(shortText)}`,
    },
    {
      key: "email",
      label: "Email",
      icon: Mail,
      color: "bg-surface-sunken text-ink-700 hover:bg-line-strong",
      href: `mailto:?subject=${enc(subject)}&body=${enc(fullText)}`,
    },
    {
      key: "instagram",
      label: "Instagram",
      icon: InstagramIcon,
      color: "bg-pink-50 text-pink-600 hover:bg-pink-100",
      onClick: () => copyText(link, "instagram"),
      hint: "Link copied — open Instagram and paste it in your story or bio.",
    },
    {
      key: "tiktok",
      label: "TikTok",
      icon: Music2,
      color: "bg-slate-900/5 text-slate-900 hover:bg-slate-900/10",
      onClick: () => copyText(link, "tiktok"),
      hint: "Link copied — open TikTok and paste it in your bio.",
    },
  ];
}

/* ================================================================
   Main page
   ================================================================ */

export default function Referrals() {
  const [user, setUser] = useState(null);
  const [summary, setSummary] = useState(null);
  const [referees, setReferees] = useState([]);
  const [earnings, setEarnings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState({ msg: "", type: "success" });

  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedPlatform, setCopiedPlatform] = useState("");
  const [copiedSignupLink, setCopiedSignupLink] = useState("");

  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);

  const canNativeShare =
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function";

  /* ---------------- data load ---------------- */

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const u = await currentUser();
      if (!u) {
        setLoading(false);
        return;
      }
      setUser(u);

      /*
        IMPORTANT:
          `getReferralSummary`, `listReferees`, and `listReferralEarnings`
          now THROW on real backend errors (401, 500, network) instead
          of silently returning `null`/`[]`. That means:

            - If the backend is down, `Promise.all` rejects, we hit
              the `catch` below, and the error banner renders.
            - If the backend responds 200 with zero referrals, we
              get `referees: []`, `earnings: []`, and the empty
              states render correctly.

          The old `if (!sum) { setError(...) }` guard is now
          unnecessary because `sum` will never be `null` on success.
          We keep a defensive check in case the backend ever returns
          an unexpected shape.
      */
      const [sum, refRows, earnRows] = await Promise.all([
        getReferralSummary(),
        listReferees(),
        listReferralEarnings(),
      ]);

      if (!sum || typeof sum !== "object") {
        setError("Could not load your referral information.");
        setLoading(false);
        return;
      }

      setSummary(sum);
      setReferees(Array.isArray(refRows) ? refRows : []);
      setEarnings(Array.isArray(earnRows) ? earnRows : []);
    } catch (err) {
      setError(err.message || "Could not load your referrals.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /* ---------------- clipboard ---------------- */

  const copyText = useCallback(async (text, which = "generic") => {
    try {
      await navigator.clipboard.writeText(text);

      if (which === "link") {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
      } else if (which === "code") {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 2000);
      } else if (which.startsWith("signup-")) {
        setCopiedSignupLink(which);
        setTimeout(() => setCopiedSignupLink(""), 2000);
      } else {
        setCopiedPlatform(which);
        setTimeout(() => setCopiedPlatform(""), 2000);
      }
    } catch {
      setToast({
        msg: "Copy failed — select and copy manually.",
        type: "error",
      });
    }
  }, []);

  /* ---------------- native share ---------------- */

  async function nativeShare() {
    if (!summary) return;
    const text = `Join me on Emco — the easiest way to sell online in Ghana. Sign up with my link: ${summary.link}`;
    try {
      await navigator.share({
        title: "Join me on Emco",
        text,
        url: summary.link,
      });
    } catch (err) {
      if (err?.name !== "AbortError") {
        await copyText(summary.link, "link");
        setToast({
          msg: "Share sheet unavailable — link copied instead.",
          type: "success",
        });
      }
    }
  }

  /* ---------------- withdraw (T+1 scheduled) ---------------- */

  async function doWithdraw(amountGHS) {
    setWithdrawing(true);
    try {
      /*
        Backend now returns 202 Accepted with:
          {
            success: true,
            pending: true,
            amountGHS,
            scheduledForAt,
            message,
          }

        Nothing has been paid yet — the hourly sweep will release it
        within ~24h. Show a "Scheduled" toast, not a "Done" toast, so
        the seller isn't misled.
      */
      const res = await withdrawReferralEarnings(amountGHS);
      const amount = Number(res?.amountGHS || amountGHS || 0);
      const message =
        res?.message ||
        `GHS ${amount.toFixed(
          2
        )} scheduled. It will reach your MoMo within 24 hours (T+1).`;

      setToast({
        msg: res?.pending ? `Scheduled — ${message}` : message,
        type: "success",
      });
      setWithdrawOpen(false);
      await load();
    } catch (err) {
      const reason = err?.reason || "";
      const copyByReason = {
        no_balance: "You have no referral balance to withdraw yet.",
        below_minimum: `Referral withdrawals start at ${ghs(
          summary?.minWithdrawGHS || 20
        )}.`,
        no_recipient:
          "Add your MoMo payout details on the Payouts page before withdrawing.",
        platform_balance_low:
          "Referral payouts are briefly paused. Please try again shortly.",
        transfer_approval_required:
          "Your payout is pending approval. It will send automatically once approved.",
      };
      setToast({
        msg: copyByReason[reason] || err.message || "Could not withdraw.",
        type: "error",
      });
    } finally {
      setWithdrawing(false);
    }
  }

  /* ---------------- derived ---------------- */

  const platforms = useMemo(
    () => buildSharePlatforms(summary, copyText),
    [summary, copyText]
  );

  /* EARNINGS columns */
  const earningsCols = useMemo(
    () => [
      {
        key: "date",
        label: "Date",
        render: (r) => (
          <div>
            <p className="text-sm text-ink-900">{formatDate(r.createdAt)}</p>
            <p className="text-[11px] text-ink-500">
              {relativeTime(r.createdAt)}
            </p>
          </div>
        ),
      },
      {
        key: "referee",
        label: "From",
        render: (r) => (
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink-900 truncate">
              {r.refereeName || "—"}
            </p>
            <p className="text-[11px] text-ink-500 truncate">
              {r.refereeEmail || ""}
            </p>
          </div>
        ),
      },
      {
        key: "source",
        label: "Source",
        render: (r) => {
          if (r.sourceType === "plan") {
            return (
              <Badge tone="info">
                <Crown className="w-3 h-3 mr-1" /> Plan purchase
              </Badge>
            );
          }
          if (r.sourceType === "manual") {
            return <Badge tone="neutral">Adjustment</Badge>;
          }
          return (
            <Badge tone="success">
              <TrendingUp className="w-3 h-3 mr-1" /> Order
            </Badge>
          );
        },
      },
      {
        key: "commission",
        label: "Source commission",
        align: "right",
        render: (r) => (
          <span className="text-xs text-ink-500">{ghs(r.commissionGHS)}</span>
        ),
      },
      {
        key: "rate",
        label: "Rate",
        align: "right",
        render: (r) => (
          <span className="text-[11px] text-ink-500">{r.ratePct}%</span>
        ),
      },
      {
        key: "amount",
        label: "You earned",
        align: "right",
        render: (r) => (
          <span className="font-semibold text-emerald-700">
            +{ghs(r.amountGHS)}
          </span>
        ),
      },
      {
        key: "status",
        label: "Status",
        render: (r) => {
          if (r.status === "reversed") {
            return (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-rose-100 text-rose-800 px-2 py-0.5 rounded-md">
                <AlertCircle className="w-3 h-3" /> Reversed
              </span>
            );
          }
          if (r.status === "withdrawn") {
            return (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md">
                <Check className="w-3 h-3" /> Withdrawn
              </span>
            );
          }
          if (r.status === "scheduled") {
            return (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-sky-100 text-sky-800 px-2 py-0.5 rounded-md">
                <Clock3 className="w-3 h-3" /> Scheduled (T+1)
              </span>
            );
          }
          return (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-md">
              <Clock3 className="w-3 h-3" /> Pending
            </span>
          );
        },
      },
    ],
    []
  );

  /* REFEREES columns — with signup link + plan */
  const refereesCols = useMemo(
    () => [
      {
        key: "referee",
        label: "Referee",
        render: (r) => (
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink-900 truncate">
              {r.refereeName || "—"}
            </p>
            <p className="text-[11px] text-ink-500 truncate">
              {r.refereeEmail || ""}
            </p>
          </div>
        ),
      },
      {
        key: "signupLink",
        label: "Link used",
        render: (r) => {
          const link = r.signupLink || "";
          if (!link) {
            return <span className="text-[11px] text-ink-400">—</span>;
          }
          const copied = copiedSignupLink === `signup-${r.referralId}`;
          return (
            <button
              type="button"
              onClick={() => copyText(link, `signup-${r.referralId}`)}
              className="inline-flex items-center gap-1 text-[11px] text-ink-600 hover:text-brand-700 max-w-[180px] truncate"
              title={link}
            >
              <Link2 className="w-3 h-3 flex-shrink-0" />
              <span className="truncate font-mono">
                {decodeURIComponent(link)}
              </span>
              {copied ? (
                <Check className="w-3 h-3 text-emerald-600 flex-shrink-0" />
              ) : (
                <Copy className="w-3 h-3 flex-shrink-0" />
              )}
            </button>
          );
        },
      },
      {
        key: "signupPlan",
        label: "Plan subscribed",
        render: (r) => {
          if (!r.signupPlanId || r.signupPlanId === "free") {
            return (
              <Badge tone="neutral">
                <Package className="w-3 h-3 mr-1" /> Free
              </Badge>
            );
          }
          return (
            <Badge tone="brand">
              <Crown className="w-3 h-3 mr-1" />
              {r.signupPlanName || planLabel(r.signupPlanId)}
            </Badge>
          );
        },
      },
      {
        key: "role",
        label: "Role",
        render: (r) => (
          <Badge tone={r.refereeRole === "admin" ? "brand" : "info"}>
            {r.refereeRole || "seller"}
          </Badge>
        ),
      },
      {
        key: "signedUpAt",
        label: "Joined",
        render: (r) => (
          <span className="text-xs text-ink-500">
            {relativeTime(r.signedUpAt)}
          </span>
        ),
      },
      {
        key: "earnings",
        label: "You earned",
        align: "right",
        render: (r) => (
          <span className="font-semibold text-emerald-700">
            {ghs(r.totalEarnedGHS || 0)}
          </span>
        ),
      },
      {
        key: "status",
        label: "Status",
        align: "right",
        render: (r) =>
          r.status === "revoked" ? (
            <Badge tone="danger">Revoked</Badge>
          ) : (
            <Badge tone="success">Active</Badge>
          ),
      },
    ],
    [copiedSignupLink, copyText]
  );

  /* ---------------- render gates ---------------- */

  if (loading) {
    return (
      <div className="max-w-4xl space-y-4">
        <div>
          <h1 className="text-2xl font-display font-semibold">Referrals</h1>
          <p className="text-sm text-ink-500 mt-0.5">
            Earn when the sellers you invite grow on Emco.
          </p>
        </div>
        <Card className="p-16 text-center">
          <Loader2 className="w-6 h-6 animate-spin text-brand-600 mx-auto" />
          <p className="mt-3 text-sm text-ink-500">Loading your referrals…</p>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-4xl space-y-4">
        <div>
          <h1 className="text-2xl font-display font-semibold">Referrals</h1>
        </div>
        <Card className="p-8 text-center">
          <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-3" />
          <p className="font-medium text-ink-900">Could not load referrals</p>
          <p className="text-sm text-ink-500 mt-1">{error}</p>
          <Button className="mt-4" onClick={load}>
            <RefreshCw className="w-4 h-4" /> Try again
          </Button>
        </Card>
      </div>
    );
  }

  if (!summary) return null;

  const canWithdraw = summary.balanceGHS >= summary.minWithdrawGHS;

  return (
    <div className="max-w-5xl space-y-5">
      <Toast
        message={toast.msg}
        type={toast.type}
        onClose={() => setToast({ msg: "" })}
      />

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-semibold">Referrals</h1>
          <p className="text-sm text-ink-500 mt-0.5">
            Invite other sellers and earn from their growth on Emco.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-line-strong text-xs font-medium hover:bg-surface-sunken"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
          />
          Refresh
        </button>
      </div>

      {/* How it works banner */}
      <Card className="p-4 sm:p-5 bg-gradient-to-br from-brand-50 to-white border-brand-200">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand-100 text-brand-700 grid place-items-center flex-shrink-0">
            <Gift className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-brand-900">
              Earn {summary.rates.planRatePct}% of plans &{" "}
              {summary.rates.orderRatePct}% of order commission
            </p>
            <p className="text-xs text-brand-800 mt-1 leading-relaxed">
              When someone signs up with your link, you earn{" "}
              <strong>{summary.rates.planRatePct}%</strong> of the value of any
              Emco plan they buy, and{" "}
              <strong>{summary.rates.orderRatePct}%</strong> of the platform
              commission on every order they make. You earn for{" "}
              <strong>{summary.attributionWindowDays} days</strong> after they
              sign up.
            </p>
          </div>
        </div>
      </Card>

      {/* Your link + code */}
      <div className="grid gap-3 sm:grid-cols-2">
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-500 mb-2">
            Your referral link
          </p>
          <div className="flex items-center gap-2">
            <input
              readOnly
              value={summary.link}
              onFocus={(e) => e.target.select()}
              className="flex-1 min-w-0 h-9 px-2.5 rounded-lg border border-line-strong bg-surface-base text-xs font-mono text-ink-700"
            />
            <button
              type="button"
              onClick={() => copyText(summary.link, "link")}
              className="inline-flex items-center gap-1 h-9 px-3 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700 flex-shrink-0"
            >
              {copiedLink ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedLink ? "Copied" : "Copy"}
            </button>
          </div>
        </Card>

        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-500 mb-2">
            Your referral code
          </p>
          <div className="flex items-center gap-2">
            <div className="flex-1 min-w-0 h-9 px-2.5 rounded-lg border border-line-strong bg-surface-base text-sm font-mono font-semibold text-ink-900 flex items-center">
              {summary.code}
            </div>
            <button
              type="button"
              onClick={() => copyText(summary.code, "code")}
              className="inline-flex items-center gap-1 h-9 px-3 rounded-lg border border-line-strong text-xs font-semibold text-ink-700 hover:bg-surface-sunken flex-shrink-0"
            >
              {copiedCode ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedCode ? "Copied" : "Copy"}
            </button>
          </div>
        </Card>
      </div>

      {/* Share section */}
      <Card className="p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-brand-600" />
            <h2 className="font-display font-semibold text-ink-900 text-sm">
              Share your referral link
            </h2>
          </div>
          {canNativeShare && (
            <button
              type="button"
              onClick={nativeShare}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-line-strong text-[11px] font-medium text-ink-700 hover:bg-surface-sunken"
            >
              <Smartphone className="w-3.5 h-3.5" />
              More apps…
            </button>
          )}
        </div>
        <p className="text-[11px] text-ink-500 mb-3 leading-relaxed">
          Post on your story, bio, or send directly. Each platform opens with
          the link pre-filled — Instagram and TikTok will copy the link for you
          to paste.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
          {platforms.map((p) => {
            const Icon = p.icon;
            const copied = copiedPlatform === p.key;

            const inner = (
              <>
                <span
                  className={`w-9 h-9 rounded-lg grid place-items-center flex-shrink-0 ${p.color}`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-ink-900 truncate">
                    {p.label}
                  </p>
                  <p className="text-[10px] text-ink-500 truncate">
                    {copied ? "Copied!" : p.hint || "Open & share"}
                  </p>
                </div>
              </>
            );

            if (p.href) {
              return (
                <a
                  key={p.key}
                  href={p.href}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 p-2 rounded-xl border border-line-subtle bg-white hover:border-brand-200 hover:bg-surface-base transition"
                >
                  {inner}
                </a>
              );
            }

            return (
              <button
                key={p.key}
                type="button"
                onClick={p.onClick}
                className="flex items-center gap-2 p-2 rounded-xl border border-line-subtle bg-white hover:border-brand-200 hover:bg-surface-base transition text-left"
              >
                {inner}
              </button>
            );
          })}
        </div>
      </Card>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi
          icon={Users}
          label="Total signups"
          value={String(summary.totalReferrals)}
        />
        <Kpi
          icon={TrendingUp}
          label="Active referrals"
          value={String(summary.activeReferrals)}
        />
        <Kpi
          icon={Wallet}
          label="Total earned"
          value={ghs(summary.earningsTotal)}
        />
        <Kpi
          icon={Banknote}
          label="Available to withdraw"
          value={ghs(summary.balanceGHS)}
          tone="brand"
        />
      </div>

      {/* Balance card */}
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-700 grid place-items-center flex-shrink-0">
              <Banknote className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">
                Referral balance
              </p>
              <p className="mt-1 text-3xl font-display font-semibold text-ink-900">
                {ghs(summary.balanceGHS)}
              </p>
              <p className="mt-1 text-[11px] text-ink-500 leading-relaxed">
                {canWithdraw
                  ? `Withdraw anytime. Minimum: ${ghs(
                      summary.minWithdrawGHS
                    )}.`
                  : `Withdrawals unlock when your balance reaches ${ghs(
                      summary.minWithdrawGHS
                    )}.`}
              </p>
              <p className="mt-2 text-[10px] text-ink-400">
                Pending: {ghs(summary.pendingTotal)} · Scheduled:{" "}
                {ghs(summary.scheduledTotal || 0)} · Withdrawn:{" "}
                {ghs(summary.withdrawnTotal)}
              </p>
              <p className="mt-1 text-[10px] text-ink-400">
                Payouts arrive within {summary.payoutDelayHours || 24}h of a
                withdrawal (T+1 settlement).
              </p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-2">
            <button
              type="button"
              onClick={() => setWithdrawOpen(true)}
              disabled={!canWithdraw}
              className={`inline-flex items-center gap-2 h-10 px-4 rounded-lg text-sm font-semibold transition ${
                canWithdraw
                  ? "bg-emerald-600 text-white hover:bg-emerald-700"
                  : "bg-surface-sunken text-ink-400 cursor-not-allowed"
              }`}
            >
              <Download className="w-4 h-4" />
              Withdraw
            </button>
          </div>
        </div>
      </Card>

      {/* Referees table */}
      <Card>
        <div className="px-5 py-4 border-b border-line-subtle flex items-center gap-2">
          <Users className="w-4 h-4 text-ink-500" />
          <h2 className="font-display font-semibold text-ink-900 text-sm">
            People you referred
          </h2>
          <span className="text-xs text-ink-400">({referees.length})</span>
        </div>
        <p className="px-5 py-2 text-[11px] text-ink-500 border-b border-line-subtle">
          Full transparency: each row shows the exact link they signed up
          with, and the plan they subscribed to.
        </p>
        {referees.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No referrals yet"
            body="Share your link on WhatsApp, X, or anywhere your friends hang out. The moment someone signs up with your code, they'll appear here."
          />
        ) : (
          <DataTable columns={refereesCols} rows={referees} />
        )}
      </Card>

      {/* Earnings table */}
      <Card>
        <div className="px-5 py-4 border-b border-line-subtle flex items-center gap-2">
          <Wallet className="w-4 h-4 text-ink-500" />
          <h2 className="font-display font-semibold text-ink-900 text-sm">
            Earnings history
          </h2>
          <span className="text-xs text-ink-400">({earnings.length})</span>
        </div>
        {earnings.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="No earnings yet"
            body="Once someone you referred buys a plan or makes a sale, your commission will appear here."
          />
        ) : (
          <DataTable columns={earningsCols} rows={earnings} />
        )}
      </Card>

      {/* Explainer */}
      <Card className="p-5 bg-surface-sunken border-0">
        <h2 className="font-medium mb-2 flex items-center gap-2">
          <Info className="w-4 h-4 text-ink-500" />
          How referral earnings work
        </h2>
        <ul className="text-sm text-ink-600 space-y-2 list-disc list-inside">
          <li>
            You earn <strong>{summary.rates.planRatePct}%</strong> of the value
            of any Emco plan a referred seller buys — credited the moment their
            payment succeeds.
          </li>
          <li>
            You earn <strong>{summary.rates.orderRatePct}%</strong> of the
            platform commission on every order they make. This is a share of
            what Emco earns, not of the seller's revenue.
          </li>
          <li>
            You earn for <strong>{summary.attributionWindowDays} days</strong>{" "}
            after a referred person signs up. After that, new activity no
            longer credits you — but anything already earned stays in your
            balance.
          </li>
          <li>
            If the underlying order or plan is refunded, the corresponding
            earning is reversed.
          </li>
          <li>
            Withdrawals require a minimum of{" "}
            <strong>{ghs(summary.minWithdrawGHS)}</strong>. Paystack settles
            to Emco on a <strong>T+1</strong> basis, so referral payouts are
            released to your MoMo within <strong>24 hours</strong> of the
            withdraw request — the same professional cadence Paystack uses for
            seller payouts.
          </li>
        </ul>
      </Card>

      {withdrawOpen && (
        <ReferralWithdrawModal
          balance={summary.balanceGHS}
          minimum={summary.minWithdrawGHS}
          busy={withdrawing}
          onClose={() => setWithdrawOpen(false)}
          onSubmit={(amt) => doWithdraw(amt)}
        />
      )}
    </div>
  );
}

/* ================================================================
   Sub-components
   ================================================================ */

function Kpi({ icon: Icon, label, value, tone }) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-500">
          {label}
        </p>
        <span
          className={`w-8 h-8 rounded-lg grid place-items-center ${
            tone === "brand"
              ? "bg-brand-50 text-brand-700"
              : "bg-surface-sunken text-ink-600"
          }`}
        >
          <Icon className="w-4 h-4" />
        </span>
      </div>
      <p className="mt-1 text-xl font-display font-semibold text-ink-900">
        {value}
      </p>
    </Card>
  );
}

function ReferralWithdrawModal({ balance, minimum, busy, onClose, onSubmit }) {
  const [amount, setAmount] = useState(Number(balance).toFixed(2));
  const numeric = Number(amount);
  const invalid =
    !Number.isFinite(numeric) || numeric < minimum || numeric > Number(balance);

  function submit() {
    if (invalid) return;
    onSubmit(Number(numeric.toFixed(2)));
  }

  return (
    <div className="fixed inset-0 bg-black/40 grid place-items-center z-50 p-4">
      <Card className="w-full max-w-sm p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-display font-semibold text-sm">
            Withdraw referral earnings
          </h3>
          <button
            onClick={onClose}
            className="p-1 rounded-md hover:bg-surface-sunken"
            disabled={busy}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-ink-500 mb-3">
          Balance: <strong>{ghs(Number(balance))}</strong>
          <br />
          Minimum withdrawal: {ghs(minimum)}
        </p>
        <label className="block text-[12px] font-medium text-ink-700 mb-1">
          Amount
        </label>
        <input
          type="number"
          min={minimum}
          max={balance}
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="w-full h-10 px-3 rounded-md border border-line-strong text-sm bg-white focus:outline-none focus:border-brand-500"
        />
        {invalid && (
          <p className="text-[11px] text-rose-700 mt-1">
            Enter an amount between {ghs(minimum)} and {ghs(Number(balance))}.
          </p>
        )}
        <p className="mt-3 text-[11px] text-ink-500 leading-relaxed">
          The payout is scheduled and reaches your registered MoMo within{" "}
          <strong>24 hours</strong> (T+1 settlement via Paystack). You'll get
          an SMS from your network once it lands.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy || invalid}>
            {busy ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ArrowRight className="w-4 h-4" />
            )}
            {busy ? "Scheduling…" : "Withdraw"}
          </Button>
        </div>
      </Card>
    </div>
  );
}

/* ================================================================
   Helpers
   ================================================================ */

function planLabel(planId) {
  const map = {
    free: "Free",
    daily: "Daily",
    weekly: "Weekly",
    monthly: "Monthly Pro",
    yearly: "Yearly Pro",
  };
  return map[String(planId || "").toLowerCase()] || String(planId || "");
}

function formatDate(ts) {
  if (!ts) return "—";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GH", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
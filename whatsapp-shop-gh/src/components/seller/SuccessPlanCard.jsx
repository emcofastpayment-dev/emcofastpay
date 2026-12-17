import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Store,
  Package,
  ShoppingBag,
  TrendingUp,
  MessageCircle,
  Truck,
  Calculator,
  Camera,
  Wallet,
  ShieldCheck,
  Boxes,
  Rocket,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  MapPin,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";

const ICONS = {
  Store,
  Package,
  ShoppingBag,
  TrendingUp,
  MessageCircle,
  Truck,
  Calculator,
  Camera,
  Wallet,
  ShieldCheck,
  Boxes,
  Rocket,
};

const TONE_CLASSES = {
  brand: "bg-brand-50 text-brand-700 border-brand-200",
  amber: "bg-amber-50 text-amber-800 border-amber-200",
  green: "bg-emerald-50 text-emerald-800 border-emerald-200",
  red: "bg-red-50 text-red-700 border-red-200",
};

export default function SuccessPlanCard({ plan, channelTips, regionTip }) {
  if (!plan || plan.length === 0) return null;

  return (
    <Card className="overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-line-subtle flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <Sparkles className="w-4 h-4 text-brand-600 flex-shrink-0" />
            <h2 className="font-display font-semibold text-ink-900">
              Your Success Plan
            </h2>
          </div>
          <p className="text-xs text-ink-500 leading-relaxed">
            Built from what you told us at signup. Every step is one tap away.
          </p>
        </div>
      </div>

      {/* Playbook cards */}
      <div className="divide-y divide-line-subtle">
        {plan.map((p) => (
          <PlaybookRow key={p.id} playbook={p} />
        ))}
      </div>

      {/* Channel tips */}
      {channelTips && channelTips.length > 0 && (
        <div className="px-5 py-4 bg-surface-base border-t border-line-subtle">
          <p className="text-[10px] uppercase tracking-wider text-ink-400 font-semibold mb-2">
            Ready-made scripts for your channels
          </p>
          <div className="space-y-2">
            {channelTips.slice(0, 3).map((c) => (
              <ChannelTip key={c.key} tip={c} />
            ))}
          </div>
        </div>
      )}

      {/* Region tip */}
      {regionTip && (
        <div className="px-5 py-3 border-t border-line-subtle flex items-start gap-2.5">
          <div className="w-7 h-7 rounded-md bg-brand-50 text-brand-600 grid place-items-center flex-shrink-0">
            <MapPin className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-ink-900">
              Tip for {regionTip.region} sellers
            </p>
            <p className="text-[11px] text-ink-500 mt-0.5 leading-relaxed">
              {regionTip.tip}
            </p>
          </div>
        </div>
      )}
    </Card>
  );
}

/* ================================================================
   PlaybookRow — collapsible step list
   ================================================================ */

function PlaybookRow({ playbook }) {
  const [open, setOpen] = useState(playbook.priority <= 2); // auto-open urgent ones
  const Icon = ICONS[playbook.iconName] || Sparkles;
  const toneCls = TONE_CLASSES[playbook.tone] || TONE_CLASSES.brand;

  return (
    <div className="px-5 py-4">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-start gap-3 text-left"
      >
        <div
          className={`w-9 h-9 rounded-lg grid place-items-center flex-shrink-0 border ${toneCls}`}
        >
          <Icon className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-ink-900">
            {playbook.title}
          </p>
          <p className="text-[11px] text-ink-500 mt-0.5 leading-relaxed">
            {playbook.why}
          </p>
        </div>
        <span className="flex-shrink-0 mt-1 text-ink-400">
          {open ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
        </span>
      </button>

      {open && (
        <ol className="mt-3 ml-12 space-y-2">
          {playbook.steps.map((s, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-surface-sunken text-ink-600 grid place-items-center text-[10px] font-semibold flex-shrink-0 mt-0.5">
                {i + 1}
              </span>
              {s.to ? (
                <Link
                  to={s.to}
                  className="text-xs text-brand-600 hover:underline font-medium leading-relaxed"
                >
                  {s.label}
                </Link>
              ) : (
                <span className="text-xs text-ink-700 leading-relaxed">
                  {s.label}
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/* ================================================================
   ChannelTip — copy-able script
   ================================================================ */

function ChannelTip({ tip }) {
  const [copied, setCopied] = useState(false);

  function copy() {
    navigator.clipboard.writeText(tip.script).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }

  return (
    <div className="rounded-lg border border-line-subtle bg-white p-3">
      <div className="flex items-start justify-between gap-2 mb-1.5">
        <p className="text-xs font-medium text-ink-900">{tip.label}</p>
        <button
          onClick={copy}
          className="inline-flex items-center gap-1 text-[10px] font-semibold text-brand-600 hover:underline"
        >
          {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p className="text-[11px] text-ink-500 leading-relaxed mb-2">
        {tip.tip}
      </p>
      <pre className="text-[11px] text-ink-700 whitespace-pre-wrap leading-relaxed font-sans bg-surface-base rounded-md border border-line-subtle p-2">
        {tip.script}
      </pre>
    </div>
  );
}
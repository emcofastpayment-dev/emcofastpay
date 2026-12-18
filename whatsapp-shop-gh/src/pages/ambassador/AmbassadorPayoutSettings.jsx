// src/pages/ambassador/AmbassadorPayoutSettings.jsx
import { useCallback, useEffect, useState } from "react";
import {
  Banknote,
  Loader2,
  AlertCircle,
  RefreshCw,
  ShieldCheck,
  CheckCircle2,
  Clock3,
} from "lucide-react";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Toast from "../../components/ui/Toast";
import {
  currentUser,
  getAmbassadorPayoutBalance,
  setupAmbassadorPayout,
  updateAmbassadorPayout,
} from "../../lib/store";
import { MOMO_NETWORKS } from "../../lib/brand";
import { ghs } from "../../lib/format";

const inputBase =
  "w-full h-10 rounded-md border border-line-subtle bg-white px-3 text-[13px] text-ink-900 placeholder:text-ink-400 outline-none transition focus:border-ink-900 focus:ring-1 focus:ring-ink-900/10";

export default function AmbassadorPayoutSettings() {
  const [user, setUser] = useState(null);
  const [balance, setBalance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState({ msg: "", type: "success" });
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    momoNetwork: "MTN",
    momoNumber: "",
    momoAccountName: "",
  });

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
      const bal = await getAmbassadorPayoutBalance();
      setBalance(bal);
      setForm({
        momoNetwork: bal?.momoNetwork || u.momoNetwork || "MTN",
        momoNumber: bal?.momoNumber || u.momoNumber || "",
        momoAccountName: bal?.momoAccountName || u.momoAccountName || "",
      });
    } catch (err) {
      setError(err.message || "Could not load payout settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  async function save(e) {
    e.preventDefault();
    setError("");
    const cleanNumber = form.momoNumber.replace(/\D/g, "");
    if (cleanNumber.length < 9) {
      setError("Please enter a valid Ghana MoMo number.");
      return;
    }
    if (!form.momoAccountName.trim()) {
      setError("Please enter the name registered on your MoMo.");
      return;
    }

    setSaving(true);
    try {
      const existing = balance?.recipientSetup;
      if (existing) {
        const res = await updateAmbassadorPayout({
          momoNetwork: form.momoNetwork,
          momoNumber: cleanNumber,
          momoAccountName: form.momoAccountName.trim(),
        });
        if (res?.needsRecipientReset) {
          // Identity changed — create a fresh Paystack recipient now.
          await setupAmbassadorPayout({
            momoNetwork: form.momoNetwork,
            momoNumber: cleanNumber,
            momoAccountName: form.momoAccountName.trim(),
          });
        }
      } else {
        await setupAmbassadorPayout({
          momoNetwork: form.momoNetwork,
          momoNumber: cleanNumber,
          momoAccountName: form.momoAccountName.trim(),
        });
      }
      setToast({ msg: "Payout details saved.", type: "success" });
      await load();
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err.message ||
        "Could not save payout details.";
      setError(msg);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-md border border-line-subtle bg-white p-16 grid place-items-center">
        <Loader2 className="w-5 h-5 animate-spin text-ink-400" />
        <p className="mt-2 text-[12px] text-ink-500">
          Loading your payout settings…
        </p>
      </div>
    );
  }

  const hasRecipient = !!balance?.recipientSetup;
  const verified = !!balance?.paystackAccountVerified;

  return (
    <div className="space-y-4">
      <Toast
        message={toast.msg}
        type={toast.type}
        onClose={() => setToast({ msg: "" })}
      />

      <div>
        <p className="text-[10.5px] font-medium uppercase tracking-wider text-brand-600 mb-1">
          Ambassador · Payout settings
        </p>
        <h1 className="text-[20px] sm:text-[22px] font-semibold tracking-tight text-ink-900 leading-tight">
          Where we send your 50% share
        </h1>
        <p className="text-[12.5px] text-ink-500 mt-1 max-w-xl">
          Your referral payouts go to this MoMo number. Paystack settles on the
          next working day (T+1), so money lands within 24 hours — never the
          same day.
        </p>
      </div>

      {balance && (
        <Card className="p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-md bg-emerald-50 text-emerald-700 grid place-items-center shrink-0">
              <Banknote className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10.5px] font-medium uppercase tracking-wider text-ink-500 mb-1">
                Available balance
              </p>
              <p className="text-[24px] font-display font-semibold text-ink-900 tabular-nums leading-none">
                {ghs(balance.balanceGHS)}
              </p>
              <p className="text-[11px] text-ink-500 mt-2 leading-relaxed">
                {balance.noticeCopy}
              </p>
            </div>
          </div>
        </Card>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12px] text-red-800"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span className="leading-relaxed">{error}</span>
        </div>
      )}

      <Card className="p-4 sm:p-5">
        <form onSubmit={save} className="space-y-3">
          <div>
            <p className="text-[12px] font-medium text-ink-700 mb-2">
              MoMo details
            </p>
            <div className="grid grid-cols-[110px_1fr] gap-2">
              <select
                aria-label="Network"
                value={form.momoNetwork}
                onChange={(e) => set("momoNetwork", e.target.value)}
                className={inputBase}
              >
                {MOMO_NETWORKS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
              <input
                aria-label="MoMo number"
                type="tel"
                inputMode="numeric"
                value={form.momoNumber}
                onChange={(e) => set("momoNumber", e.target.value)}
                placeholder="0244123456"
                className={inputBase}
                required
              />
            </div>
            <input
              aria-label="MoMo account name"
              type="text"
              value={form.momoAccountName}
              onChange={(e) => set("momoAccountName", e.target.value)}
              placeholder="Name on your MoMo wallet"
              className={`${inputBase} mt-2`}
              required
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-1.5 text-[11px] text-ink-500">
              {hasRecipient && verified ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  Verified with Paystack
                </>
              ) : hasRecipient ? (
                <>
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
                  Recipient saved — verification pending
                </>
              ) : (
                <>
                  <Clock3 className="w-3.5 h-3.5 text-ink-400" />
                  No payout recipient yet
                </>
              )}
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-md bg-ink-900 text-white text-[12.5px] font-semibold hover:bg-ink-800 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5" />
              )}
              {saving
                ? "Saving…"
                : hasRecipient
                ? "Update details"
                : "Save payout details"}
            </button>
          </div>
        </form>
      </Card>

      <Card className="p-4 bg-surface-sunken border-0">
        <p className="text-[11.5px] text-ink-600 leading-relaxed">
          Changing your MoMo network or number invalidates the existing Paystack
          recipient — a new one is created on save. Your balance is unaffected.
        </p>
      </Card>
    </div>
  );
}
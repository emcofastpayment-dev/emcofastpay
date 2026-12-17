import { useState } from "react";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import Toast from "../../components/ui/Toast";
import { BRAND } from "../../lib/brand";

export default function AdminSettings() {
  const [commission, setCommission] = useState(String(BRAND.commissionRate * 100));
  const [proPrice, setProPrice] = useState("50");
  const [toast, setToast] = useState({ msg: "" });

  function save(e) {
    e.preventDefault();
    // In production: POST /api/admin/settings
    setToast({ msg: "Settings saved (local). Wire to backend before going live.", type: "success" });
  }

  return (
    <div className="max-w-2xl space-y-5">
      <Toast message={toast.msg} type={toast.type || "success"} onClose={() => setToast({ msg: "" })} />
      <div><h1 className="text-2xl font-display font-semibold">Platform settings</h1><p className="text-sm text-ink-500 mt-0.5">Business rules that apply to every seller.</p></div>

      <Card className="p-5">
        <form onSubmit={save} className="space-y-4">
          <Input label="Free-plan commission rate (%)" type="number" min="0" max="100" step="0.1" value={commission} onChange={(e) => setCommission(e.target.value)} hint="Applied to every sale from a Free-plan seller." />
          <Input label="Pro plan price (GHS / month)" type="number" min="0" step="1" value={proPrice} onChange={(e) => setProPrice(e.target.value)} />
          <Input label="Support email" defaultValue={BRAND.supportEmail} />
          <Input label="Support WhatsApp" defaultValue={BRAND.supportWhatsApp} />
          <div className="flex justify-end"><Button type="submit">Save settings</Button></div>
        </form>
      </Card>
    </div>
  );
}
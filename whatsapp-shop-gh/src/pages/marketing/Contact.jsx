import { useState } from "react";
import { Mail, MessageCircle } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { BRAND } from "../../lib/brand";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";

export default function Contact() {
  const [sent, setSent] = useState(false);
  return (
    <div className="max-w-4xl mx-auto px-4 py-16">
      <h1 className="text-4xl font-display font-semibold tracking-tight mb-3">Contact us</h1>
      <p className="text-ink-500 mb-10">Questions? Feedback? We reply fast.</p>
      <div className="grid md:grid-cols-2 gap-6">
        <div className="space-y-3">
          <a href={`https://wa.me/${BRAND.supportWhatsApp}`} target="_blank" rel="noreferrer" className="block bg-white rounded-lg border border-line-subtle p-5 hover:border-brand-500 transition">
            <FaWhatsapp className="w-5 h-5 text-[#25D366] mb-2" />
            <h3 className="font-medium">WhatsApp</h3>
            <p className="text-sm text-ink-500">Fastest — tap to chat</p>
          </a>
          <a href={`mailto:${BRAND.supportEmail}`} className="block bg-white rounded-lg border border-line-subtle p-5 hover:border-brand-500 transition">
            <Mail className="w-5 h-5 text-brand-600 mb-2" />
            <h3 className="font-medium">Email</h3>
            <p className="text-sm text-ink-500 break-all">{BRAND.supportEmail}</p>
          </a>
          <div className="bg-white rounded-lg border border-line-subtle p-5">
            <MessageCircle className="w-5 h-5 text-ink-500 mb-2" />
            <h3 className="font-medium">Response time</h3>
            <p className="text-sm text-ink-500">Weekdays: under 2 hours</p>
          </div>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); setSent(true); }} className="bg-white rounded-lg border border-line-subtle p-6 space-y-4">
          <Input label="Name" required />
          <Input label="Email" type="email" required />
          <div>
            <label className="block text-[13px] font-medium text-ink-700 mb-1.5">Message</label>
            <textarea required rows={5} className="w-full px-3 py-2 rounded-md border border-line-strong text-sm focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/10 resize-none" />
          </div>
          <Button type="submit" className="w-full">Send message</Button>
          {sent && <p className="text-xs text-brand-600 text-center">Thanks! We'll be in touch.</p>}
        </form>
      </div>
    </div>
  );
}
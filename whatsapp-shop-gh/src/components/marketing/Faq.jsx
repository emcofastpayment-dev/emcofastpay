import { useState } from "react";
import { ChevronDown } from "lucide-react";

const ITEMS = [
  {
    q: "How much does Emco cost?",
    a: "The Free plan costs nothing to start. You pay 5% commission on each sale. The Pro plan is GHS 50/month and takes 0% commission — you keep every cedi you earn.",
  },
  {
    q: "How do I receive payments?",
    a: "Every sale settles straight to the MTN, Telecel, or AirtelTigo MoMo number you provide when you register. Emco never holds your money.",
  },
  {
    q: "Do I need a website or domain?",
    a: "No. Every store gets a free shareable link (emco.com/s/your-store) that works on any device. Share it on Instagram, TikTok, WhatsApp Status, or anywhere else.",
  },
  {
    q: "How does delivery work?",
    a: "You set a delivery fee when creating your store. At checkout, the buyer chooses delivery or pickup. If they pick delivery, you're notified instantly to arrange the drop-off.",
  },
  {
    q: "Can I change plans later?",
    a: "Yes. You can upgrade or downgrade from your seller dashboard at any time. Upgrade takes effect immediately; downgrade applies on your next billing cycle.",
  },
  {
    q: "Is Emco safe for buyers?",
    a: "Yes. Every payment is verified before it reaches you, so buyers know their money is protected and sellers know the money is real. No fake transfer screenshots.",
  },
];

export default function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <div className="max-w-3xl mx-auto space-y-2">
      {ITEMS.map((item, i) => {
        const isOpen = open === i;
        return (
          <div
            key={item.q}
            className="bg-white rounded-xl border border-line-subtle overflow-hidden"
          >
            <button
              onClick={() => setOpen(isOpen ? -1 : i)}
              className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left hover:bg-surface-sunken transition"
            >
              <span className="font-medium text-ink-900 text-sm sm:text-[15px]">
                {item.q}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-ink-500 flex-shrink-0 transition-transform ${
                  isOpen ? "rotate-180" : ""
                }`}
              />
            </button>
            {isOpen && (
              <div className="px-5 pb-4 text-xs sm:text-sm text-ink-600 leading-relaxed">
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
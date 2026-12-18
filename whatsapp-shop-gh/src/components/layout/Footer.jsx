import { useState } from "react";
import { Link } from "react-router-dom";
import { Mail, MapPin, CheckCircle2, ArrowRight } from "lucide-react";
import {
  FaWhatsapp,
  FaInstagram,
  FaTiktok,
  FaFacebook,
  FaXTwitter,
  FaCcVisa,
  FaCcMastercard,
} from "react-icons/fa6";
import { BRAND } from "../../lib/brand";

export default function Footer() {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  function subscribe(e) {
    e.preventDefault();
    if (!email.includes("@")) return;
    setSubscribed(true);
    setEmail("");
    setTimeout(() => setSubscribed(false), 4000);
  }

  return (
    <footer className="bg-ink-900 text-white/80 mt-16">
      {/* Newsletter */}
      <div className="border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 py-12 grid md:grid-cols-2 gap-8 items-center">
          <div>
            <h3 className="font-display font-semibold text-xl text-white mb-2">
              Get seller tips & {BRAND.name} news
            </h3>
            <p className="text-sm text-white/60">
              One short email a week. Real advice from Ghanaian sellers. No
              spam, ever.
            </p>
          </div>
          <form
            onSubmit={subscribe}
            className="flex flex-col sm:flex-row gap-2 max-w-md w-full ml-auto"
          >
            <div className="relative flex-1">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-11 pl-10 pr-3 rounded-lg bg-white/5 border border-white/15 text-sm text-white placeholder-white/40 focus:outline-none focus:border-brand-500"
              />
            </div>
            <button
              type="submit"
              className="h-11 px-5 rounded-lg bg-brand-500 hover:bg-brand-600 text-white text-sm font-medium inline-flex items-center justify-center gap-1.5 transition"
            >
              Subscribe <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
        {subscribed && (
          <p className="max-w-6xl mx-auto px-4 pb-4 text-xs text-brand-300 inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" /> You're in. First email
            lands this week.
          </p>
        )}
      </div>

      {/* Main */}
      <div className="max-w-6xl mx-auto px-4 py-12 grid gap-10 md:grid-cols-12">
        <div className="md:col-span-4">
          <Link to="/" className="flex items-center gap-2 mb-4">
            <img
              src="/logo1.png"
              alt={`${BRAND.name} logo`}
              className="h-9 w-auto object-contain"
            />
            <span className="font-display font-semibold text-white text-[17px]">
              {BRAND.name}
            </span>
          </Link>
          <p className="text-sm text-white/60 max-w-xs leading-relaxed mb-5">
            {BRAND.tagline} Built in Ghana, for Ghanaian sellers.
          </p>
          <div className="flex items-center gap-2">
            <a
              href={`https://wa.me/${BRAND.supportWhatsApp}`}
              target="_blank"
              rel="noreferrer"
              className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 grid place-items-center transition"
              aria-label="WhatsApp"
            >
              <FaWhatsapp className="w-4 h-4 text-[#25D366]" />
            </a>
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noreferrer"
              className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 grid place-items-center transition"
              aria-label="Instagram"
            >
              <FaInstagram className="w-4 h-4 text-pink-400" />
            </a>
            <a
              href="https://tiktok.com"
              target="_blank"
              rel="noreferrer"
              className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 grid place-items-center transition"
              aria-label="TikTok"
            >
              <FaTiktok className="w-4 h-4 text-white" />
            </a>
            <a
              href="https://facebook.com"
              target="_blank"
              rel="noreferrer"
              className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 grid place-items-center transition"
              aria-label="Facebook"
            >
              <FaFacebook className="w-4 h-4 text-[#1877F2]" />
            </a>
            <a
              href="https://x.com"
              target="_blank"
              rel="noreferrer"
              className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 grid place-items-center transition"
              aria-label="X"
            >
              <FaXTwitter className="w-4 h-4 text-white" />
            </a>
          </div>
        </div>

        <div className="md:col-span-2">
          <h4 className="text-sm font-semibold text-white mb-3">Product</h4>
          <ul className="space-y-2 text-sm">
            <li>
              <Link to="/pricing" className="hover:text-white transition">
                Pricing
              </Link>
            </li>
            <li>
              <Link to="/register" className="hover:text-white transition">
                Create a store
              </Link>
            </li>
            <li>
              <Link to="/login" className="hover:text-white transition">
                Seller login
              </Link>
            </li>
            <li>
              <Link to="/contact" className="hover:text-white transition">
                Support
              </Link>
            </li>
          </ul>
        </div>

        <div className="md:col-span-2">
          <h4 className="text-sm font-semibold text-white mb-3">Company</h4>
          <ul className="space-y-2 text-sm">
            <li>
              <Link to="/about" className="hover:text-white transition">
                About us
              </Link>
            </li>
            <li>
              <Link to="/contact" className="hover:text-white transition">
                Contact
              </Link>
            </li>
            <li>
              <Link to="/careers" className="hover:text-white transition">
                Careers
              </Link>
            </li>
            <li>
              <Link to="/brand" className="hover:text-white transition">
                Brand
              </Link>
            </li>
          </ul>
        </div>

        <div className="md:col-span-2">
          <h4 className="text-sm font-semibold text-white mb-3">Legal</h4>
          <ul className="space-y-2 text-sm">
            <li>
              <Link to="/terms" className="hover:text-white transition">
                Terms of service
              </Link>
            </li>
            <li>
              <Link to="/privacy" className="hover:text-white transition">
                Privacy policy
              </Link>
            </li>
            <li>
              <Link to="/terms" className="hover:text-white transition">
                Refund policy
              </Link>
            </li>
            <li>
              <Link
                to="/seller-agreement"
                className="hover:text-white transition"
              >
                Seller agreement
              </Link>
            </li>
          </ul>
        </div>

        <div className="md:col-span-2">
          <h4 className="text-sm font-semibold text-white mb-3">Contact</h4>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <MapPin className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
              <span>Accra, Ghana</span>
            </li>
            <li className="flex items-start gap-2">
              <Mail className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
              <a
                href={`mailto:${BRAND.supportEmail}`}
                className="hover:text-white transition break-all"
              >
                {BRAND.supportEmail}
              </a>
            </li>
          </ul>
        </div>
      </div>

      {/* Bottom */}
      <div className="border-t border-white/10">
        <div className="max-w-6xl mx-auto px-4 py-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <p>
            © {new Date().getFullYear()} {BRAND.name}. All rights reserved.
          </p>
          <div className="flex items-center gap-1.5 text-white/60">
            <FaCcVisa className="w-6 h-6" />
            <FaCcMastercard className="w-6 h-6" />
          </div>
        </div>
      </div>
    </footer>
  );
}
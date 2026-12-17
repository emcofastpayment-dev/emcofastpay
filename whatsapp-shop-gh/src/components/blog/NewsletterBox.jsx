// src/components/blog/NewsletterBox.jsx
import { useState } from "react";
import { Check, ArrowRight } from "lucide-react";

export default function NewsletterBox({ compact = false }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  function submit(e) {
    e.preventDefault();
    if (!email.includes("@")) return;
    // wire this to your real endpoint when ready
    setSent(true);
  }

  /* ---------------------------------------------------------------
     Success state — same treatment as the form, scaled by `compact`.
     --------------------------------------------------------------- */
  if (sent) {
    return (
      <div
        className={`rounded-md border border-line-subtle bg-white ${
          compact ? "p-3" : "p-4"
        }`}
      >
        <div className="flex items-start gap-2">
          <Check
            className={`text-brand-600 mt-0.5 shrink-0 ${
              compact ? "w-3.5 h-3.5" : "w-4 h-4"
            }`}
          />
          <div>
            <p
              className={`font-medium text-ink-900 ${
                compact ? "text-[12px]" : "text-[12.5px]"
              }`}
            >
              You're on the list.
            </p>
            <p
              className={`text-ink-500 mt-1 leading-relaxed ${
                compact ? "text-[11px]" : "text-[11.5px]"
              }`}
            >
              We'll email you when the next post is out — usually every other
              Tuesday. No spam.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-md border border-line-subtle bg-white ${
        compact ? "p-3" : "p-4"
      }`}
    >
      <p className="text-[10.5px] font-medium uppercase tracking-wider text-brand-600 mb-1">
        Newsletter
      </p>
      <p
        className={`font-display font-semibold text-ink-900 mb-1 ${
          compact ? "text-[13px]" : "text-[15px]"
        }`}
      >
        One good post, every other Tuesday.
      </p>
      <p
        className={`text-ink-500 leading-relaxed mb-3 ${
          compact ? "text-[11px]" : "text-[11.5px]"
        }`}
      >
        Real lessons about selling, written for Ghanaian sellers. No fluff.
      </p>

      <form
        onSubmit={submit}
        noValidate
        className={`flex gap-2 ${compact ? "flex-col" : "flex-row"}`}
      >
        {/*
          Input styling notes:
          - h-10 (40px) gives a comfortable tap target on mobile and
            matches the rest of the site's form inputs.
          - border-line-strong (not -subtle) makes the field visible
            against the white card — the old -subtle border vanished.
          - bg-white + shadow-inner gives the field a slight recessed
            look without a heavy border.
          - text-base on mobile + text-[13px] on sm: prevents iOS
            Safari from auto-zooming on focus (iOS zooms any input
            whose computed font-size is below 16px).
        */}
        <input
          type="email"
          name="newsletter-email"
          required
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          aria-label="Email"
          className="flex-1 h-10 rounded-md border border-line-strong bg-white px-3 text-base sm:text-[13px] text-ink-900 placeholder:text-ink-400 outline-none transition shadow-inner focus:border-ink-900 focus:ring-2 focus:ring-ink-900/10"
        />
        <button
          type="submit"
          className={`h-10 px-3 rounded-md bg-ink-900 text-white text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-ink-800 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ink-900/20 ${
            compact ? "w-full" : "shrink-0"
          }`}
        >
          Subscribe <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}
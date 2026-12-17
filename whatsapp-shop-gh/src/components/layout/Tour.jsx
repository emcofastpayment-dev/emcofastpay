import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, X, Sparkles } from "lucide-react";

/* ================================================================
   Lightweight tour engine. No external dependencies.
   Props:
     - steps: array of { id, selector, title, body, placement }
     - run: boolean
     - onFinish: () => void
     - onSkip: () => void
   ================================================================ */

const PADDING = 8;              // px of space around target
const TOOLTIP_W = 320;          // px
const TOOLTIP_GAP = 12;         // px between target and tooltip

export default function Tour({ steps, run, onFinish, onSkip }) {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const [placement, setPlacement] = useState("bottom");
  const tooltipRef = useRef(null);

  const step = useMemo(() => steps[index], [steps, index]);

  /* Reset when run flips true */
  useEffect(() => {
    if (run) {
      setIndex(0);
    }
  }, [run]);

  /* Locate target + position tooltip on each step */
  useEffect(() => {
    if (!run || !step) return;
    let cancelled = false;

    function measure() {
      if (cancelled) return;
      if (!step.selector) {
        setRect(null);
        setPlacement("center");
        return;
      }
      const el = document.querySelector(step.selector);
      if (!el) {
        // Skip missing target
        if (index < steps.length - 1) setIndex((i) => i + 1);
        else finish();
        return;
      }
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      const r = el.getBoundingClientRect();
      const padded = {
        top: r.top - PADDING,
        left: r.left - PADDING,
        width: r.width + PADDING * 2,
        height: r.height + PADDING * 2,
      };
      setRect(padded);
      requestAnimationFrame(() => placeTooltip(padded, step.placement));
    }

    function placeTooltip(r, preferred) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const tipH = tooltipRef.current?.offsetHeight || 180;
      const tipW = Math.min(TOOLTIP_W, vw - 24);

      const fits = {
        bottom: r.top + r.height + TOOLTIP_GAP + tipH < vh - 12,
        top: r.top - TOOLTIP_GAP - tipH > 12,
        right: r.left + r.width + TOOLTIP_GAP + tipW < vw - 12,
        left: r.left - TOOLTIP_GAP - tipW > 12,
      };

      let use = preferred || "bottom";
      if (!fits[use]) {
        use = ["bottom", "top", "right", "left"].find((p) => fits[p]) || "center";
      }

      let top = 0;
      let left = 0;

      if (use === "bottom") {
        top = r.top + r.height + TOOLTIP_GAP;
        left = clamp(r.left + r.width / 2 - tipW / 2, 12, vw - tipW - 12);
      } else if (use === "top") {
        top = r.top - tipH - TOOLTIP_GAP;
        left = clamp(r.left + r.width / 2 - tipW / 2, 12, vw - tipW - 12);
      } else if (use === "right") {
        top = clamp(r.top + r.height / 2 - tipH / 2, 12, vh - tipH - 12);
        left = r.left + r.width + TOOLTIP_GAP;
      } else if (use === "left") {
        top = clamp(r.top + r.height / 2 - tipH / 2, 12, vh - tipH - 12);
        left = r.left - tipW - TOOLTIP_GAP;
      } else {
        top = vh / 2 - tipH / 2;
        left = vw / 2 - tipW / 2;
      }

      setPlacement(use);
      setPos({ top, left });
    }

    measure();
    const onResize = () => measure();
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, true);
    return () => {
      cancelled = true;
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, index, step]);

  /* Keyboard */
  useEffect(() => {
    if (!run) return;
    function onKey(e) {
      if (e.key === "Escape") skip();
      else if (e.key === "ArrowRight" || e.key === "Enter") next();
      else if (e.key === "ArrowLeft") prev();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, index]);

  if (!run || !step) return null;

  const isFirst = index === 0;
  const isLast = index === steps.length - 1;

  function next() {
    if (isLast) finish();
    else setIndex((i) => i + 1);
  }
  function prev() {
    if (isFirst) return;
    setIndex((i) => Math.max(0, i - 1));
  }
  function skip() {
    onSkip?.();
  }
  function finish() {
    onFinish?.();
  }

  return (
    <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
        onClick={skip}
      />

      {/* Spotlight ring around target */}
      {rect && (
        <>
          <div
            className="absolute rounded-xl ring-2 ring-brand-400 ring-offset-2 ring-offset-transparent pointer-events-none transition-all duration-200"
            style={{
              top: rect.top,
              left: rect.left,
              width: rect.width,
              height: rect.height,
            }}
          />
        </>
      )}

      {/* Tooltip */}
      <div
        ref={tooltipRef}
        className="absolute w-[320px] max-w-[calc(100vw-24px)] rounded-2xl bg-white shadow-2xl border border-line-subtle overflow-hidden animate-fade-in"
        style={{ top: pos.top, left: pos.left }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 pt-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-brand-600">
            <Sparkles className="w-3.5 h-3.5" />
            Step {index + 1} of {steps.length}
          </span>
          <button
            onClick={skip}
            className="w-7 h-7 grid place-items-center rounded-lg text-ink-400 hover:bg-surface-sunken hover:text-ink-700"
            aria-label="Skip tour"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="px-4 pb-3 pt-2">
          <h3 className="font-display font-semibold text-ink-900 text-sm">
            {step.title}
          </h3>
          <p className="text-xs text-ink-600 leading-relaxed mt-1">
            {step.body}
          </p>
        </div>
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-t border-line-subtle bg-surface-base">
          <button
            onClick={skip}
            className="text-[11px] font-medium text-ink-500 hover:text-ink-800"
          >
            Skip tour
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={prev}
              disabled={isFirst}
              className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-[11px] font-medium transition ${
                isFirst
                  ? "text-ink-300 cursor-not-allowed"
                  : "text-ink-700 hover:bg-white border border-line-subtle"
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>
            <button
              onClick={next}
              className="inline-flex items-center gap-1 h-8 px-3 rounded-lg text-[11px] font-semibold bg-brand-500 text-white hover:bg-brand-600"
            >
              {isLast ? "Finish" : "Next"}
              {!isLast && <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
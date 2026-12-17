export default function Badge({ children, tone = "neutral" }) {
  const tones = {
    neutral: "bg-surface-sunken text-ink-700 border-line-subtle",
    success: "bg-brand-50 text-brand-700 border-brand-200",
    warning: "bg-amber-50 text-amber-700 border-amber-200",
    danger: "bg-red-50 text-red-700 border-red-200",
    info: "bg-blue-50 text-blue-700 border-blue-200",
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2 h-6 rounded-full border text-[11px] font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}
export default function Input({ label, hint, error, leading, className = "", ...rest }) {
  return (
    <div className={className}>
      {label && <label className="block text-[13px] font-medium text-ink-700 mb-1.5">{label}</label>}
      <div className="relative">
        {leading && (
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400">{leading}</span>
        )}
        <input
          className={`w-full h-10 ${leading ? "pl-9" : "pl-3"} pr-3 rounded-md border ${
            error ? "border-red-400" : "border-line-strong"
          } bg-white text-sm focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/10 transition`}
          {...rest}
        />
      </div>
      {hint && !error && <p className="text-xs text-ink-500 mt-1.5">{hint}</p>}
      {error && <p className="text-xs text-red-600 mt-1.5">{error}</p>}
    </div>
  );
}
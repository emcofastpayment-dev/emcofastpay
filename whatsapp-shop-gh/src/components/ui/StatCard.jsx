export default function StatCard({ label, value, delta, icon: Icon }) {
  return (
    <div className="bg-white rounded-lg border border-line-subtle shadow-card p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="text-[13px] font-medium text-ink-500">{label}</span>
        {Icon && <Icon className="w-4 h-4 text-ink-400" />}
      </div>
      <p className="text-2xl font-display font-semibold text-ink-900 tracking-tight">{value}</p>
      {delta && <p className="text-xs mt-1 text-ink-500">{delta}</p>}
    </div>
  );
}
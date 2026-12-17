export default function EmptyState({ icon: Icon, title, body, action }) {
  return (
    <div className="text-center py-16 px-6">
      {Icon && (
        <div className="w-12 h-12 rounded-full bg-surface-sunken grid place-items-center mx-auto mb-4">
          <Icon className="w-5 h-5 text-ink-400" />
        </div>
      )}
      <h3 className="font-display font-semibold text-ink-900 mb-1">{title}</h3>
      <p className="text-sm text-ink-500 max-w-sm mx-auto mb-5">{body}</p>
      {action}
    </div>
  );
}
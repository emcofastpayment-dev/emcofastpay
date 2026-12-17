import { X } from "lucide-react";

export default function Modal({ open, onClose, title, children, footer }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink-900/30" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-modal w-full max-w-lg border border-line-subtle">
        <div className="flex items-center justify-between px-5 h-14 border-b border-line-subtle">
          <h3 className="font-display font-semibold text-ink-900">{title}</h3>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-900">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
        {footer && <div className="px-5 py-4 border-t border-line-subtle flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}
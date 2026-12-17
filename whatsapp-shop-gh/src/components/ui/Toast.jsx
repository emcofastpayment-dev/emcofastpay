import { useEffect } from "react";
import { CheckCircle2, AlertCircle, X } from "lucide-react";

export default function Toast({ message, type = "success", onClose }) {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onClose, 4500);
    return () => clearTimeout(t);
  }, [message, onClose]);
  if (!message) return null;
  const Icon = type === "error" ? AlertCircle : CheckCircle2;
  const tone = type === "error"
    ? "bg-red-50 border-red-200 text-red-800"
    : "bg-brand-50 border-brand-200 text-brand-700";
  return (
    <div className={`fixed top-4 right-4 z-50 flex items-start gap-3 border rounded-lg px-4 py-3 shadow-pop max-w-sm ${tone}`}>
      <Icon className="w-5 h-5 mt-0.5 flex-shrink-0" />
      <p className="text-sm flex-1">{message}</p>
      <button onClick={onClose} className="opacity-60 hover:opacity-100">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
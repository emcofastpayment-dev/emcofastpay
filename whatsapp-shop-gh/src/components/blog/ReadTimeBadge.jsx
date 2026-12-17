import { Clock } from "lucide-react";

export default function ReadTimeBadge({ minutes }) {
  return (
    <span className="inline-flex items-center gap-1 text-[11px] text-ink-400">
      <Clock className="w-3 h-3" />
      {minutes} min read
    </span>
  );
}
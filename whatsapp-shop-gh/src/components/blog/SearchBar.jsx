import { Search, X } from "lucide-react";

export default function SearchBar({ value, onChange }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-400">
        <Search className="w-3.5 h-3.5" />
      </span>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search posts…"
        aria-label="Search posts"
        className="w-full h-9 rounded-md border border-line-subtle bg-white pl-8 pr-8 text-[12.5px] text-ink-900 placeholder:text-ink-400 outline-none transition focus:border-ink-900 focus:ring-1 focus:ring-ink-900/10"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute right-1.5 top-1/2 -translate-y-1/2 grid h-6 w-6 place-items-center rounded text-ink-400 hover:bg-surface-sunken hover:text-ink-700"
        >
          <X className="w-3 h-3" />
        </button>
      )}
    </div>
  );
}
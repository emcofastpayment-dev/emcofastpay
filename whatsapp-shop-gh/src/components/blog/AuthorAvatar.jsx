export default function AuthorAvatar({ name = "U", size = "md" }) {
  const initial = String(name).trim().charAt(0).toUpperCase() || "U";
  const dims =
    size === "sm"
      ? "w-6 h-6 text-[10px]"
      : size === "lg"
      ? "w-10 h-10 text-[13px]"
      : "w-8 h-8 text-[11px]";
  return (
    <div
      className={`${dims} rounded-full bg-ink-900 text-white grid place-items-center font-semibold shrink-0`}
      aria-hidden="true"
    >
      {initial}
    </div>
  );
}
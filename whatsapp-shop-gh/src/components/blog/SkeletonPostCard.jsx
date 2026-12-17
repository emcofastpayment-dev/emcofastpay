export default function SkeletonPostCard() {
  return (
    <div className="animate-pulse">
      <div className="aspect-[16/9] rounded-md bg-surface-sunken mb-3" />
      <div className="h-2 w-20 rounded bg-surface-sunken mb-2" />
      <div className="h-3 w-full rounded bg-surface-sunken mb-1.5" />
      <div className="h-3 w-4/5 rounded bg-surface-sunken mb-3" />
      <div className="flex items-center gap-2">
        <div className="w-6 h-6 rounded-full bg-surface-sunken" />
        <div className="h-2 w-24 rounded bg-surface-sunken" />
      </div>
    </div>
  );
}
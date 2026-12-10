import { cn } from "cn";

/** Placeholder block with a gentle shimmer (static under reduced motion). */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("skeleton rounded-lg", className)} />;
}

/** A card-shaped row: icon, two lines of text, and an optional trailing pill. */
export function SkeletonRow({ trailing = true }: { trailing?: boolean }) {
  return (
    <div className="flex items-center gap-3 p-4">
      <Skeleton className="size-10 shrink-0 rounded-xl" />
      <div className="flex flex-1 flex-col gap-2">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-3 w-1/3" />
      </div>
      {trailing && <Skeleton className="h-6 w-14 rounded-full" />}
    </div>
  );
}

/** A bordered list of skeleton rows, matching the app's list cards. */
export function SkeletonList({ rows = 3, trailing }: { rows?: number; trailing?: boolean }) {
  return (
    <div className="divide-y overflow-hidden rounded-2xl border bg-card">
      {Array.from({ length: rows }, (_, i) => (
        <SkeletonRow key={i} trailing={trailing} />
      ))}
    </div>
  );
}

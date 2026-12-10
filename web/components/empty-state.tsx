import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "cn";

/** One empty state for the whole app: icon, title, one line of help, and the next step. */
export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-4 rounded-2xl border border-dashed bg-card px-6 py-12 text-center",
        className,
      )}
    >
      <span className="relative flex size-14 items-center justify-center">
        <span aria-hidden className="absolute inset-0 rotate-6 rounded-2xl bg-brand-soft" />
        <span className="relative flex size-14 items-center justify-center rounded-2xl border bg-card text-brand-ink shadow-sm">
          <Icon className="size-6" />
        </span>
      </span>
      <div className="flex max-w-xs flex-col gap-1">
        <p className="font-semibold">{title}</p>
        {children && <div className="text-sm text-muted-foreground">{children}</div>}
      </div>
      {action}
    </div>
  );
}

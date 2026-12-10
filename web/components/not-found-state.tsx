import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

/** A missing page or item: say what's missing, likely why, and where to go instead. */
export function NotFoundState({
  icon: Icon,
  title,
  children,
  href,
  label,
}: {
  icon: LucideIcon;
  title: string;
  children: React.ReactNode;
  href: string;
  label: string;
}) {
  return (
    <div className="m-auto flex max-w-sm flex-col items-center gap-4 px-6 py-12 text-center animate-in fade-in duration-300">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <Icon className="size-6" />
      </span>
      <div className="flex flex-col gap-1">
        <h1 className="text-lg font-semibold">{title}</h1>
        <p className="text-sm text-muted-foreground">{children}</p>
      </div>
      <Button render={<Link href={href} />} nativeButton={false}>
        {label}
      </Button>
    </div>
  );
}

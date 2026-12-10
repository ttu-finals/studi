"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { cn } from "cn";

/** Inside a <form>: shows its icon normally and a spinner while the form's action runs. */
export function PendingIcon({ children, className }: { children: ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return pending ? <Loader2 aria-label="Working…" className={cn("animate-spin", className)} /> : children;
}

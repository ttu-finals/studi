"use client";

import { useSyncExternalStore } from "react";
import { CircleAlert, CircleCheck } from "lucide-react";
import { cn } from "cn";

type Toast = { id: number; message: string; tone: "success" | "error" };

let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Short confirmation for an action that finished (or failed) off-screen. */
export function toast(message: string, tone: Toast["tone"] = "success") {
  const id = nextId++;
  toasts = [...toasts.slice(-2), { id, message, tone }];
  emit();
  setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== id);
    emit();
  }, 3200);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const EMPTY: Toast[] = [];

/** Rendered once in the app layout; sits above the phone bottom nav. */
export function Toaster() {
  const items = useSyncExternalStore(subscribe, () => toasts, () => EMPTY);
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-[60] flex flex-col items-center gap-2 px-4 md:bottom-6"
    >
      {items.map((t) => (
        <div
          key={t.id}
          role={t.tone === "error" ? "alert" : "status"}
          className={cn(
            "pointer-events-auto flex max-w-sm items-center gap-2 rounded-full bg-navy px-4 py-2.5 text-sm text-white shadow-lg",
            "animate-[toast-in_220ms_var(--ease-out)_both]",
          )}
        >
          {t.tone === "error" ? (
            <CircleAlert className="size-4 shrink-0 text-brand" />
          ) : (
            <CircleCheck className="size-4 shrink-0 text-success" />
          )}
          {t.message}
        </div>
      ))}
    </div>
  );
}

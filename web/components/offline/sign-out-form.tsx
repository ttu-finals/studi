"use client";

import type { ReactNode } from "react";
import { signOut } from "@/app/(app)/actions";
import { wipeLibrary } from "@/lib/offline/db";

/** Signs out and wipes this device's offline copies, so a shared phone keeps nothing behind. */
export function SignOutForm({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <form action={signOut} onSubmit={() => void wipeLibrary()} className={className}>
      {children}
    </form>
  );
}

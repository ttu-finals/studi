"use client";

import { useOffline } from "next/offline";

/** Pending navigations and actions retry on their own once the connection is back. */
export function OfflineBanner() {
  const offline = useOffline();
  if (!offline) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-0 z-50 bg-foreground px-4 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-center text-sm text-background"
    >
      You&apos;re offline. Studi will carry on when you&apos;re back online.
    </div>
  );
}

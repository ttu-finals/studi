"use client";

import { useEffect } from "react";

/**
 * Registers /sw.js in production. The build id in its URL makes each deploy install a fresh worker
 * (and a fresh offline page); in development any leftover worker is removed so it can't serve stale files.
 */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") {
      void navigator.serviceWorker.getRegistrations().then((all) => all.forEach((r) => void r.unregister()));
      return;
    }
    navigator.serviceWorker
      .register(`/sw.js?v=${process.env.NEXT_PUBLIC_BUILD_ID}`, { scope: "/", updateViaCache: "none" })
      .catch((err) => console.warn("Service worker registration failed:", err));
  }, []);
  return null;
}

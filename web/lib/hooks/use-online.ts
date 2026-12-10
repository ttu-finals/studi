"use client";

import { useOffline } from "next/offline";
import { useSyncExternalStore } from "react";

const subscribe = (onChange: () => void) => {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
};

/**
 * True when the app looks online: the browser reports a network and Next's router hasn't
 * seen its own requests fail. Always true during SSR and hydration.
 */
export function useOnline() {
  const browserOnline = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  const routerOffline = useOffline();
  return browserOnline && !routerOffline;
}

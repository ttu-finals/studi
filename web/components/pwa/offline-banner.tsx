"use client";

import { useEffect, useRef, useState } from "react";
import { CloudOff, Wifi } from "lucide-react";
import { useOnline } from "@/lib/hooks/use-online";

/**
 * A pill under the header while offline, and a brief "Back online" when it returns.
 * Pending navigations and actions retry on their own once the connection is back.
 */
export function OfflineBanner() {
  const online = useOnline();
  const [backOnline, setBackOnline] = useState(false);
  const wasOffline = useRef(false);

  useEffect(() => {
    if (!online) {
      wasOffline.current = true;
      return;
    }
    if (!wasOffline.current) return;
    wasOffline.current = false;
    const show = setTimeout(() => setBackOnline(true), 0);
    const hide = setTimeout(() => setBackOnline(false), 2500);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [online]);

  if (online && !backOnline) return null;
  return (
    <div
      role="status"
      className="offline-pill pointer-events-none fixed inset-x-0 top-[calc(4rem+env(safe-area-inset-top))] z-[60] flex justify-center px-4 md:top-16"
    >
      <span
        className="flex items-center gap-2 rounded-full bg-navy px-4 py-2 text-sm font-medium text-white shadow-lg animate-[toast-in_220ms_var(--ease-out)_both]"
      >
        {online ? <Wifi className="size-4 text-success" /> : <CloudOff className="size-4 text-brand" />}
        {online ? "Back online" : "You're offline"}
        {!online && (
          // A full page load on purpose: the service worker answers it with the offline library.
          <a href="/offline" className="pointer-events-auto -my-1 -mr-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold hover:bg-white/25">
            Open saved
          </a>
        )}
      </span>
    </div>
  );
}

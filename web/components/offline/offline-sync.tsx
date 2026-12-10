"use client";

import { useEffect } from "react";
import { claimLibrary } from "@/lib/offline/db";
import { SYNC_CHATS, syncLibrary } from "@/lib/offline/sync";
import { createClient } from "@/lib/supabase/browser";

/** Don't refetch more often than this on focus and reconnect; a finished answer syncs at once. */
const MIN_GAP_MS = 30_000;

/** Keeps this device's offline library (recent chats, saved PDFs) current while the app is open. */
export function OfflineSync() {
  useEffect(() => {
    if (!("indexedDB" in window)) return;
    const supabase = createClient();
    let last = 0;
    let running = false;

    async function sync(force = false) {
      if (running || !navigator.onLine || document.visibilityState !== "visible") return;
      if (!force && Date.now() - last < MIN_GAP_MS) return;
      running = true;
      try {
        // Reads the local session only: works without a network round trip.
        const { data } = await supabase.auth.getSession();
        const userId = data.session?.user.id;
        if (!userId) return;
        await claimLibrary(userId);
        await syncLibrary(supabase);
        last = Date.now();
      } catch (error) {
        console.warn("Offline sync skipped:", error);
      } finally {
        running = false;
      }
    }

    const onFocus = () => void sync();
    const onRequest = () => void sync(true);
    void sync(true);
    window.addEventListener("online", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    window.addEventListener(SYNC_CHATS, onRequest);
    return () => {
      window.removeEventListener("online", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
      window.removeEventListener(SYNC_CHATS, onRequest);
    };
  }, []);
  return null;
}

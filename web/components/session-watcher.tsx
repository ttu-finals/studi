"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/browser";

/**
 * Sends the user to /login as soon as the browser learns the session has ended (refresh token
 * expired or revoked, or signed out in another tab), instead of letting requests fail one by one.
 */
export function SessionWatcher() {
  useEffect(() => {
    const supabase = createClient();
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_OUT") return;
      const next = window.location.pathname;
      window.location.assign(next === "/" ? "/login" : `/login?next=${encodeURIComponent(next)}`);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return null;
}

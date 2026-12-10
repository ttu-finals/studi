import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/safe-next";
import type { Database } from "./database.types";

/** Supabase client acting as the signed-in user (RLS applies). */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Called from a Server Component, where cookies are read-only.
            // proxy.ts refreshes the session, so this is safe to ignore.
          }
        },
      },
    },
  );
}

/** Returns the verified user id, or null when signed out. */
export async function getUserId() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims.sub ?? null;
}

/** /login, returning to `next` after sign-in. */
export function loginUrl(next: string) {
  const path = safeNext(next);
  return path === "/" ? "/login" : `/login?next=${encodeURIComponent(path)}`;
}

/**
 * For Server Actions and pages: the signed-in user, or a redirect to /login when the session has
 * lapsed. Actions check this themselves; proxy.ts doesn't redirect action requests (see there).
 */
export async function requireUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims.sub;
  if (!userId) {
    // Return to the page the action was called from.
    const referer = (await headers()).get("referer");
    let next = "/";
    try {
      if (referer) next = new URL(referer).pathname;
    } catch {
      // malformed Referer: go home after sign-in
    }
    redirect(loginUrl(next));
  }
  return { supabase, userId };
}

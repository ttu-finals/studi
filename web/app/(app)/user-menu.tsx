import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "./actions";

/** Reads the session at request time; streamed inside <Suspense> so the shell stays static. */
export async function UserMenu() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  // proxy.ts is the primary gate; this is defence in depth.
  if (!data?.claims) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, school:schools(short_name)")
    .eq("id", data.claims.sub)
    .maybeSingle();

  // First sign-in: pick a school before using the app.
  if (!profile?.school) redirect("/onboarding");

  const name = profile.display_name ?? (typeof data.claims.email === "string" ? data.claims.email : null);

  return (
    <div className="flex items-center gap-3 text-sm">
      {name && (
        <span className="hidden text-muted-foreground sm:inline">
          {name} · {profile.school.short_name}
        </span>
      )}
      <form action={signOut}>
        <Button variant="outline" size="sm" type="submit" aria-label="Sign out">
          <LogOut className="sm:hidden" />
          <span className="hidden sm:inline">Sign out</span>
        </Button>
      </form>
    </div>
  );
}

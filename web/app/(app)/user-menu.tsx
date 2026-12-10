import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "./actions";

/** Reads the session at request time; streamed inside <Suspense> so the shell stays static. */
export async function UserMenu() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  // proxy.ts is the primary gate; this is defence in depth.
  if (!data?.claims) redirect("/login");

  const email = typeof data.claims.email === "string" ? data.claims.email : null;

  return (
    <div className="flex items-center gap-3 text-sm">
      {email && <span className="text-muted-foreground">{email}</span>}
      <form action={signOut}>
        <Button variant="outline" size="sm" type="submit">Sign out</Button>
      </form>
    </div>
  );
}

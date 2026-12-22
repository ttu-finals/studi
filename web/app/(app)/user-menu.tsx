import Link from "next/link";
import { redirect } from "next/navigation";
import { SubmitButton } from "@/components/submit-button";
import { createClient } from "@/lib/supabase/server";
import { SignOutForm } from "@/components/offline/sign-out-form";
import { connection } from "next/server";

/**
 * Reads the session at request time; streamed inside <Suspense> so the shell stays static.
 * Always rendered (it also gates onboarding), but visible only from md up: phones use the
 * Account tab in the bottom nav.
 */
export async function UserMenu() {
  await connection();
  
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  // proxy.ts is the primary gate; this is defence in depth.
  if (!data?.claims) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, avatar_url, plan, school:schools(short_name)")
    .eq("id", data.claims.sub)
    .maybeSingle();

  // First sign-in: pick a school before using the app.
  if (!profile?.school) redirect("/onboarding");

  const name = profile.display_name ?? (typeof data.claims.email === "string" ? data.claims.email : "Account");

  return (
    <div className="hidden items-center gap-2 text-sm md:flex">
      <Link
        href="/account"
        className="flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <Avatar name={name} url={profile.avatar_url} className="size-7 text-xs" />
        <span>
          {name} · {profile.school.short_name}
        </span>
        {profile.plan === "premium" && (
          <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand-ink">Premium</span>
        )}
      </Link>
      <SignOutForm>
        <SubmitButton variant="outline" size="sm" pendingLabel="Signing out…">
          Sign out
        </SubmitButton>
      </SignOutForm>
    </div>
  );
}

export function Avatar({ name, url, className }: { name: string; url: string | null; className?: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return url ? (
    // Google profile photos; a plain img avoids configuring remote image domains.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" referrerPolicy="no-referrer" className={`shrink-0 rounded-full object-cover ${className ?? ""}`} />
  ) : (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground ${className ?? ""}`}
    >
      {initials || "?"}
    </span>
  );
}

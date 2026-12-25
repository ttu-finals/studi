import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Check, ChevronRight, Clock, LogOut, Sparkles } from "lucide-react";
import { cn } from "cn";
import { PageTransition, Reveal } from "@/components/motion/page-transition";
import { SubmitButton } from "@/components/submit-button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatMegabytes, PLANS } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";
import { SignOutForm } from "@/components/offline/sign-out-form";
import { Avatar } from "../user-menu";
import { DowngradeButton, UpgradeButton } from "./plan-buttons";
import { connection } from "next/server";

export const metadata: Metadata = { title: "Account" };

export default function AccountPage() {
  return (
    <PageTransition>
      <div className="mx-auto flex max-w-3xl flex-col gap-5 py-2 sm:py-6">
        <h1 className="text-2xl font-semibold">Account</h1>
        <Reveal fallback={<AccountSkeleton />}>
          <AccountDetails />
        </Reveal>
      </div>
    </PageTransition>
  );
}

async function AccountDetails() {
  await connection();
  
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) redirect("/login?next=/account");

  const [{ data: profile }, { data: plan, error: planError }] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name, avatar_url, created_at, school:schools(name, short_name)")
      .eq("id", userId)
      .maybeSingle(),
    supabase.rpc("my_plan").single(),
  ]);
  if (!profile || !plan) {
    if (planError) console.error("account: loading plan failed:", planError.message);
    throw new Error("Couldn't load your account.");
  }

  const email = typeof claims.claims.email === "string" ? claims.claims.email : null;
  const name = profile.display_name ?? email ?? "Student";
  const isPremium = plan.plan === "premium";
  const since = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "Africa/Accra" }).format(
    new Date(profile.created_at),
  );

  return (
    <div className="flex flex-col gap-5">
      {/* Profile */}
      <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5">
        <div className="flex items-center gap-4">
          <Avatar name={name} url={profile.avatar_url} className="size-14 text-lg" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate text-lg font-semibold">{name}</p>
              <PlanBadge premium={isPremium} />
            </div>
            {email && <p className="truncate text-sm text-muted-foreground">{email}</p>}
          </div>
        </div>
        <dl className="divide-y rounded-xl border text-sm">
          <Link href="/onboarding" className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted/60">
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground">School</dt>
              <dd className="truncate font-medium">{profile.school?.name ?? "Not set"}</dd>
            </div>
            <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-brand-ink">
              Change <ChevronRight className="size-3.5" />
            </span>
          </Link>
          <div className="px-4 py-3">
            <dt className="text-xs text-muted-foreground">Member since</dt>
            <dd className="font-medium">{since}</dd>
          </div>
          <Link href="/#tour" className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted/60">
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground">New here?</dt>
              <dd className="truncate font-medium">How Studi works</dd>
            </div>
            <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-brand-ink">
              Take the tour <ChevronRight className="size-3.5" />
            </span>
          </Link>
        </dl>
      </section>

      {/* Usage */}
      <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold">Your plan</h2>
          <span className="text-sm text-muted-foreground">
            {PLANS[plan.plan].name} · {PLANS[plan.plan].price}
          </span>
        </div>
        <Meter label="Documents" used={plan.documents_used} max={plan.max_documents} />
        <Meter label="Questions in the last 24 hours" used={plan.questions_used_today} max={plan.daily_questions} />
        <p className="text-xs text-muted-foreground">PDFs up to {formatMegabytes(plan.max_pdf_bytes)} each.</p>
      </section>

      {/* Plans */}
      <section id="plans" className="flex scroll-mt-20 flex-col gap-3">
        <h2 className="font-semibold">{isPremium ? "Plans" : "Get more with Premium"}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <PlanCard tier="free" current={!isPremium} />
          <PremiumCard current={isPremium} />
        </div>
      </section>

      <SignOutForm>
        <SubmitButton
          variant="outline"
          size="lg"
          pendingLabel="Signing out…"
          className="h-11 w-full rounded-xl text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          <LogOut />
          Sign out
        </SubmitButton>
      </SignOutForm>
    </div>
  );
}

function PlanBadge({ premium }: { premium: boolean }) {
  return premium ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-brand px-2 py-0.5 text-[11px] font-semibold text-brand-foreground">
      <Sparkles className="size-3" /> Premium
    </span>
  ) : (
    <span className="rounded-full border px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">Free</span>
  );
}

function Meter({ label, used, max }: { label: string; used: number; max: number }) {
  const pct = Math.min(100, Math.round((used / max) * 100));
  const full = used >= max;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span>{label}</span>
        <span className={cn("tabular-nums", full ? "font-semibold text-brand-ink" : "text-muted-foreground")}>
          {used} / {max}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={used}
        aria-valuemin={0}
        aria-valuemax={max}
        className="h-2 overflow-hidden rounded-full bg-muted"
      >
        <div className={cn("h-full rounded-full", full ? "bg-brand" : "bg-success")} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function PlanCard({ tier, current }: { tier: "free"; current: boolean }) {
  const plan = PLANS[tier];
  return (
    <div className="flex flex-col gap-4 rounded-2xl border bg-card p-5">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-semibold">{plan.name}</h3>
          {current && <span className="text-xs font-medium text-muted-foreground">Current plan</span>}
        </div>
        <p className="mt-1 text-2xl font-semibold">{plan.price}</p>
        <p className="text-sm text-muted-foreground">{plan.tagline}</p>
      </div>
      <FeatureList features={plan.features} />
    </div>
  );
}

function PremiumCard({ current }: { current: boolean }) {
  const plan = PLANS.premium;
  return (
    <div className="relative flex flex-col gap-4 overflow-hidden rounded-2xl bg-navy p-5 text-white">
      <div aria-hidden className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full bg-brand/25 blur-3xl" />
      <div className="relative">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 font-semibold">
            <Sparkles className="size-4 text-brand" /> {plan.name}
          </h3>
          {current && <span className="text-xs font-medium text-white/70">Current plan</span>}
        </div>
        <p className="mt-1 text-2xl font-semibold">{plan.price}</p>
        <p className="text-sm text-white/70">{plan.tagline}</p>
      </div>
      <FeatureList features={plan.features} dark />
      {plan.comingSoon && (
        <ul className="relative flex flex-col gap-2 text-sm text-white/70">
          {plan.comingSoon.map((f) => (
            <li key={f} className="flex items-start gap-2">
              <Clock className="mt-0.5 size-4 shrink-0 text-white/50" />
              <span>
                {f} <span className="text-xs text-white/50">(coming)</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="relative mt-auto">
        {current ? (
          <div className="flex flex-col gap-3">
            <Link
              href="/quizzes"
              className="flex h-11 items-center justify-center gap-2 rounded-xl bg-white/10 text-sm font-medium hover:bg-white/15"
            >
              <Sparkles className="size-4 text-brand" /> Make a revision quiz
            </Link>
            <DowngradeButton />
          </div>
        ) : (
          <UpgradeButton />
        )}
      </div>
    </div>
  );
}

function FeatureList({ features, dark = false }: { features: string[]; dark?: boolean }) {
  return (
    <ul className="relative flex flex-col gap-2 text-sm">
      {features.map((f) => (
        <li key={f} className="flex items-start gap-2">
          <Check className={cn("mt-0.5 size-4 shrink-0", dark ? "text-brand" : "text-success")} />
          {f}
        </li>
      ))}
    </ul>
  );
}

function AccountSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <Skeleton className="h-44 rounded-2xl" />
      <Skeleton className="h-36 rounded-2xl" />
      <Skeleton className="h-72 rounded-2xl" />
    </div>
  );
}

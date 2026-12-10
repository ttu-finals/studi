import Link from "next/link";
import { ArrowRight, FileText, MessageSquarePlus, MessageSquareText } from "lucide-react";
import { newChat } from "./chat/actions";
import { createClient } from "@/lib/supabase/server";
import { PageTransition, Reveal } from "@/components/motion/page-transition";
import { PendingIcon } from "@/components/pending-icon";
import { Skeleton } from "@/components/ui/skeleton";

/** Ghana is on UTC all year; schools are all in Ghana. */
function greeting(now: Date) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Africa/Accra" }).format(now));
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

export default function HomePage() {
  return (
    <PageTransition>
      <div className="mx-auto max-w-4xl py-6 sm:py-10">
        <Reveal fallback={<HomeSkeleton />}>
          <Home />
        </Reveal>
      </div>
    </PageTransition>
  );
}

async function Home() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub ?? "";

  const [profile, docs, chats] = await Promise.all([
    supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle(),
    supabase.from("documents").select("status"),
    supabase.from("conversations").select("id, title, updated_at").order("updated_at", { ascending: false }).limit(5),
  ]);
  const failed = profile.error ?? docs.error ?? chats.error;
  if (failed) throw new Error(`Loading home failed: ${failed.message}`);

  const documents = docs.data ?? [];
  const recent = chats.data ?? [];
  const firstName = profile.data?.display_name?.split(" ")[0];
  const ready = documents.filter((d) => d.status === "ready").length;
  const indexing = documents.filter((d) => d.status === "queued" || d.status === "processing" || d.status === "uploading").length;

  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          {greeting(new Date())}
          {firstName ? `, ${firstName}` : ""}.
        </h1>
        <p className="mt-2 text-muted-foreground">
          {ready === 0 && indexing === 0
            ? "Start by uploading a past question or handout. Then ask away."
            : "What do you want to revise today?"}
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        {/* Ask: the main action */}
        <form action={newChat} className="contents">
          <button
            type="submit"
            className="group relative flex min-h-36 sm:min-h-44 flex-col justify-between overflow-hidden rounded-3xl bg-foreground p-6 text-left text-background shadow-lg shadow-foreground/10 transition hover:bg-foreground/90 active:scale-[0.98] focus-visible:ring-4 focus-visible:ring-ring/40 focus-visible:outline-none"
          >
            {/* Deck motif: navy circles and a coral glow */}
            <div aria-hidden="true" className="absolute -top-20 -right-14 size-56 rounded-full bg-navy-2" />
            <div aria-hidden="true" className="absolute -right-10 -bottom-24 size-40 rounded-full bg-navy" />
            <div aria-hidden="true" className="absolute -top-10 right-10 size-32 rounded-full bg-brand/25 blur-3xl" />
            <span className="relative flex size-11 items-center justify-center rounded-2xl bg-brand text-brand-foreground">
              <PendingIcon className="size-5">
                <MessageSquarePlus className="size-5" />
              </PendingIcon>
            </span>
            <span className="relative">
              <span className="flex items-center gap-2 text-lg font-semibold">
                Ask a question
                <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
              </span>
              <span className="mt-1 block text-sm text-background/70">
                {ready > 0
                  ? `Answers from your ${ready} ${ready === 1 ? "document" : "documents"}, with sources.`
                  : "Upload a document first so there's something to answer from."}
              </span>
            </span>
          </button>
        </form>

        {/* Documents */}
        <Link
          href="/documents"
          className="group flex min-h-36 sm:min-h-44 flex-col justify-between rounded-3xl border bg-card p-6 transition hover:border-foreground/20 hover:shadow-md active:scale-[0.98] focus-visible:ring-4 focus-visible:ring-ring/40 focus-visible:outline-none"
        >
          <span className="flex size-11 items-center justify-center rounded-2xl bg-brand-soft text-brand-ink">
            <FileText className="size-5" />
          </span>
          <span>
            <span className="flex items-center gap-2 text-lg font-semibold">
              Your documents
              <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
            </span>
            <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              {ready + indexing === 0 ? (
                "Upload past questions, handouts and notes."
              ) : (
                <>
                  <span className="flex items-center gap-1.5">
                    <span className="size-1.5 rounded-full bg-success" /> {ready} ready
                  </span>
                  {indexing > 0 && (
                    <span className="flex items-center gap-1.5">
                      <span className="size-1.5 animate-pulse rounded-full bg-amber-500" /> {indexing} processing
                    </span>
                  )}
                </>
              )}
            </span>
          </span>
        </Link>
      </div>

      {recent.length > 0 && (
        <section aria-labelledby="recent">
          <div className="flex items-baseline justify-between">
            <h2 id="recent" className="text-sm font-medium text-muted-foreground">
              Recent chats
            </h2>
            <Link href="/chat" className="text-sm text-muted-foreground hover:text-foreground">
              See all
            </Link>
          </div>
          <ul className="stagger mt-3 divide-y rounded-2xl border bg-card">
            {recent.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/chat/${c.id}`}
                  transitionTypes={["nav-forward"]}
                  className="flex items-center gap-3 px-4 py-3 text-sm transition first:rounded-t-2xl last:rounded-b-2xl hover:bg-muted/60"
                >
                  <MessageSquareText className="size-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate">{c.title}</span>
                  <time dateTime={c.updated_at} className="shrink-0 text-xs text-muted-foreground">
                    {new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Accra" }).format(new Date(c.updated_at))}
                  </time>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-10 w-72 max-w-full" />
        <Skeleton className="h-4 w-56" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-36 rounded-3xl sm:h-44" />
        <Skeleton className="h-36 rounded-3xl sm:h-44" />
      </div>
    </div>
  );
}

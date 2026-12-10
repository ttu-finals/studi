import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Brain, ChevronRight, FileText, ListChecks, Sparkles, TrendingUp } from "lucide-react";
import { cn } from "cn";
import { createClient } from "@/lib/supabase/server";
import { EmptyState } from "@/components/empty-state";
import { PageTransition, Reveal } from "@/components/motion/page-transition";
import { Button } from "@/components/ui/button";
import { Skeleton, SkeletonList } from "@/components/ui/skeleton";
import { UpgradeButton } from "../account/plan-buttons";
import { NewQuizForm } from "./new-quiz-form";

export const metadata: Metadata = { title: "Quizzes" };
// Writing a quiz is one model call of ~10–30 s.
export const maxDuration = 60;

export default function QuizzesPage() {
  return (
    <PageTransition>
      <div className="mx-auto flex max-w-3xl flex-col gap-5 py-2 sm:py-6">
        <div>
          <h1 className="text-2xl font-semibold">Revision quizzes</h1>
          <p className="text-sm text-muted-foreground">Test yourself on your own notes and past questions.</p>
        </div>
        <Reveal fallback={<QuizzesSkeleton />}>
          <QuizzesContent />
        </Reveal>
      </div>
    </PageTransition>
  );
}

async function QuizzesContent() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub) redirect("/login?next=/quizzes");

  const [{ data: plan }, { data: quizzes }, { data: docs }] = await Promise.all([
    supabase.rpc("my_plan").single(),
    supabase
      .from("quizzes")
      .select("id, title, questions, created_at, document:documents(title), attempts:quiz_attempts(score, total, created_at)")
      .order("created_at", { ascending: false })
      .limit(50),
    supabase.from("documents").select("id, title").eq("status", "ready").order("created_at", { ascending: false }),
  ]);
  const isPremium = plan?.plan === "premium";
  const list = quizzes ?? [];

  const attempts = list.flatMap((q) => q.attempts).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const recent = attempts.slice(0, 10);
  const average = recent.length
    ? Math.round((recent.reduce((sum, a) => sum + a.score / a.total, 0) / recent.length) * 100)
    : null;

  return (
    <div className="flex flex-col gap-5">
      {isPremium ? <NewQuizForm documents={docs ?? []} /> : <Upsell />}

      {attempts.length > 0 && (
        <Link
          href="/quizzes/progress"
          transitionTypes={["nav-forward"]}
          className="group flex flex-col gap-3 rounded-2xl border bg-card p-4 transition hover:border-foreground/20 active:scale-[0.99] sm:p-5"
        >
          <span className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold">
              <TrendingUp className="size-4 text-brand-ink" /> Your progress
            </span>
            <span className="flex items-center gap-1 text-sm text-muted-foreground group-hover:text-foreground">
              See insights <ChevronRight className="size-4" />
            </span>
          </span>
          <span className="grid grid-cols-3 gap-3">
            <Stat label="Quizzes taken" value={String(attempts.length)} />
            <Stat label="Avg. score" value={average === null ? "–" : `${average}%`} />
            <Stat label="Quizzes made" value={String(list.length)} />
          </span>
        </Link>
      )}

      {list.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-semibold">Your quizzes</h2>
          <ul className="stagger flex flex-col divide-y overflow-hidden rounded-2xl border bg-card">
            {list.map((quiz) => {
              const best = quiz.attempts.reduce<number | null>(
                (max, a) => Math.max(max ?? 0, Math.round((a.score / a.total) * 100)),
                null,
              );
              const count = Array.isArray(quiz.questions) ? quiz.questions.length : 0;
              return (
                <li key={quiz.id}>
                  <Link
                    href={`/quizzes/${quiz.id}`}
                    transitionTypes={["nav-forward"]}
                    className="flex items-center gap-3 p-4 transition-colors hover:bg-muted/50 active:bg-muted"
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">
                      <Brain className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{quiz.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {count} questions · {quiz.document?.title ?? "Deleted document"}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      {best === null ? (
                        <span className="rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground">
                          Start
                        </span>
                      ) : (
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums",
                            best >= 70 ? "bg-success/15 text-teal-700 dark:text-success" : "bg-muted text-muted-foreground",
                          )}
                        >
                          Best {best}%
                        </span>
                      )}
                      <ChevronRight className="size-4 text-muted-foreground" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {isPremium && list.length === 0 && (docs ?? []).length === 0 && (
        <EmptyState
          icon={FileText}
          title="Nothing to quiz you on yet"
          action={
            <Button render={<Link href="/documents" />} nativeButton={false}>
              Upload a PDF
            </Button>
          }
        >
          Quizzes are written from your documents. Upload one and come back when it&apos;s ready.
        </EmptyState>
      )}

      {isPremium && list.length === 0 && (docs ?? []).length > 0 && (
        <EmptyState icon={ListChecks} title="No quizzes yet">
          Pick a document above and Studi will write 10 questions from it in about half a minute.
        </EmptyState>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <span className="flex flex-col rounded-xl bg-muted/60 p-3">
      <span className="text-xl font-semibold tabular-nums sm:text-2xl">{value}</span>
      <span className="text-xs text-muted-foreground">{label}</span>
    </span>
  );
}

function Upsell() {
  return (
    <section className="relative flex flex-col gap-4 overflow-hidden rounded-2xl bg-navy p-5 text-white sm:p-6">
      <div aria-hidden className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full bg-brand/25 blur-3xl" />
      <div className="relative flex flex-col gap-2">
        <span className="inline-flex w-fit items-center gap-1 rounded-full bg-brand px-2 py-0.5 text-[11px] font-semibold text-brand-foreground">
          <Sparkles className="size-3" /> Premium
        </span>
        <h2 className="text-xl font-semibold text-balance">Turn your notes into practice questions</h2>
        <p className="text-sm text-white/70">
          Pick a document and Studi writes 10 multiple-choice questions from it. You see the right answer, why it&apos;s right
          and the passage it came from, then track your scores over time.
        </p>
      </div>
      <div className="relative rounded-xl bg-white/10 p-4 text-sm">
        <p className="font-medium">Which body interprets the 1992 Constitution of Ghana?</p>
        <ul className="mt-3 grid gap-2">
          {["Parliament", "The Supreme Court", "The Council of State", "The Electoral Commission"].map((o, i) => (
            <li
              key={o}
              className={cn(
                "rounded-lg border px-3 py-2",
                i === 1 ? "border-success bg-success/20 text-white" : "border-white/15 text-white/70",
              )}
            >
              {o}
            </li>
          ))}
        </ul>
      </div>
      <div className="relative">
        <UpgradeButton />
      </div>
    </section>
  );
}

function QuizzesSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <Skeleton className="h-40 rounded-2xl" />
      <div className="flex flex-col gap-3">
        <Skeleton className="h-5 w-32" />
        <SkeletonList rows={3} />
      </div>
    </div>
  );
}

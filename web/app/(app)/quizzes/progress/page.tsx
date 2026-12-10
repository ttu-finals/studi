import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, Brain, Sparkles } from "lucide-react";
import type { QuizQuestion } from "@/lib/quiz/generate";
import { computeInsights, MASTERY_LABEL, type QuizWithAttempts } from "@/lib/quiz/insights";
import { createClient } from "@/lib/supabase/server";
import { EmptyState } from "@/components/empty-state";
import { PageTransition, Reveal } from "@/components/motion/page-transition";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { UpgradeButton } from "../../account/plan-buttons";
import { ScoreChart } from "./score-chart";

export const metadata: Metadata = { title: "Progress" };

export default function ProgressPage() {
  return (
    <PageTransition>
      <div className="mx-auto flex max-w-3xl flex-col gap-5 py-2 sm:py-6">
        <div className="flex flex-col gap-2">
          <Link
            href="/quizzes"
            transitionTypes={["nav-back"]}
            className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" /> Quizzes
          </Link>
          <div>
            <h1 className="text-2xl font-semibold">Your progress</h1>
            <p className="text-sm text-muted-foreground">How your revision is going, from your quiz results.</p>
          </div>
        </div>
        <Reveal fallback={<ProgressSkeleton />}>
          <Progress />
        </Reveal>
      </div>
    </PageTransition>
  );
}

async function Progress() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub) redirect("/login?next=/quizzes/progress");

  const [{ data: plan }, { data: rows, error }] = await Promise.all([
    supabase.rpc("my_plan").single(),
    supabase
      .from("quizzes")
      .select("id, title, document_id, questions, document:documents(title), attempts:quiz_attempts(answers, score, total, created_at)")
      .order("created_at", { ascending: false })
      .limit(200),
  ]);
  if (error) throw new Error("Couldn't load your progress.");

  if (plan?.plan !== "premium") return <Upsell />;

  const quizzes: QuizWithAttempts[] = (rows ?? []).map((q) => ({
    id: q.id,
    title: q.title,
    documentId: q.document_id,
    documentTitle: q.document?.title ?? null,
    questions: q.questions as unknown as QuizQuestion[],
    attempts: q.attempts,
  }));
  const insights = computeInsights(quizzes);

  if (insights.attempts === 0) {
    return (
      <EmptyState
        icon={Brain}
        title="No results yet"
        action={
          <Button render={<Link href="/quizzes" transitionTypes={["nav-back"]} />} nativeButton={false}>
            Go to quizzes
          </Button>
        }
      >
        Take a quiz and your scores, strengths and weak spots show up here.
      </EmptyState>
    );
  }

  const next = insights.documents[0];

  return (
    <div className="flex flex-col gap-5">
      <section className="stagger grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="Avg. score" value={insights.averageScore === null ? "–" : `${insights.averageScore}%`} trend={insights.trend} />
        <Tile label="Quizzes taken" value={String(insights.attempts)} />
        <Tile label="Study days this week" value={`${insights.studyDaysThisWeek} / 7`} />
        <Tile label="Questions answered" value={String(insights.questionsAnswered)} />
      </section>

      {next && next.level !== "strong" && (
        <Link
          href={`/quizzes/${next.practiceQuizId}`}
          className="flex items-center gap-3 rounded-2xl bg-navy p-4 text-white transition hover:bg-navy-2 active:scale-[0.99]"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand text-brand-foreground">
            <Sparkles className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs text-white/60">Practise next</span>
            <span className="block truncate font-medium">{next.title}</span>
          </span>
          <span className="shrink-0 text-sm text-white/70 tabular-nums">{next.mastery}%</span>
          <ArrowRight className="size-4 shrink-0" />
        </Link>
      )}

      <section className="flex flex-col gap-3 rounded-2xl border bg-card p-4 sm:p-5">
        <div>
          <h2 className="font-semibold">Quiz scores</h2>
          <p className="text-xs text-muted-foreground">
            Your last {insights.timeline.length} {insights.timeline.length === 1 ? "attempt" : "attempts"}. Select a point for details.
          </p>
        </div>
        <ScoreChart points={insights.timeline} />
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border bg-card p-4 sm:p-5">
        <div>
          <h2 className="font-semibold">By document</h2>
          <p className="text-xs text-muted-foreground">Based on your latest attempt at each quiz. Weakest first.</p>
        </div>
        <ul className="flex flex-col gap-4">
          {insights.documents.map((d) => (
            <li key={d.key} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate font-medium">{d.title}</span>
                <span className="shrink-0 tabular-nums">
                  <strong>{d.mastery}%</strong> <span className="text-muted-foreground">· {MASTERY_LABEL[d.level]}</span>
                </span>
              </div>
              <div
                className="h-2 overflow-hidden rounded-full bg-muted"
                role="meter"
                aria-label={`${d.title} mastery`}
                aria-valuenow={d.mastery}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div className="grow-x h-full rounded-full bg-series" style={{ width: `${Math.max(d.mastery, 2)}%` }} />
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  {d.attempts} {d.attempts === 1 ? "attempt" : "attempts"}
                </span>
                <Link href={`/quizzes/${d.practiceQuizId}`} className="font-medium text-brand-ink hover:underline">
                  Practise
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {insights.revise.length > 0 && (
        <section className="flex flex-col gap-3">
          <div>
            <h2 className="font-semibold">Revise these</h2>
            <p className="text-xs text-muted-foreground">Questions you got wrong last time, most-missed first.</p>
          </div>
          <ul className="stagger flex flex-col gap-2">
            {insights.revise.map((r, i) => (
              <li key={i} className="flex flex-col gap-1.5 rounded-2xl border bg-card p-4 text-sm">
                <p className="font-medium">{r.question}</p>
                <p className="text-muted-foreground">
                  Answer: <span className="text-foreground">{r.answer}</span>
                </p>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    Missed {r.missed} {r.missed === 1 ? "time" : "times"} · {r.quizTitle}
                  </span>
                  <Link href={`/quizzes/${r.quizId}`} className="shrink-0 font-medium text-brand-ink hover:underline">
                    Retake
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Tile({ label, value, trend }: { label: string; value: string; trend?: number | null }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-2xl border bg-card p-3 sm:p-4">
      <p className="flex items-baseline gap-1.5">
        <span className="text-2xl font-semibold tabular-nums">{value}</span>
        {trend !== undefined && trend !== null && trend !== 0 && (
          <span
            title="Your last 5 quizzes compared with the 5 before"
            className="flex items-center text-xs font-medium text-muted-foreground tabular-nums"
          >
            {trend > 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
            {trend > 0 ? "+" : "−"}
            {Math.abs(trend)} pts
          </span>
        )}
      </p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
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
        <h2 className="text-xl font-semibold text-balance">See where you&apos;re strong and what to revise</h2>
        <p className="text-sm text-white/70">
          Track your quiz scores over time, see mastery for each document, and get a list of the questions you keep
          missing.
        </p>
      </div>
      <div className="relative">
        <UpgradeButton />
      </div>
    </section>
  );
}

function ProgressSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-20 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-64 rounded-2xl" />
      <Skeleton className="h-40 rounded-2xl" />
    </div>
  );
}

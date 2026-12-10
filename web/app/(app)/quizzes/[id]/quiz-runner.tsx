"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowLeft, Check, Loader2, Quote, RotateCcw, Trash2, X } from "lucide-react";
import { cn } from "cn";
import { toast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import type { QuizQuestion } from "@/lib/quiz/generate";
import { deleteQuiz, submitAttempt } from "../actions";

const LETTERS = ["A", "B", "C", "D"];

type Props = { id: string; title: string; questions: QuizQuestion[] };

export function QuizRunner({ id, title, questions }: Props) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(() => questions.map(() => null));
  const [result, setResult] = useState<{ score: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const feedbackRef = useRef<HTMLDivElement>(null);
  const question = questions[index]!;
  const chosen = answers[index] ?? null;
  const answered = chosen !== null;
  const last = index === questions.length - 1;

  function choose(option: number) {
    if (answered) return;
    setAnswers((a) => a.map((v, i) => (i === index ? option : v)));
  }

  // Bring the explanation into view once an answer is chosen.
  useEffect(() => {
    if (answered) feedbackRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [answered, index]);

  function next() {
    if (!last) {
      setIndex(index + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setError(null);
    start(async () => {
      const saved = await submitAttempt(id, answers as number[]);
      if (saved.ok) setResult({ score: saved.score, total: saved.total });
      else setError(saved.error);
    });
  }

  function restart() {
    setAnswers(questions.map(() => null));
    setIndex(0);
    setResult(null);
  }

  if (result) {
    const percent = Math.round((result.score / result.total) * 100);
    const missed = questions.map((q, i) => ({ q, i })).filter(({ q, i }) => answers[i] !== q.answer);
    return (
      <div className="flex flex-col gap-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
        <section className="flex flex-col items-center gap-3 rounded-2xl border bg-card p-6 text-center">
          <ScoreRing percent={percent} />
          <div>
            <p className="text-lg font-semibold">
              {result.score} of {result.total} correct
            </p>
            <p className="text-sm text-muted-foreground">
              {percent >= 80 ? "Excellent work. You know this well." : percent >= 50 ? "Good effort. Review the ones you missed below." : "Keep going. Go over the passages below and try again."}
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <Button size="lg" className="h-11 rounded-xl px-5" onClick={restart}>
              <RotateCcw /> Retake quiz
            </Button>
            <Button size="lg" variant="outline" className="h-11 rounded-xl px-5" render={<Link href="/quizzes" transitionTypes={["nav-back"]} />} nativeButton={false}>
              All quizzes
            </Button>
          </div>
        </section>

        {missed.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="font-semibold">Review what you missed</h2>
            {missed.map(({ q, i }) => (
              <div key={i} className="flex flex-col gap-2 rounded-2xl border bg-card p-4 text-sm">
                <p className="font-medium">
                  {i + 1}. {q.question}
                </p>
                <p className="flex items-start gap-2 text-destructive">
                  <X className="mt-0.5 size-4 shrink-0" /> Your answer: {q.options[answers[i]!]}
                </p>
                <p className="flex items-start gap-2 text-teal-700 dark:text-success">
                  <Check className="mt-0.5 size-4 shrink-0" /> Correct: {q.options[q.answer]}
                </p>
                {q.explanation && <p className="text-muted-foreground">{q.explanation}</p>}
              </div>
            ))}
          </section>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/quizzes"
          transitionTypes={["nav-back"]}
          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Quizzes
        </Link>
        <button
          type="button"
          aria-label="Delete quiz"
          onClick={() => {
            if (!confirm("Delete this quiz and its scores?")) return;
            start(async () => {
              const r = await deleteQuiz(id);
              if (r.ok) {
                toast("Quiz deleted");
                router.push("/quizzes");
              }
              else setError(r.error);
            });
          }}
          className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <Trash2 className="size-4" />
        </button>
      </div>

      <div className="flex flex-col gap-2">
        <h1 className="text-lg font-semibold text-balance">{title}</h1>
        <div className="flex items-center gap-3">
          <div
            className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-label="Quiz progress"
            aria-valuenow={index + 1}
            aria-valuemin={1}
            aria-valuemax={questions.length}
          >
            <div
              className="h-full rounded-full bg-brand transition-[width] duration-300"
              style={{ width: `${((index + (answered ? 1 : 0)) / questions.length) * 100}%` }}
            />
          </div>
          <span className="text-xs text-muted-foreground tabular-nums">
            {index + 1} / {questions.length}
          </span>
        </div>
      </div>

      <section
        key={index}
        className="flex flex-col gap-4 rounded-2xl border bg-card p-4 animate-in fade-in slide-in-from-right-4 duration-300 sm:p-5"
      >
        <p className="text-base leading-relaxed font-medium sm:text-lg">{question.question}</p>
        <ul className="flex flex-col gap-2">
          {question.options.map((option, i) => {
            const isRight = i === question.answer;
            const isChosen = i === chosen;
            return (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => choose(i)}
                  disabled={answered}
                  aria-pressed={isChosen}
                  className={cn(
                    "flex w-full items-start gap-3 rounded-xl border p-3 text-left text-sm transition",
                    !answered && "hover:border-foreground/30 hover:bg-muted/50 active:scale-[0.99]",
                    answered && isRight && "border-success bg-success/10",
                    answered && isChosen && !isRight && "border-destructive bg-destructive/10",
                    answered && !isRight && !isChosen && "opacity-60",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                      answered && isRight && "border-success bg-success text-white",
                      answered && isChosen && !isRight && "border-destructive bg-destructive text-white",
                    )}
                  >
                    {answered && isRight ? <Check className="size-3.5" /> : answered && isChosen ? <X className="size-3.5" /> : LETTERS[i]}
                  </span>
                  <span className="pt-0.5">{option}</span>
                </button>
              </li>
            );
          })}
        </ul>

        {answered && (
          <div
            ref={feedbackRef}
            aria-live="polite"
            className="flex scroll-mb-40 flex-col gap-3 rounded-xl bg-muted/60 p-4 text-sm animate-in fade-in slide-in-from-bottom-2 duration-300"
          >
            <p className={cn("font-semibold", chosen === question.answer ? "text-teal-700 dark:text-success" : "text-destructive")}>
              {chosen === question.answer ? "Correct!" : "Not quite."}
            </p>
            {question.explanation && <p>{question.explanation}</p>}
            {question.origin && (
              <p className="text-xs text-muted-foreground">
                From {question.origin.documentTitle ?? question.origin.quizTitle}
                {question.topic ? ` · ${question.topic}` : ""}
              </p>
            )}
            {question.excerpt && (
              <blockquote className="flex gap-2 border-l-2 border-brand pl-3 text-muted-foreground">
                <Quote className="mt-0.5 size-3.5 shrink-0" />
                <span>
                  <span className="font-medium text-foreground">From your notes: </span>
                  {question.excerpt}
                  {question.excerpt.length >= 280 ? "…" : ""}
                </span>
              </blockquote>
            )}
          </div>
        )}
      </section>

      {/* Pinned above the phone bottom nav so it's always visible and tappable. */}
      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 -mx-4 flex flex-col gap-2 border-t bg-canvas/95 px-4 pt-3 pb-3 backdrop-blur md:static md:mx-0 md:border-0 md:bg-transparent md:p-0">
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button
          size="lg"
          variant={answered ? "default" : "outline"}
          className="h-12 w-full rounded-xl text-base"
          disabled={!answered || pending}
          onClick={next}
        >
          {pending ? (
            <>
              <Loader2 className="animate-spin" /> Saving…
            </>
          ) : !answered ? "Choose an answer" : last ? "See results" : "Next question"}
        </Button>
      </div>
    </div>
  );
}

function ScoreRing({ percent }: { percent: number }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  // Starts empty and fills to the score once it's on screen.
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(percent));
    return () => cancelAnimationFrame(frame);
  }, [percent]);
  return (
    <div className="relative size-28">
      <svg viewBox="0 0 100 100" className="size-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="9" className="stroke-muted" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - shown / 100)}
          className={cn(
            "transition-[stroke-dashoffset] duration-1000 ease-[var(--ease-out)]",
            percent >= 50 ? "stroke-success" : "stroke-brand",
          )}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-2xl font-semibold tabular-nums">{percent}%</span>
    </div>
  );
}

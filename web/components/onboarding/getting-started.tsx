"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, Check, Compass, X } from "lucide-react";
import { newChat } from "@/app/(app)/chat/actions";
import { PendingIcon } from "@/components/pending-icon";
import { Button } from "@/components/ui/button";
import { checklistKey, setFlag, TOUR_HASH, useFlag } from "@/lib/onboarding/flags";
import { useOfflineDocs } from "@/lib/offline/use-offline-docs";
import { cn } from "@/lib/utils";

export type StartProgress = { uploaded: boolean; asked: boolean; quizzed: boolean };

/**
 * "Getting started" on Home: ticks itself off from what the student has actually done, so it is
 * right on every device. Disappears once everything is done, or when hidden.
 */
export function GettingStarted({ userId, progress, isPremium }: { userId: string; progress: StartProgress; isPremium: boolean }) {
  // Hidden until storage is read, so a student who hid it never sees it flash in.
  const hidden = useFlag(checklistKey(userId), true);
  const offline = useOfflineDocs();
  const savedOffline = (offline?.size ?? 0) > 0;

  const steps: Step[] = [
    {
      done: progress.uploaded,
      title: "Upload a document",
      hint: "A past question, handout or lecture notes as a PDF.",
      action: <StepLink href="/documents">Upload</StepLink>,
    },
    {
      done: progress.asked,
      title: "Ask your first question",
      hint: progress.uploaded ? "Answers cite the page they came from." : "Works once a document is ready.",
      action: (
        <form action={newChat}>
          <button type="submit" className={linkClass}>
            Ask
            <PendingIcon className="size-3.5">
              <ArrowRight className="size-3.5" />
            </PendingIcon>
          </button>
        </form>
      ),
    },
    {
      done: progress.quizzed,
      title: "Take a quiz",
      hint: isPremium ? "Pick a document and test yourself." : "Part of Premium: see what's included.",
      premium: !isPremium,
      action: <StepLink href="/quizzes">{isPremium ? "Quiz me" : "See Premium"}</StepLink>,
    },
    {
      done: savedOffline,
      title: "Save a document for offline",
      hint: "Tap the save icon beside a document to read it without Wi-Fi.",
      action: <StepLink href="/documents">Documents</StepLink>,
    },
  ];

  const completed = steps.filter((s) => s.done).length;
  // Wait for the offline library before deciding everything is done.
  if (hidden || offline === null || completed === steps.length) return null;

  return (
    <section aria-labelledby="getting-started" className="animate-in fade-in slide-in-from-bottom-2 flex flex-col gap-4 rounded-3xl border bg-card p-5 duration-300 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="getting-started" className="font-semibold">
            Getting started
          </h2>
          <p className="text-sm text-muted-foreground">
            {completed} of {steps.length} done
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            render={<a href={TOUR_HASH} />}
            nativeButton={false}
          >
            <Compass /> Tour
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="Hide getting started" onClick={() => setFlag(checklistKey(userId), true)}>
            <X />
          </Button>
        </div>
      </div>

      <div
        className="h-1.5 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label="Getting started progress"
        aria-valuenow={completed}
        aria-valuemin={0}
        aria-valuemax={steps.length}
      >
        <div className="h-full rounded-full bg-series transition-[width] duration-500" style={{ width: `${Math.max((completed / steps.length) * 100, 4)}%` }} />
      </div>

      <ol className="flex flex-col">
        {steps.map((step, i) => (
          <li key={step.title} className="flex items-center gap-3 border-t py-3 first:border-t-0 first:pt-0 last:pb-0">
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-medium tabular-nums",
                step.done ? "bg-series text-white" : "border text-muted-foreground",
              )}
            >
              {step.done ? <Check className="size-4" aria-label="Done" /> : i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className={cn("flex items-center gap-2 text-sm font-medium", step.done && "text-muted-foreground line-through decoration-foreground/30")}>
                {step.title}
                {step.premium && !step.done && (
                  <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand-ink no-underline">Premium</span>
                )}
              </p>
              {!step.done && <p className="text-xs text-muted-foreground">{step.hint}</p>}
            </div>
            {!step.done && <div className="shrink-0">{step.action}</div>}
          </li>
        ))}
      </ol>
    </section>
  );
}

type Step = { done: boolean; title: string; hint: string; action: ReactNode; premium?: boolean };

const linkClass =
  "inline-flex h-9 items-center gap-1 rounded-lg px-3 text-sm font-medium text-brand-ink transition hover:bg-brand-soft focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none";

function StepLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} transitionTypes={["nav-forward"]} className={linkClass}>
      {children}
      <ArrowRight className="size-3.5" />
    </Link>
  );
}

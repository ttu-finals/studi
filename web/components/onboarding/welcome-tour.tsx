"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, CircleCheck, FileText, Sparkles, Target, Upload, WifiOff, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { clearTourRequest, setFlag, tourKey, useFlag, useTourRequested } from "@/lib/onboarding/flags";
import { cn } from "@/lib/utils";

type Slide = { title: string; body: string; art: ReactNode; premium?: boolean };

const SLIDES: Slide[] = [
  {
    title: "Upload your notes",
    body: "Add past questions, handouts and lecture slides as PDFs. Studi reads each one in a minute or two.",
    art: <UploadArt />,
  },
  {
    title: "Ask anything",
    body: "Answers come only from your documents, with the page they came from, so you can always check.",
    art: <AskArt />,
  },
  {
    title: "Quiz yourself",
    body: "Turn any document into a quiz. Studi tracks what you've mastered and lines up your mistakes to revise.",
    art: <QuizArt />,
    premium: true,
  },
  {
    title: "Study anywhere",
    body: "Recent chats save themselves, and you can keep documents for reading on patchy Wi-Fi. Add Studi to your home screen too.",
    art: <OfflineArt />,
  },
];

/**
 * A short first-run walk-through: upload, ask, quiz, offline. Opens once for a student with
 * nothing in Studi yet, and again whenever the address ends in #tour. A bottom sheet on
 * phones (swipe between cards), a centred dialog on larger screens.
 */
export function WelcomeTour({ userId, fresh, isPremium }: { userId: string; fresh: boolean; isPremium: boolean }) {
  const done = useFlag(tourKey(userId), true);
  const requested = useTourRequested();
  const open = requested || (fresh && !done);
  if (!open) return null;
  return <TourDialog fresh={fresh} isPremium={isPremium} onClose={() => {
    setFlag(tourKey(userId), true);
    clearTourRequest();
  }} />;
}

function TourDialog({ fresh, isPremium, onClose }: { fresh: boolean; isPremium: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const last = index === SLIDES.length - 1;

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
  }, []);

  function go(to: number) {
    const el = track.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: to * el.clientWidth, behavior: reduce ? "auto" : "smooth" });
    setIndex(to);
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="tour-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close(); // Tap on the backdrop.
      }}
      className={cn(
        "m-0 mt-auto w-full max-w-none overflow-hidden rounded-t-3xl border bg-background p-0 text-foreground shadow-2xl",
        "sm:m-auto sm:max-w-md sm:rounded-3xl",
        "animate-in fade-in slide-in-from-bottom-8 duration-300 backdrop:bg-black/50 backdrop:backdrop-blur-sm",
      )}
    >
      <div className="flex items-center justify-between px-5 pt-4">
        <span id="tour-title" className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Sparkles className="size-4 text-brand" /> {fresh ? "Welcome to Studi" : "How Studi works"}
        </span>
        <Button variant="ghost" size="sm" onClick={() => dialog.current?.close()}>
          Skip <X />
        </Button>
      </div>

      <div
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget;
          setIndex(Math.round(el.scrollLeft / el.clientWidth));
        }}
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {SLIDES.map((slide, i) => (
          <section
            key={slide.title}
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${SLIDES.length}: ${slide.title}`}
            aria-hidden={i !== index}
            inert={i !== index}
            className="flex w-full shrink-0 snap-center flex-col gap-5 px-5 pt-4"
          >
            <div className="relative flex h-44 items-center justify-center overflow-hidden rounded-2xl bg-canvas">
              <div aria-hidden="true" className="absolute -top-16 -right-12 size-44 rounded-full bg-brand/10 blur-2xl" />
              {slide.art}
            </div>
            <div>
              <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
                <span className="text-sm font-medium text-muted-foreground tabular-nums">{i + 1}.</span>
                {slide.title}
                {slide.premium && !isPremium && (
                  <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand-ink">Premium</span>
                )}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{slide.body}</p>
            </div>
          </section>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3 px-5 pt-6 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="flex shrink-0 items-center" role="tablist" aria-label="Choose a step">
          {SLIDES.map((slide, i) => (
            <button
              key={slide.title}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Step ${i + 1}: ${slide.title}`}
              onClick={() => go(i)}
              className="flex size-6 items-center justify-center rounded-full focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <span
                className={cn(
                  "h-1.5 rounded-full transition-all duration-300",
                  i === index ? "w-5 bg-foreground" : "w-1.5 bg-foreground/20",
                )}
              />
            </button>
          ))}
        </div>
        <div className="flex min-w-0 items-center gap-2">
          {index > 0 && (
            <Button variant="outline" size="icon-lg" className="size-11 rounded-xl" aria-label="Back" onClick={() => go(index - 1)}>
              <ArrowLeft />
            </Button>
          )}
          {!last ? (
            <Button size="lg" className="h-11 rounded-xl px-5" onClick={() => go(index + 1)}>
              Next <ArrowRight />
            </Button>
          ) : fresh ? (
            <Button
              size="lg"
              className="h-11 rounded-xl bg-brand px-5 text-brand-foreground hover:bg-brand/90"
              render={<Link href="/documents" transitionTypes={["nav-forward"]} onClick={() => dialog.current?.close()} />}
              nativeButton={false}
            >
              <Upload /> Upload a PDF
            </Button>
          ) : (
            <Button size="lg" className="h-11 rounded-xl px-5" onClick={() => dialog.current?.close()}>
              Got it
            </Button>
          )}
        </div>
      </div>
    </dialog>
  );
}

/* Illustrations: small mock-ups of the real screens, built from the app's own styles. */

function ArtCard({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("relative w-64 rounded-2xl border bg-card p-3 shadow-sm", className)}>{children}</div>;
}

function UploadArt() {
  return (
    <ArtCard className="flex flex-col gap-2.5">
      <div className="flex items-center gap-2.5 text-xs">
        <FileText className="size-4 shrink-0 text-muted-foreground" />
        <span className="flex-1 truncate font-medium">Physics past questions</span>
        <span className="flex items-center gap-1 text-muted-foreground">
          <span className="size-1.5 rounded-full bg-success" /> Ready
        </span>
      </div>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2.5 text-xs">
          <FileText className="size-4 shrink-0 text-muted-foreground" />
          <span className="flex-1 truncate font-medium">Circuits handout</span>
          <span className="text-muted-foreground">Reading…</span>
        </div>
        <div className="ml-6.5 h-1 overflow-hidden rounded-full bg-muted">
          <div className="grow-x h-full w-2/3 rounded-full bg-brand" />
        </div>
      </div>
      <div className="mt-1 flex items-center justify-center gap-1.5 rounded-xl border border-dashed py-2 text-xs text-muted-foreground">
        <Upload className="size-3.5" /> Drop a PDF
      </div>
    </ArtCard>
  );
}

function AskArt() {
  return (
    <div className="relative flex w-64 flex-col gap-2 text-xs">
      <div className="self-end rounded-2xl rounded-br-md bg-foreground px-3 py-2 text-background">What is Ohm&apos;s law?</div>
      <div className="rounded-2xl rounded-bl-md border bg-card px-3 py-2 shadow-sm">
        <p>Current through a conductor is proportional to the voltage across it: V = IR.</p>
        <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand-ink">
          <FileText className="size-3" /> Physics notes · p. 4
        </span>
      </div>
    </div>
  );
}

function QuizArt() {
  return (
    <ArtCard className="flex flex-col gap-2 text-xs">
      <p className="font-medium">Which unit measures resistance?</p>
      <div className="flex items-center justify-between rounded-lg border border-success/40 bg-success/10 px-2.5 py-1.5">
        Ohm <Check className="size-3.5 text-success" />
      </div>
      <div className="rounded-lg border px-2.5 py-1.5 text-muted-foreground">Ampere</div>
      <div className="mt-1 flex items-center gap-2">
        <Target className="size-3.5 text-muted-foreground" />
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
          <div className="grow-x h-full w-[72%] rounded-full bg-series" />
        </div>
        <span className="tabular-nums text-muted-foreground">72%</span>
      </div>
    </ArtCard>
  );
}

function OfflineArt() {
  return (
    <div className="relative flex w-64 flex-col items-center gap-3">
      <span className="flex items-center gap-1.5 rounded-full bg-foreground px-3 py-1 text-xs font-medium text-background shadow">
        <WifiOff className="size-3.5" /> You&apos;re offline
      </span>
      <ArtCard className="flex items-center gap-2.5 text-xs">
        <FileText className="size-4 shrink-0 text-muted-foreground" />
        <span className="flex-1 truncate font-medium">Circuits handout</span>
        <span className="flex items-center gap-1 text-series">
          <CircleCheck className="size-3.5" /> Saved offline
        </span>
      </ArtCard>
    </div>
  );
}

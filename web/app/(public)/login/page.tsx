import { Suspense } from "react";
import { redirect } from "next/navigation";
import { BookOpenCheck, Lock, MessageSquareText, Smartphone, Upload } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { safeNext } from "@/lib/safe-next";
import { getUserId } from "@/lib/supabase/server";
import { AnswerPreview } from "./answer-preview";
import { GoogleButton } from "./google-button";

const STEPS = [
  { icon: Upload, title: "Upload", text: "Past questions, handouts, one-pagers and manuals, as PDFs." },
  { icon: MessageSquareText, title: "Ask", text: "Anything you'd ask a coursemate, in your own words." },
  { icon: BookOpenCheck, title: "Check", text: "Every answer shows the passages it came from." },
];

export default function LoginPage(props: PageProps<"/login">) {
  return (
    <div className="relative isolate flex min-h-dvh flex-1 flex-col overflow-hidden bg-canvas">
      <div aria-hidden="true" className="bg-grid absolute inset-0 -z-10" />
      <div
        aria-hidden="true"
        className="absolute top-[-20%] left-1/2 -z-10 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-brand/[0.07] blur-3xl"
      />

      <header className="mx-auto flex w-full max-w-6xl items-center px-5 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-8">
        <Logo />
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-14 px-5 py-10 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:py-16">
        <section className="flex flex-col items-start">
          {/* The pitch deck's motif: a short coral bar over a small uppercase line. */}
          <span aria-hidden="true" className="h-1 w-10 rounded-full bg-brand" />
          <p className="mt-3 text-[11px] font-semibold tracking-[0.1em] text-brand-ink uppercase sm:text-xs sm:tracking-[0.18em]">
            Your notes. Your learning. Your progress.
          </p>

          <h1 className="mt-4 text-4xl leading-[1.05] font-bold tracking-tight text-balance sm:text-5xl lg:text-[3.5rem]">
            <span className="block">Ask your notes.</span>
            <span className="block text-balance text-muted-foreground">Get answers you can trust.</span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg">
            Upload your past questions, handouts and lecture notes. Studi answers from them, and only them, and shows you
            exactly where each answer came from.
          </p>

          <div className="mt-8 w-full sm:w-auto">
            <Suspense fallback={<div className="h-12 w-64 rounded-full bg-foreground/10" />}>
              <SignIn searchParams={props.searchParams} />
            </Suspense>
          </div>

          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
            <li className="flex items-center gap-1.5">
              <Lock className="size-3.5" /> Only you can see your documents
            </li>
            <li className="flex items-center gap-1.5">
              <Smartphone className="size-3.5" /> Install it on your phone
            </li>
          </ul>
        </section>

        <section className="mx-auto w-full max-w-md lg:max-w-none lg:pl-6">
          <AnswerPreview />
        </section>
      </main>

      <section aria-labelledby="how" className="mx-auto w-full max-w-6xl px-5 pb-12 sm:px-8">
        <h2 id="how" className="sr-only">
          How Studi works
        </h2>
        <ol className="grid gap-3 sm:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="flex gap-4 rounded-2xl border bg-background/70 p-5 backdrop-blur">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">
                <Icon className="size-5" />
              </span>
              <div>
                <p className="font-medium">
                  <span className="mr-1.5 text-muted-foreground">{i + 1}.</span>
                  {title}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <footer className="mx-auto w-full max-w-6xl px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-xs text-muted-foreground sm:px-8">
        Studi · Answers are drawn from the documents you upload. Always double-check before an exam.
      </footer>
    </div>
  );
}

async function SignIn({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const params = await searchParams;
  const next = safeNext(typeof params.next === "string" ? params.next : null);

  if (await getUserId()) redirect(next);

  return (
    <div className="flex flex-col gap-3">
      {params.error && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          Sign-in didn&apos;t complete. Please try again.
        </p>
      )}
      <GoogleButton next={next} />
    </div>
  );
}

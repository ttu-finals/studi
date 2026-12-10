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
    // Phones and tablets: one screen, no scrolling, the essentials only. Desktop (lg): the full landing page.
    <div className="relative isolate flex h-dvh flex-1 flex-col overflow-x-hidden overflow-y-auto bg-canvas lg:h-auto lg:min-h-dvh lg:overflow-visible">
      <div aria-hidden="true" className="bg-grid absolute inset-0 -z-10" />
      <div
        aria-hidden="true"
        className="absolute top-[-20%] left-1/2 -z-10 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-brand/[0.07] blur-3xl"
      />

      <header className="mx-auto flex w-full max-w-md items-center px-6 lg:max-w-6xl pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-8">
        <Logo />
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-6 lg:max-w-6xl sm:px-8 lg:grid lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-16 lg:py-16">
        <section className="flex flex-1 flex-col lg:flex-none">
          <div className="flex flex-1 flex-col justify-center lg:flex-none">
            {/* The pitch deck's motif: a short coral bar over a small uppercase line. */}
            <span aria-hidden="true" className="h-1 w-10 rounded-full bg-brand" />
            <p className="mt-3 text-[11px] font-semibold tracking-[0.1em] text-brand-ink uppercase sm:text-xs sm:tracking-[0.18em]">
              Your notes. Your learning. Your progress.
            </p>

            <h1 className="mt-4 text-[2.5rem] leading-[1.05] font-bold tracking-tight text-balance sm:text-5xl lg:text-[3.5rem]">
              <span className="block">Ask your notes.</span>
              <span className="block text-balance text-muted-foreground">Get answers you can trust.</span>
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg lg:mt-5">
              <span className="lg:hidden">Answers from your own past questions and handouts, with sources.</span>
              <span className="hidden lg:inline">
                Upload your past questions, handouts and lecture notes. Studi answers from them, and only them, and shows
                you exactly where each answer came from.
              </span>
            </p>
          </div>

          <div className="pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:pt-8 lg:pb-0">
            <Suspense fallback={<div className="h-12 w-full rounded-full bg-foreground/10 lg:w-64" />}>
              <SignIn searchParams={props.searchParams} />
            </Suspense>

            <ul className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-muted-foreground lg:mt-6 lg:justify-start">
              <li className="flex items-center gap-1.5">
                <Lock className="size-3.5" /> Only you can see your documents
              </li>
              <li className="hidden items-center gap-1.5 lg:flex">
                <Smartphone className="size-3.5" /> Install it on your phone
              </li>
            </ul>
          </div>
        </section>

        <section className="hidden w-full lg:block lg:pl-6">
          <AnswerPreview />
        </section>
      </main>

      <section aria-labelledby="how" className="mx-auto hidden w-full max-w-6xl px-8 pb-12 lg:block">
        <h2 id="how" className="sr-only">
          How Studi works
        </h2>
        <ol className="grid grid-cols-3 gap-3">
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

      <footer className="mx-auto hidden w-full max-w-6xl px-8 pb-6 text-xs text-muted-foreground lg:block">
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

import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import type { QuizQuestion } from "@/lib/quiz/generate";
import { createClient } from "@/lib/supabase/server";
import { PageTransition, Reveal } from "@/components/motion/page-transition";
import { Skeleton } from "@/components/ui/skeleton";
import { QuizRunner } from "./quiz-runner";

export const metadata: Metadata = { title: "Quiz" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function QuizPage({ params }: PageProps<"/quizzes/[id]">) {
  return (
    <PageTransition>
      <div className="mx-auto max-w-2xl py-2 sm:py-6">
        <Reveal fallback={<QuizSkeleton />}>
          <Quiz params={params} />
        </Reveal>
      </div>
    </PageTransition>
  );
}

async function Quiz({ params }: { params: PageProps<"/quizzes/[id]">["params"] }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub) redirect(`/login?next=/quizzes/${id}`);

  // RLS: found only if it is the user's own quiz.
  const { data: quiz, error } = await supabase.from("quizzes").select("id, title, questions").eq("id", id).maybeSingle();
  if (error) throw new Error("Couldn't load the quiz.");
  if (!quiz) notFound();

  return <QuizRunner id={quiz.id} title={quiz.title} questions={quiz.questions as unknown as QuizQuestion[]} />;
}

function QuizSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-7 w-3/4" />
        <Skeleton className="mt-2 h-1.5 w-full rounded-full" />
      </div>
      <Skeleton className="h-6 w-5/6" />
      <div className="flex flex-col gap-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-14 rounded-xl" />
        ))}
      </div>
    </div>
  );
}

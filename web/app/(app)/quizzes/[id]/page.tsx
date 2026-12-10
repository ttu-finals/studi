import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import type { QuizQuestion } from "@/lib/quiz/generate";
import { createClient } from "@/lib/supabase/server";
import { QuizRunner } from "./quiz-runner";

export const metadata: Metadata = { title: "Quiz" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function QuizPage({ params }: PageProps<"/quizzes/[id]">) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col py-2 sm:py-6">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl border bg-card" aria-busy />}>
        <Quiz params={params} />
      </Suspense>
    </div>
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

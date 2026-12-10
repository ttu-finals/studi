import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { QuizQuestion } from "./generate";
import type { QuizWithAttempts } from "./insights";

/** The user's quizzes with every attempt (RLS: their own), for insights and review quizzes. */
export async function loadQuizHistory(supabase: SupabaseClient<Database>): Promise<QuizWithAttempts[]> {
  const { data, error } = await supabase
    .from("quizzes")
    .select("id, title, kind, document_id, questions, document:documents(title), attempts:quiz_attempts(answers, score, total, created_at)")
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) throw new Error(`Loading quizzes failed: ${error.message}`);
  return data.map((q) => ({
    id: q.id,
    title: q.title,
    kind: q.kind === "review" ? "review" : "document",
    documentId: q.document_id,
    documentTitle: q.document?.title ?? null,
    questions: q.questions as unknown as QuizQuestion[],
    attempts: q.attempts,
  }));
}

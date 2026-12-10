"use server";

import { google } from "@ai-sdk/google";
import { generateText, Output } from "ai";
import { revalidatePath } from "next/cache";
import {
  buildQuizPrompt,
  knownTopics,
  normalizeQuiz,
  pickChunkIndexes,
  rawQuizSchema,
  type QuizQuestion,
} from "@/lib/quiz/generate";
import { dueForReview, questionHistories } from "@/lib/quiz/insights";
import { loadQuizHistory } from "@/lib/quiz/load";
import { buildReviewQuestions, REVIEW_TITLE } from "@/lib/quiz/review";
import { requireUser } from "@/lib/supabase/server";

const QUIZ_MODEL = process.env.GEMINI_CHAT_MODEL ?? "gemini-3.5-flash";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Fewer usable questions than this and the quiz isn't worth saving. */
const MIN_QUESTIONS = 5;

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string; upgrade?: boolean };

/** Writes a 10-question quiz from one of the user's ready documents. Premium only. */
export async function createQuiz(documentId: string): Promise<Result<{ id: string }>> {
  if (typeof documentId !== "string" || !UUID.test(documentId)) return { ok: false, error: "Choose a document." };
  const { supabase } = await requireUser();

  // The database enforces this too (quizzes insert trigger); checking first avoids a wasted model call.
  const { data: plan } = await supabase.rpc("my_plan").single();
  if (plan?.plan !== "premium") {
    return { ok: false, upgrade: true, error: "Revision quizzes are part of Premium." };
  }

  const { data: doc } = await supabase
    .from("documents")
    .select("id, title, status, chunk_count")
    .eq("id", documentId)
    .maybeSingle();
  if (!doc) return { ok: false, error: "Document not found." };
  if (doc.status !== "ready") return { ok: false, error: "That document is still being processed. Try again when it's Ready." };

  const { data: chunks, error: chunksError } = await supabase
    .from("document_chunks")
    .select("chunk_index, content")
    .eq("document_id", doc.id)
    .in("chunk_index", pickChunkIndexes(doc.chunk_count))
    .order("chunk_index");
  if (chunksError || !chunks?.length) {
    if (chunksError) console.error("createQuiz: loading passages failed:", chunksError.message);
    return { ok: false, error: "Couldn't read that document. Please try again." };
  }
  const passages = chunks.map((c) => c.content);

  // Topic names from earlier quizzes on this document, so insights can group across quizzes.
  const { data: earlier } = await supabase
    .from("quizzes")
    .select("questions")
    .eq("document_id", doc.id)
    .eq("kind", "document")
    .order("created_at", { ascending: false })
    .limit(10);
  const topics = knownTopics((earlier ?? []).map((q) => q.questions as unknown as QuizQuestion[]));

  let quiz;
  try {
    const result = await generateText({
      model: google(QUIZ_MODEL),
      prompt: buildQuizPrompt(doc.title, passages, undefined, topics),
      output: Output.object({ schema: rawQuizSchema, name: "quiz" }),
      reasoning: "low",
      maxOutputTokens: 8000,
    });
    quiz = normalizeQuiz(result.output, passages);
  } catch (err) {
    console.error("createQuiz: generation failed:", (err as Error).message);
    return { ok: false, error: "Studi couldn't write a quiz just now. Please try again." };
  }
  if (quiz.questions.length < MIN_QUESTIONS) {
    return { ok: false, error: "There wasn't enough material in that document for a good quiz. Try a longer one." };
  }

  const { data: saved, error } = await supabase
    .from("quizzes")
    .insert({ document_id: doc.id, title: quiz.title || doc.title, questions: quiz.questions })
    .select("id")
    .single();
  if (error?.hint === "plan_quiz_daily_limit") {
    return { ok: false, error: "You've made 20 quizzes today. Retake one of them, or come back tomorrow." };
  }
  if (error?.hint === "plan_quizzes_premium") {
    return { ok: false, upgrade: true, error: "Revision quizzes are part of Premium." };
  }
  if (error || !saved) {
    console.error("createQuiz: saving failed:", error?.message);
    return { ok: false, error: "Couldn't save the quiz. Please try again." };
  }
  revalidatePath("/quizzes");
  return { ok: true, id: saved.id };
}

/**
 * A quiz of the questions the student has missed and not yet got right twice in a row.
 * No AI call: the questions are copies, so it's instant. Premium only.
 */
export async function createReviewQuiz(): Promise<Result<{ id: string }>> {
  const { supabase } = await requireUser();
  const { data: plan } = await supabase.rpc("my_plan").single();
  if (plan?.plan !== "premium") {
    return { ok: false, upgrade: true, error: "Revising your mistakes is part of Premium." };
  }

  let questions;
  try {
    questions = buildReviewQuestions(dueForReview(questionHistories(await loadQuizHistory(supabase)).values()));
  } catch (err) {
    console.error("createReviewQuiz: loading history failed:", (err as Error).message);
    return { ok: false, error: "Couldn't load your results. Please try again." };
  }
  if (questions.length === 0) return { ok: false, error: "Nothing to revise right now. Nice work!" };

  const { data: saved, error } = await supabase
    .from("quizzes")
    .insert({ kind: "review", document_id: null, title: REVIEW_TITLE, questions })
    .select("id")
    .single();
  if (error?.hint === "plan_quiz_daily_limit") {
    return { ok: false, error: "You've done a lot of revision today. Come back tomorrow for more." };
  }
  if (error || !saved) {
    console.error("createReviewQuiz: saving failed:", error?.message);
    return { ok: false, error: "Couldn't start the review. Please try again." };
  }
  revalidatePath("/quizzes");
  return { ok: true, id: saved.id };
}

/** Scores on the server (submit_quiz_attempt) and records the attempt. */
export async function submitAttempt(quizId: string, answers: number[]): Promise<Result<{ score: number; total: number }>> {
  if (!UUID.test(quizId) || !Array.isArray(answers) || !answers.every((a) => Number.isInteger(a) && a >= 0 && a <= 3)) {
    return { ok: false, error: "Invalid answers." };
  }
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("submit_quiz_attempt", { p_quiz_id: quizId, p_answers: answers }).single();
  if (error || !data) {
    console.error("submitAttempt failed:", error?.message);
    return { ok: false, error: "Couldn't save your result. Please try again." };
  }
  // Mastery shows on Home, Documents and Quizzes: refresh them all.
  revalidatePath("/", "layout");
  return { ok: true, score: data.score, total: data.total };
}

export async function deleteQuiz(quizId: string): Promise<Result> {
  if (!UUID.test(quizId)) return { ok: false, error: "Quiz not found." };
  const { supabase } = await requireUser();
  const { error } = await supabase.from("quizzes").delete().eq("id", quizId);
  if (error) {
    console.error("deleteQuiz failed:", error.message);
    return { ok: false, error: "Couldn't delete the quiz. Please try again." };
  }
  revalidatePath("/quizzes");
  return { ok: true };
}

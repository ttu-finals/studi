import { QUIZ_LENGTH, type QuizQuestion } from "./generate";
import type { QuestionHistory } from "./insights";

export const REVIEW_TITLE = "Revise your mistakes";

/**
 * A review quiz from questions due for review (most urgent first). Options are reshuffled so
 * the answer's position isn't what's remembered; each question records where it came from.
 */
export function buildReviewQuestions(due: QuestionHistory[], random: () => number = Math.random): QuizQuestion[] {
  return due.slice(0, QUIZ_LENGTH).map((h) => {
    const { question, options, answer, explanation, excerpt, topic } = h.question;
    const order = options.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    return {
      question,
      options: order.map((i) => options[i]!),
      answer: order.indexOf(answer),
      explanation,
      excerpt,
      ...(topic ? { topic } : {}),
      origin: {
        quizId: h.quizId,
        index: h.index,
        quizTitle: h.quizTitle,
        documentId: h.documentId,
        documentTitle: h.documentTitle,
      },
    };
  });
}

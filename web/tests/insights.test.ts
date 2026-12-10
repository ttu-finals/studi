import { describe, expect, it } from "vitest";
import { computeInsights, masteryLevel, type QuizWithAttempts } from "@/lib/quiz/insights";

const question = (answer: number, text = `Q${answer}`) => ({
  question: text,
  options: ["a", "b", "c", "d"],
  answer,
  explanation: "",
  excerpt: "",
});

/** 4 questions with answers 0,1,2,3. */
const quiz = (id: string, doc: string | null, attempts: QuizWithAttempts["attempts"]): QuizWithAttempts => ({
  id,
  title: `Quiz ${id}`,
  documentId: doc,
  documentTitle: doc ? `Doc ${doc}` : null,
  questions: [question(0, `${id}-1`), question(1, `${id}-2`), question(2, `${id}-3`), question(3, `${id}-4`)],
  attempts,
});

const attempt = (day: string, answers: number[]) => {
  const score = answers.filter((a, i) => a === i).length;
  return { answers, score, total: 4, created_at: `2026-12-${day}T10:00:00Z` };
};

const NOW = new Date("2026-12-10T12:00:00Z");

describe("computeInsights", () => {
  it("is empty without attempts", () => {
    const r = computeInsights([quiz("a", "d1", [])], NOW);
    expect(r).toMatchObject({ attempts: 0, averageScore: null, trend: null, studyDaysThisWeek: 0, timeline: [], documents: [], revise: [] });
  });

  it("summarises attempts, study days and the timeline in date order", () => {
    const r = computeInsights(
      [
        quiz("a", "d1", [attempt("09", [0, 1, 0, 0]), attempt("01", [0, 0, 0, 0])]),
        quiz("b", "d1", [attempt("10", [0, 1, 2, 3])]),
      ],
      NOW,
    );
    expect(r.attempts).toBe(3);
    expect(r.questionsAnswered).toBe(12);
    expect(r.timeline.map((t) => t.percent)).toEqual([25, 50, 100]); // 1st, 9th, 10th
    expect(r.averageScore).toBe(58); // (25 + 50 + 100) / 3
    expect(r.studyDaysThisWeek).toBe(2); // the 9th and 10th; the 1st is too old
  });

  it("rates each document by its quizzes' latest attempts and picks the weakest to practise", () => {
    const r = computeInsights(
      [
        quiz("a", "d1", [attempt("01", [0, 1, 2, 3]), attempt("02", [0, 0, 0, 0])]), // latest 25
        quiz("b", "d1", [attempt("03", [0, 1, 2, 3])]), // latest 100
        quiz("c", "d2", [attempt("04", [0, 1, 2, 3])]), // 100
        quiz("orphan", null, [attempt("05", [0, 1, 0, 0])]), // 50, document deleted
      ],
      NOW,
    );
    expect(r.documents.map((d) => [d.title, d.mastery, d.level, d.practiceQuizId])).toEqual([
      ["Quiz orphan", 50, "getting-there", "orphan"],
      ["Doc d1", 63, "getting-there", "a"],
      ["Doc d2", 100, "strong", "c"],
    ]);
    expect(r.documents[1]!.attempts).toBe(3);
  });

  it("lists questions still wrong last time, most-missed first", () => {
    const r = computeInsights(
      [quiz("a", "d1", [attempt("01", [1, 0, 2, 3]), attempt("02", [1, 1, 0, 3])])],
      NOW,
    );
    // Q1 wrong twice; Q2 fixed on the latest attempt; Q3 wrong once (latest).
    expect(r.revise.map((x) => [x.question, x.missed, x.answer])).toEqual([
      ["a-1", 2, "a"],
      ["a-3", 1, "c"],
    ]);
  });

  it("reports the trend only with 10 attempts", () => {
    const low = Array.from({ length: 5 }, (_, i) => attempt(`0${i + 1}`, [0, 0, 0, 0])); // 25%
    const high = Array.from({ length: 5 }, (_, i) => attempt(`0${i + 5}`.slice(-2), [0, 1, 2, 3])); // 100%
    expect(computeInsights([quiz("a", "d", low)], NOW).trend).toBeNull();
    expect(computeInsights([quiz("a", "d", [...low, ...high])], NOW).trend).toBe(75);
  });

  it("maps scores to mastery levels", () => {
    expect([masteryLevel(80), masteryLevel(79), masteryLevel(50), masteryLevel(49)]).toEqual([
      "strong",
      "getting-there",
      "getting-there",
      "needs-work",
    ]);
  });
});

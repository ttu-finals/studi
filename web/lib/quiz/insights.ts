import type { QuizQuestion } from "./generate";

export type QuizWithAttempts = {
  id: string;
  title: string;
  documentId: string | null;
  documentTitle: string | null;
  questions: QuizQuestion[];
  attempts: { answers: number[]; score: number; total: number; created_at: string }[];
};

export type Mastery = "strong" | "getting-there" | "needs-work";

export type Insights = {
  attempts: number;
  questionsAnswered: number;
  /** Mean of the last 10 attempts, 0–100; null with no attempts. */
  averageScore: number | null;
  /** Change in mean score: last 5 attempts vs the 5 before them; null without 10 attempts. */
  trend: number | null;
  /** Distinct days (UTC, which is Ghana time) with a quiz attempt in the last 7 days. */
  studyDaysThisWeek: number;
  /** Oldest first, at most 20. */
  timeline: { at: string; percent: number; quizTitle: string }[];
  documents: {
    key: string;
    title: string;
    /** Mean of each quiz's latest attempt, 0–100. */
    mastery: number;
    level: Mastery;
    attempts: number;
    /** The quiz with the lowest latest score, to practise next. */
    practiceQuizId: string;
  }[];
  /** Questions answered wrong most often (and wrong last time), most-missed first. */
  revise: { quizId: string; quizTitle: string; question: string; answer: string; missed: number }[];
};

const percent = (score: number, total: number) => Math.round((score / total) * 100);
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

export function masteryLevel(value: number): Mastery {
  return value >= 80 ? "strong" : value >= 50 ? "getting-there" : "needs-work";
}

export const MASTERY_LABEL: Record<Mastery, string> = {
  strong: "Strong",
  "getting-there": "Getting there",
  "needs-work": "Needs work",
};

export function computeInsights(quizzes: QuizWithAttempts[], now = new Date()): Insights {
  const all = quizzes
    .flatMap((q) => q.attempts.map((a) => ({ ...a, quiz: q })))
    .sort((a, b) => a.created_at.localeCompare(b.created_at));

  const scores = all.map((a) => percent(a.score, a.total));
  const last10 = scores.slice(-10);
  const trend =
    scores.length >= 10 ? Math.round(mean(scores.slice(-5)) - mean(scores.slice(-10, -5))) : null;

  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const studyDays = new Set(all.filter((a) => a.created_at >= weekAgo).map((a) => a.created_at.slice(0, 10)));

  // Per document: each quiz counts once, by its latest attempt.
  const byDoc = new Map<string, { title: string; latest: { quizId: string; percent: number }[]; attempts: number }>();
  for (const quiz of quizzes) {
    if (quiz.attempts.length === 0) continue;
    const latest = quiz.attempts.reduce((a, b) => (b.created_at > a.created_at ? b : a));
    const key = quiz.documentId ?? `quiz:${quiz.id}`;
    const entry = byDoc.get(key) ?? { title: quiz.documentTitle ?? quiz.title, latest: [], attempts: 0 };
    entry.latest.push({ quizId: quiz.id, percent: percent(latest.score, latest.total) });
    entry.attempts += quiz.attempts.length;
    byDoc.set(key, entry);
  }
  const documents = [...byDoc.entries()]
    .map(([key, d]) => {
      const mastery = Math.round(mean(d.latest.map((l) => l.percent)));
      const weakest = d.latest.reduce((a, b) => (b.percent < a.percent ? b : a));
      return { key, title: d.title, mastery, level: masteryLevel(mastery), attempts: d.attempts, practiceQuizId: weakest.quizId };
    })
    .sort((a, b) => a.mastery - b.mastery || a.title.localeCompare(b.title));

  // Most-missed questions that were still wrong on the latest attempt.
  const revise: Insights["revise"] = [];
  for (const quiz of quizzes) {
    if (quiz.attempts.length === 0) continue;
    const latest = quiz.attempts.reduce((a, b) => (b.created_at > a.created_at ? b : a));
    quiz.questions.forEach((q, i) => {
      if (latest.answers[i] === q.answer) return;
      const missed = quiz.attempts.filter((a) => a.answers[i] !== q.answer).length;
      revise.push({ quizId: quiz.id, quizTitle: quiz.title, question: q.question, answer: q.options[q.answer] ?? "", missed });
    });
  }
  revise.sort((a, b) => b.missed - a.missed);

  return {
    attempts: all.length,
    questionsAnswered: all.reduce((sum, a) => sum + a.total, 0),
    averageScore: last10.length ? Math.round(mean(last10)) : null,
    trend,
    studyDaysThisWeek: studyDays.size,
    timeline: all.slice(-20).map((a) => ({ at: a.created_at, percent: percent(a.score, a.total), quizTitle: a.quiz.title })),
    documents,
    revise: revise.slice(0, 5),
  };
}

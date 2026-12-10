import type { QuizQuestion } from "./generate";

export type QuizWithAttempts = {
  id: string;
  title: string;
  /** "review": built from missed questions; each question's origin says where it came from. */
  kind?: "document" | "review";
  documentId: string | null;
  documentTitle: string | null;
  questions: QuizQuestion[];
  attempts: { answers: number[]; score: number; total: number; created_at: string }[];
};

export type Mastery = "strong" | "getting-there" | "needs-work";

/** A question leaves the revise list once it's answered right this many times in a row. */
export const MASTERED_STREAK = 2;

export type TopicMastery = { topic: string; mastery: number; level: Mastery; answered: number };

export type DocumentMastery = {
  key: string;
  documentId: string | null;
  title: string;
  /** Share of this document's questions answered right on their latest try, 0–100. */
  mastery: number;
  level: Mastery;
  /** Quiz attempts on this document's own quizzes. */
  attempts: number;
  /** The document quiz with the lowest latest score, to practise next; null if all were deleted. */
  practiceQuizId: string | null;
  /** Weakest first. Only questions from quizzes made since topics were added have one. */
  topics: TopicMastery[];
};

export type ReviseItem = {
  key: string;
  /** Where the question was first asked: the quiz to retake. */
  quizId: string;
  quizTitle: string;
  question: string;
  answer: string;
  missed: number;
};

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
  /** Weakest first. */
  documents: DocumentMastery[];
  /** Questions to revise, most urgent first (at most 5; see dueCount for the total). */
  revise: ReviseItem[];
  /** How many questions are due for review in all. */
  dueCount: number;
};

/** One question's record across every quiz it appeared in (its own quiz and review quizzes). */
export type QuestionHistory = {
  key: string;
  quizId: string;
  index: number;
  quizTitle: string;
  documentId: string | null;
  documentTitle: string | null;
  question: QuizQuestion;
  /** Oldest first. */
  results: { correct: boolean; at: string }[];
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

/** Every question's answers over time, keyed by where it was first asked. */
export function questionHistories(quizzes: QuizWithAttempts[]): Map<string, QuestionHistory> {
  const histories = new Map<string, QuestionHistory>();
  const entry = (q: QuizWithAttempts, question: QuizQuestion, index: number): QuestionHistory => {
    const o = question.origin;
    const key = o ? `${o.quizId}:${o.index}` : `${q.id}:${index}`;
    let h = histories.get(key);
    if (!h) {
      const plain = { ...question };
      delete plain.origin;
      h = o
        ? { key, quizId: o.quizId, index: o.index, quizTitle: o.quizTitle, documentId: o.documentId, documentTitle: o.documentTitle, question: plain, results: [] }
        : { key, quizId: q.id, index, quizTitle: q.title, documentId: q.documentId, documentTitle: q.documentTitle, question: plain, results: [] };
      histories.set(key, h);
    } else if (!o) {
      // The original quiz is the authority on wording and document (a review copy may be older).
      Object.assign(h, { quizTitle: q.title, documentId: q.documentId, documentTitle: q.documentTitle });
    }
    return h;
  };

  // Originals first, so their details win; review copies only fill in for deleted quizzes.
  const ordered = [...quizzes].sort((a, b) => Number(a.kind === "review") - Number(b.kind === "review"));
  for (const quiz of ordered) {
    const entries = quiz.questions.map((q, i) => entry(quiz, q, i));
    for (const a of quiz.attempts) {
      entries.forEach((h, i) => h.results.push({ correct: a.answers[i] === quiz.questions[i]!.answer, at: a.created_at }));
    }
  }
  for (const h of histories.values()) h.results.sort((a, b) => a.at.localeCompare(b.at));
  return histories;
}

/** Right answers in a row at the end of the record. */
const streak = (h: QuestionHistory) => {
  let n = 0;
  for (let i = h.results.length - 1; i >= 0 && h.results[i]!.correct; i--) n++;
  return n;
};

/**
 * Questions to revise: missed at least once and not yet right MASTERED_STREAK times in a row.
 * Still-wrong questions first, then the most missed, then the most recently missed.
 */
export function dueForReview(histories: Iterable<QuestionHistory>): QuestionHistory[] {
  const lastMiss = (h: QuestionHistory) => h.results.findLast((r) => !r.correct)?.at ?? "";
  const misses = (h: QuestionHistory) => h.results.filter((r) => !r.correct).length;
  return [...histories]
    .filter((h) => misses(h) > 0 && streak(h) < MASTERED_STREAK)
    .sort(
      (a, b) =>
        streak(a) - streak(b) || misses(b) - misses(a) || lastMiss(b).localeCompare(lastMiss(a)) || a.key.localeCompare(b.key),
    );
}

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

  const histories = [...questionHistories(quizzes).values()].filter((h) => h.results.length > 0);

  // Per document: each question counts once, by its latest answer.
  const byDoc = new Map<string, { documentId: string | null; title: string; questions: QuestionHistory[] }>();
  for (const h of histories) {
    const key = h.documentId ?? `quiz:${h.quizId}`;
    const d = byDoc.get(key) ?? { documentId: h.documentId, title: h.documentTitle ?? h.quizTitle, questions: [] };
    d.questions.push(h);
    byDoc.set(key, d);
  }
  const ownQuizzes = quizzes.filter((q) => q.kind !== "review" && q.attempts.length > 0);
  const documents: DocumentMastery[] = [...byDoc.entries()]
    .map(([key, d]) => {
      const mastery = share(d.questions);
      const quizzesHere = ownQuizzes.filter((q) => (q.documentId ?? `quiz:${q.id}`) === key);
      const latest = quizzesHere.map((q) => {
        const a = q.attempts.reduce((x, y) => (y.created_at > x.created_at ? y : x));
        return { quizId: q.id, percent: percent(a.score, a.total) };
      });
      const weakest = latest.length ? latest.reduce((a, b) => (b.percent < a.percent ? b : a)) : null;
      return {
        key,
        documentId: d.documentId,
        title: d.title,
        mastery,
        level: masteryLevel(mastery),
        attempts: quizzesHere.reduce((n, q) => n + q.attempts.length, 0),
        practiceQuizId: weakest?.quizId ?? null,
        topics: topicsOf(d.questions),
      };
    })
    .sort((a, b) => a.mastery - b.mastery || a.title.localeCompare(b.title));

  const due = dueForReview(histories);

  return {
    attempts: all.length,
    questionsAnswered: all.reduce((sum, a) => sum + a.total, 0),
    averageScore: last10.length ? Math.round(mean(last10)) : null,
    trend,
    studyDaysThisWeek: studyDays.size,
    timeline: all.slice(-20).map((a) => ({ at: a.created_at, percent: percent(a.score, a.total), quizTitle: a.quiz.title })),
    documents,
    revise: due.slice(0, 5).map((h) => ({
      key: h.key,
      quizId: h.quizId,
      quizTitle: h.quizTitle,
      question: h.question.question,
      answer: h.question.options[h.question.answer] ?? "",
      missed: h.results.filter((r) => !r.correct).length,
    })),
    dueCount: due.length,
  };
}

/** Share of questions whose latest answer was right, 0–100. */
function share(questions: QuestionHistory[]) {
  const right = questions.filter((h) => h.results.at(-1)?.correct).length;
  return Math.round((right / questions.length) * 100);
}

function topicsOf(questions: QuestionHistory[]): TopicMastery[] {
  const groups = new Map<string, { topic: string; questions: QuestionHistory[] }>();
  for (const h of questions) {
    const topic = h.question.topic?.trim();
    if (!topic) continue;
    const key = topic.toLowerCase();
    const g = groups.get(key) ?? { topic, questions: [] };
    g.questions.push(h);
    groups.set(key, g);
  }
  return [...groups.values()]
    .map((g) => {
      const mastery = share(g.questions);
      return { topic: g.topic, mastery, level: masteryLevel(mastery), answered: g.questions.length };
    })
    .sort((a, b) => a.mastery - b.mastery || a.topic.localeCompare(b.topic));
}

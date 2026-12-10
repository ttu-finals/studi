import { jsonSchema } from "ai";

export const QUIZ_LENGTH = 10;
/** Passages sampled from the document for one quiz. */
export const QUIZ_PASSAGES = 24;
const MAX_PASSAGE_CHARS = 1800;

export type QuizQuestion = {
  question: string;
  options: string[];
  /** Index into options. */
  answer: number;
  explanation: string;
  /** The passage the question came from, shown after answering. */
  excerpt: string;
  /** Short topic or chapter name, for insights within a document. Quizzes made before topics have none. */
  topic?: string;
  /** In a review quiz: where this question was first asked, so results count toward it. */
  origin?: QuestionOrigin;
};

export type QuestionOrigin = {
  quizId: string;
  index: number;
  quizTitle: string;
  documentId: string | null;
  documentTitle: string | null;
};

/** What the model returns, before checking. */
type RawQuiz = {
  title: string;
  questions: { question: string; options: string[]; answer: number; explanation: string; passage: number; topic?: string }[];
};

export const rawQuizSchema = jsonSchema<RawQuiz>({
  type: "object",
  properties: {
    title: { type: "string", description: "Short quiz title naming the topic, under 60 characters." },
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          question: { type: "string" },
          options: { type: "array", items: { type: "string" }, description: "Exactly 4 options." },
          answer: { type: "integer", description: "Index (0-3) of the one correct option." },
          explanation: { type: "string", description: "One or two sentences on why the answer is right." },
          passage: { type: "integer", description: "Number of the passage the question is based on." },
          topic: {
            type: "string",
            description: "The topic or chapter this question tests, 1-5 words, e.g. 'Fundamental human rights'.",
          },
        },
        required: ["question", "options", "answer", "explanation", "passage", "topic"],
      },
    },
  },
  required: ["title", "questions"],
});

/** Evenly spaced chunk indexes across the whole document, so a quiz covers all of it. */
export function pickChunkIndexes(chunkCount: number, wanted = QUIZ_PASSAGES): number[] {
  if (chunkCount <= 0) return [];
  if (chunkCount <= wanted) return Array.from({ length: chunkCount }, (_, i) => i);
  const step = chunkCount / wanted;
  return Array.from({ length: wanted }, (_, i) => Math.floor(i * step + step / 2));
}

export function buildQuizPrompt(documentTitle: string, passages: string[], count = QUIZ_LENGTH, knownTopics: string[] = []) {
  const numbered = passages.map((p, i) => `[${i + 1}] ${p.slice(0, MAX_PASSAGE_CHARS)}`).join("\n\n");
  return `You write revision quizzes for university students in Ghana, from their own course material.

Write ${count} multiple-choice questions on "${documentTitle}" using ONLY the passages below.
- Test understanding of the subject: concepts, definitions, processes, causes and effects, applications. Mix easy and harder questions.
- Never ask about the document itself (page numbers, authors, course codes, exam instructions, mark allocations).
- Each question has exactly 4 options and exactly one correct answer. Wrong options must be plausible, similar in length, and clearly wrong according to the passages.
- Don't use "All of the above" or "None of the above".
- Spread questions across different passages; don't repeat a fact.
- Write formulas in plain text, never LaTeX.
- "topic" names what the question tests in 1-5 words: a chapter, section or concept from the material (e.g. "Fundamental human rights", "Karnaugh maps"), not a question type. Use the same name for questions on the same topic.${
    knownTopics.length
      ? `\n- Earlier quizzes on this document used these topics. Reuse a name exactly when it fits: ${knownTopics.map((t) => `"${t}"`).join(", ")}.`
      : ""
  }
- "passage" is the number of the passage the question is based on. Never mention passage numbers in the question or explanation; students don't see them. Explain using the subject itself (e.g. "The Constitution makes the Supreme Court...").

Passages:
${numbered}`;
}

const clean = (s: unknown, max: number) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "");

/**
 * Keeps only well-formed questions, drops duplicates, and shuffles each question's options
 * (models put the right answer first far too often). `random` is injectable for tests.
 */
export function normalizeQuiz(
  raw: RawQuiz | undefined,
  passages: string[],
  random: () => number = Math.random,
): { title: string; questions: QuizQuestion[] } {
  const seen = new Set<string>();
  const questions: QuizQuestion[] = [];
  for (const q of raw?.questions ?? []) {
    const question = clean(q?.question, 400);
    const options = Array.isArray(q?.options) ? q.options.map((o) => clean(o, 200)) : [];
    const key = question.toLowerCase();
    if (
      !question ||
      seen.has(key) ||
      options.length !== 4 ||
      options.some((o) => !o) ||
      new Set(options.map((o) => o.toLowerCase())).size !== 4 ||
      !Number.isInteger(q.answer) ||
      q.answer < 0 ||
      q.answer > 3
    ) {
      continue;
    }
    seen.add(key);

    const order = [0, 1, 2, 3];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    const passage = passages[(Number.isInteger(q.passage) ? q.passage : 0) - 1] ?? "";
    questions.push({
      question,
      options: order.map((i) => options[i]!),
      answer: order.indexOf(q.answer),
      explanation: clean(q.explanation, 600),
      excerpt: clean(passage, 280),
      ...(clean(q.topic, 60) ? { topic: clean(q.topic, 60) } : {}),
    });
    if (questions.length === QUIZ_LENGTH) break;
  }
  return { title: clean(raw?.title, 120), questions };
}

/** Distinct topic names already used on a document's quizzes (case-insensitive), most used first. */
export function knownTopics(questionSets: QuizQuestion[][], max = 15): string[] {
  const counts = new Map<string, { name: string; n: number }>();
  for (const q of questionSets.flat()) {
    if (!q.topic) continue;
    const key = q.topic.toLowerCase();
    const entry = counts.get(key) ?? { name: q.topic, n: 0 };
    entry.n += 1;
    counts.set(key, entry);
  }
  return [...counts.values()].sort((a, b) => b.n - a.n).slice(0, max).map((t) => t.name);
}

import { describe, expect, it } from "vitest";
import { buildQuizPrompt, knownTopics, normalizeQuiz, pickChunkIndexes } from "@/lib/quiz/generate";

const q = (over: Partial<{ question: string; options: string[]; answer: number; explanation: string; passage: number }> = {}) => ({
  question: "What does the kidney filter?",
  options: ["Blood", "Air", "Bile", "Lymph"],
  answer: 0,
  explanation: "The kidneys filter blood.",
  passage: 1,
  ...over,
});

describe("pickChunkIndexes", () => {
  it("uses every chunk of a short document", () => {
    expect(pickChunkIndexes(5, 24)).toEqual([0, 1, 2, 3, 4]);
  });

  it("spreads samples across a long document", () => {
    const picked = pickChunkIndexes(240, 24);
    expect(picked).toHaveLength(24);
    expect(new Set(picked).size).toBe(24);
    expect(picked[0]).toBeLessThan(10);
    expect(picked.at(-1)).toBeGreaterThan(230);
    expect(picked.every((i) => i >= 0 && i < 240)).toBe(true);
  });

  it("handles an empty document", () => {
    expect(pickChunkIndexes(0)).toEqual([]);
  });
});

describe("normalizeQuiz", () => {
  it("keeps the correct answer attached to the right option after shuffling", () => {
    let seed = 0.9;
    const random = () => (seed = (seed * 7.3) % 1);
    const { questions } = normalizeQuiz({ title: "Kidneys", questions: [q()] }, ["Kidneys filter blood."], random);
    expect(questions).toHaveLength(1);
    expect(questions[0]!.options[questions[0]!.answer]).toBe("Blood");
    expect(questions[0]!.excerpt).toBe("Kidneys filter blood.");
  });

  it("drops malformed and duplicate questions", () => {
    const { questions } = normalizeQuiz(
      {
        title: "T",
        questions: [
          q(),
          q(), // duplicate
          q({ question: "Three options?", options: ["a", "b", "c"] }),
          q({ question: "Bad answer index?", answer: 4 }),
          q({ question: "Repeated options?", options: ["a", "a", "b", "c"] }),
          q({ question: "Empty option?", options: ["a", " ", "b", "c"] }),
          q({ question: "Second good one?", passage: 99 }),
        ],
      },
      [],
    );
    expect(questions.map((x) => x.question)).toEqual(["What does the kidney filter?", "Second good one?"]);
    expect(questions[1]!.excerpt).toBe(""); // passage number out of range
  });

  it("caps the quiz at 10 questions and survives missing output", () => {
    const many = Array.from({ length: 14 }, (_, i) => q({ question: `Question ${i}?` }));
    expect(normalizeQuiz({ title: "T", questions: many }, []).questions).toHaveLength(10);
    expect(normalizeQuiz(undefined, [])).toEqual({ title: "", questions: [] });
  });
});

describe("topics", () => {
  const base = { question: "What filters blood?", options: ["Kidney", "Lung", "Heart", "Liver"], answer: 0, explanation: "", passage: 1 };

  it("keeps a cleaned topic and omits a blank one", () => {
    const { questions } = normalizeQuiz(
      { title: "T", questions: [{ ...base, topic: "  Renal   system " }, { ...base, question: "Second?", topic: " " }] },
      ["p"],
    );
    expect(questions[0]!.topic).toBe("Renal system");
    expect(questions[1]).not.toHaveProperty("topic");
  });

  it("lists a document's earlier topics, most used first, once each", () => {
    const q = (topic?: string) => ({ question: "q", options: [], answer: 0, explanation: "", excerpt: "", ...(topic ? { topic } : {}) });
    expect(knownTopics([[q("Courts"), q("Rights"), q()], [q("rights"), q("Rights")]])).toEqual(["Rights", "Courts"]);
  });

  it("asks the model to reuse earlier topic names", () => {
    expect(buildQuizPrompt("Doc", ["p"], 10, ["Courts"])).toContain('Reuse a name exactly when it fits: "Courts"');
    expect(buildQuizPrompt("Doc", ["p"])).not.toContain("Reuse a name");
  });
});

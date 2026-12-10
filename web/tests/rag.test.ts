import { describe, expect, it } from "vitest";
import { RateLimitError } from "@/lib/ingest/embed";
import { classifyChatError } from "@/lib/rag/errors";
import {
  buildInstructions,
  historyForModel,
  searchQueries,
  stripCitations,
  titleFromQuestion,
  toSources,
} from "@/lib/rag/prompt";
import type { Passage } from "@/lib/rag/types";

const passage = (n: number, content = `Content ${n}`): Passage => ({
  id: n,
  documentId: `doc-${n}`,
  title: `Doc ${n}`,
  chunkIndex: n * 10,
  content,
  similarity: 1 - n / 10,
});

describe("buildInstructions", () => {
  it("numbers passages with their document titles", () => {
    const text = buildInstructions([passage(1), passage(2)]);
    expect(text).toContain('[1] From "Doc 1":\nContent 1');
    expect(text).toContain('[2] From "Doc 2":\nContent 2');
    expect(text).toMatch(/Answer only from the numbered passages/);
    expect(text).toMatch(/couldn't find it in their documents/);
  });

  it("says when nothing matched", () => {
    expect(buildInstructions([])).toContain("No passages from the student's documents matched");
  });
});

describe("toSources", () => {
  it("numbers sources like the passages and shortens excerpts", () => {
    const [s1, s2] = toSources([passage(1, "short"), passage(2, "word ".repeat(200))]);
    expect(s1).toEqual({ n: 1, documentId: "doc-1", title: "Doc 1", chunkIndex: 10, excerpt: "short" });
    expect(s2.n).toBe(2);
    expect(s2.excerpt.length).toBeLessThanOrEqual(280);
    expect(s2.excerpt.endsWith("…")).toBe(true);
  });
});

describe("history and follow-ups", () => {
  const history = [
    { role: "user" as const, content: "What is mutation testing?" },
    { role: "assistant" as const, content: "It seeds faults [1] to test the suite [2][3]." },
  ];

  it("removes old citation markers from earlier answers", () => {
    expect(historyForModel(history)[1].content).toBe("It seeds faults to test the suite.");
    expect(stripCitations("A [12] and [3][4].")).toBe("A and.");
  });

  it("keeps only the last few messages", () => {
    const long = Array.from({ length: 10 }, (_, i) => ({ role: "user" as const, content: `q${i}` }));
    expect(historyForModel(long).map((m) => m.content)).toEqual(["q4", "q5", "q6", "q7", "q8", "q9"]);
  });

  it("adds the previous question as a second search query", () => {
    expect(searchQueries("What is the formula?", [])).toEqual(["What is the formula?"]);
    expect(searchQueries("And its formula?", history)).toEqual([
      "And its formula?",
      "What is mutation testing?\nAnd its formula?",
    ]);
  });
});

describe("titleFromQuestion", () => {
  it("uses short questions as they are and cuts long ones at a word", () => {
    expect(titleFromQuestion("  What is   ATP?\n")).toBe("What is ATP?");
    const title = titleFromQuestion("Explain the difference between mitosis and meiosis in eukaryotic cells please");
    expect(title.length).toBeLessThanOrEqual(60);
    expect(title).toBe("Explain the difference between mitosis and meiosis in…");
  });
});

describe("classifyChatError", () => {
  it("maps rate limits to 503 with Retry-After", () => {
    expect(classifyChatError(new RateLimitError(42))).toMatchObject({ status: 503, retryAfter: 42 });
    const apiError = Object.assign(new Error("quota"), { statusCode: 429, responseHeaders: { "retry-after": "17" } });
    expect(classifyChatError(apiError)).toMatchObject({ status: 503, retryAfter: 17 });
    // AI SDK RetryError wraps the last APICallError
    expect(classifyChatError({ lastError: { statusCode: 429 } })).toMatchObject({ status: 503, retryAfter: 30 });
  });

  it("maps everything else to 502 without provider details", () => {
    const failure = classifyChatError(Object.assign(new Error("API key invalid: AIza..."), { statusCode: 400 }));
    expect(failure.status).toBe(502);
    expect(failure.message).not.toContain("AIza");
    expect(classifyChatError(new Error("socket hang up")).status).toBe(502);
  });
});

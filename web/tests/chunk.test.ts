import { describe, expect, it } from "vitest";
import { chunkText } from "@/lib/ingest/chunk";
import { chunkPasco } from "@/lib/ingest/chunk/pasco";
import { MAX_CHUNK_CHARS, splitLong } from "@/lib/ingest/chunk/split-long";

describe("pasco fixes (deviations from .NET)", () => {
  it("keeps a leading Q that is part of a word", () => {
    expect(chunkPasco("Quantum dots emit light.\nA. True\nB. False\nAnswer: A")[0]).toContain(
      "Quantum dots emit light.",
    );
    expect(chunkPasco("Questionnaires collect data.\nAnswer: B")[0]).toContain("Questionnaires collect data.");
  });

  it("still strips question markers", () => {
    for (const stem of ["Q1) Define work", "Q. Define work", "q 2: Define work", "Question 3: Define work", "12. Define work"]) {
      expect(chunkPasco(`${stem}\nAnswer: Force x distance`)[0]).toBe(
        "Question:\nDefine work\n\nAnswer:\nForce x distance",
      );
    }
  });

  it("does not treat words starting with 'ans' as answer lines", () => {
    const chunks = chunkPasco(
      "Who designed the Ansah Block?\nAnswer the following in full.\nAnswering machines record calls.\nA. Ansah\nB. Mensah\nAns: A",
    );
    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toBe(
      "Question:\nWho designed the Ansah Block? Answer the following in full. Answering machines record calls.\n\nOptions:\nA. Ansah\nB. Mensah\n\nAnswer:\nA",
    );
  });

  it("accepts answer lines with a separator or a lone option letter", () => {
    for (const line of ["Answer: C", "Ans - C", "ANS. C", "Correct Answer: C", "Answer C", "ans c)"]) {
      expect(chunkPasco(`Pick one\nA. x\nC. y\n${line}`)[0].endsWith("Answer:\nC")).toBe(true);
    }
  });
});

describe("splitLong", () => {
  it("leaves short chunks alone", () => {
    expect(splitLong("short text")).toEqual(["short text"]);
  });

  it("splits at sentence boundaries when possible", () => {
    const sentence = "This sentence is exactly fifty characters long ok. ";
    const text = sentence.repeat(300).trim();
    const pieces = splitLong(text);
    expect(pieces.length).toBeGreaterThan(1);
    for (const p of pieces) {
      expect(p.length).toBeLessThanOrEqual(MAX_CHUNK_CHARS);
      expect(p.endsWith(".")).toBe(true);
    }
    expect(pieces.join(" ")).toBe(text);
  });

  it("falls back to word boundaries, then hard cuts", () => {
    const words = Array.from({ length: 2000 }, (_, i) => `word${i}`).join(" ");
    const byWord = splitLong(words, 1000);
    expect(byWord.every((p) => p.length <= 1000)).toBe(true);
    expect(byWord.join(" ")).toBe(words);

    const blob = "x".repeat(2500);
    expect(splitLong(blob, 1000)).toEqual(["x".repeat(1000), "x".repeat(1000), "x".repeat(500)]);
  });

  it("is applied by chunkText", () => {
    const longParagraph = "A fact about cells. ".repeat(600).trim();
    const chunks = chunkText("handout", `Intro\n\n${longParagraph}`);
    expect(chunks[0]).toBe("Intro");
    expect(chunks.length).toBeGreaterThan(2);
    expect(chunks.every((c) => c.length <= MAX_CHUNK_CHARS)).toBe(true);
  });
});

describe("packParagraphs", () => {
  it("groups paragraphs up to the target without splitting them", async () => {
    const { packParagraphs } = await import("@/lib/ingest/chunk/pack");
    expect(packParagraphs(["Heading", "Body one.", "x".repeat(20), "Tail"], 30)).toEqual([
      "Heading\n\nBody one.",
      "x".repeat(20) + "\n\nTail",
    ]);
    expect(packParagraphs(["y".repeat(50), "z"], 30)).toEqual(["y".repeat(50), "z"]);
    expect(packParagraphs([])).toEqual([]);
  });

  it("is applied to handouts and manuals only", () => {
    const text = "Heading\n\nFirst paragraph.\n\nSecond paragraph.";
    expect(chunkText("handout", text)).toEqual(["Heading\n\nFirst paragraph.\n\nSecond paragraph."]);
    expect(chunkText("manual", text)).toHaveLength(1);
    expect(chunkText("onepager", text)).toEqual(["Heading  First paragraph.", "Second paragraph."]);
  });
});

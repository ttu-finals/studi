import { describe, expect, it } from "vitest";
import { recoveredAnswer, toUIMessages } from "@/lib/rag/messages";

const rows = (...pairs: [string, string][]) =>
  toUIMessages(pairs.map(([role, content], i) => ({ id: i + 1, role: role as "user" | "assistant", content, sources: [] })));

describe("recoveredAnswer", () => {
  it("finds an answer saved after the dropped question", () => {
    const saved = rows(["user", "What is CHRAJ?"], ["assistant", "A commission [1]."]);
    expect(recoveredAnswer(saved, "What is CHRAJ?", 1)).toEqual({ asked: true, answered: true });
  });

  it("knows the question arrived but the answer isn't saved yet", () => {
    const saved = rows(["user", "Q1"], ["assistant", "A1"], ["user", "Q2"]);
    expect(recoveredAnswer(saved, "Q2", 2)).toEqual({ asked: true, answered: false });
  });

  it("knows the question never arrived", () => {
    const saved = rows(["user", "Q1"], ["assistant", "A1"]);
    expect(recoveredAnswer(saved, "Q2", 2)).toEqual({ asked: false, answered: false });
  });

  it("doesn't mistake an identical earlier question for the dropped one", () => {
    const saved = rows(["user", "Explain it again"], ["assistant", "Sure."]);
    expect(recoveredAnswer(saved, "Explain it again", 2)).toEqual({ asked: false, answered: false });
  });

  it("ignores an empty saved answer", () => {
    const saved = rows(["user", "Q"], ["assistant", "  "]);
    expect(recoveredAnswer(saved, "Q", 1).answered).toBe(false);
  });
});

import type { Source, StudiUIMessage } from "./types";

export type MessageRow = { id: number | string; role: "user" | "assistant"; content: string; sources: unknown };

/** Saved messages → the shape useChat renders (sources first, then the text). */
export function toUIMessages(rows: MessageRow[]): StudiUIMessage[] {
  return rows.map((m) => ({
    id: String(m.id),
    role: m.role,
    parts: [
      ...(m.role === "assistant" && Array.isArray(m.sources) && m.sources.length
        ? [{ type: "data-sources" as const, data: { sources: m.sources as Source[] } }]
        : []),
      { type: "text" as const, text: m.content },
    ],
  }));
}

/**
 * After a dropped connection: did the server save an answer to `question`?
 * Looks for the question as the last user message (and the `questionsAsked`-th one, so an
 * identical earlier question doesn't count) with an answer after it.
 */
export function recoveredAnswer(saved: StudiUIMessage[], question: string, questionsAsked: number) {
  const text = (m: StudiUIMessage) =>
    m.parts
      .filter((p) => p.type === "text")
      .map((p) => p.text)
      .join("")
      .trim();
  let lastUser = -1;
  for (let i = saved.length - 1; i >= 0; i--) {
    if (saved[i]!.role === "user") {
      lastUser = i;
      break;
    }
  }
  const userCount = saved.filter((m) => m.role === "user").length;
  const asked = lastUser >= 0 && userCount >= questionsAsked && text(saved[lastUser]!) === question.trim();
  const answered = asked && saved.slice(lastUser + 1).some((m) => m.role === "assistant" && text(m).length > 0);
  return { asked, answered };
}

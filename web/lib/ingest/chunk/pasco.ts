import { NET_WS, isBlank, netTrim, netTrimEnd, normalizeNewlines } from "../dotnet-text";

/**
 * Port of PascoChunkingStrategy. Past-question blocks look like:
 *   Question stem…
 *   A. option … D. option
 *   Answer: …
 * Each question + answer becomes one chunk in a stable "Question / Options / Answer" layout.
 */

const S = `[${NET_WS}]`;
// "A. text", "A) text", "(A) text" — letters A–H. ([^\n] mirrors .NET "." which only excludes \n.)
const OPTION_LINE = new RegExp(`^${S}*\\(?(?<letter>[A-Ha-h])[.)]${S}*(?<text>[^\\n]*)$`, "u");
// "Answer: V = IR", "Ans - B", "Correct Answer: C", "Answer B".
// Deviation from .NET: a separator (or a lone option letter) is required, so lines such as
// "Answering machines…" or "Answer the following questions" no longer end a question block.
const ANSWER_LINE = new RegExp(
  `^${S}*(correct${S}+)?ans(wer)?(?:${S}*[:.\\-]${S}*(?<value>[^\\n]*)|${S}+(?<letter>[A-Ha-h])[.)]?${S}*)$`,
  "iu",
);
// Leading "Question:", "Q.", "Q1)", "12." markers on a stem line.
// Deviation from .NET: "q"/"question" must be a whole marker, so "Quantum…" keeps its "Q"
// and "Questionnaires…" is left intact.
const QUESTION_PREFIX = new RegExp(
  `^${S}*(?:question(?!\\p{L})|q(?=${S}*[\\p{Nd}:.)]))${S}*\\p{Nd}*${S}*[:.)]?${S}*|^${S}*\\p{Nd}+${S}*[:.)]${S}*`,
  "iu",
);

export function chunkPasco(content: string): string[] {
  if (isBlank(content)) return [];

  const chunks: string[] = [];
  let buffer: string[] = [];

  for (const raw of normalizeNewlines(content).split("\n")) {
    const line = netTrim(raw);
    if (line.length === 0) continue;

    buffer.push(line);
    if (ANSWER_LINE.test(line)) {
      const chunk = buildChunk(buffer);
      if (chunk !== null) chunks.push(chunk);
      buffer = [];
    }
  }

  if (buffer.length > 0) {
    const chunk = buildChunk(buffer);
    if (chunk !== null) chunks.push(chunk);
  }
  return chunks;
}

function buildChunk(block: string[]): string | null {
  const stem: string[] = [];
  const options: string[] = [];
  let answer: string | null = null;

  for (const line of block) {
    const answerMatch = ANSWER_LINE.exec(line);
    if (answerMatch) {
      const { value, letter } = answerMatch.groups!;
      answer = letter ? letter.toUpperCase() : netTrim(value ?? "");
      continue;
    }

    const optionMatch = OPTION_LINE.exec(line);
    if (optionMatch) {
      options.push(`${optionMatch.groups!.letter.toUpperCase()}. ${netTrim(optionMatch.groups!.text)}`);
      continue;
    }

    stem.push(netTrim(line.replace(QUESTION_PREFIX, "")));
  }

  const stemText = netTrim(stem.filter((s) => s.length > 0).join(" "));
  if (stemText.length === 0 && options.length === 0 && !answer) return null;

  const lines = ["Question:", stemText.length > 0 ? stemText : "(see options)"];
  if (options.length > 0) lines.push("", "Options:", ...options);
  if (answer) lines.push("", "Answer:", answer);
  return netTrimEnd(lines.join("\n"));
}

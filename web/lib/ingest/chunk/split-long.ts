import { NET_WS, netTrim } from "../dotnet-text";

/**
 * gemini-embedding-001 accepts up to 2,048 tokens per input. 6,000 characters stays well under
 * that for English text (~4 chars/token). Not in the .NET code: there, an oversized chunk was
 * silently truncated by the API, so the end of long paragraphs was never searchable.
 */
export const MAX_CHUNK_CHARS = 6000;

const SENTENCE_END = new RegExp(`(?<=[.!?])[${NET_WS}]+`, "gu");
const WHITESPACE = new RegExp(`[${NET_WS}]`, "u");

/** Splits text longer than `max` into pieces ≤ max, preferring sentence, then word, boundaries. */
export function splitLong(text: string, max = MAX_CHUNK_CHARS): string[] {
  if (text.length <= max) return [text];

  const pieces: string[] = [];
  let rest = text;
  while (rest.length > max) {
    const window = rest.slice(0, max + 1);
    let cut = lastMatchEnd(window, SENTENCE_END, max);
    if (cut < max / 2) cut = lastWhitespace(window, max);
    if (cut < max / 2) cut = max; // no usable boundary: hard cut
    pieces.push(netTrim(rest.slice(0, cut)));
    rest = netTrim(rest.slice(cut));
  }
  if (rest.length > 0) pieces.push(rest);
  return pieces.filter((p) => p.length > 0);
}

function lastMatchEnd(s: string, re: RegExp, limit: number) {
  let best = -1;
  for (const m of s.matchAll(re)) {
    if (m.index <= limit) best = m.index;
  }
  return best;
}

function lastWhitespace(s: string, limit: number) {
  for (let i = Math.min(limit, s.length - 1); i > 0; i--) {
    if (WHITESPACE.test(s[i])) return i;
  }
  return -1;
}

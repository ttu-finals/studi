import { NET_WS, isBlank, netTrim, normalizeNewlines } from "../dotnet-text";

const MIN_SENTENCE_LENGTH = 3;
const SENTENCE_BOUNDARY = new RegExp(`(?<=[.!?])[${NET_WS}]+`, "u");

/** Port of OnePagerChunkingStrategy: one chunk per sentence. */
export function chunkSentences(content: string): string[] {
  if (isBlank(content)) return [];

  const flattened = normalizeNewlines(content).replaceAll("\n", " ");
  return flattened
    .split(SENTENCE_BOUNDARY)
    .map(netTrim)
    .filter((s) => s.length >= MIN_SENTENCE_LENGTH);
}

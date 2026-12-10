import { isBlank, netTrim, normalizeNewlines } from "../dotnet-text";

/** Port of ParagraphChunkingStrategy (Handout, Manual): one chunk per blank-line-separated paragraph. */
export function chunkParagraphs(content: string): string[] {
  if (isBlank(content)) return [];

  const chunks: string[] = [];
  for (const paragraph of normalizeNewlines(content).split("\n\n")) {
    const collapsed = paragraph
      .split("\n")
      .map(netTrim)
      .filter((l) => l.length > 0)
      .join(" ");
    const trimmed = netTrim(collapsed);
    if (!isBlank(trimmed)) chunks.push(trimmed);
  }
  return chunks;
}

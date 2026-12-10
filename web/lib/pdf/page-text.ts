/**
 * Turns pdf.js text items into plain text with paragraph breaks, and formats pages the way the
 * old PdfPig extractor did ("----- PAGE n -----" markers) so lib/ingest/clean.ts can find
 * page boundaries and repeated headers/footers.
 */

export type PdfTextItem = {
  str: string;
  transform: number[]; // [a, b, c, d, x, y]
  height: number;
  hasEOL: boolean;
};

type Line = { text: string; y: number; height: number };

/** A gap this much larger than the page's usual line spacing starts a new paragraph. */
const PARAGRAPH_FACTOR = 1.4;

/** Groups items into visual lines, using pdf.js EOL flags and vertical jumps. */
function toLines(items: PdfTextItem[]): Line[] {
  const lines: Line[] = [];
  let current: Line | null = null;

  for (const item of items) {
    const y = item.transform[5];
    const height: number = Math.abs(item.height) || Math.abs(item.transform[3]) || current?.height || 0;

    if (item.str.length > 0) {
      // Some PDFs move to a new line without an EOL flag.
      if (current && Math.abs(current.y - y) > Math.max(current.height, height, 1) * 0.5) {
        lines.push(current);
        current = null;
      }
      if (!current) current = { text: "", y, height };
      current.text += item.str;
      current.height = Math.max(current.height, height);
    }
    if (item.hasEOL && current) {
      lines.push(current);
      current = null;
    }
  }
  if (current) lines.push(current);
  return lines.filter((l) => l.text.trim().length > 0);
}

function median(values: number[]) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

export function pageText(items: PdfTextItem[]): string {
  const lines = toLines(items);
  if (lines.length === 0) return "";

  // Typical spacing between consecutive lines that flow downwards on this page.
  const gaps = lines
    .slice(1)
    .map((l, i) => lines[i].y - l.y)
    .filter((g, i) => g > 0 && g < Math.max(lines[i].height, lines[i + 1].height, 1) * 3);
  const usual = median(gaps);

  let out = lines[0].text;
  for (let i = 1; i < lines.length; i++) {
    const gap = lines[i - 1].y - lines[i].y;
    const lineHeight = Math.max(lines[i - 1].height, lines[i].height, 1);
    // Break on a clearly larger gap, or when text jumps up (new column / block).
    const isBreak = usual > 0 ? gap > usual * PARAGRAPH_FACTOR || gap < -lineHeight * 0.5 : gap > lineHeight * 2;
    out += (isBreak ? "\n\n" : "\n") + lines[i].text;
  }
  return out;
}

/** Same layout as PdfPigTextExtractor: blank line, marker, blank line, page text. */
export function formatPages(pages: string[]): string {
  return pages
    .map((text, i) => `${i > 0 ? "\n" : ""}----- PAGE ${i + 1} -----\n\n${text}\n`)
    .join("");
}

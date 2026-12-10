import { NET_WS, isBlank, netTrim, normalizeNewlines, sanitizeForPostgres } from "./dotnet-text";

/**
 * Port of the .NET PdfTextCleaner. Normalizes line endings and whitespace, removes repeated
 * page headers/footers and keeps one blank line between paragraphs.
 * Input is page-marked text ("----- PAGE n -----"), as produced by lib/pdf/extract.
 */

// Fraction of pages a line must appear on (as first/last line) to count as a header/footer.
const REPEAT_THRESHOLD = 0.6;

const PAGE_MARKER = new RegExp(`^[${NET_WS}]*-----[${NET_WS}]*PAGE[${NET_WS}]+\\p{Nd}+[${NET_WS}]*-----[${NET_WS}]*$`, "iu");
const MULTI_SPACE = /[ \t\f\v]+/g;
const DIGIT_RUN = /\p{Nd}+/gu;

export function cleanText(extractedText: string): string {
  if (isBlank(extractedText)) return "";

  const normalized = normalizeNewlines(sanitizeForPostgres(extractedText));
  const pages = splitIntoPages(normalized);

  for (const page of pages) {
    for (let i = 0; i < page.length; i++) page[i] = collapseSpaces(page[i]);
  }

  removeRepeatedHeadersAndFooters(pages);
  return reassemble(pages);
}

function splitIntoPages(text: string): string[][] {
  const pages: string[][] = [];
  let current: string[] = [];

  for (const line of text.split("\n")) {
    if (PAGE_MARKER.test(line)) {
      if (current.length > 0) {
        pages.push(current);
        current = [];
      }
      continue;
    }
    current.push(line);
  }

  if (current.length > 0) pages.push(current);
  if (pages.length === 0) pages.push([]);
  return pages;
}

function removeRepeatedHeadersAndFooters(pages: string[][]) {
  if (pages.length < 3) return;

  const headerCounts = new Map<string, number>();
  const footerCounts = new Map<string, number>();

  for (const page of pages) {
    const first = firstNonEmptyIndex(page);
    if (first >= 0) bump(headerCounts, repeatKey(page[first]));
    const last = lastNonEmptyIndex(page);
    if (last >= 0) bump(footerCounts, repeatKey(page[last]));
  }

  const minOccurrences = Math.max(2, Math.ceil(pages.length * REPEAT_THRESHOLD));
  const repeated = (counts: Map<string, number>) =>
    new Set([...counts].filter(([, n]) => n >= minOccurrences).map(([k]) => k));
  const headers = repeated(headerCounts);
  const footers = repeated(footerCounts);

  for (const page of pages) {
    const first = firstNonEmptyIndex(page);
    if (first >= 0 && headers.has(repeatKey(page[first]))) page.splice(first, 1);
    const last = lastNonEmptyIndex(page);
    if (last >= 0 && footers.has(repeatKey(page[last]))) page.splice(last, 1);
  }
}

function reassemble(pages: string[][]): string {
  const lines: string[] = [];
  for (const page of pages) {
    lines.push(...page);
    lines.push(""); // a page boundary is a paragraph boundary
  }

  let out = "";
  let pendingBlank = false;
  let wroteAny = false;

  for (const line of lines) {
    if (isBlank(line)) {
      if (wroteAny) pendingBlank = true;
      continue;
    }
    if (pendingBlank) {
      out += "\n";
      pendingBlank = false;
    }
    if (wroteAny) out += "\n";
    out += line;
    wroteAny = true;
  }
  return out;
}

function collapseSpaces(line: string) {
  return netTrim(line.replace(MULTI_SPACE, " "));
}

/**
 * Comparison key that ignores page numbers ("Page 1" == "Page 2") and case
 * (the .NET code used StringComparer.OrdinalIgnoreCase).
 */
function repeatKey(line: string) {
  return netTrim(line).replace(DIGIT_RUN, "#").toUpperCase();
}

function bump(map: Map<string, number>, key: string) {
  map.set(key, (map.get(key) ?? 0) + 1);
}

function firstNonEmptyIndex(page: string[]) {
  return page.findIndex((l) => !isBlank(l));
}

function lastNonEmptyIndex(page: string[]) {
  return page.findLastIndex((l) => !isBlank(l));
}

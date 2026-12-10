import type { PDFDocumentProxy } from "pdfjs-dist";
import { formatPages, pageText, type PdfTextItem } from "./page-text";

export type ExtractProgress = { page: number; pages: number };

/** Extracts page-marked text from an opened pdf.js document. Works in the browser and in Node. */
export async function extractText(
  pdf: PDFDocumentProxy,
  onProgress?: (p: ExtractProgress) => void,
  signal?: AbortSignal,
): Promise<{ text: string; pages: number; hasText: boolean }> {
  const pages: string[] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    signal?.throwIfAborted();
    const page = await pdf.getPage(n);
    const content = await page.getTextContent();
    const items = content.items.filter((i): i is PdfTextItem & typeof i => "str" in i);
    pages.push(pageText(items));
    page.cleanup();
    onProgress?.({ page: n, pages: pdf.numPages });
  }
  return {
    text: formatPages(pages),
    pages: pdf.numPages,
    hasText: pages.some((p) => /[\p{L}\p{N}]/u.test(p)),
  };
}

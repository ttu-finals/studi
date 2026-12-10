/**
 * Packs consecutive paragraphs into chunks of up to `target` characters, never splitting a
 * paragraph (oversized ones are handled by splitLong). Keeps short headings with the text that
 * follows them, so a search hit carries context.
 *
 * Not in the .NET code. There, PdfPig rarely produced blank lines, so a "paragraph" was usually a
 * whole page (median ~2,300 chars). pdf.js extraction finds real paragraphs, many of them only a
 * heading long; packing restores useful chunk sizes without cutting paragraphs.
 */
export const PACK_TARGET_CHARS = 1500;

export function packParagraphs(paragraphs: string[], target = PACK_TARGET_CHARS): string[] {
  const chunks: string[] = [];
  let current = "";

  for (const p of paragraphs) {
    if (current.length === 0) {
      current = p;
    } else if (current.length + 2 + p.length <= target) {
      current += `\n\n${p}`;
    } else {
      chunks.push(current);
      current = p;
    }
  }
  if (current.length > 0) chunks.push(current);
  return chunks;
}

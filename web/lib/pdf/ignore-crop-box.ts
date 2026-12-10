/**
 * pdf.js only extracts text inside a page's CropBox. Some exports (seen with an InDesign PDF)
 * carry a wrong CropBox that hides most of every page, so pdf.js silently drops that text,
 * while the old PdfPig extractor read the whole MediaBox.
 *
 * This renames every "/CropBox" key to "/XropBox" (same length, so the cross-reference byte
 * offsets stay valid) in a COPY of the bytes used only for text extraction. pdf.js then uses
 * the MediaBox, matching the old behaviour. Keys inside compressed object streams are left
 * alone, which just means the original behaviour for those files.
 */
const KEY = new TextEncoder().encode("/CropBox");
const REPLACEMENT = "X".charCodeAt(0);

export function ignoreCropBox(bytes: Uint8Array): Uint8Array {
  const out = bytes.slice();
  const last = out.length - KEY.length;
  outer: for (let i = 0; i <= last; i++) {
    if (out[i] !== KEY[0]) continue;
    for (let j = 1; j < KEY.length; j++) {
      if (out[i + j] !== KEY[j]) continue outer;
    }
    // A name must end at a delimiter or whitespace, not continue (e.g. "/CropBoxes").
    const next = out[i + KEY.length];
    if (next !== undefined && /[A-Za-z0-9#]/.test(String.fromCharCode(next))) continue;
    out[i + 1] = REPLACEMENT;
    i += KEY.length - 1;
  }
  return out;
}

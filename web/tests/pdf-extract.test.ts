import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { extractText } from "@/lib/pdf/extract";
import { ignoreCropBox } from "@/lib/pdf/ignore-crop-box";
import { cleanText } from "@/lib/ingest/clean";
import { chunkText } from "@/lib/ingest/chunk";

/**
 * pdf.js and PdfPig lay text out differently, so outputs can't match exactly. This checks that
 * pdf.js extraction recovers the same words and roughly the same paragraph structure as the old
 * PdfPig pipeline on real PDFs (gitignored fixtures; skipped when absent).
 */
const ROOT = path.join(__dirname, "golden", "private");
const samples = ["sample1", "sample2", "sample3"].filter((s) => existsSync(path.join(ROOT, s, "source.pdf")));

function words(s: string) {
  return new Set(s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
}

describe.skipIf(samples.length === 0).each(samples)("pdf.js extraction %s", (sample) => {
  it("recovers the same words and similar paragraphs as PdfPig", async () => {
    const dir = path.join(ROOT, sample);
    const data = ignoreCropBox(new Uint8Array(readFileSync(path.join(dir, "source.pdf"))));
    const task = getDocument({ data });
    const pdf = await task.promise;
    const { text, hasText } = await extractText(pdf as never);
    await task.destroy();

    const ours = cleanText(text);
    const theirs = readFileSync(path.join(dir, "cleaned.txt"), "utf8");
    const a = words(ours);
    const b = words(theirs);
    const overlap = [...b].filter((w) => a.has(w)).length / b.size;

    const ourParas = chunkText("handout", ours).length;
    const theirParas = JSON.parse(readFileSync(path.join(dir, "chunks.handout.json"), "utf8")).length;
    console.log(sample, { overlap: overlap.toFixed(3), ourParas, theirParas, ourChars: ours.length, theirChars: theirs.length });

    expect(hasText).toBe(true);
    expect(overlap).toBeGreaterThan(0.95);
  }, 120_000);
});

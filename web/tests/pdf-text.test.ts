import { describe, expect, it } from "vitest";
import { formatPages, pageText, type PdfTextItem } from "@/lib/pdf/page-text";
import { ignoreCropBox } from "@/lib/pdf/ignore-crop-box";
import { cleanText } from "@/lib/ingest/clean";

const item = (str: string, y: number, hasEOL = true, height = 10): PdfTextItem => ({
  str,
  transform: [height, 0, 0, height, 50, y],
  height,
  hasEOL,
});

describe("pageText", () => {
  it("keeps lines of a paragraph together and breaks on larger gaps", () => {
    const items = [item("Line one", 700), item("line two", 685), item("line three", 670), item("New para", 640), item("continues", 625)];
    expect(pageText(items)).toBe("Line one\nline two\nline three\n\nNew para\ncontinues");
  });

  it("joins items on the same line and splits lines that lack EOL flags", () => {
    const items = [item("Hello ", 700, false), item("world", 700, false), item("Next line", 685, false)];
    expect(pageText(items)).toBe("Hello world\nNext line");
  });

  it("starts a paragraph when text jumps up (a new column)", () => {
    const items = [item("Left col end", 100), item("Right col top", 700), item("more", 685)];
    expect(pageText(items)).toBe("Left col end\n\nRight col top\nmore");
  });

  it("ignores empty pages", () => {
    expect(pageText([])).toBe("");
    expect(pageText([item("", 0), item("   ", 10)])).toBe("");
  });
});

describe("formatPages", () => {
  it("uses the PdfPig page marker layout understood by the cleaner", () => {
    const text = formatPages(["Header\nA", "Header\nB", "Header\nC"]);
    expect(text).toBe(
      "----- PAGE 1 -----\n\nHeader\nA\n\n----- PAGE 2 -----\n\nHeader\nB\n\n----- PAGE 3 -----\n\nHeader\nC\n",
    );
    expect(cleanText(text)).toBe("A\n\nB\n\nC");
  });
});

describe("ignoreCropBox", () => {
  const enc = (s: string) => new TextEncoder().encode(s);
  const dec = (b: Uint8Array) => new TextDecoder().decode(b);

  it("renames CropBox keys without changing length or the input", () => {
    const input = enc("<< /MediaBox [0 0 612 792] /CropBox[0 0 612 473] >> /CropBox [1 2 3 4]");
    const out = ignoreCropBox(input);
    expect(dec(out)).toBe("<< /MediaBox [0 0 612 792] /XropBox[0 0 612 473] >> /XropBox [1 2 3 4]");
    expect(out.length).toBe(input.length);
    expect(dec(input)).toContain("/CropBox");
  });

  it("leaves longer names alone", () => {
    expect(dec(ignoreCropBox(enc("/CropBoxes 1 /CropBox")))).toBe("/CropBoxes 1 /XropBox");
  });
});

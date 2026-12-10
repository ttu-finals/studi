import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { cleanText } from "@/lib/ingest/clean";
import { strategies, type DocumentType } from "@/lib/ingest/chunk";
import { isBlank, sanitizeForPostgres } from "@/lib/ingest/dotnet-text";

/**
 * Golden tests: outputs were produced by the original .NET PdfTextCleaner and chunking
 * strategies (tools/GoldenDump, in the legacy-dotnet-android tag). The TypeScript port must match them exactly.
 *  - synthetic/: hand-written edge cases (committed)
 *  - private/:   real PDFs' extracted text (gitignored; skipped when absent)
 * Where the port deliberately fixes a .NET bug, a reviewed chunks.<type>.expected.json
 * overrides the .NET output (see the "Deviation" comments in lib/ingest/chunk/pasco.ts).
 */
const ROOT = path.join(__dirname, "golden");
const TYPES: DocumentType[] = ["pasco", "handout", "onepager", "manual"];

function cases(dir: string) {
  const base = path.join(ROOT, dir);
  if (!existsSync(base)) return [];
  return readdirSync(base, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => path.join(base, d.name));
}

const all = [...cases("synthetic"), ...cases("private")];

describe.each(all)("golden %s", (dir) => {
  const inputFile = existsSync(path.join(dir, "input.txt")) ? "input.txt" : "raw.txt";
  const raw = readFileSync(path.join(dir, inputFile), "utf8");
  const expectedClean = readFileSync(path.join(dir, "cleaned.txt"), "utf8");
  const cleaned = cleanText(raw);

  it("cleans like PdfTextCleaner", () => {
    expect(cleaned).toBe(expectedClean);
  });

  it.each(TYPES)("chunks %s like the .NET strategy", (type) => {
    const override = path.join(dir, `chunks.${type}.expected.json`);
    const file = existsSync(override) ? override : path.join(dir, `chunks.${type}.json`);
    const expected = JSON.parse(readFileSync(file, "utf8"));
    // Chunk the .NET cleaned text so a cleaner mismatch doesn't mask chunker results.
    const actual = strategies[type](expectedClean).filter((c) => !isBlank(c)).map(sanitizeForPostgres);
    expect(actual).toEqual(expected);
  });
});

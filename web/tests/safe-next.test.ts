import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/safe-next";

describe("safeNext", () => {
  it("keeps same-site relative paths", () => {
    expect(safeNext("/documents?x=1")).toBe("/documents?x=1");
  });

  it.each([null, undefined, "", "https://evil.example", "//evil.example", "/\\evil.example", "documents"])(
    "falls back for %s",
    (value) => {
      expect(safeNext(value)).toBe("/");
    },
  );
});

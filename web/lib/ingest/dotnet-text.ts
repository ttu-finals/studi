/**
 * .NET string semantics needed for a faithful port of the original C# ingestion code.
 * - char.IsWhiteSpace / String.Trim use Unicode White_Space: \t\n\v\f\r, U+0085 and category Z.
 *   (JS trim() differs: it also strips U+FEFF and not U+0085.)
 * - .NET regex \s is the same set; .NET \d matches any Unicode decimal digit (\p{Nd}).
 */
export const NET_WS = "\\t\\n\\v\\f\\r\\u0085\\p{Z}";

const LEADING = new RegExp(`^[${NET_WS}]+`, "u");
const TRAILING = new RegExp(`[${NET_WS}]+$`, "u");
const ONLY_WS = new RegExp(`^[${NET_WS}]*$`, "u");

export function netTrim(s: string): string {
  return s.replace(LEADING, "").replace(TRAILING, "");
}

export function netTrimEnd(s: string): string {
  return s.replace(TRAILING, "");
}

/** String.IsNullOrWhiteSpace */
export function isBlank(s: string | null | undefined): boolean {
  return s == null || ONLY_WS.test(s);
}

/** Normalizes CRLF and lone CR to LF. */
export function normalizeNewlines(s: string): string {
  return s.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

/** PostgreSQL text cannot contain U+0000 (port of TextSanitizer.ForPostgres). */
export function sanitizeForPostgres(s: string | null | undefined): string {
  return s ? s.replaceAll("\0", "") : "";
}

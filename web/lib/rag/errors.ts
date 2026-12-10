import { RateLimitError } from "@/lib/ingest/embed";

export type ChatFailure = { status: 502 | 503; retryAfter?: number; message: string };

/**
 * Maps model/embedding failures to what the client sees. Provider messages are logged by the
 * caller, never returned: 429 → 503 with Retry-After, anything else → 502.
 */
export function classifyChatError(error: unknown): ChatFailure {
  if (error instanceof RateLimitError) return busy(error.retryAfterSeconds);

  const status = statusOf(error);
  if (status === 429) return busy(retryAfterOf(error) ?? 30);
  if (status === 503) return busy(retryAfterOf(error) ?? 15);
  return { status: 502, message: "The AI service had a problem answering. Please try again." };
}

function busy(retryAfter: number): ChatFailure {
  return {
    status: 503,
    retryAfter,
    message: `The AI service is busy right now. Please try again in ${retryAfter < 90 ? `${retryAfter} seconds` : "a few minutes"}.`,
  };
}

/** Status code from AI SDK errors (APICallError, or RetryError wrapping one). */
function statusOf(error: unknown): number | undefined {
  const e = error as { statusCode?: unknown; lastError?: unknown; cause?: unknown } | null;
  if (!e || typeof e !== "object") return undefined;
  if (typeof e.statusCode === "number") return e.statusCode;
  return statusOf(e.lastError) ?? statusOf(e.cause);
}

function retryAfterOf(error: unknown): number | undefined {
  const e = error as { responseHeaders?: Record<string, string>; lastError?: unknown; cause?: unknown } | null;
  if (!e || typeof e !== "object") return undefined;
  const header = Number(e.responseHeaders?.["retry-after"]);
  if (Number.isFinite(header) && header > 0) return Math.ceil(header);
  return retryAfterOf(e.lastError) ?? retryAfterOf(e.cause);
}

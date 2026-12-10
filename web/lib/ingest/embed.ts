import "server-only";

/** Embedding settings. Model ids live in env vars so a model change needs no code change. */
export const EMBEDDING_MODEL = process.env.GEMINI_EMBEDDING_MODEL ?? "gemini-embedding-001";
export const EMBEDDING_DIMS = 768; // must match document_chunks.embedding halfvec(768)
/** Gemini's batchEmbedContents accepts at most 100 inputs per call. */
export const EMBED_BATCH_SIZE = 100;

export type TaskType = "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY";

export class RateLimitError extends Error {
  constructor(readonly retryAfterSeconds: number) {
    super(`Gemini rate limit; retry after ${retryAfterSeconds}s`);
  }
}
/** 5xx / network: worth retrying later. */
export class TransientEmbeddingError extends Error {}
/** Other 4xx: retrying the same input won't help. */
export class PermanentEmbeddingError extends Error {}

export type Embedder = (texts: string[], opts: { taskType: TaskType; title?: string }) => Promise<number[][]>;

const API = "https://generativelanguage.googleapis.com/v1beta";

/** Batch-embeds texts with Gemini. Throws RateLimitError / Transient / Permanent errors. */
export const geminiEmbed: Embedder = async (texts, { taskType, title }) => {
  const key = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  // A missing key is a deployment problem, not the document's: retry later instead of failing it.
  if (!key) throw new TransientEmbeddingError("GOOGLE_GENERATIVE_AI_API_KEY is not set");
  if (texts.length === 0) return [];
  if (texts.length > EMBED_BATCH_SIZE) throw new Error(`at most ${EMBED_BATCH_SIZE} texts per batch`);

  const model = `models/${EMBEDDING_MODEL}`;
  let res: Response;
  try {
    res = await fetch(`${API}/${model}:batchEmbedContents`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        requests: texts.map((text) => ({
          model,
          content: { parts: [{ text }] },
          taskType,
          // A title is only allowed with RETRIEVAL_DOCUMENT and improves document embeddings.
          ...(taskType === "RETRIEVAL_DOCUMENT" && title ? { title } : {}),
          outputDimensionality: EMBEDDING_DIMS,
        })),
      }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch (err) {
    throw new TransientEmbeddingError(`Gemini request failed: ${(err as Error).message}`);
  }

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    if (res.status === 429) throw new RateLimitError(retryAfterSeconds(res, body));
    if (res.status >= 500 || res.status === 408) {
      throw new TransientEmbeddingError(`Gemini ${res.status}: ${body.slice(0, 300)}`);
    }
    throw new PermanentEmbeddingError(`Gemini ${res.status}: ${body.slice(0, 300)}`);
  }

  const json = (await res.json()) as { embeddings?: { values?: number[] }[] };
  const vectors = json.embeddings?.map((e) => e.values ?? []) ?? [];
  if (vectors.length !== texts.length || vectors.some((v) => v.length !== EMBEDDING_DIMS)) {
    throw new PermanentEmbeddingError(
      `Gemini returned ${vectors.length} embeddings (dims ${vectors[0]?.length}) for ${texts.length} inputs`,
    );
  }
  return vectors;
};

/** Seconds to wait from a 429: Retry-After header, else the RetryInfo delay in the body, else 60. */
export function retryAfterSeconds(res: Pick<Response, "headers">, body: string): number {
  const header = Number(res.headers.get("retry-after"));
  if (Number.isFinite(header) && header > 0) return Math.ceil(header);
  const match = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/.exec(body);
  if (match) return Math.ceil(Number(match[1]));
  return 60;
}

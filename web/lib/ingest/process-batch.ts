import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import {
  EMBED_BATCH_SIZE,
  PermanentEmbeddingError,
  RateLimitError,
  TransientEmbeddingError,
  type Embedder,
} from "./embed";

type Db = SupabaseClient<Database>;

/** Leave headroom under Vercel's 300 s function limit. */
export const DEFAULT_BUDGET_MS = 240_000;
const LEASE_SECONDS = 300;
const TRANSIENT_RETRY_SECONDS = 120;

export type RunResult = {
  documents: { id: string; outcome: Outcome; embedded: number; total: number }[];
  stoppedBy: "idle" | "deadline" | "rate_limit" | "single";
};
type Outcome = "ready" | "paused" | "rate_limited" | "retry_later" | "failed";

/**
 * Embeds pending chunks until the deadline. With `documentId`, works only on that document
 * (used right after upload); otherwise works through every claimable document (the cron tick).
 * All progress lives in the database, so a crash or timeout just leaves work for the next run.
 */
export async function processPending({
  db,
  embed,
  documentId,
  deadline = Date.now() + DEFAULT_BUDGET_MS,
}: {
  db: Db;
  embed: Embedder;
  documentId?: string;
  deadline?: number;
}): Promise<RunResult> {
  const result: RunResult = { documents: [], stoppedBy: "idle" };

  while (Date.now() < deadline) {
    const { data: claimed, error } = await db.rpc("claim_document", {
      p_document_id: documentId,
      p_lease_seconds: LEASE_SECONDS,
    });
    if (error) throw new Error(`claim_document failed: ${error.message}`);
    const doc = claimed?.[0];
    if (!doc) return result;

    const outcome = await embedDocument(db, embed, doc, deadline);
    result.documents.push({ id: doc.id, ...outcome });

    if (outcome.outcome === "rate_limited") return { ...result, stoppedBy: "rate_limit" };
    if (documentId) return { ...result, stoppedBy: "single" };
  }
  return { ...result, stoppedBy: "deadline" };
}

async function embedDocument(
  db: Db,
  embed: Embedder,
  doc: { id: string; title: string },
  deadline: number,
): Promise<{ outcome: Outcome; embedded: number; total: number }> {
  let embedded = 0;
  let total = 0;

  try {
    while (true) {
      const { data: pending, error } = await db
        .from("document_chunks")
        .select("id, content")
        .eq("document_id", doc.id)
        .is("embedding", null)
        .order("chunk_index")
        .limit(EMBED_BATCH_SIZE);
      if (error) throw new Error(`loading chunks failed: ${error.message}`);

      const vectors = pending.length
        ? await embed(pending.map((c) => c.content), { taskType: "RETRIEVAL_DOCUMENT", title: doc.title })
        : [];

      const { data: saved, error: saveError } = await db.rpc("save_chunk_embeddings", {
        p_document_id: doc.id,
        p_rows: pending.map((c, i) => ({ id: c.id, embedding: vectors[i] })),
        p_lease_seconds: LEASE_SECONDS,
      });
      if (saveError) throw new Error(`saving embeddings failed: ${saveError.message}`);
      ({ embedded_count: embedded, chunk_count: total } = saved[0]);

      if (saved[0].done) return { outcome: "ready", embedded, total };
      if (Date.now() >= deadline) {
        await release(db, doc.id, 0);
        return { outcome: "paused", embedded, total };
      }
    }
  } catch (err) {
    if (err instanceof RateLimitError) {
      console.warn(`ingest: rate limited on ${doc.id}; retry in ${err.retryAfterSeconds}s`);
      await release(db, doc.id, err.retryAfterSeconds);
      return { outcome: "rate_limited", embedded, total };
    }
    if (err instanceof PermanentEmbeddingError) {
      console.error(`ingest: permanent embedding error on ${doc.id}:`, err.message);
      await db.rpc("fail_document", { p_document_id: doc.id, p_error: "We couldn't index this document." });
      return { outcome: "failed", embedded, total };
    }
    // Transient Gemini errors and unexpected database errors: try again later.
    console.error(
      `ingest: ${err instanceof TransientEmbeddingError ? "transient" : "unexpected"} error on ${doc.id}:`,
      (err as Error).message,
    );
    await release(db, doc.id, TRANSIENT_RETRY_SECONDS);
    return { outcome: "retry_later", embedded, total };
  }
}

async function release(db: Db, id: string, delaySeconds: number) {
  const { error } = await db.rpc("release_document", { p_document_id: id, p_delay_seconds: delaySeconds });
  if (error) console.error(`ingest: release_document failed for ${id}:`, error.message);
}

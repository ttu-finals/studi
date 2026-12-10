import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { Embedder } from "@/lib/ingest/embed";
import type { Passage } from "./types";

export const MATCH_COUNT = 8;

/**
 * Embeds the search queries in one batch call and returns the best passages across them.
 * Runs as the signed-in user: match_chunks is SECURITY INVOKER, so RLS limits results to
 * their own documents.
 */
export async function retrievePassages(
  db: SupabaseClient<Database>,
  embed: Embedder,
  queries: string[],
  opts: { documentIds?: string[]; count?: number } = {},
): Promise<Passage[]> {
  const count = opts.count ?? MATCH_COUNT;
  const vectors = await embed(queries, { taskType: "RETRIEVAL_QUERY" });

  const results = await Promise.all(
    vectors.map(async (v) => {
      const { data, error } = await db.rpc("match_chunks", {
        query_embedding: JSON.stringify(v),
        match_count: count,
        document_ids: opts.documentIds,
      });
      if (error) throw new Error(`match_chunks failed: ${error.message}`);
      return data;
    }),
  );

  // Merge queries: keep each passage once, at its best similarity.
  const best = new Map<number, Passage>();
  for (const row of results.flat()) {
    const current = best.get(row.id);
    if (!current || row.similarity > current.similarity) {
      best.set(row.id, {
        id: row.id,
        documentId: row.document_id,
        title: row.title,
        chunkIndex: row.chunk_index,
        content: row.content,
        similarity: row.similarity,
      });
    }
  }
  return [...best.values()].sort((a, b) => b.similarity - a.similarity).slice(0, count);
}

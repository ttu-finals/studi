import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { cleanText } from "./clean";
import { chunkText, type DocumentType } from "./chunk";
import { EMBEDDING_DIMS, EMBEDDING_MODEL } from "./embed";

/** Rows per write_document_chunks call, keeping each request body small. */
const WRITE_SLICE = 500;

export class NoTextError extends Error {}

/**
 * Reads a document's extracted text from Storage, cleans and chunks it, stores the chunks
 * (without embeddings) and queues the document for embedding. Safe to re-run.
 */
export async function prepareDocument(
  db: SupabaseClient<Database>,
  doc: { id: string; type: DocumentType; text_path: string },
): Promise<number> {
  const { data: file, error } = await db.storage.from("documents").download(doc.text_path);
  if (error || !file) throw new Error(`downloading extracted text failed: ${error?.message}`);

  const chunks = chunkText(doc.type, cleanText(await file.text()));
  if (chunks.length === 0) throw new NoTextError("no text to index");

  for (let offset = 0; offset < chunks.length; offset += WRITE_SLICE) {
    const { error: writeError } = await db.rpc("write_document_chunks", {
      p_document_id: doc.id,
      p_chunks: chunks.slice(offset, offset + WRITE_SLICE),
      p_offset: offset,
    });
    if (writeError) throw new Error(`writing chunks failed: ${writeError.message}`);
  }

  const { error: queueError } = await db.rpc("queue_document", {
    p_document_id: doc.id,
    p_model: EMBEDDING_MODEL,
    p_dims: EMBEDDING_DIMS,
  });
  if (queueError) throw new Error(`queueing failed: ${queueError.message}`);
  return chunks.length;
}

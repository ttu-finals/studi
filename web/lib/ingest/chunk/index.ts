import type { Database } from "@/lib/supabase/database.types";
import { isBlank, sanitizeForPostgres } from "../dotnet-text";
import { chunkSentences } from "./onepager";
import { chunkParagraphs } from "./paragraph";
import { chunkPasco } from "./pasco";
import { packParagraphs } from "./pack";
import { splitLong } from "./split-long";

export type DocumentType = Database["public"]["Enums"]["document_type"];

/** Chunking strategy per document type (handouts and manuals both split by paragraph). */
export const strategies: Record<DocumentType, (content: string) => string[]> = {
  pasco: chunkPasco,
  handout: chunkParagraphs,
  manual: chunkParagraphs,
  onepager: chunkSentences,
};

/** Types chunked by paragraph, whose paragraphs are packed into larger chunks. */
const PACKED: ReadonlySet<DocumentType> = new Set(["handout", "manual"]);

/**
 * Chunks cleaned text with the strategy for its type, dropping blank chunks (as DocumentProcessor
 * did), packing small paragraphs together and splitting any chunk too long to embed.
 */
export function chunkText(type: DocumentType, cleaned: string): string[] {
  const chunks = strategies[type](cleaned)
    .filter((c) => !isBlank(c))
    .map(sanitizeForPostgres);
  return (PACKED.has(type) ? packParagraphs(chunks) : chunks).flatMap((c) => splitLong(c));
}

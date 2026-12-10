import type { Database } from "@/lib/supabase/database.types";
import { isBlank, sanitizeForPostgres } from "../dotnet-text";
import { chunkSentences } from "./onepager";
import { chunkParagraphs } from "./paragraph";
import { chunkPasco } from "./pasco";

export type DocumentType = Database["public"]["Enums"]["document_type"];

/** Chunking strategy per document type (handouts and manuals both split by paragraph). */
export const strategies: Record<DocumentType, (content: string) => string[]> = {
  pasco: chunkPasco,
  handout: chunkParagraphs,
  manual: chunkParagraphs,
  onepager: chunkSentences,
};

/** Chunks cleaned text with the strategy for its type, dropping blank chunks (as DocumentProcessor did). */
export function chunkText(type: DocumentType, cleaned: string): string[] {
  return strategies[type](cleaned)
    .filter((c) => !isBlank(c))
    .map(sanitizeForPostgres);
}

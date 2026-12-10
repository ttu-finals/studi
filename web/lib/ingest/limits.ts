import type { Database } from "@/lib/supabase/database.types";

/** Shared by the upload form and the server actions. */
export type DocumentType = Database["public"]["Enums"]["document_type"];
export type DocumentStatus = Database["public"]["Enums"]["document_status"];

export const DOCUMENT_TYPES: readonly DocumentType[] = ["pasco", "handout", "onepager", "manual"];

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  pasco: "Past questions",
  handout: "Handout / lecture notes",
  onepager: "One-pager",
  manual: "Manual / guide",
};

/** Matches the storage bucket's file_size_limit. */
export const MAX_PDF_BYTES = 50 * 1024 * 1024;

"use server";

import { after } from "next/server";
import { geminiEmbed } from "@/lib/ingest/embed";
import { DOCUMENT_TYPES, MAX_PDF_BYTES, type DocumentType } from "@/lib/ingest/limits";
import { processPending } from "@/lib/ingest/process-batch";
import { NoTextError, prepareDocument } from "@/lib/ingest/start";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient, requireUser } from "@/lib/supabase/server";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const EXTRACTION_ERRORS = {
  no_text: "This PDF has no selectable text (it may be a scan).",
  unreadable: "This PDF couldn't be read. It may be damaged or password-protected.",
} as const;

/** Step 1: create the document row. The browser then uploads the PDF and its text. */
export async function createDocument(input: {
  title: string;
  type: string;
  fileName: string;
  size: number;
}): Promise<Result<{ id: string; pdfPath: string; textPath: string }>> {
  const title = input.title?.trim() ?? "";
  const fileName = input.fileName?.trim() ?? "";
  if (title.length < 1 || title.length > 200) return { ok: false, error: "Give the document a title (up to 200 characters)." };
  if (!DOCUMENT_TYPES.includes(input.type as DocumentType)) return { ok: false, error: "Choose a document type." };
  if (fileName.length < 1 || fileName.length > 255) return { ok: false, error: "The file name is invalid." };
  if (!Number.isFinite(input.size) || input.size <= 0 || input.size > MAX_PDF_BYTES) {
    return { ok: false, error: "PDFs must be 50 MB or smaller." };
  }

  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("documents")
    .insert({ title, type: input.type as DocumentType, original_file_name: fileName })
    .select("id, pdf_path, text_path")
    .single();

  if (error) {
    console.error("createDocument failed:", error.message);
    return { ok: false, error: "Couldn't create the document. Please try again." };
  }
  return { ok: true, id: data.id, pdfPath: data.pdf_path, textPath: data.text_path };
}

/** Step 3: the text is uploaded; chunk it and start embedding. Also used to retry a failed document. */
export async function startIngestion(id: string): Promise<Result> {
  const doc = await ownDocument(id);
  if (!doc) return { ok: false, error: "Document not found." };
  if (doc.status !== "uploading" && doc.status !== "failed") {
    return { ok: false, error: "This document is already being processed." };
  }

  const admin = createAdminClient();
  try {
    await prepareDocument(admin, doc);
  } catch (err) {
    if (err instanceof NoTextError) {
      await admin.rpc("fail_document", { p_document_id: id, p_error: EXTRACTION_ERRORS.no_text });
      return { ok: false, error: EXTRACTION_ERRORS.no_text };
    }
    console.error(`startIngestion ${id} failed:`, (err as Error).message);
    await admin.rpc("fail_document", {
      p_document_id: id,
      p_error: "Processing couldn't start. Try again, or upload the file again.",
    });
    return { ok: false, error: "Processing couldn't start. Please try again." };
  }

  // Embed the first batches right away; the every-minute tick picks up anything left.
  after(async () => {
    try {
      await processPending({ db: admin, embed: geminiEmbed, documentId: id });
    } catch (err) {
      console.error(`ingest after-upload ${id} failed:`, (err as Error).message);
    }
  });
  return { ok: true };
}

/** The browser couldn't extract text: record why, using a fixed message (never client text). */
export async function markExtractionFailed(id: string, reason: keyof typeof EXTRACTION_ERRORS): Promise<Result> {
  if (!(reason in EXTRACTION_ERRORS)) return { ok: false, error: "Invalid reason." };
  const doc = await ownDocument(id);
  if (!doc) return { ok: false, error: "Document not found." };
  if (doc.status !== "uploading") return { ok: false, error: "This document is already being processed." };

  await createAdminClient().rpc("fail_document", { p_document_id: id, p_error: EXTRACTION_ERRORS[reason] });
  return { ok: true };
}

/** Deletes the document, its chunks (cascade) and its files. */
export async function deleteDocument(id: string): Promise<Result> {
  const doc = await ownDocument(id);
  if (!doc) return { ok: false, error: "Document not found." };

  const supabase = await createClient();
  // Storage policies only allow removing files in the user's own folder.
  const { error: storageError } = await supabase.storage.from("documents").remove([doc.pdf_path, doc.text_path]);
  if (storageError) console.error(`deleteDocument ${id}: removing files failed:`, storageError.message);

  const { error } = await supabase.from("documents").delete().eq("id", id);
  if (error) {
    console.error(`deleteDocument ${id} failed:`, error.message);
    return { ok: false, error: "Couldn't delete the document. Please try again." };
  }
  return { ok: true };
}

/** Loads a document through RLS, so it is found only if it belongs to the signed-in user. */
async function ownDocument(id: string) {
  if (typeof id !== "string" || !UUID.test(id)) return null;
  const { supabase } = await requireUser();
  const { data } = await supabase
    .from("documents")
    .select("id, type, status, pdf_path, text_path")
    .eq("id", id)
    .maybeSingle();
  return data;
}

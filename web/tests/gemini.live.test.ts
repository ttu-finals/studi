import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import { EMBEDDING_DIMS, geminiEmbed } from "@/lib/ingest/embed";
import { processPending } from "@/lib/ingest/process-batch";
import { prepareDocument } from "@/lib/ingest/start";
import { extractText } from "@/lib/pdf/extract";
import { ignoreCropBox } from "@/lib/pdf/ignore-crop-box";

/**
 * Live end-to-end ingestion with real Gemini calls. Opt-in only (costs API quota):
 *   RUN_GEMINI_LIVE=1 pnpm vitest run tests/gemini.live.test.ts
 * Needs the local stack, GOOGLE_GENERATIVE_AI_API_KEY and a private PDF fixture.
 */
const PDF = path.join(__dirname, "golden", "private", process.env.LIVE_SAMPLE ?? "sample2", "source.pdf");
const enabled = process.env.RUN_GEMINI_LIVE === "1" && !!process.env.GOOGLE_GENERATIVE_AI_API_KEY && existsSync(PDF);

const parse = (v: unknown) => (typeof v === "string" ? (JSON.parse(v) as number[]) : (v as number[]));
const cosine = (a: number[], b: number[]) => {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] ** 2; nb += b[i] ** 2; }
  return dot / Math.sqrt(na * nb);
};

describe.skipIf(!enabled)("live Gemini ingestion", () => {
  it("embeds a real PDF and retrieves a relevant passage", async () => {
    const db = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);
    const { data: u, error: ue } = await db.auth.admin.createUser({ email: `live-${crypto.randomUUID()}@test.local`, email_confirm: true });
    if (ue) throw ue;
    const userId = u.user.id;
    try {
      // Browser half: pdf.js extraction, then text upload.
      const task = getDocument({ data: ignoreCropBox(new Uint8Array(readFileSync(PDF))) });
      const { text, pages } = await extractText((await task.promise) as never);
      await task.destroy();

      const { data: doc, error } = await db
        .from("documents")
        .insert({ user_id: userId, title: "Evaluating Your Tests: Mutation Testing & Simulation", type: "handout", original_file_name: "handout.pdf" })
        .select("id, type, text_path")
        .single();
      if (error) throw error;
      const up = await db.storage.from("documents").upload(doc.text_path, new Blob([text], { type: "text/plain" }), { contentType: "text/plain" });
      if (up.error) throw up.error;

      // Server half: chunk, then real Gemini batch embedding.
      const chunks = await prepareDocument(db, doc);
      const started = Date.now();
      const run = await processPending({ db, embed: geminiEmbed, documentId: doc.id });
      console.log("live run", { pages, chunks, ms: Date.now() - started, result: run.documents[0] });
      expect(run.documents[0]).toMatchObject({ outcome: "ready", embedded: chunks, total: chunks });

      const { data: final } = await db.from("documents").select("status, embedding_model, embedding_dims").eq("id", doc.id).single();
      expect(final).toMatchObject({ status: "ready", embedding_model: "gemini-embedding-001", embedding_dims: 768 });

      // Retrieval sanity check with a RETRIEVAL_QUERY embedding.
      const { data: rows } = await db.from("document_chunks").select("chunk_index, content, embedding").eq("document_id", doc.id);
      const [query] = await geminiEmbed(["What is the mutation score and how is it calculated?"], { taskType: "RETRIEVAL_QUERY" });
      expect(query).toHaveLength(EMBEDDING_DIMS);
      const ranked = rows!
        .map((r) => ({ ...r, score: cosine(query, parse(r.embedding)) }))
        .sort((a, b) => b.score - a.score);
      console.log("top passages", ranked.slice(0, 3).map((r) => ({ chunk: r.chunk_index, score: r.score.toFixed(3), text: r.content.slice(0, 140) })));
      expect(ranked[0].content.toLowerCase()).toContain("mutation score");
    } finally {
      const { data: files } = await db.storage.from("documents").list(userId);
      if (files?.length) await db.storage.from("documents").remove(files.map((f) => `${userId}/${f.name}`));
      await db.auth.admin.deleteUser(userId);
    }
  }, 180_000);
});

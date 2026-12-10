import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import { EMBEDDING_DIMS, PermanentEmbeddingError, RateLimitError, type Embedder } from "@/lib/ingest/embed";
import { processPending } from "@/lib/ingest/process-batch";
import { prepareDocument } from "@/lib/ingest/start";

/**
 * Runs ingestion against the local Supabase stack (`pnpm db start`) with a fake embedder.
 * Skipped when the stack isn't reachable.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
const reachable =
  !!url && !!secret && (await fetch(`${url}/auth/v1/health`, { headers: { apikey: secret } }).then((r) => r.ok, () => false));

const fakeVector = (seed: number) => Array.from({ length: EMBEDDING_DIMS }, (_, i) => Math.sin(seed + i) / 10);

function fakeEmbedder(opts: { failOnCall?: number; error?: Error } = {}) {
  let calls = 0;
  const embed: Embedder = async (texts) => {
    calls++;
    if (calls === opts.failOnCall) throw opts.error;
    return texts.map((t) => fakeVector(t.length));
  };
  return { embed, calls: () => calls };
}

/** ~200 pages of page-marked text, 3 paragraphs per page. */
function bigDocumentText(pages = 200) {
  return Array.from({ length: pages }, (_, p) => {
    const para = (n: number) =>
      `Section ${p + 1}.${n}: ` + `Mitochondria produce ATP through oxidative phosphorylation in step ${n}. `.repeat(8);
    return `${p ? "\n" : ""}----- PAGE ${p + 1} -----\n\nCourse Handout\n${para(1)}\n\n${para(2)}\n\n${para(3)}\nPage ${p + 1}\n`;
  }).join("");
}

describe.skipIf(!reachable)("ingestion (local Supabase)", () => {
  let db: SupabaseClient<Database>;
  let userId: string;

  beforeAll(async () => {
    db = createClient<Database>(url!, secret!, { auth: { persistSession: false } });
    const { data, error } = await db.auth.admin.createUser({
      email: `ingest-${crypto.randomUUID()}@test.local`,
      email_confirm: true,
    });
    if (error) throw error;
    userId = data.user.id;
    // This suite creates more documents than the Free plan's cap of 5.
    await db.from("profiles").update({ plan: "premium" }).eq("id", userId);
  });

  afterAll(async () => {
    if (!userId) return;
    const { data: files } = await db.storage.from("documents").list(userId);
    if (files?.length) await db.storage.from("documents").remove(files.map((f) => `${userId}/${f.name}`));
    await db.auth.admin.deleteUser(userId);
  });

  async function newDocument(text: string, type: Database["public"]["Enums"]["document_type"] = "handout") {
    const { data: doc, error } = await db
      .from("documents")
      .insert({ user_id: userId, title: "Cell Biology", type, original_file_name: "cells.pdf" })
      .select("id, type, text_path")
      .single();
    if (error) throw error;
    const upload = await db.storage
      .from("documents")
      .upload(doc.text_path, new Blob([text], { type: "text/plain" }), { contentType: "text/plain" });
    if (upload.error) throw upload.error;
    return doc;
  }

  const status = async (id: string) =>
    (await db.from("documents").select("status, chunk_count, embedded_count, locked_until, error").eq("id", id).single()).data!;

  it("a 200-page document reaches ready, including after waiting out a 429", async () => {
    const doc = await newDocument(bigDocumentText());
    const chunks = await prepareDocument(db, doc);
    expect(chunks).toBeGreaterThan(200); // several 100-chunk batches
    expect(await status(doc.id)).toMatchObject({ status: "queued", chunk_count: chunks, embedded_count: 0 });

    // Second batch hits a 429: progress is kept and the document is leased until the retry time.
    const limited = fakeEmbedder({ failOnCall: 2, error: new RateLimitError(30) });
    const first = await processPending({ db, embed: limited.embed });
    expect(first.stoppedBy).toBe("rate_limit");
    const paused = await status(doc.id);
    expect(paused).toMatchObject({ status: "processing", embedded_count: 100 });
    expect(new Date(paused.locked_until!).getTime()).toBeGreaterThan(Date.now() + 20_000);

    // Nothing is claimable while the backoff lease holds.
    expect((await processPending({ db, embed: fakeEmbedder().embed })).documents).toHaveLength(0);

    // "Wait out" the 429 by expiring the lease, then the next tick finishes the job.
    await db.from("documents").update({ locked_until: new Date(Date.now() - 1000).toISOString() }).eq("id", doc.id);
    const second = await processPending({ db, embed: fakeEmbedder().embed });
    expect(second.documents[0]).toMatchObject({ id: doc.id, outcome: "ready", embedded: chunks, total: chunks });

    const done = await status(doc.id);
    expect(done).toMatchObject({ status: "ready", embedded_count: chunks, locked_until: null });
    const { count } = await db
      .from("document_chunks")
      .select("id", { count: "exact", head: true })
      .eq("document_id", doc.id)
      .is("embedding", null);
    expect(count).toBe(0);
  }, 120_000);

  it("pauses at the deadline and resumes where it stopped", async () => {
    const doc = await newDocument(bigDocumentText(200));
    const chunks = await prepareDocument(db, doc);
    expect(chunks).toBeGreaterThan(100);
    let calls = 0;
    // Each batch takes 100 ms, so a 50 ms budget ends after exactly one batch.
    const slow: Embedder = async (texts) => {
      calls++;
      await new Promise((r) => setTimeout(r, 100));
      return texts.map((t) => fakeVector(t.length));
    };
    const run = await processPending({ db, embed: slow, documentId: doc.id, deadline: Date.now() + 50 });
    expect(run.documents[0]).toMatchObject({ outcome: "paused", embedded: 100 });
    expect(await status(doc.id)).toMatchObject({ status: "processing", embedded_count: 100, locked_until: null });

    const resumed = await processPending({ db, embed: slow, documentId: doc.id });
    expect(resumed.documents[0]).toMatchObject({ outcome: "ready", embedded: chunks });
    expect(calls).toBe(Math.ceil(chunks / 100)); // no batch embedded twice
  }, 60_000);

  it("never lets two runners work on the same document", async () => {
    const doc = await newDocument(bigDocumentText(40));
    await prepareDocument(db, doc);
    const runs = await Promise.all(
      [1, 2, 3].map(() => processPending({ db, embed: fakeEmbedder().embed, documentId: doc.id })),
    );
    expect(runs.filter((r) => r.documents.length > 0)).toHaveLength(1);
    expect((await status(doc.id)).status).toBe("ready");
  }, 60_000);

  it("marks the document failed on a permanent embedding error", async () => {
    const doc = await newDocument(bigDocumentText(2));
    await prepareDocument(db, doc);
    const run = await processPending({
      db,
      embed: fakeEmbedder({ failOnCall: 1, error: new PermanentEmbeddingError("400 bad input") }).embed,
      documentId: doc.id,
    });
    expect(run.documents[0].outcome).toBe("failed");
    expect(await status(doc.id)).toMatchObject({ status: "failed", error: "We couldn't index this document." });
  });

  it("re-running preparation replaces chunks instead of duplicating them", async () => {
    const doc = await newDocument(bigDocumentText(5));
    const first = await prepareDocument(db, doc);
    const second = await prepareDocument(db, doc);
    expect(second).toBe(first);
    const { count } = await db.from("document_chunks").select("id", { count: "exact", head: true }).eq("document_id", doc.id);
    expect(count).toBe(first);
  });

  it("rejects text with nothing to index", async () => {
    const doc = await newDocument("----- PAGE 1 -----\n\n   \n");
    await expect(prepareDocument(db, doc)).rejects.toThrow("no text to index");
  });
});

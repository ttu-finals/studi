import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import { geminiEmbed } from "@/lib/ingest/embed";
import { processPending } from "@/lib/ingest/process-batch";
import { prepareDocument } from "@/lib/ingest/start";
import { extractText } from "@/lib/pdf/extract";
import { ignoreCropBox } from "@/lib/pdf/ignore-crop-box";
import type { Source } from "@/lib/rag/types";

/**
 * Live end-to-end chat over HTTP: real sessions, real Gemini. Opt-in (uses API quota):
 *   pnpm build && pnpm start   (in another terminal, port 3000)
 *   RUN_GEMINI_LIVE=1 pnpm vitest run tests/chat.live.test.ts
 * Needs the local stack, GOOGLE_GENERATIVE_AI_API_KEY and the private sample2 PDF.
 */
const APP = process.env.APP_URL ?? "http://localhost:3000";
const PDF = path.join(__dirname, "golden", "private", "sample2", "source.pdf");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const enabled =
  process.env.RUN_GEMINI_LIVE === "1" &&
  existsSync(PDF) &&
  (await fetch(`${APP}/login`).then((r) => r.ok, () => false));

type User = { id: string; cookie: string };
type ChatReply = { status: number; headers: Headers; text: string; sources: Source[]; error?: string };

/** Signs a test user in through Supabase and returns the auth cookies the app expects. */
async function signIn(admin: SupabaseClient<Database>, email: string): Promise<User> {
  const { data: created, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
  const { data: link } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  const jar = new Map<string, string>();
  const ssr = createServerClient<Database>(url, publishable, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (cookies) => cookies.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
    },
  });
  const { error: otpError } = await ssr.auth.verifyOtp({ type: "magiclink", token_hash: link.properties!.hashed_token });
  if (otpError) throw otpError;
  return { id: created.user.id, cookie: [...jar].map(([n, v]) => `${n}=${v}`).join("; ") };
}

async function ask(user: User | null, conversationId: string, question: string): Promise<ChatReply> {
  const res = await fetch(`${APP}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(user ? { Cookie: user.cookie } : {}) },
    body: JSON.stringify({
      id: conversationId,
      message: { id: crypto.randomUUID(), role: "user", parts: [{ type: "text", text: question }] },
    }),
  });
  const body = await res.text();
  if (!res.ok) return { status: res.status, headers: res.headers, text: "", sources: [], error: JSON.parse(body).error };

  // UI message stream: server-sent events, one JSON part per "data:" line.
  let text = "";
  let sources: Source[] = [];
  let error: string | undefined;
  for (const line of body.split("\n")) {
    if (!line.startsWith("data: ") || line === "data: [DONE]") continue;
    const part = JSON.parse(line.slice(6));
    if (part.type === "text-delta") text += part.delta;
    if (part.type === "data-sources") sources = part.data.sources;
    if (part.type === "error") error = part.errorText;
  }
  return { status: res.status, headers: res.headers, text, sources, error };
}

describe.skipIf(!enabled)("live chat (HTTP, real Gemini)", () => {
  let admin: SupabaseClient<Database>;
  let alice: User;
  let bob: User;
  let aliceChat: string;
  let bobChat: string;

  beforeAll(async () => {
    admin = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
    alice = await signIn(admin, `alice-${crypto.randomUUID()}@test.local`);
    bob = await signIn(admin, `bob-${crypto.randomUUID()}@test.local`);

    // Alice has one processed document: the mutation-testing handout.
    const task = getDocument({ data: ignoreCropBox(new Uint8Array(readFileSync(PDF))) });
    const { text } = await extractText((await task.promise) as never);
    await task.destroy();
    const { data: doc } = await admin
      .from("documents")
      .insert({ user_id: alice.id, title: "Mutation Testing Handout", type: "handout", original_file_name: "h.pdf" })
      .select("id, type, text_path")
      .single();
    await admin.storage.from("documents").upload(doc!.text_path, new Blob([text], { type: "text/plain" }), { contentType: "text/plain" });
    await prepareDocument(admin, doc!);
    const run = await processPending({ db: admin, embed: geminiEmbed, documentId: doc!.id });
    expect(run.documents[0].outcome).toBe("ready");

    const conv = async (userId: string) =>
      (await admin.from("conversations").insert({ user_id: userId }).select("id").single()).data!.id;
    aliceChat = await conv(alice.id);
    bobChat = await conv(bob.id);
  }, 180_000);

  afterAll(async () => {
    for (const u of [alice, bob].filter(Boolean)) {
      const { data: files } = await admin.storage.from("documents").list(u.id);
      if (files?.length) await admin.storage.from("documents").remove(files.map((f) => `${u.id}/${f.name}`));
      await admin.auth.admin.deleteUser(u.id);
    }
  });

  it("answers from the user's documents with citations and sources", async () => {
    const reply = await ask(alice, aliceChat, "What is the mutation score?");
    console.log("Q1 →", reply.text.slice(0, 400), "\n  sources:", reply.sources.map((s) => s.n + ":" + s.title));
    expect(reply.status).toBe(200);
    expect(reply.error).toBeUndefined();
    expect(reply.sources.length).toBeGreaterThan(0);
    expect(reply.sources.every((s) => s.title === "Mutation Testing Handout")).toBe(true);
    expect(reply.text).toMatch(/\[\d+\]/);
    expect(reply.text.toLowerCase()).toContain("mutant");

    const { data: saved } = await admin.from("messages").select("role, sources").eq("conversation_id", aliceChat).order("created_at");
    expect(saved?.map((m) => m.role)).toEqual(["user", "assistant"]);
    expect((saved![1].sources as Source[]).length).toBe(reply.sources.length);
    const { data: conv } = await admin.from("conversations").select("title, title_is_auto").eq("id", aliceChat).single();
    expect(conv).toEqual({ title: "What is the mutation score?", title_is_auto: true });
  }, 90_000);

  it("handles a follow-up question using the conversation", async () => {
    const reply = await ask(alice, aliceChat, "How do you calculate it?");
    console.log("Q2 →", reply.text.slice(0, 400));
    expect(reply.status).toBe(200);
    expect(reply.sources.length).toBeGreaterThan(0);
    expect(reply.text.toLowerCase()).toMatch(/killed|kill/);
    const { count } = await admin.from("messages").select("id", { count: "exact", head: true }).eq("conversation_id", aliceChat);
    expect(count).toBe(4);
  }, 90_000);

  it("never shows another user's content", async () => {
    const reply = await ask(bob, bobChat, "What is the mutation score?");
    console.log("Bob →", reply.text.slice(0, 300));
    expect(reply.status).toBe(200);
    expect(reply.sources).toEqual([]);
    expect(reply.text).not.toMatch(/\[\d+\]/);

    // Bob can't post into Alice's conversation either.
    expect((await ask(bob, aliceChat, "hello")).status).toBe(404);
  }, 90_000);

  it("rejects signed-out and malformed requests", async () => {
    expect((await ask(null, aliceChat, "hi")).status).toBe(401);
    expect((await ask(alice, "not-a-uuid", "hi")).status).toBe(400);
    expect((await ask(alice, aliceChat, "x".repeat(4001))).status).toBe(400);
  });

  it("stops a Free user at the daily question limit, before calling the model", async () => {
    // Bob (Free: 15 a day) has used 1 question; use up the rest of the day.
    await admin.from("chat_requests").insert(Array.from({ length: 14 }, () => ({ user_id: bob.id })));
    const reply = await ask(bob, bobChat, "One more?");
    expect(reply.status).toBe(429);
    expect(Number(reply.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(reply.error).toMatch(/today's questions/);
  });

  it("still applies the 10-minute burst limit on Premium", async () => {
    await admin.from("profiles").update({ plan: "premium" }).eq("id", bob.id);
    // 15 so far; Premium allows 200 a day but only 20 per 10 minutes.
    await admin.from("chat_requests").insert(Array.from({ length: 5 }, () => ({ user_id: bob.id })));
    const reply = await ask(bob, bobChat, "One more?");
    expect(reply.status).toBe(429);
    expect(reply.error).toMatch(/Try again in/);
  });
});

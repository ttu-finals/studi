import { google } from "@ai-sdk/google";
import { createUIMessageStream, createUIMessageStreamResponse, streamText, toUIMessageStream } from "ai";
import { after, NextResponse } from "next/server";
import { geminiEmbed } from "@/lib/ingest/embed";
import { classifyChatError } from "@/lib/rag/errors";
import { buildInstructions, historyForModel, searchQueries, titleFromQuestion, toSources } from "@/lib/rag/prompt";
import { retrievePassages } from "@/lib/rag/retrieve";
import type { HistoryMessage, StudiUIMessage } from "@/lib/rag/types";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;

const CHAT_MODEL = process.env.GEMINI_CHAT_MODEL ?? "gemini-3.5-flash";
const MAX_QUESTION_CHARS = 4000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const fail = (status: number, error: string, headers?: HeadersInit) =>
  NextResponse.json({ error }, { status, headers });

export async function POST(request: Request) {
  // 1. Session
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return fail(401, "Please sign in again.");

  // 2. Input: the conversation id and only the newest message (history is loaded here)
  const body = (await request.json().catch(() => null)) as { id?: unknown; message?: StudiUIMessage } | null;
  const conversationId = typeof body?.id === "string" && UUID.test(body.id) ? body.id : null;
  const question =
    body?.message?.role === "user"
      ? body.message.parts
          ?.filter((p) => p.type === "text")
          .map((p) => p.text)
          .join("\n")
          .trim()
      : undefined;
  if (!conversationId || !question) return fail(400, "Send a question.");
  if (question.length > MAX_QUESTION_CHARS) return fail(400, `Questions can be up to ${MAX_QUESTION_CHARS} characters.`);

  // RLS: found only if it is the user's own conversation
  const { data: conversation } = await supabase
    .from("conversations")
    .select("id, title_is_auto")
    .eq("id", conversationId)
    .maybeSingle();
  if (!conversation) return fail(404, "Conversation not found.");

  // 3. Quota: the plan's daily limit, plus 20 questions / 10 minutes
  const { data: quota, error: quotaError } = await supabase.rpc("consume_chat_quota");
  if (quotaError) {
    console.error("chat: quota check failed:", quotaError.message);
    return fail(500, "Something went wrong. Please try again.");
  }
  if (quota[0]?.reason === "daily") {
    const wait = quota[0].retry_after_seconds;
    const hours = Math.ceil(wait / 3600);
    return NextResponse.json(
      {
        error: `You've used today's questions on your plan. More unlock in about ${hours} hour${hours === 1 ? "" : "s"}.`,
        upgrade: true,
      },
      { status: 429, headers: { "Retry-After": String(wait) } },
    );
  }
  if (!quota[0]?.allowed) {
    const wait = quota[0]?.retry_after_seconds ?? 60;
    return fail(429, `You've asked a lot of questions in a short time. Try again in ${Math.ceil(wait / 60)} minute(s).`, {
      "Retry-After": String(wait),
    });
  }

  const { data: recent } = await supabase
    .from("messages")
    .select("role, content")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(6);
  const history: HistoryMessage[] = (recent ?? []).reverse();

  // 4. Retrieval (query embedding + match_chunks under RLS)
  let passages;
  try {
    passages = await retrievePassages(supabase, geminiEmbed, searchQueries(question, history));
  } catch (err) {
    return modelFailure(err, "retrieval");
  }
  const sources = toSources(passages);

  // 5-6. Generate. consumeStream() lets the answer finish and be saved even if the tab closes.
  let markSaved!: () => void;
  const saved = new Promise<void>((resolve) => (markSaved = resolve));
  after(() => Promise.race([saved, new Promise((r) => setTimeout(r, maxDuration * 1000))]));

  const result = streamText({
    model: google(CHAT_MODEL),
    instructions: buildInstructions(passages),
    messages: [...historyForModel(history), { role: "user", content: question }],
    reasoning: "low", // keep thinking small so it doesn't eat the answer's token budget
    maxOutputTokens: 4096,
    maxRetries: 1,
    onError: ({ error }) => {
      console.error("chat: model stream error:", (error as Error)?.message);
      markSaved();
    },
    // 7. Save the answer with its sources
    onEnd: async ({ text, finishReason }) => {
      try {
        if (text.trim()) {
          const { error } = await supabase
            .from("messages")
            .insert({ conversation_id: conversationId, role: "assistant", content: text, sources });
          if (error) console.error("chat: saving answer failed:", error.message);
        }
        if (finishReason === "length") console.warn("chat: answer hit maxOutputTokens");
        await supabase.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId);
      } finally {
        markSaved();
      }
    },
  });
  result.consumeStream();

  // 8. Gemini errors (429 etc.) arrive before the first token: map them to a status code now.
  const started = await peek(result.stream);
  if ("error" in started) {
    markSaved();
    return modelFailure(started.error, "generation");
  }

  // The model is answering: record the question (and auto-title the chat on its first one).
  const { error: insertError } = await supabase
    .from("messages")
    .insert({ conversation_id: conversationId, role: "user", content: question });
  if (insertError) console.error("chat: saving question failed:", insertError.message);
  if (conversation.title_is_auto && history.length === 0) {
    await supabase.from("conversations").update({ title: titleFromQuestion(question) }).eq("id", conversationId);
  }

  const stream = createUIMessageStream<StudiUIMessage>({
    execute: ({ writer }) => {
      writer.write({ type: "start" });
      writer.write({ type: "data-sources", data: { sources } });
      writer.merge(toUIMessageStream({ stream: started.stream, sendStart: false }));
    },
    onError: (error) => {
      console.error("chat: stream failed:", (error as Error)?.message);
      return classifyChatError(error).message;
    },
  });
  return createUIMessageStreamResponse({ stream });
}

function modelFailure(err: unknown, stage: string) {
  const failure = classifyChatError(err);
  console.error(`chat: ${stage} failed (${failure.status}):`, (err as Error)?.message);
  return fail(failure.status, failure.message, failure.retryAfter ? { "Retry-After": String(failure.retryAfter) } : undefined);
}

/**
 * Reads the model stream up to its first real part. Returns the error if the stream fails
 * before producing anything; otherwise a stream that replays what was read, then continues.
 */
async function peek<T extends { type: string }>(
  source: ReadableStream<T>,
): Promise<{ stream: ReadableStream<T> } | { error: unknown }> {
  const reader = source.getReader();
  const buffered: T[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value.type === "error") {
      void reader.cancel();
      return { error: (value as unknown as { error: unknown }).error };
    }
    buffered.push(value);
    if (value.type !== "start" && value.type !== "start-step") break;
  }
  return {
    stream: new ReadableStream<T>({
      start(controller) {
        for (const part of buffered) controller.enqueue(part);
      },
      async pull(controller) {
        const { done, value } = await reader.read();
        if (done) controller.close();
        else controller.enqueue(value);
      },
      cancel(reason) {
        return reader.cancel(reason);
      },
    }),
  };
}

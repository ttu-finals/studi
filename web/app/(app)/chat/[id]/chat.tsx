"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState, useTransition } from "react";
import { ChevronLeft, CloudLightning, FileUp, Hourglass, Loader2, Pencil, Sparkles, Trash2, TriangleAlert, WifiOff } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { EmptyState } from "@/components/empty-state";
import { toast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useOnline } from "@/lib/hooks/use-online";
import { recoveredAnswer } from "@/lib/rag/messages";
import type { Source, StudiUIMessage } from "@/lib/rag/types";
import { deleteConversation, renameConversation, savedMessages } from "../actions";

/** Starting points for an empty chat: the questions students ask first. */
const STARTERS = [
  "Summarise the main topics in my documents",
  "Give me 5 likely exam questions with answers",
  "Explain the hardest concept in simple terms",
];

type Props = { id: string; title: string; initialMessages: StudiUIMessage[]; hasDocuments: boolean };

/** The fetch or the stream broke (no signal, Wi-Fi switch, phone asleep), not a server error. */
function isConnectionError(error: Error) {
  return (
    !navigator.onLine ||
    /failed to fetch|load failed|networkerror|network error|network connection was lost|terminated|err_network|err_internet/i.test(
      error.message,
    )
  );
}

/**
 * No new text for this long mid-answer means the stream has stalled (often a dead mobile
 * connection). Only while streaming: before the first word, a busy AI provider can
 * legitimately take this long, and a dead connection there surfaces as a fetch error.
 */
const STALL_MS = 30_000;
/** How long to look for an answer the server saved after the connection dropped. */
const RECOVER_FOR_MS = 60_000;
const RECOVER_EVERY_MS = 3_000;
/** The server records the question within seconds of starting; absent after this, it never arrived. */
const UNSENT_AFTER_MS = 15_000;

type Recovery = { question: string; questionsAsked: number; outcome: "pending" | "lost" | "unsent" };
type RecoveryPhase = "waiting" | "checking" | "lost" | "unsent";

/** Errors from /api/chat are JSON ({ error }) with a user-safe message. */
function errorText(error: Error) {
  // The server's own reason first: it holds even if the phone has since gone offline.
  try {
    const parsed = JSON.parse(error.message) as { error?: string };
    if (parsed.error) return parsed.error;
  } catch {
    // not JSON: a network failure or a mid-stream error message
  }
  if (isConnectionError(error)) return "You're offline. Check your connection and try again.";
  return error.message && error.message.length < 200 ? error.message : "Something went wrong. Please try again.";
}

/** The AI provider is overloaded (503 from /api/chat): temporary, worth a retry shortly. */
function isBusyError(error: Error) {
  return /busy right now/i.test(error.message);
}

/** The daily plan limit: offer Premium instead of a retry that would fail again. */
function wantsUpgrade(error: Error) {
  try {
    return (JSON.parse(error.message) as { upgrade?: boolean }).upgrade === true;
  } catch {
    return false;
  }
}

export function Chat({ id, title, initialMessages, hasDocuments }: Props) {
  const router = useRouter();
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  // Messages already on the page when it loaded don't animate in; new ones do.
  const [loadedIds] = useState(() => new Set(initialMessages.map((m) => m.id)));
  const online = useOnline();
  const [recovery, setRecovery] = useState<Recovery | null>(null);

  const { messages, setMessages, sendMessage, status, error, regenerate, stop, clearError } = useChat<StudiUIMessage>({
    id,
    messages: initialMessages,
    transport: new DefaultChatTransport({
      api: "/api/chat",
      // A lapsed session: go to sign-in and come back to this chat.
      fetch: async (input, init) => {
        const response = await fetch(input, init);
        // A full load, not router.push: drops the signed-out client's in-memory chat state.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        if (response.status === 401) window.location.assign(`/login?next=${encodeURIComponent(`/chat/${id}`)}`);
        return response;
      },
      // The server loads history itself; send only the new question.
      prepareSendMessagesRequest: ({ messages, id }) => ({ body: { id, message: messages[messages.length - 1] } }),
    }),
    // The first question renames the chat; refresh the sidebar.
    onFinish: () => router.refresh(),
    // A broken connection mid-answer: the server keeps writing and saves it, so recover it.
    onError: (e) => {
      if (isConnectionError(e)) startRecovery();
    },
  });

  const busy = status === "submitted" || status === "streaming";

  // Read by callbacks (onError, timers, events) that must see the latest messages.
  const messagesRef = useRef(messages);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  function startRecovery() {
    const current = messagesRef.current;
    const last = current.findLast((m) => m.role === "user");
    const question = (last?.parts ?? [])
      .filter((p) => p.type === "text")
      .map((p) => p.text)
      .join("");
    if (!question) return;
    setRecovery({ question, questionsAsked: current.filter((m) => m.role === "user").length, outcome: "pending" });
  }
  const onDropped = useEffectEvent(() => {
    void stop();
    startRecovery();
  });

  // Phones often don't error when the signal dies: the stream just stops. Treat silence as a drop.
  useEffect(() => {
    if (status !== "streaming") return;
    const timer = setTimeout(onDropped, STALL_MS);
    return () => clearTimeout(timer);
  }, [status, messages]);

  // Going offline while an answer streams: stop waiting on a dead request and say so now.
  useEffect(() => {
    if (!busy) return;
    window.addEventListener("offline", onDropped);
    return () => window.removeEventListener("offline", onDropped);
  }, [busy]);

  const finishRecovery = useEffectEvent((saved: StudiUIMessage[]) => {
    // Earlier messages are already on screen; only the recovered answer animates in.
    saved.slice(0, -1).forEach((m) => loadedIds.add(m.id));
    setMessages(saved);
    clearError();
    setRecovery(null);
    toast("Recovered your answer");
  });

  // The server keeps writing after a drop and saves the answer: once online, fetch it.
  const pending = recovery?.outcome === "pending";
  useEffect(() => {
    if (!recovery || recovery.outcome !== "pending" || !online) return;
    let cancelled = false;
    const started = Date.now();
    void (async () => {
      while (!cancelled) {
        const result = await savedMessages(id).catch(() => null);
        if (cancelled) return;
        if (result?.ok) {
          const { asked, answered } = recoveredAnswer(result.messages, recovery.question, recovery.questionsAsked);
          if (answered) return finishRecovery(result.messages);
          const elapsed = Date.now() - started;
          if (!asked && elapsed > UNSENT_AFTER_MS) return setRecovery({ ...recovery, outcome: "unsent" });
          if (elapsed > RECOVER_FOR_MS) return setRecovery({ ...recovery, outcome: asked ? "lost" : "unsent" });
        }
        await new Promise((r) => setTimeout(r, RECOVER_EVERY_MS));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [recovery, online, id]);
  const recoveryPhase: RecoveryPhase | null = !recovery
    ? null
    : pending
      ? online
        ? "checking"
        : "waiting"
      : (recovery.outcome as "lost" | "unsent");

  function retryAfterDrop() {
    setRecovery(null);
    clearError();
    void regenerate();
  }

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, status]);

  function ask(text: string) {
    if (!text || busy || !online || recovery) return;
    clearError();
    void sendMessage({ text });
    setInput("");
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    ask(input.trim());
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ChatHeader id={id} title={title} />

      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="mx-auto flex max-w-3xl flex-col gap-6">
          {messages.length === 0 &&
            (hasDocuments ? (
              <div className="flex flex-col items-center gap-5 py-6 text-center sm:py-12">
                <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-soft text-brand-ink">
                  <Sparkles className="size-6" />
                </span>
                <div className="flex flex-col gap-1">
                  <p className="font-semibold">What do you want to revise?</p>
                  <p className="text-sm text-muted-foreground">Answers come from your documents and cite the passages they use.</p>
                </div>
                <div className="stagger flex w-full max-w-md flex-col gap-2">
                  {STARTERS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => ask(q)}
                      className="rounded-xl border bg-card px-4 py-3 text-left text-sm transition hover:border-foreground/20 hover:bg-muted/60 active:scale-[0.98]"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <EmptyState
                icon={FileUp}
                title="Nothing to answer from yet"
                action={
                  <Button render={<Link href="/documents" />} nativeButton={false}>
                    Upload a PDF
                  </Button>
                }
              >
                Upload a past question, handout or notes. Once it&apos;s processed, ask away.
              </EmptyState>
            ))}

          {messages.map((m) => (
            <div key={m.id} className={loadedIds.has(m.id) ? undefined : "animate-in fade-in slide-in-from-bottom-2 duration-300"}>
              <MessageView message={m} />
            </div>
          ))}

          {status === "submitted" && (
            <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground animate-in fade-in">
              <span aria-hidden className="typing-dots flex items-center gap-1">
                <span />
                <span />
                <span />
              </span>
              Searching your documents…
            </p>
          )}

          {recoveryPhase && <RecoveryNotice phase={recoveryPhase} onRetry={retryAfterDrop} />}

          {error && !recovery && (
            <ChatErrorNotice
              message={errorText(error)}
              upgrade={wantsUpgrade(error)}
              busy={isBusyError(error)}
              onRetry={() => void regenerate()}
            />
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      <form onSubmit={submit} className="border-t p-3">
        <div className="mx-auto flex max-w-3xl items-end gap-2">
          <label htmlFor="question" className="sr-only">
            Your question
          </label>
          <textarea
            id="question"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
            }}
            rows={2}
            maxLength={4000}
            placeholder="Ask about your documents…"
            className="min-h-11 flex-1 resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          />
          {busy ? (
            <Button type="button" variant="outline" onClick={() => void stop()}>
              Stop
            </Button>
          ) : !online ? (
            <Button type="button" variant="outline" disabled>
              <WifiOff /> Offline
            </Button>
          ) : (
            <Button type="submit" disabled={!input.trim() || !!recovery}>
              Send
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}

/** A failed answer: the reason in plain words and the next step. */
function ChatErrorNotice({
  message,
  upgrade,
  busy,
  onRetry,
}: {
  message: string;
  upgrade: boolean;
  busy: boolean;
  onRetry: () => void;
}) {
  const Icon = upgrade ? Hourglass : busy ? CloudLightning : TriangleAlert;
  return (
    <div role="alert" className="flex items-start gap-3 rounded-2xl border bg-card p-4 text-sm animate-in fade-in slide-in-from-bottom-2 duration-300">
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-xl",
          busy || upgrade ? "bg-brand-soft text-brand-ink" : "bg-destructive/10 text-destructive",
        )}
      >
        <Icon className="size-4" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="font-medium">
          {upgrade ? "You've reached today's limit" : busy ? "Studi is very busy right now" : "Couldn't answer that"}
        </p>
        <p className="text-muted-foreground">{message}</p>
        {upgrade ? (
          <Button size="sm" className="mt-2 w-fit" render={<Link href="/account#plans" />} nativeButton={false}>
            See Premium
          </Button>
        ) : (
          <Button size="sm" variant="outline" className="mt-2 w-fit" onClick={onRetry}>
            Try again
          </Button>
        )}
      </div>
    </div>
  );
}

/** Shown under a cut-off answer while Studi fetches the saved one, or when it can't. */
function RecoveryNotice({ phase, onRetry }: { phase: RecoveryPhase; onRetry: () => void }) {
  const copy = {
    waiting: {
      title: "Connection lost",
      body: "Your answer is still being written. It will show up here when you're back online.",
    },
    checking: { title: "Reconnecting…", body: "Fetching the rest of your answer." },
    lost: { title: "This answer didn't finish", body: "Try again and Studi will answer from the start." },
    unsent: { title: "Your question didn't send", body: "The connection dropped before it reached Studi." },
  }[phase];
  const failed = phase === "lost" || phase === "unsent";
  return (
    <div
      role={failed ? "alert" : "status"}
      className="flex items-start gap-3 rounded-2xl border bg-card p-4 text-sm animate-in fade-in slide-in-from-bottom-2 duration-300"
    >
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-xl",
          failed ? "bg-destructive/10 text-destructive" : "bg-brand-soft text-brand-ink",
        )}
      >
        {phase === "checking" ? <Loader2 className="size-4 animate-spin" /> : <WifiOff className="size-4" />}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="font-medium">{copy.title}</p>
        <p className="text-muted-foreground">{copy.body}</p>
        {failed && (
          <Button size="sm" className="mt-2 w-fit" onClick={onRetry}>
            {phase === "unsent" ? "Send again" : "Try again"}
          </Button>
        )}
      </div>
    </div>
  );
}

function MessageView({ message }: { message: StudiUIMessage }) {
  const text = message.parts
    .filter((p) => p.type === "text")
    .map((p) => p.text)
    .join("");
  const sources = message.parts.find((p) => p.type === "data-sources")?.data.sources ?? [];

  if (message.role === "user") {
    return (
      <div className="ml-auto max-w-[85%] rounded-2xl bg-muted px-4 py-2 text-sm whitespace-pre-wrap">{text}</div>
    );
  }

  const cited = new Set([...text.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])));
  const shown = sources.filter((s) => cited.has(s.n));

  return (
    <div className="flex flex-col gap-3">
      <div className="prose-studi text-sm leading-relaxed">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{text || "…"}</ReactMarkdown>
      </div>
      {shown.length > 0 && <Sources sources={shown} />}
    </div>
  );
}

function Sources({ sources }: { sources: Source[] }) {
  return (
    <details className="rounded-lg border text-sm">
      <summary className="cursor-pointer px-3 py-2 text-muted-foreground">
        Sources ({sources.length})
      </summary>
      <ol className="flex flex-col gap-3 px-3 pb-3">
        {sources.map((s) => (
          <li key={s.n} className="flex flex-col gap-1">
            <span className="font-medium">
              [{s.n}] {s.title}
            </span>
            <span className="text-muted-foreground">{s.excerpt}</span>
          </li>
        ))}
      </ol>
    </details>
  );
}

function ChatHeader({ id, title }: { id: string; title: string }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(title);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function save(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await renameConversation(id, value);
      if (!result.ok) return setError(result.error);
      setError(null);
      setEditing(false);
      toast("Chat renamed");
      router.refresh();
    });
  }

  return (
    <div className="flex items-center justify-between gap-2 border-b px-4 py-2">
      {editing ? (
        <form onSubmit={save} className="flex flex-1 items-center gap-2">
          <label htmlFor="chat-title" className="sr-only">
            Chat title
          </label>
          <input
            id="chat-title"
            autoFocus
            value={value}
            maxLength={200}
            onChange={(e) => setValue(e.target.value)}
            className="h-8 flex-1 rounded-lg border border-input bg-background px-2.5 text-sm"
          />
          <Button size="sm" type="submit" disabled={pending}>
            Save
          </Button>
          <Button size="sm" type="button" variant="ghost" onClick={() => setEditing(false)}>
            Cancel
          </Button>
          {error && <span className="text-sm text-destructive">{error}</span>}
        </form>
      ) : (
        <>
          <div className="flex min-w-0 items-center gap-1">
            <Link
              href="/chat"
              transitionTypes={["nav-back"]}
              aria-label="All chats"
              className="-ml-2 flex shrink-0 items-center rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground md:hidden"
            >
              <ChevronLeft className="size-5" />
            </Link>
            <h1 className="truncate text-sm font-medium">{title}</h1>
          </div>
          <div className="flex shrink-0 gap-1">
            <Button
              size="sm"
              variant="ghost"
              aria-label="Rename chat"
              onClick={() => {
                setValue(title);
                setEditing(true);
              }}
            >
              <Pencil className="sm:hidden" />
              <span className="hidden sm:inline">Rename</span>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-label="Delete chat"
              disabled={pending}
              onClick={() => {
                if (!confirm("Delete this chat?")) return;
                startTransition(() => deleteConversation(id));
              }}
            >
              <Trash2 className="sm:hidden" />
              <span className="hidden sm:inline">Delete</span>
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

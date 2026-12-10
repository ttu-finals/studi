"use client";

import { type ReactNode, useEffect, useState } from "react";
import { ArrowLeft, FileText, MessageSquare, RotateCcw, Wifi } from "lucide-react";
import { MessageView } from "@/components/chat/message-view";
import { PdfReader } from "@/components/offline/pdf-reader";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getChat,
  getDocFile,
  getSyncedAt,
  libraryOwner,
  listChats,
  listDocs,
  type OfflineChat,
  type OfflineDoc,
} from "@/lib/offline/db";
import { formatBytes } from "@/lib/offline/use-offline-docs";
import { loadPdfjs } from "@/lib/pdf/browser";
import type { StudiUIMessage } from "@/lib/rag/types";
import { cn } from "@/lib/utils";

type Library = { chats: OfflineChat[]; docs: OfflineDoc[]; syncedAt: string | null };
type View = { kind: "list"; tab: "chats" | "docs" } | { kind: "chat"; id: string } | { kind: "doc"; id: string };

const TZ = "Africa/Accra";
const shortDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: TZ });
const syncedFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: TZ,
});

/** #chat=<id>, #doc=<id> or #docs: so the phone's back button works between views. */
function viewFromHash(): View {
  const [key, value] = location.hash.slice(1).split("=");
  if (key === "chat" && value) return { kind: "chat", id: value };
  if (key === "doc" && value) return { kind: "doc", id: value };
  return { kind: "list", tab: key === "docs" ? "docs" : "chats" };
}

/**
 * What a student can still read without a connection: recent chats and saved documents,
 * straight from this device. Shown by the offline page, which the service worker serves
 * for any page that can't load. Falls back to `empty` when nothing is saved.
 */
export function OfflineLibrary({ empty }: { empty: ReactNode }) {
  const [library, setLibrary] = useState<Library | null | "none">(null);
  const [view, setView] = useState<View>({ kind: "list", tab: "chats" });
  const [online, setOnline] = useState(false);

  useEffect(() => {
    // Loaded in a hidden frame by the app (see warmReader): fetch pdf.js so it's cached for offline.
    if (location.hash === "#warm") {
      void loadPdfjs()
        .then(() => window.parent.postMessage("studi:reader-warm", location.origin))
        .catch(() => {});
      return;
    }
    void (async () => {
      setView(viewFromHash());
      if (!("indexedDB" in window)) return setLibrary("none");
      try {
        if (!(await libraryOwner())) return setLibrary("none");
        const [chats, docs, syncedAt] = await Promise.all([listChats(), listDocs(), getSyncedAt()]);
        setLibrary(chats.length || docs.length ? { chats, docs, syncedAt } : "none");
      } catch {
        setLibrary("none");
      }
    })();
    const onHash = () => setView(viewFromHash());
    window.addEventListener("hashchange", onHash);
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  if (library === null) return <Skeleton className="h-64 w-full max-w-2xl rounded-2xl" />;
  if (library === "none") return <>{empty}</>;

  return (
    <div className="flex w-full max-w-2xl flex-col gap-4">
      {online && <BackOnline />}
      {view.kind === "list" && <LibraryList library={library} tab={view.tab} />}
      {view.kind === "chat" && <ChatView id={view.id} />}
      {view.kind === "doc" && <DocView doc={library.docs.find((d) => d.id === view.id)} />}
    </div>
  );
}

/** Back online: offer the live app, but never yank away what the student is reading. */
function BackOnline() {
  return (
    <div role="status" className="flex items-center gap-3 rounded-2xl border bg-card p-3 text-sm animate-in fade-in">
      <Wifi className="size-4 shrink-0 text-success" />
      <span className="flex-1">You&apos;re back online.</span>
      <Button size="sm" onClick={() => location.assign(location.pathname === "/offline" ? "/" : location.pathname)}>
        <RotateCcw /> Open Studi
      </Button>
    </div>
  );
}

function LibraryList({ library, tab }: { library: Library; tab: "chats" | "docs" }) {
  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">You&apos;re offline</h1>
        <p className="text-sm text-muted-foreground">
          You can still read what&apos;s saved on this phone.
          {library.syncedAt && <> Last updated {syncedFormat.format(new Date(library.syncedAt))}.</>}
        </p>
      </div>
      <div role="tablist" aria-label="Saved items" className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
        {(
          [
            ["chats", "Chats", library.chats.length],
            ["docs", "Documents", library.docs.length],
          ] as const
        ).map(([key, label, count]) => (
          <a
            key={key}
            role="tab"
            aria-selected={tab === key}
            href={`#${key}`}
            className={cn(
              "rounded-lg px-3 py-2 text-center text-sm font-medium transition",
              tab === key ? "bg-background shadow-sm" : "text-muted-foreground",
            )}
          >
            {label} <span className="text-muted-foreground tabular-nums">{count}</span>
          </a>
        ))}
      </div>

      {tab === "chats" &&
        (library.chats.length === 0 ? (
          <Empty>Chats you&apos;ve had appear here after you use Studi online.</Empty>
        ) : (
          <ul className="stagger divide-y overflow-hidden rounded-2xl border bg-card">
            {library.chats.map((c) => {
              const last = c.messages.at(-1);
              return (
                <li key={c.id}>
                  <a href={`#chat=${c.id}`} className="flex items-start gap-3 p-4 transition-colors active:bg-muted">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">
                      <MessageSquare className="size-5" />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate font-medium">{c.title}</span>
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          {shortDate.format(new Date(c.updatedAt))}
                        </span>
                      </span>
                      <span className="truncate text-sm text-muted-foreground">
                        {last ? `${last.role === "user" ? "You: " : ""}${plain(last.content)}` : ""}
                      </span>
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        ))}

      {tab === "docs" &&
        (library.docs.length === 0 ? (
          <Empty>
            Tap <strong>Save offline</strong> on a document while you&apos;re online and it will be here.
          </Empty>
        ) : (
          <ul className="stagger divide-y overflow-hidden rounded-2xl border bg-card">
            {library.docs.map((d) => (
              <li key={d.id}>
                <a href={`#doc=${d.id}`} className="flex items-center gap-3 p-4 transition-colors active:bg-muted">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                    <FileText className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{d.title}</span>
                    <span className="block text-xs text-muted-foreground">{formatBytes(d.bytes)}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        ))}
    </>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed bg-card p-6 text-center text-sm text-muted-foreground">{children}</p>;
}

function BackToList({ tab }: { tab: "chats" | "docs" }) {
  return (
    <a href={`#${tab}`} className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-4" /> Saved {tab === "chats" ? "chats" : "documents"}
    </a>
  );
}

function ChatView({ id }: { id: string }) {
  const [chat, setChat] = useState<OfflineChat | null | undefined>(undefined);
  useEffect(() => {
    void getChat(id).then((c) => setChat(c ?? null));
  }, [id]);

  if (chat === undefined) return <Skeleton className="h-64 rounded-2xl" />;
  if (chat === null) return <Missing tab="chats" what="chat" />;
  const messages: StudiUIMessage[] = chat.messages.map((m, i) => ({
    id: String(i),
    role: m.role,
    parts: [
      ...(m.role === "assistant" && m.sources.length ? [{ type: "data-sources" as const, data: { sources: m.sources } }] : []),
      { type: "text" as const, text: m.content },
    ],
  }));
  return (
    <div className="flex flex-col gap-4 animate-in fade-in slide-in-from-right-4 duration-300">
      <BackToList tab="chats" />
      <h1 className="text-lg font-semibold">{chat.title}</h1>
      <div className="flex flex-col gap-6">
        {messages.map((m) => (
          <MessageView key={m.id} message={m} />
        ))}
      </div>
      <p className="rounded-xl bg-muted/60 p-3 text-center text-xs text-muted-foreground">
        Read-only while you&apos;re offline. Ask a follow-up when you&apos;re back online.
      </p>
    </div>
  );
}

function DocView({ doc }: { doc: OfflineDoc | undefined }) {
  const [file, setFile] = useState<Blob | null | undefined>(undefined);
  useEffect(() => {
    if (!doc) return;
    void getDocFile(doc.id).then((f) => setFile(f ?? null));
  }, [doc]);

  if (!doc || file === null) return <Missing tab="docs" what="document" />;
  return (
    <div className="flex flex-col gap-4 animate-in fade-in slide-in-from-right-4 duration-300">
      <BackToList tab="docs" />
      <h1 className="text-lg font-semibold">{doc.title}</h1>
      {file ? <PdfReader file={file} /> : <Skeleton className="aspect-[1/1.414] w-full rounded-xl" />}
    </div>
  );
}

function Missing({ tab, what }: { tab: "chats" | "docs"; what: string }) {
  return (
    <div className="flex flex-col gap-4">
      <BackToList tab={tab} />
      <Empty>This {what} isn&apos;t saved on this phone.</Empty>
    </div>
  );
}

/** Answers are markdown; previews read better as plain text. */
function plain(text: string) {
  return text
    .replace(/[*_`#>]+/g, "")
    .replace(/\[(\d+)\]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

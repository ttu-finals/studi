"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { Source } from "@/lib/rag/types";
import {
  announceLibraryChange,
  listDocs,
  removeDocs,
  replaceChats,
  saveDoc,
  setSyncedAt,
  type OfflineChat,
  type OfflineDoc,
} from "./db";

type Client = SupabaseClient<Database>;

/** How many recent chats stay readable offline. Text only, so this is small (tens of KB). */
export const OFFLINE_CHATS = 30;

/** Event a page dispatches when a chat changed (an answer finished) so the copy refreshes. */
export const SYNC_CHATS = "studi:sync-chats";
export function requestChatSync() {
  window.dispatchEvent(new Event(SYNC_CHATS));
}

/** Refreshes the offline copies: the most recent chats, and drops saved PDFs whose document is gone. */
export async function syncLibrary(supabase: Client) {
  const [chats, docs] = await Promise.all([
    supabase
      .from("conversations")
      .select("id, title, updated_at, messages(role, content, sources, created_at)")
      .order("updated_at", { ascending: false })
      .order("created_at", { referencedTable: "messages", ascending: true })
      .limit(OFFLINE_CHATS),
    supabase.from("documents").select("id, status"),
  ]);
  if (chats.error || docs.error) throw new Error((chats.error ?? docs.error)!.message);

  const copies: OfflineChat[] = chats.data
    .filter((c) => c.messages.length > 0)
    .map((c) => ({
      id: c.id,
      title: c.title,
      updatedAt: c.updated_at,
      messages: c.messages.map((m) => ({
        role: m.role,
        content: m.content,
        sources: Array.isArray(m.sources) ? (m.sources as unknown as Source[]) : [],
      })),
    }));
  await replaceChats(copies);

  const ready = new Set(docs.data.filter((d) => d.status === "ready").map((d) => d.id));
  const saved = await listDocs();
  await removeDocs(saved.filter((d) => !ready.has(d.id)).map((d) => d.id));
  if (saved.length > 0) void warmReader();
  await setSyncedAt(new Date().toISOString());
  announceLibraryChange();
}

/** Downloads a document's PDF into the offline library. */
export async function saveDocOffline(
  supabase: Client,
  userId: string,
  doc: Pick<OfflineDoc, "id" | "title" | "type">,
) {
  const { data, error } = await supabase.storage.from("documents").download(`${userId}/${doc.id}.pdf`);
  if (error || !data) throw new Error(error?.message ?? "Download failed");
  await saveDoc({ ...doc, bytes: data.size, savedAt: new Date().toISOString() }, data);
  // Ask the browser not to evict the library under storage pressure (granted silently or ignored).
  void navigator.storage?.persist?.();
  void warmReader();
  announceLibraryChange();
}

export async function removeDocOffline(id: string) {
  await removeDocs([id]);
  announceLibraryChange();
}

/**
 * Makes sure the offline page can open PDFs without a connection. The service worker caches
 * /_next/static files as they're fetched, but each page has its own code-split files, so the
 * offline page itself loads pdf.js (in a hidden frame, once per deploy) while we're online.
 */
const WARM_KEY = "studi-offline-reader";
function warmReader() {
  const build = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";
  if (localStorage.getItem(WARM_KEY) === build || document.getElementById(WARM_KEY)) return;
  const frame = document.createElement("iframe");
  frame.id = WARM_KEY;
  frame.src = "/offline#warm";
  frame.hidden = true;
  frame.setAttribute("aria-hidden", "true");
  const finish = (ok: boolean) => {
    window.removeEventListener("message", onMessage);
    clearTimeout(timer);
    frame.remove();
    if (ok) localStorage.setItem(WARM_KEY, build);
  };
  const onMessage = (e: MessageEvent) => {
    if (e.origin === location.origin && e.data === "studi:reader-warm") finish(true);
  };
  const timer = setTimeout(() => finish(false), 30_000);
  window.addEventListener("message", onMessage);
  document.body.append(frame);
}

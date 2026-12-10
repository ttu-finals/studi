"use client";

import type { Source } from "@/lib/rag/types";

/**
 * Studi's offline library: copies of the signed-in student's recent chats and the PDFs they
 * chose to save, kept in this browser's IndexedDB. Tied to one user: switching accounts or
 * signing out wipes it, so a shared phone or lab computer doesn't keep someone else's notes.
 */

export type OfflineMessage = { role: "user" | "assistant"; content: string; sources: Source[] };
export type OfflineChat = { id: string; title: string; updatedAt: string; messages: OfflineMessage[] };
export type OfflineDoc = { id: string; title: string; type: string; bytes: number; savedAt: string };

const DB_NAME = "studi-offline";
const VERSION = 1;
type Store = "meta" | "chats" | "docs" | "files";

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore("meta");
      db.createObjectStore("chats", { keyPath: "id" });
      db.createObjectStore("docs", { keyPath: "id" });
      db.createObjectStore("files"); // doc id → PDF Blob, apart from docs so lists stay light
    };
    request.onsuccess = () => {
      const db = request.result;
      // Another tab deleting the database (sign out) closes this connection.
      db.onversionchange = () => {
        db.close();
        opening = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      opening = null;
      reject(request.error);
    };
  });
  return opening;
}

function done<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function tx<T>(stores: Store[], mode: IDBTransactionMode, run: (t: IDBTransaction) => Promise<T> | T): Promise<T> {
  const db = await open();
  const t = db.transaction(stores, mode);
  const finished = new Promise<void>((resolve, reject) => {
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error ?? new Error("Offline storage transaction aborted"));
  });
  const result = await run(t);
  await finished;
  return result;
}

const ALL: Store[] = ["meta", "chats", "docs", "files"];

/** The user the library belongs to, or null if it's empty. */
export async function libraryOwner(): Promise<string | null> {
  return (await tx(["meta"], "readonly", (t) => done(t.objectStore("meta").get("user")))) ?? null;
}

/** Makes the library this user's: a different user's copies are wiped first. */
export async function claimLibrary(userId: string) {
  await tx(ALL, "readwrite", async (t) => {
    const owner = await done(t.objectStore("meta").get("user"));
    if (owner === userId) return;
    for (const store of ALL) t.objectStore(store).clear();
    t.objectStore("meta").put(userId, "user");
  });
}

/** Signing out: nothing of this student stays on the device. */
export async function wipeLibrary() {
  opening = null;
  await new Promise<void>((resolve) => {
    const request = indexedDB.deleteDatabase(DB_NAME);
    request.onsuccess = request.onerror = request.onblocked = () => resolve();
  });
}

/** Replaces the saved chats with this list (the most recent ones). */
export async function replaceChats(chats: OfflineChat[]) {
  await tx(["chats"], "readwrite", (t) => {
    const store = t.objectStore("chats");
    store.clear();
    for (const chat of chats) store.put(chat);
  });
}

export async function listChats(): Promise<OfflineChat[]> {
  const all = await tx(["chats"], "readonly", (t) => done(t.objectStore("chats").getAll() as IDBRequest<OfflineChat[]>));
  return all.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getChat(id: string): Promise<OfflineChat | undefined> {
  return tx(["chats"], "readonly", (t) => done(t.objectStore("chats").get(id) as IDBRequest<OfflineChat | undefined>));
}

export async function saveDoc(doc: OfflineDoc, file: Blob) {
  await tx(["docs", "files"], "readwrite", (t) => {
    t.objectStore("docs").put(doc);
    t.objectStore("files").put(file, doc.id);
  });
}

export async function removeDocs(ids: string[]) {
  if (ids.length === 0) return;
  await tx(["docs", "files"], "readwrite", (t) => {
    for (const id of ids) {
      t.objectStore("docs").delete(id);
      t.objectStore("files").delete(id);
    }
  });
}

export async function listDocs(): Promise<OfflineDoc[]> {
  const all = await tx(["docs"], "readonly", (t) => done(t.objectStore("docs").getAll() as IDBRequest<OfflineDoc[]>));
  return all.sort((a, b) => a.title.localeCompare(b.title));
}

export async function getDocFile(id: string): Promise<Blob | undefined> {
  return tx(["files"], "readonly", (t) => done(t.objectStore("files").get(id) as IDBRequest<Blob | undefined>));
}

export async function setSyncedAt(at: string) {
  await tx(["meta"], "readwrite", (t) => void t.objectStore("meta").put(at, "syncedAt"));
}

export async function getSyncedAt(): Promise<string | null> {
  return (await tx(["meta"], "readonly", (t) => done(t.objectStore("meta").get("syncedAt")))) ?? null;
}

/** Tells open pages (document list, offline library) that saved items changed. */
export const LIBRARY_CHANGED = "studi:offline-library-changed";
export function announceLibraryChange() {
  window.dispatchEvent(new Event(LIBRARY_CHANGED));
}

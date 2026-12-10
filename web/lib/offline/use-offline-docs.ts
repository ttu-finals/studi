"use client";

import { useEffect, useState } from "react";
import { LIBRARY_CHANGED, listDocs, type OfflineDoc } from "./db";

/** The documents saved on this device, kept current as items are saved or removed. Null until read. */
export function useOfflineDocs() {
  const [docs, setDocs] = useState<Map<string, OfflineDoc> | null>(null);
  useEffect(() => {
    if (!("indexedDB" in window)) return;
    const load = () =>
      void listDocs()
        .then((list) => setDocs(new Map(list.map((d) => [d.id, d]))))
        .catch(() => setDocs(new Map()));
    load();
    window.addEventListener(LIBRARY_CHANGED, load);
    return () => window.removeEventListener(LIBRARY_CHANGED, load);
  }, []);
  return docs;
}

export function formatBytes(bytes: number) {
  return bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`;
}

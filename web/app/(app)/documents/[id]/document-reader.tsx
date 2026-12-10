"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, CloudOff } from "lucide-react";
import { OfflineToggle } from "@/components/offline/offline-toggle";
import { PdfReader } from "@/components/offline/pdf-reader";
import { Skeleton } from "@/components/ui/skeleton";
import type { DocumentType } from "@/lib/ingest/limits";
import { getDocFile } from "@/lib/offline/db";
import { formatBytes, useOfflineDocs } from "@/lib/offline/use-offline-docs";
import { createClient } from "@/lib/supabase/browser";

type Doc = { id: string; title: string; type: DocumentType };

/** The document's pages: the copy saved on this device if there is one, otherwise downloaded. */
export function DocumentReader({ doc, ready, userId }: { doc: Doc; ready: boolean; userId: string }) {
  const offline = useOfflineDocs();
  const saved = offline?.get(doc.id);
  const [file, setFile] = useState<Blob | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (offline === null) return; // wait to know whether a saved copy exists
    let cancelled = false;
    void (async () => {
      try {
        const local = saved ? await getDocFile(doc.id).catch(() => undefined) : undefined;
        if (local) return void (!cancelled && setFile(local));
        const { data, error } = await createClient().storage.from("documents").download(`${userId}/${doc.id}.pdf`);
        if (error || !data) throw new Error(error?.message ?? "Download failed");
        if (!cancelled) setFile(data);
      } catch (error) {
        console.error("Opening document failed:", error);
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
    // A saved copy appearing later doesn't need a reload: the file shown is the same.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offline === null, doc.id, userId]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Link
          href="/documents"
          transitionTypes={["nav-back"]}
          className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Documents
        </Link>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg font-semibold text-balance sm:text-xl">{doc.title}</h1>
            {saved && <p className="text-xs text-muted-foreground">Saved on this device · {formatBytes(saved.bytes)}</p>}
          </div>
          {ready && offline !== null && <OfflineToggle doc={doc} userId={userId} saved={!!saved} />}
        </div>
      </div>

      {failed ? (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl border bg-card px-6 py-12 text-center">
          <CloudOff className="size-7 text-muted-foreground" />
          <p className="font-medium">Couldn&apos;t open this document</p>
          <p className="max-w-xs text-sm text-muted-foreground">
            Check your connection and try again. Saved documents open without one.
          </p>
        </div>
      ) : file ? (
        <PdfReader file={file} />
      ) : (
        <Skeleton className="aspect-[1/1.414] w-full rounded-xl" />
      )}
    </div>
  );
}

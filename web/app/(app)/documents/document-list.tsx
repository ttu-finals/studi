"use client";

import { type ReactNode, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { FileText, Trash2 } from "lucide-react";
import { toast } from "@/components/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { DOCUMENT_TYPE_LABELS, type DocumentStatus, type DocumentType } from "@/lib/ingest/limits";
import { createClient } from "@/lib/supabase/browser";
import { OfflineToggle } from "@/components/offline/offline-toggle";
import { removeDocOffline } from "@/lib/offline/sync";
import { formatBytes, useOfflineDocs } from "@/lib/offline/use-offline-docs";
import type { OfflineDoc } from "@/lib/offline/db";
import { MASTERY_LABEL, type Mastery } from "@/lib/quiz/insights";
import { cn } from "@/lib/utils";
import { deleteDocument, startIngestion } from "./actions";

export type DocumentRow = {
  id: string;
  title: string;
  type: DocumentType;
  status: DocumentStatus;
  error: string | null;
  chunk_count: number;
  embedded_count: number;
  created_at: string;
};

const STATUS: Record<DocumentStatus, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  uploading: { label: "Uploading", variant: "outline" },
  queued: { label: "Queued", variant: "secondary" },
  processing: { label: "Indexing", variant: "secondary" },
  ready: { label: "Ready", variant: "default" },
  failed: { label: "Failed", variant: "destructive" },
};

/** Lists the user's documents and follows status/progress live through Supabase Realtime (RLS applies). */
type DocMastery = { mastery: number; level: Mastery };

export function DocumentList({
  initial,
  userId,
  empty,
  mastery = {},
}: {
  initial: DocumentRow[];
  userId: string;
  empty: ReactNode;
  /** Quiz mastery per document id, for documents that have been quizzed. */
  mastery?: Record<string, DocMastery>;
}) {
  const [docs, setDocs] = useState(initial);
  const [live, setLive] = useState(true);
  const offline = useOfflineDocs();

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`documents:${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "documents", filter: `user_id=eq.${userId}` },
        (payload) => {
          setDocs((current) => {
            if (payload.eventType === "DELETE") return current.filter((d) => d.id !== payload.old.id);
            const row = payload.new as DocumentRow;
            const rest = current.filter((d) => d.id !== row.id);
            return [row, ...rest].sort((a, b) => b.created_at.localeCompare(a.created_at));
          });
        },
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") setLive(true);
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") setLive(false);
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  if (docs.length === 0) return empty;

  const indexing = docs.some((d) => d.status === "queued" || d.status === "processing");
  return (
    <div className="flex flex-col gap-2">
      {!live && indexing && (
        <p role="status" className="text-sm text-muted-foreground">
          Live progress is paused. Refresh the page to see the latest status.
        </p>
      )}
      <ul className="stagger flex flex-col divide-y overflow-hidden rounded-2xl border bg-card">
        {docs.map((doc) => (
          <DocumentItem
            key={doc.id}
            doc={doc}
            userId={userId}
            saved={offline?.get(doc.id)}
            mastery={mastery[doc.id]}
            offlineReady={offline !== null}
            onRemoved={() => setDocs((d) => d.filter((x) => x.id !== doc.id))}
          />
        ))}
      </ul>
    </div>
  );
}

function DocumentItem({
  doc,
  userId,
  saved,
  mastery,
  offlineReady,
  onRemoved,
}: {
  doc: DocumentRow;
  userId: string;
  saved: OfflineDoc | undefined;
  mastery: DocMastery | undefined;
  offlineReady: boolean;
  onRemoved: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [actionError, setActionError] = useState<string | null>(null);
  const status = STATUS[doc.status];
  const indexing = doc.status === "queued" || doc.status === "processing";
  const percent = doc.chunk_count > 0 ? Math.round((doc.embedded_count / doc.chunk_count) * 100) : 0;

  function run(action: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) {
    setActionError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setActionError(result.error ?? "Something went wrong.");
      else after?.();
    });
  }

  return (
    <li className={cn("relative flex flex-col gap-2 p-4 transition-[opacity,background-color] has-[a:hover]:bg-muted/40", pending && "opacity-60")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
            <FileText className="size-5" />
          </span>
          <div className="min-w-0">
            {doc.status === "ready" ? (
              <Link
                href={`/documents/${doc.id}`}
                transitionTypes={["nav-forward"]}
                className="block truncate font-medium underline-offset-4 after:absolute after:inset-0 hover:underline"
              >
                {doc.title}
              </Link>
            ) : (
              <p className="truncate font-medium">{doc.title}</p>
            )}
            <p className="text-xs text-muted-foreground">
              {DOCUMENT_TYPE_LABELS[doc.type]}
              {saved && <> · Saved offline ({formatBytes(saved.bytes)})</>}
            </p>
            {mastery && (
              <p className="mt-0.5 flex items-center gap-1.5 text-xs">
                <span
                  aria-hidden
                  className={cn(
                    "size-1.5 rounded-full",
                    mastery.level === "strong" ? "bg-success" : mastery.level === "getting-there" ? "bg-amber-500" : "bg-brand",
                  )}
                />
                <span className="font-medium tabular-nums">{mastery.mastery}% mastery</span>
                <span className="text-muted-foreground">· {MASTERY_LABEL[mastery.level]}</span>
              </p>
            )}
          </div>
        </div>
        <div className="relative z-10 flex items-center gap-1.5 sm:gap-2">
          {doc.status === "ready" && offlineReady && (
            <OfflineToggle doc={doc} userId={userId} saved={!!saved} compact />
          )}
          <Badge key={doc.status} variant={status.variant} className="animate-in fade-in zoom-in-95 duration-300">
            {status.label}
          </Badge>
          {doc.status === "failed" && (
            <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => startIngestion(doc.id))}>
              Retry
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            aria-label={`Delete “${doc.title}”`}
            onClick={() => {
              if (confirm(`Delete “${doc.title}”?`)) run(
                  () => deleteDocument(doc.id),
                  () => {
                    onRemoved();
                    void removeDocOffline(doc.id);
                    toast("Document deleted");
                  },
                );
            }}
          >
            <Trash2 className="sm:hidden" />
            <span className="hidden sm:inline">Delete</span>
          </Button>
        </div>
      </div>

      {indexing && (
        <div className="flex flex-col gap-1">
          <Progress value={percent} aria-label={`Indexing ${doc.title}`} />
          <p className="text-xs text-muted-foreground">
            {doc.chunk_count > 0
              ? `${doc.embedded_count} of ${doc.chunk_count} passages indexed (${percent}%). Large documents can take a few minutes.`
              : "Waiting to start…"}
          </p>
        </div>
      )}
      {doc.status === "failed" && doc.error && <p className="text-sm text-destructive">{doc.error}</p>}
      {actionError && (
        <p role="alert" className="text-sm text-destructive">
          {actionError}
        </p>
      )}
    </li>
  );
}


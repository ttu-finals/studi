"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FileUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "cn";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { DOCUMENT_TYPES, DOCUMENT_TYPE_LABELS } from "@/lib/ingest/limits";
import { formatMegabytes, type PlanTier } from "@/lib/plans";
import { extractPdfInBrowser } from "@/lib/pdf/browser";
import { createClient } from "@/lib/supabase/browser";
import { createDocument, markExtractionFailed, startIngestion } from "./actions";

type Stage =
  | { kind: "idle" }
  | { kind: "working"; label: string; progress?: number }
  | { kind: "done" }
  | { kind: "error"; message: string; upgrade?: boolean };

async function looksLikePdf(file: File) {
  const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  return new TextDecoder().decode(head) === "%PDF-";
}

type Props = {
  plan: PlanTier;
  maxPdfBytes: number;
  /** Called after a successful upload (the dialog closes). */
  onDone?: () => void;
  /** Lets the dialog stay open while an upload is running. */
  onBusyChange?: (busy: boolean) => void;
};

export function UploadForm({ plan, maxPdfBytes, onDone, onBusyChange }: Props) {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>({ kind: "idle" });
  const [title, setTitle] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const busy = stage.kind === "working";
  useEffect(() => onBusyChange?.(busy), [busy, onBusyChange]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("file");
    const type = String(form.get("type") ?? "");

    if (!(file instanceof File) || file.size === 0) return setStage({ kind: "error", message: "Choose a PDF file." });
    if (file.size > maxPdfBytes) {
      return setStage(
        plan === "free"
          ? { kind: "error", upgrade: true, message: `On the Free plan PDFs can be up to ${formatMegabytes(maxPdfBytes)}. Premium allows up to 50 MB.` }
          : { kind: "error", message: `PDFs must be ${formatMegabytes(maxPdfBytes)} or smaller.` },
      );
    }
    if (!(await looksLikePdf(file))) return setStage({ kind: "error", message: "That file isn't a PDF." });

    setStage({ kind: "working", label: "Creating document…" });
    const created = await createDocument({ title: title.trim(), type, fileName: file.name, size: file.size });
    if (!created.ok) return setStage({ kind: "error", message: created.error, upgrade: created.upgrade });

    const storage = createClient().storage.from("documents");

    // The PDF goes straight to Storage, never through the app server.
    setStage({ kind: "working", label: "Uploading PDF…" });
    const pdfUpload = await storage.upload(created.pdfPath, file, { contentType: "application/pdf", upsert: true });
    if (pdfUpload.error) {
      await markExtractionFailed(created.id, "unreadable");
      return setStage({ kind: "error", message: "Upload failed. Please try again." });
    }

    setStage({ kind: "working", label: "Reading pages…", progress: 0 });
    let extracted: Awaited<ReturnType<typeof extractPdfInBrowser>>;
    try {
      extracted = await extractPdfInBrowser(file, ({ page, pages }) =>
        setStage({ kind: "working", label: `Reading page ${page} of ${pages}…`, progress: (page / pages) * 100 }),
      );
    } catch {
      await markExtractionFailed(created.id, "unreadable");
      return setStage({ kind: "error", message: "This PDF couldn't be read. It may be damaged or password-protected." });
    }
    if (!extracted.hasText) {
      await markExtractionFailed(created.id, "no_text");
      return setStage({ kind: "error", message: "This PDF has no selectable text (it may be a scan)." });
    }

    setStage({ kind: "working", label: "Saving text…" });
    const textUpload = await storage.upload(created.textPath, new Blob([extracted.text], { type: "text/plain" }), {
      contentType: "text/plain",
      upsert: true,
    });
    if (textUpload.error) {
      await markExtractionFailed(created.id, "unreadable");
      return setStage({ kind: "error", message: "Saving the text failed. Please try again." });
    }

    setStage({ kind: "working", label: "Starting processing…" });
    const started = await startIngestion(created.id);
    if (!started.ok) return setStage({ kind: "error", message: started.error, upgrade: started.upgrade });

    formRef.current?.reset();
    setTitle("");
    setFileName(null);
    setStage({ kind: "done" });
    router.refresh(); // updates the "documents used" line
    onDone?.();
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="flex flex-col gap-4">
      <label
        htmlFor="file"
        className={cn(
          "flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed p-6 text-center transition-colors",
          fileName ? "border-brand/50 bg-brand-soft/40" : "border-border hover:border-foreground/30 hover:bg-muted/40",
          busy && "pointer-events-none opacity-60",
        )}
      >
        <span className="flex size-11 items-center justify-center rounded-full bg-brand-soft text-brand-ink">
          <FileUp className="size-5" />
        </span>
        <span className="text-sm font-medium break-all">{fileName ?? "Choose a PDF"}</span>
        <span className="text-xs text-muted-foreground">
          {fileName ? "Tap to choose a different file" : `PDFs with selectable text, up to ${formatMegabytes(maxPdfBytes)}`}
        </span>
        <input
          id="file"
          name="file"
          type="file"
          accept="application/pdf,.pdf"
          required
          disabled={busy}
          className="sr-only"
          onChange={(e) => {
            const name = e.currentTarget.files?.[0]?.name ?? null;
            setFileName(name);
            if (name && !title) setTitle(name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").slice(0, 200));
          }}
        />
      </label>
      <div className="flex flex-col gap-2">
        <Label htmlFor="title">Title</Label>
        <Input
          id="title"
          name="title"
          required
          maxLength={200}
          disabled={busy}
          value={title}
          onChange={(e) => setTitle(e.currentTarget.value)}
          placeholder="e.g. Cell Biology, Week 3"
          className="h-11 rounded-xl text-base sm:text-sm"
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="type">Type</Label>
        <select
          id="type"
          name="type"
          required
          disabled={busy}
          defaultValue=""
          className="h-11 rounded-xl border border-input bg-background px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 sm:text-sm"
        >
          <option value="" disabled>
            Choose a type…
          </option>
          {DOCUMENT_TYPES.map((t) => (
            <option key={t} value={t}>
              {DOCUMENT_TYPE_LABELS[t]}
            </option>
          ))}
        </select>
      </div>

      {stage.kind === "working" && (
        <div className="flex flex-col gap-2" aria-live="polite">
          <p className="text-sm text-muted-foreground">{stage.label}</p>
          {stage.progress !== undefined && <Progress value={stage.progress} />}
        </div>
      )}
      {stage.kind === "error" && (
        <p role="alert" className="text-sm text-destructive">
          {stage.message}{" "}
          {stage.upgrade && (
            <Link href="/account#plans" className="font-medium text-brand-ink underline underline-offset-4">
              See Premium
            </Link>
          )}
        </p>
      )}
      {stage.kind === "done" && (
        <p className="text-sm text-muted-foreground" aria-live="polite">
          Uploaded. Indexing continues in your library. You can leave this page.
        </p>
      )}

      <Button type="submit" size="lg" disabled={busy} className="h-11 rounded-xl">
        {busy ? "Working…" : "Upload"}
      </Button>
    </form>
  );
}

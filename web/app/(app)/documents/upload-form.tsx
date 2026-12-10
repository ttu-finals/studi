"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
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

export function UploadForm({ plan, maxPdfBytes }: { plan: PlanTier; maxPdfBytes: number }) {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>({ kind: "idle" });
  const [title, setTitle] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const busy = stage.kind === "working";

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
    setStage({ kind: "done" });
    router.refresh(); // updates the "documents used" line
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="flex flex-col gap-4 rounded-2xl border bg-card p-4 sm:p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="file">PDF</Label>
          <Input
            id="file"
            name="file"
            type="file"
            accept="application/pdf,.pdf"
            required
            disabled={busy}
            onChange={(e) => {
              const name = e.currentTarget.files?.[0]?.name;
              if (name && !title) setTitle(name.replace(/\.pdf$/i, "").slice(0, 200));
            }}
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
            className="h-8 rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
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
      </div>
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
          placeholder="e.g. Cell Biology — Week 3"
        />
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
          Uploaded. Indexing continues below — you can leave this page.
        </p>
      )}

      <Button type="submit" disabled={busy} className="self-start">
        {busy ? "Working…" : "Upload"}
      </Button>
    </form>
  );
}

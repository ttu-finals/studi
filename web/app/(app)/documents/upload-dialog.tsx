"use client";

import Link from "next/link";
import { useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Plus, Sparkles, X } from "lucide-react";
import { cn } from "cn";
import { toast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import type { PlanTier } from "@/lib/plans";
import { UploadForm } from "./upload-form";

type Props = {
  plan: PlanTier;
  maxPdfBytes: number;
  maxDocuments: number;
  documentsUsed: number;
  /** "header": compact button; "empty": large call to action for an empty library. */
  variant?: "header" | "empty";
};

/** Bottom sheet on phones, centred dialog from sm up. Stays open while an upload runs. */
export function UploadDialog({ plan, maxPdfBytes, maxDocuments, documentsUsed, variant = "header" }: Props) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const atLimit = documentsUsed >= maxDocuments;

  return (
    <Dialog.Root open={open} onOpenChange={(next) => (busy && !next ? undefined : setOpen(next))} disablePointerDismissal={busy}>
      <Dialog.Trigger
        render={
          <Button
            size="lg"
            className={cn("h-10 rounded-xl px-4", variant === "empty" && "h-11 px-5")}
          />
        }
      >
        <Plus /> {variant === "empty" ? "Upload your first PDF" : "Upload"}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-navy/50 backdrop-blur-[2px] transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup
          className={cn(
            "fixed z-50 flex max-h-[92dvh] flex-col overflow-y-auto bg-background shadow-2xl outline-none",
            "inset-x-0 bottom-0 rounded-t-3xl px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))]",
            "transition-[transform,opacity] duration-250 ease-out data-ending-style:translate-y-full data-starting-style:translate-y-full",
            "sm:inset-auto sm:top-1/2 sm:left-1/2 sm:w-[min(32rem,calc(100vw-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:p-6",
            "sm:data-ending-style:-translate-y-1/2 sm:data-ending-style:scale-95 sm:data-ending-style:opacity-0 sm:data-starting-style:-translate-y-1/2 sm:data-starting-style:scale-95 sm:data-starting-style:opacity-0",
          )}
        >
          <div aria-hidden className="mx-auto mb-3 h-1.5 w-10 shrink-0 rounded-full bg-muted sm:hidden" />
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="text-lg font-semibold">Upload a document</Dialog.Title>
              <Dialog.Description className="text-sm text-muted-foreground">
                Past questions, handouts, one-pagers or manuals.
              </Dialog.Description>
            </div>
            <Dialog.Close
              disabled={busy}
              aria-label="Close"
              className="-mr-1 rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"
            >
              <X className="size-5" />
            </Dialog.Close>
          </div>

          {atLimit ? (
            <div className="flex flex-col gap-3 rounded-2xl bg-muted/60 p-4 text-sm">
              <p className="font-medium">Your library is full ({maxDocuments} documents).</p>
              <p className="text-muted-foreground">
                Delete a document you no longer need
                {plan === "free" ? ", or upgrade to Premium for up to 100 documents." : " to add another."}
              </p>
              {plan === "free" && (
                <Button
                  size="lg"
                  className="h-11 rounded-xl bg-brand text-brand-foreground hover:bg-brand/90"
                  render={<Link href="/account#plans" onClick={() => setOpen(false)} />}
                  nativeButton={false}
                >
                  <Sparkles /> See Premium
                </Button>
              )}
            </div>
          ) : (
            <UploadForm plan={plan} maxPdfBytes={maxPdfBytes} onBusyChange={setBusy} onDone={() => {
                setOpen(false);
                toast("Uploaded. Studi is reading it now.");
              }} />
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

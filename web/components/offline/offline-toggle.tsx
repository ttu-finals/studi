"use client";

import { useState } from "react";
import { ArrowDownToLine, CircleCheck, Loader2 } from "lucide-react";
import { toast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import type { DocumentType } from "@/lib/ingest/limits";
import { removeDocOffline, saveDocOffline } from "@/lib/offline/sync";
import { createClient } from "@/lib/supabase/browser";

/** Saves the PDF on this device for offline reading, or removes the saved copy. */
export function OfflineToggle({
  doc,
  userId,
  saved,
  compact = false,
}: {
  doc: { id: string; title: string; type: DocumentType };
  userId: string;
  saved: boolean;
  /** Icon only on phones (lists); the reader shows the label everywhere. */
  compact?: boolean;
}) {
  const [busy, setBusy] = useState(false);

  async function toggle() {
    setBusy(true);
    try {
      if (saved) {
        await removeDocOffline(doc.id);
        toast("Removed from this device");
      } else {
        await saveDocOffline(createClient(), userId, { id: doc.id, title: doc.title, type: doc.type });
        toast("Saved. You can read it offline.");
      }
    } catch (error) {
      console.error("Offline save failed:", error);
      toast(navigator.onLine ? "Couldn't save it. Check your storage and try again." : "You're offline. Save it when you're back online.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      size="sm"
      variant={saved ? "secondary" : "outline"}
      disabled={busy}
      aria-pressed={saved}
      aria-label={saved ? `Remove “${doc.title}” from this device` : `Save “${doc.title}” for offline reading`}
      onClick={() => void toggle()}
    >
      {busy ? <Loader2 className="animate-spin" /> : saved ? <CircleCheck className="text-success" /> : <ArrowDownToLine />}
      <span className={compact ? "hidden sm:inline" : undefined}>{saved ? "Saved offline" : "Save offline"}</span>
    </Button>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { CloudOff, RotateCcw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useOnline } from "@/lib/hooks/use-online";
import { cn } from "@/lib/utils";

/**
 * Shown by error.tsx files: what happened in plain words, a retry, and a way out. Never the
 * error's details; the digest is a reference the student can quote, matching the server log.
 */
export function ErrorState({ error, retry, what }: { error: unknown; retry: () => void; what: string }) {
  const online = useOnline();
  const digest = (error as { digest?: string } | null)?.digest;

  useEffect(() => {
    console.error(error);
  }, [error]);

  // Most failures on phones are a lost connection: retry on our own once it's back.
  const wasOffline = useRef(!online);
  useEffect(() => {
    if (!online) wasOffline.current = true;
    else if (wasOffline.current) {
      wasOffline.current = false;
      retry();
    }
  }, [online, retry]);

  const Icon = online ? TriangleAlert : CloudOff;
  return (
    <div role="alert" className="m-auto flex max-w-sm flex-col items-center gap-4 px-6 py-12 text-center animate-in fade-in duration-300">
      <span
        className={cn(
          "flex size-14 items-center justify-center rounded-2xl",
          online ? "bg-brand-soft text-brand-ink" : "bg-muted text-muted-foreground",
        )}
      >
        <Icon className="size-6" />
      </span>
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">{online ? `Couldn't load ${what}` : "You're offline"}</h2>
        <p className="text-sm text-muted-foreground">
          {online
            ? "Something went wrong on our side. It's usually temporary, so try again."
            : "Check your data or Wi-Fi. This page will reload by itself when you're back online."}
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={() => retry()} disabled={!online} className={online ? undefined : "hidden"}>
          <RotateCcw /> Try again
        </Button>
        {online ? (
          <Button variant="outline" render={<Link href="/" />} nativeButton={false}>
            Go home
          </Button>
        ) : (
          // A full page load on purpose: the service worker answers it with the offline library.
          <Button variant="outline" render={<a href="/offline" />} nativeButton={false}>
            Saved chats &amp; documents
          </Button>
        )}
      </div>
      {digest && online && <p className="text-xs text-muted-foreground">Reference: {digest}</p>}
    </div>
  );
}

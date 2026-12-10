import type { Metadata } from "next";
import { CloudOff } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { OfflineLibrary } from "@/components/offline/offline-library";
import { RetryButton } from "./retry-button";

export const metadata: Metadata = { title: "Offline · Studi" };

/**
 * Cached by the service worker and shown when a page can't load without a connection. It holds
 * nothing user-specific itself: the saved chats and documents come from this device's storage.
 */
export default function OfflinePage() {
  return (
    <main data-offline-page className="flex flex-1 flex-col items-center gap-8 bg-canvas px-4 pt-6 pb-10 sm:px-6 sm:pt-10">
      <Logo />
      <OfflineLibrary
        empty={
          <div className="flex max-w-sm flex-col items-center gap-4 pt-10 text-center">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <CloudOff className="size-6" />
            </span>
            <div className="flex flex-col gap-1">
              <h1 className="text-xl font-semibold">You&apos;re offline</h1>
              <p className="text-sm text-muted-foreground">
                Studi needs a connection to search your documents and answer questions. Check your data or Wi-Fi.
                This page reloads by itself when you&apos;re back.
              </p>
            </div>
            <RetryButton />
          </div>
        }
      />
    </main>
  );
}

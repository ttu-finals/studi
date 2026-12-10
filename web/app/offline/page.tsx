import type { Metadata } from "next";
import { RetryButton } from "./retry-button";

export const metadata: Metadata = { title: "Offline · Studi" };

/** Cached by the service worker and shown when a page can't load without a connection. */
export default function OfflinePage() {
  return (
    <main className="m-auto flex max-w-sm flex-col items-center gap-3 p-6 text-center">
      <h1 className="text-xl font-semibold">You&apos;re offline</h1>
      <p className="text-sm text-muted-foreground">
        Studi needs a connection to search your documents and answer questions. Check your connection and try again.
      </p>
      <RetryButton />
    </main>
  );
}

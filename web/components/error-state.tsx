"use client";

import { useEffect } from "react";
import { useOffline } from "next/offline";
import { Button } from "@/components/ui/button";

/** Shown by error.tsx files: a short message and a retry, never the error's details. */
export function ErrorState({ error, retry, what }: { error: unknown; retry: () => void; what: string }) {
  const offline = useOffline();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="m-auto flex max-w-md flex-col items-center gap-3 p-6 text-center">
      <h2 className="text-lg font-semibold">
        {offline ? "You're offline" : `Couldn't load ${what}`}
      </h2>
      <p className="text-sm text-muted-foreground">
        {offline
          ? "Studi will reload this when your connection is back."
          : "Something went wrong on our side. Please try again."}
      </p>
      <Button variant="outline" onClick={() => retry()}>
        Try again
      </Button>
    </div>
  );
}

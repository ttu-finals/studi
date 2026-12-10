"use client";

import { useEffect } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Reloads now, or by itself as soon as the connection comes back. */
export function RetryButton() {
  useEffect(() => {
    const reload = () => window.location.reload();
    window.addEventListener("online", reload);
    return () => window.removeEventListener("online", reload);
  }, []);
  return (
    <Button onClick={() => window.location.reload()}>
      <RotateCcw /> Try again
    </Button>
  );
}

"use client";

import { ErrorState } from "@/components/error-state";

// Inside the chat layout, so the conversation list stays usable.
export default function ChatError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorState error={error} retry={retry} what="this chat" />;
}

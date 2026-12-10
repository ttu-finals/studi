import type { UIMessage } from "ai";

/** A passage shown to the model and cited in the answer as [n]. Stored on assistant messages. */
export type Source = {
  n: number;
  documentId: string;
  title: string;
  chunkIndex: number;
  excerpt: string;
};

export type Passage = {
  id: number;
  documentId: string;
  title: string;
  chunkIndex: number;
  content: string;
  similarity: number;
};

/** useChat message type: text parts plus a persistent `data-sources` part on answers. */
export type StudiUIMessage = UIMessage<never, { sources: { sources: Source[] } }>;

export type HistoryMessage = { role: "user" | "assistant"; content: string };

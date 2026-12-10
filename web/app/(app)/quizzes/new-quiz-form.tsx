"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createQuiz } from "./actions";

type PickerDoc = { id: string; title: string; mastery: number | null };

/** Weakest document under 80% first; otherwise one not quizzed yet; otherwise the first. */
function suggested(documents: PickerDoc[]) {
  const quizzed = documents.filter((d) => d.mastery !== null).sort((a, b) => a.mastery! - b.mastery!);
  if (quizzed[0] && quizzed[0].mastery! < 80) return quizzed[0];
  return documents.find((d) => d.mastery === null) ?? quizzed[0] ?? documents[0];
}

export function NewQuizForm({ documents }: { documents: PickerDoc[] }) {
  const router = useRouter();
  const [documentId, setDocumentId] = useState(() => suggested(documents)?.id ?? "");
  const selected = documents.find((d) => d.id === documentId);
  const [pending, start] = useTransition();
  const [error, setError] = useState<{ message: string; upgrade?: boolean } | null>(null);

  if (documents.length === 0) return null;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    start(async () => {
      const result = await createQuiz(documentId);
      if (result.ok) router.push(`/quizzes/${result.id}`);
      else setError({ message: result.error, upgrade: result.upgrade });
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <Sparkles className="size-4 text-brand-ink" />
        <h2 className="font-semibold">New quiz</h2>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="quiz-document" className="text-sm font-medium">
          From document
        </label>
        <select
          id="quiz-document"
          value={documentId}
          onChange={(e) => setDocumentId(e.currentTarget.value)}
          disabled={pending}
          className="h-11 rounded-xl border border-input bg-background px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 sm:text-sm"
        >
          {documents.map((d) => (
            <option key={d.id} value={d.id}>
              {d.title}
              {d.mastery === null ? " · not quizzed yet" : ` · ${d.mastery}% mastery`}
            </option>
          ))}
        </select>
        {selected && (
          <p className="text-xs text-muted-foreground">
            {selected.mastery === null
              ? "You haven't been quizzed on this one yet."
              : selected.mastery < 80
                ? `You're at ${selected.mastery}% on this. A new quiz covers fresh questions from it.`
                : `You're strong on this (${selected.mastery}%). A new quiz keeps it fresh.`}
          </p>
        )}
      </div>
      {pending && (
        <p aria-live="polite" className="flex items-center gap-2 text-sm text-muted-foreground animate-in fade-in">
          <Loader2 className="size-4 animate-spin" /> Reading your notes and writing 10 questions. This takes about 20
          seconds…
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error.message}{" "}
          {error.upgrade && (
            <Link href="/account#plans" className="font-medium text-brand-ink underline underline-offset-4">
              See Premium
            </Link>
          )}
        </p>
      )}
      <Button type="submit" size="lg" disabled={pending || !documentId} className="h-11 rounded-xl sm:self-start sm:px-5">
        {pending ? (
          <>
            <Loader2 className="animate-spin" /> Writing quiz…
          </>
        ) : (
          "Create quiz"
        )}
      </Button>
    </form>
  );
}

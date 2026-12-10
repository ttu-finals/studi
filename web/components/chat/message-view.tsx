import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Source, StudiUIMessage } from "@/lib/rag/types";

/** One chat message: the question as a bubble, the answer as markdown with its cited sources. Used online and offline. */
export function MessageView({ message }: { message: StudiUIMessage }) {
  const text = message.parts
    .filter((p) => p.type === "text")
    .map((p) => p.text)
    .join("");
  const sources = message.parts.find((p) => p.type === "data-sources")?.data.sources ?? [];

  if (message.role === "user") {
    return (
      <div className="ml-auto max-w-[85%] rounded-2xl bg-muted px-4 py-2 text-sm whitespace-pre-wrap">{text}</div>
    );
  }

  const cited = new Set([...text.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])));
  const shown = sources.filter((s) => cited.has(s.n));

  return (
    <div className="flex flex-col gap-3">
      <div className="prose-studi text-sm leading-relaxed">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{text || "…"}</ReactMarkdown>
      </div>
      {shown.length > 0 && <Sources sources={shown} />}
    </div>
  );
}

function Sources({ sources }: { sources: Source[] }) {
  return (
    <details className="rounded-lg border text-sm">
      <summary className="cursor-pointer px-3 py-2 text-muted-foreground">
        Sources ({sources.length})
      </summary>
      <ol className="flex flex-col gap-3 px-3 pb-3">
        {sources.map((s) => (
          <li key={s.n} className="flex flex-col gap-1">
            <span className="font-medium">
              [{s.n}] {s.title}
            </span>
            <span className="text-muted-foreground">{s.excerpt}</span>
          </li>
        ))}
      </ol>
    </details>
  );
}


import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Source, StudiUIMessage } from "@/lib/rag/types";
import { createClient } from "@/lib/supabase/server";
import { Chat } from "./chat";

export default function ConversationPage({ params }: PageProps<"/chat/[id]">) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-muted-foreground">Loading chat…</p>}>
      <Conversation params={params} />
    </Suspense>
  );
}

async function Conversation({ params }: Pick<PageProps<"/chat/[id]">, "params">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const [{ data: conversation }, { data: rows }, { count: readyDocs }] = await Promise.all([
    supabase.from("conversations").select("id, title").eq("id", id).maybeSingle(),
    supabase.from("messages").select("id, role, content, sources").eq("conversation_id", id).order("created_at"),
    supabase.from("documents").select("id", { count: "exact", head: true }).eq("status", "ready"),
  ]);
  if (!conversation) notFound();

  const messages: StudiUIMessage[] = (rows ?? []).map((m) => ({
    id: String(m.id),
    role: m.role,
    parts: [
      ...(m.role === "assistant" && Array.isArray(m.sources) && m.sources.length
        ? [{ type: "data-sources" as const, data: { sources: m.sources as Source[] } }]
        : []),
      { type: "text" as const, text: m.content },
    ],
  }));

  return <Chat id={conversation.id} title={conversation.title} initialMessages={messages} hasDocuments={(readyDocs ?? 0) > 0} />;
}

import { notFound } from "next/navigation";
import type { Source, StudiUIMessage } from "@/lib/rag/types";
import { createClient } from "@/lib/supabase/server";
import { PageTransition, Reveal } from "@/components/motion/page-transition";
import { Skeleton } from "@/components/ui/skeleton";
import { Chat } from "./chat";

export default function ConversationPage({ params }: PageProps<"/chat/[id]">) {
  return (
    <PageTransition>
      <div className="flex min-h-0 flex-1 flex-col">
        <Reveal fallback={<ChatSkeleton />} className="flex min-h-0 flex-1 flex-col">
          <Conversation params={params} />
        </Reveal>
      </div>
    </PageTransition>
  );
}

async function Conversation({ params }: Pick<PageProps<"/chat/[id]">, "params">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const [conv, msgs, docs] = await Promise.all([
    supabase.from("conversations").select("id, title").eq("id", id).maybeSingle(),
    supabase.from("messages").select("id, role, content, sources").eq("conversation_id", id).order("created_at"),
    supabase.from("documents").select("id", { count: "exact", head: true }).eq("status", "ready"),
  ]);
  // A failed read must not look like a missing or empty chat: let error.tsx show it.
  const failed = conv.error ?? msgs.error ?? docs.error;
  if (failed) throw new Error(`Loading chat ${id} failed: ${failed.message}`);
  const conversation = conv.data;
  if (!conversation) notFound();
  const rows = msgs.data;
  const readyDocs = docs.count;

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

/** Header, a question and an answer, and the composer: the shape of a chat. */
function ChatSkeleton() {
  return (
    <>
      <div className="flex h-12 items-center border-b px-4">
        <Skeleton className="h-4 w-40" />
      </div>
      <div className="flex-1 px-4 py-6">
        <div className="mx-auto flex max-w-3xl flex-col gap-6">
          <Skeleton className="ml-auto h-9 w-2/3 rounded-2xl sm:w-1/3" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3.5 w-11/12" />
            <Skeleton className="h-3.5 w-3/4" />
          </div>
        </div>
      </div>
      <div className="border-t p-3">
        <Skeleton className="mx-auto h-14 max-w-3xl" />
      </div>
    </>
  );
}

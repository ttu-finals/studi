import { createClient } from "@/lib/supabase/server";
import { ConversationLinks, type ConversationSummary } from "./conversation-links";

/** Strips the most common markdown so previews read as plain text. */
function preview(text: string) {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[*_`#>]+/g, "")
    .replace(/\[(\d+)\]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 140);
}

export async function ConversationList({ variant }: { variant: "sidebar" | "page" }) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("conversations")
    .select("id, title, updated_at, messages(content, role, created_at)")
    .order("updated_at", { ascending: false })
    .order("created_at", { referencedTable: "messages", ascending: false })
    .limit(1, { referencedTable: "messages" })
    .limit(100);

  if (error) {
    console.error("Loading conversations failed:", error.message);
    return <p className="px-2 text-sm text-destructive">Couldn&apos;t load your chats.</p>;
  }

  const conversations: ConversationSummary[] = data.map((c) => {
    const last = c.messages[0];
    return {
      id: c.id,
      title: c.title,
      updatedAt: c.updated_at,
      preview: last ? `${last.role === "user" ? "You: " : ""}${preview(last.content)}` : null,
    };
  });
  // Grouping by day happens on the client; pass the server's clock so both render the same.
  return <ConversationLinks conversations={conversations} variant={variant} now={new Date().toISOString()} />;
}

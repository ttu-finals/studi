import { createClient } from "@/lib/supabase/server";
import { ConversationLinks } from "./conversation-links";

export async function ConversationList() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("conversations")
    .select("id, title")
    .order("updated_at", { ascending: false })
    .limit(100);

  if (error) {
    console.error("Loading conversations failed:", error.message);
    return <p className="px-2 text-sm text-destructive">Couldn&apos;t load your chats.</p>;
  }
  if (data.length === 0) {
    return <p className="px-2 text-sm text-muted-foreground">No chats yet.</p>;
  }
  return <ConversationLinks conversations={data} />;
}

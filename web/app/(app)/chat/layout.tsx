import { Suspense } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { newChat } from "./actions";
import { ConversationList } from "./conversation-list";

/**
 * Desktop: chat list in a sidebar beside the open chat.
 * Phones: no sidebar. /chat is the full list and an open chat has a back button to it.
 */
export default function ChatLayout({ children }: LayoutProps<"/chat">) {
  return (
    <div className="-m-4 flex min-h-[calc(100dvh-8.5rem-env(safe-area-inset-bottom))] flex-col md:min-h-[calc(100dvh-3.5rem)] md:flex-row">
      <aside className="hidden shrink-0 flex-col gap-3 border-r bg-background p-3 md:flex md:w-72">
        <form action={newChat}>
          <Button type="submit" className="h-10 w-full rounded-xl">
            <Plus /> New chat
          </Button>
        </form>
        <div className="flex-1 overflow-y-auto">
          <Suspense fallback={<p className="px-2 text-sm text-muted-foreground">Loading chats…</p>}>
            <ConversationList variant="sidebar" />
          </Suspense>
        </div>
      </aside>
      <section className="flex min-w-0 flex-1 flex-col">{children}</section>
    </div>
  );
}

import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { newChat } from "./actions";
import { ConversationList } from "./conversation-list";

export default function ChatLayout({ children }: LayoutProps<"/chat">) {
  return (
    <div className="-m-4 flex min-h-[calc(100dvh-3.5rem)] flex-col md:flex-row">
      <aside className="flex shrink-0 flex-col gap-3 border-b p-3 md:w-64 md:border-r md:border-b-0">
        <form action={newChat}>
          <Button type="submit" className="w-full">
            New chat
          </Button>
        </form>
        <Suspense fallback={<p className="px-2 text-sm text-muted-foreground">Loading chats…</p>}>
          <ConversationList />
        </Suspense>
      </aside>
      <section className="flex min-w-0 flex-1 flex-col">{children}</section>
    </div>
  );
}

import { Suspense } from "react";
import { Plus } from "lucide-react";
import { SubmitButton } from "@/components/submit-button";
import { Skeleton } from "@/components/ui/skeleton";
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
          <SubmitButton className="h-10 w-full rounded-xl" pendingLabel="Opening…">
            <Plus /> New chat
          </SubmitButton>
        </form>
        <div className="flex-1 overflow-y-auto">
          <Suspense fallback={<SidebarSkeleton />}>
            <ConversationList variant="sidebar" />
          </Suspense>
        </div>
      </aside>
      <section className="flex min-w-0 flex-1 flex-col">{children}</section>
    </div>
  );
}

function SidebarSkeleton() {
  return (
    <div aria-busy className="flex flex-col gap-3 px-2 pt-1">
      <Skeleton className="h-3 w-12" />
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="flex flex-col gap-1.5 py-1">
          <Skeleton className="h-3.5 w-4/5" />
          <Skeleton className="h-3 w-3/5" />
        </div>
      ))}
    </div>
  );
}

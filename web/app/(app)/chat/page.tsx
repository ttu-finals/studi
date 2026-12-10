import Link from "next/link";
import { Suspense } from "react";
import { MessageSquarePlus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { newChat } from "./actions";
import { ConversationList } from "./conversation-list";

export default function ChatIndexPage() {
  return (
    <>
      {/* Phones: the chat list is the page. */}
      <div className="flex flex-col gap-4 p-4 md:hidden">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold">Chats</h1>
          <form action={newChat}>
            <Button type="submit" size="lg" className="h-10 rounded-xl px-4">
              <Plus /> New chat
            </Button>
          </form>
        </div>
        <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl border bg-card" aria-busy />}>
          <ConversationList variant="page" />
        </Suspense>
        <Intro />
      </div>

      {/* Desktop: the list is in the sidebar; this is the empty main pane. */}
      <div className="m-auto hidden max-w-md flex-col items-center gap-4 p-6 text-center md:flex">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-brand-soft text-brand-ink">
          <MessageSquarePlus className="size-7" />
        </span>
        <h1 className="text-xl font-semibold">Pick a chat or start a new one</h1>
        <Intro />
        <form action={newChat}>
          <Button type="submit" size="lg" className="h-10 rounded-xl px-5">
            <Plus /> New chat
          </Button>
        </form>
      </div>
    </>
  );
}

function Intro() {
  return (
    <p className="text-center text-sm text-muted-foreground">
      Answers come only from the documents you&apos;ve{" "}
      <Link href="/documents" className="underline underline-offset-4">
        uploaded
      </Link>
      , with the passages they used.
    </p>
  );
}

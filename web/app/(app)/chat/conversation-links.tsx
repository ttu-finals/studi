"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { cn } from "@/lib/utils";

export function ConversationLinks({ conversations }: { conversations: { id: string; title: string }[] }) {
  const { id } = useParams<{ id?: string }>();
  return (
    <nav aria-label="Chats" className="flex max-h-48 flex-col gap-0.5 overflow-y-auto md:max-h-none">
      {conversations.map((c) => (
        <Link
          key={c.id}
          href={`/chat/${c.id}`}
          aria-current={c.id === id ? "page" : undefined}
          className={cn(
            "truncate rounded-md px-2 py-1.5 text-sm hover:bg-muted",
            c.id === id && "bg-muted font-medium",
          )}
        >
          {c.title}
        </Link>
      ))}
    </nav>
  );
}

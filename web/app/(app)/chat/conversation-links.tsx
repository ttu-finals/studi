"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { MessageSquare, Search } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { cn } from "@/lib/utils";

export type ConversationSummary = { id: string; title: string; updatedAt: string; preview: string | null };

const TZ = "Africa/Accra";
const dayKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ }); // YYYY-MM-DD
const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: TZ });
const shortDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: TZ });

type Group = "Today" | "Yesterday" | "Previous 7 days" | "Earlier";

function describe(updatedAt: string, now: Date): { group: Group; when: string } {
  const at = new Date(updatedAt);
  const days = Math.round((Date.parse(dayKey(now)) - Date.parse(dayKey(at))) / 86_400_000);
  if (days <= 0) return { group: "Today", when: time.format(at) };
  if (days === 1) return { group: "Yesterday", when: "Yesterday" };
  if (days < 7) return { group: "Previous 7 days", when: weekday.format(at) };
  return { group: "Earlier", when: shortDate.format(at) };
}

export function ConversationLinks({
  conversations,
  variant,
  now,
}: {
  conversations: ConversationSummary[];
  variant: "sidebar" | "page";
  now: string;
}) {
  const { id } = useParams<{ id?: string }>();
  const [query, setQuery] = useState("");

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const nowDate = new Date(now);
    const out = new Map<Group, (ConversationSummary & { when: string })[]>();
    for (const c of conversations) {
      if (q && !c.title.toLowerCase().includes(q) && !c.preview?.toLowerCase().includes(q)) continue;
      const { group, when } = describe(c.updatedAt, nowDate);
      out.set(group, [...(out.get(group) ?? []), { ...c, when }]);
    }
    return [...out.entries()];
  }, [conversations, query, now]);

  if (conversations.length === 0) {
    return variant === "page" ? (
      <EmptyState icon={MessageSquare} title="No chats yet">
        Tap New chat and ask anything about your documents.
      </EmptyState>
    ) : (
      <p className="px-2 text-sm text-muted-foreground">No chats yet.</p>
    );
  }

  const page = variant === "page";
  return (
    <div className="flex flex-col gap-3">
      {conversations.length > 5 && (
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.currentTarget.value)}
            placeholder="Search chats"
            aria-label="Search chats"
            className={cn(
              "w-full rounded-xl border border-input bg-background pr-3 pl-9 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30",
              page ? "h-11 text-base" : "h-9 text-sm",
            )}
          />
        </div>
      )}

      <nav aria-label="Chats" className="flex flex-col gap-4">
        {groups.length === 0 && <p className="px-2 text-sm text-muted-foreground">No chats match “{query}”.</p>}
        {groups.map(([group, items]) => (
          <section key={group} className="flex flex-col gap-1">
            <h3 className="px-2 text-xs font-medium text-muted-foreground">{group}</h3>
            <ul className={cn("flex flex-col", page && "stagger divide-y overflow-hidden rounded-2xl border bg-card")}>
              {items.map((c) => {
                const active = c.id === id;
                return (
                  <li key={c.id}>
                    <Link
                      href={`/chat/${c.id}`}
                      aria-current={active ? "page" : undefined}
                      transitionTypes={page ? ["nav-forward"] : undefined}
                      className={cn(
                        "flex items-start gap-3 transition-colors hover:bg-muted/60 active:bg-muted",
                        page ? "p-4" : "rounded-lg px-2 py-2",
                        active && "bg-muted",
                      )}
                    >
                      {page && (
                        <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">
                          <MessageSquare className="size-5" />
                        </span>
                      )}
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className={cn("truncate", page ? "font-medium" : "text-sm", active && "font-medium")}>{c.title}</span>
                          <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">{c.when}</span>
                        </span>
                        <span className={cn("truncate text-muted-foreground", page ? "text-sm" : "text-xs")}>
                          {c.preview ?? "No messages yet"}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </nav>
    </div>
  );
}

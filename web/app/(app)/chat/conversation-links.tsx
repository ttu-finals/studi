"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { MessageSquare, Search, EllipsisVertical, Pencil, Pin, CheckCircle2, Archive, Trash2, RotateCcw } from "lucide-react";
import { renameConversation, deleteConversation, setConversationFlag } from "./actions";
import { toast } from "@/components/toast";
import { EmptyState } from "@/components/empty-state";
import { cn } from "@/lib/utils";

export type ConversationSummary = { id: string; title: string; updatedAt: string; preview: string | null; isPinned: boolean; isCompleted: boolean; isArchived: boolean };

const TZ = "Africa/Accra";
const dayKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ }); // YYYY-MM-DD
const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: TZ });
const shortDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: TZ });

type Group = "Pinned" | "Today" | "Yesterday" | "Previous 7 days" | "Earlier";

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
  const [view, setView] = useState<"active" | "completed" | "archived">("active");

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const nowDate = new Date(now);
    const out = new Map<Group, (ConversationSummary & { when: string })[]>();
    for (const c of conversations) {
      if (q && !c.title.toLowerCase().includes(q) && !c.preview?.toLowerCase().includes(q)) continue;
      if (view === "archived" ? !c.isArchived : c.isArchived || (view === "completed" ? !c.isCompleted : c.isCompleted)) continue;
      const { group, when } = c.isPinned && view === "active" ? { group: "Pinned" as Group, when: "" } : describe(c.updatedAt, nowDate);
      out.set(group, [...(out.get(group) ?? []), { ...c, when }]);
    }
    return [...out.entries()].sort(([a], [b]) => a === "Pinned" ? -1 : b === "Pinned" ? 1 : 0);
  }, [conversations, query, now, view]);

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
      <div className="flex flex-wrap gap-1 px-2" aria-label="Conversation filters">
        {(["active", "completed", "archived"] as const).map((v) => (
          <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={cn("rounded-md px-2 py-1 text-xs capitalize hover:bg-muted", view === v && "bg-muted font-medium")}>{v}</button>
        ))}
      </div>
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
        {groups.length === 0 && <p className="px-2 text-sm text-muted-foreground">{query ? `No chats match “${query}”.` : `No ${view} chats.`}</p>}
        {groups.map(([group, items]) => (
          <section key={group} className="flex flex-col gap-1">
            <h3 className="px-2 text-xs font-medium text-muted-foreground">{group}</h3>
            <ul className={cn("flex flex-col", page && "stagger divide-y overflow-hidden rounded-2xl border bg-card")}>
              {items.map((c) => {
                const active = c.id === id;
                return (
                  <li key={c.id} className="flex items-center gap-1">
                    <Link
                      href={`/chat/${c.id}`}
                      aria-current={active ? "page" : undefined}
                      transitionTypes={page ? ["nav-forward"] : undefined}
                      className={cn(
                        "flex min-w-0 flex-1 items-start gap-3 transition-colors hover:bg-muted/60 active:bg-muted",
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
                    <ConversationMenu conversation={c} />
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

/** Actions are separate from the navigation link so keyboard and pointer users can use both. */
function ConversationMenu({ conversation: c }: { conversation: ConversationSummary }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(c.title);
  const [pending, startTransition] = useTransition();
  const [position, setPosition] = useState({ top: 0, right: 0 });

  function flag(key: "is_pinned" | "is_completed" | "is_archived", value: boolean) {
    setOpen(false);
    startTransition(async () => {
      const result = await setConversationFlag(c.id, key, value);
      if (!result.ok) return toast(result.error, "error");
      toast("Chat updated");
      router.refresh();
    });
  }

  function rename(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await renameConversation(c.id, title);
      if (!result.ok) return toast(result.error, "error");
      setEditing(false);
      toast("Chat renamed");
      router.refresh();
    });
  }

  return (
    <div className="relative shrink-0" onBlur={(e) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
    }} onKeyDown={(e) => { if (e.key === "Escape") { setOpen(false); setEditing(false); } }}>
      <button type="button" aria-label={`Actions for ${c.title}`} aria-expanded={open} disabled={pending} onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setPosition({ top: Math.max(8, Math.min(rect.bottom, window.innerHeight - 240)), right: Math.max(8, window.innerWidth - rect.right) });
        setOpen(!open);
      }} className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
        <EllipsisVertical className="size-4" />
      </button>
      {open && (
        <div style={position} className="fixed z-50 min-w-44 rounded-xl border bg-popover p-1 text-popover-foreground shadow-lg">
          <MenuItem icon={<Pencil />} label="Rename" onClick={() => { setTitle(c.title); setOpen(false); setEditing(true); }} />
          <MenuItem icon={<Pin />} label={c.isPinned ? "Unpin" : "Pin"} onClick={() => flag("is_pinned", !c.isPinned)} />
          <MenuItem icon={<CheckCircle2 />} label={c.isCompleted ? "Reopen" : "Mark as done"} onClick={() => flag("is_completed", !c.isCompleted)} />
          <MenuItem icon={c.isArchived ? <RotateCcw /> : <Archive />} label={c.isArchived ? "Restore" : "Archive"} onClick={() => flag("is_archived", !c.isArchived)} />
          <MenuItem icon={<Trash2 />} label="Delete" danger onClick={() => {
            setOpen(false);
            if (confirm("Permanently delete this chat?")) startTransition(() => deleteConversation(c.id));
          }} />
        </div>
      )}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setEditing(false)}>
          <form role="dialog" aria-modal="true" aria-label="Rename chat" onClick={(e) => e.stopPropagation()} onSubmit={rename} className="flex w-full max-w-sm flex-col gap-3 rounded-xl border bg-background p-4 shadow-lg">
            <label htmlFor={`rename-${c.id}`} className="font-medium">Rename chat</label>
            <input id={`rename-${c.id}`} autoFocus required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} className="rounded-lg border bg-background p-2" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(false)} className="rounded-lg px-3 py-2 hover:bg-muted">Cancel</button>
              <button type="submit" disabled={pending} className="rounded-lg bg-primary px-3 py-2 text-primary-foreground">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function MenuItem({ icon, label, onClick, danger = false }: { icon: React.ReactNode; label: string; onClick: () => void; danger?: boolean }) {
  return <button type="button" onClick={onClick} className={cn("flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-muted focus-visible:bg-muted", danger && "text-destructive")}><span className="[&_svg]:size-4">{icon}</span>{label}</button>;
}

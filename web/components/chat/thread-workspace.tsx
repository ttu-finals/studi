// "use client";

// import { useMemo, useRef, useState } from "react";
// import {
//   CheckCircle2,
//   Download,
//   FileUp,
//   ImagePlus,
//   Link2,
//   MoreVertical,
//   Paperclip,
//   Pencil,
//   Pin,
//   Plus,
//   Search,
//   Send,
//   Share2,
//   Trash2,
//   WifiOff,
//   X,
// } from "lucide-react";
// import { MessageView, type ThreadAttachmentDraft, type ThreadSummary } from "./message-view";
// import type { StudiUIMessage } from "@/lib/rag/types";

// type ThreadWorkspaceProps = {
//   threads: ThreadSummary[];
//   activeThreadId: string;
//   messages: StudiUIMessage[];
//   isSending?: boolean;
//   onSelectThread: (id: string) => void;
//   onCreateThread: () => void;
//   onRenameThread: (id: string, title: string) => void;
//   onTogglePin: (id: string) => void;
//   onToggleDone: (id: string) => void;
//   onDeleteThread: (id: string) => void;
//   onShareThread: (id: string) => Promise<string | null>;
//   onExportPdf: (id: string) => void;
//   onSaveOffline: (id: string) => void;
//   onSendMessage: (payload: { text: string; attachments: ThreadAttachmentDraft[] }) => void;
// };

// export function ThreadWorkspace({
//   threads,
//   activeThreadId,
//   messages,
//   isSending = false,
//   onSelectThread,
//   onCreateThread,
//   onRenameThread,
//   onTogglePin,
//   onToggleDone,
//   onDeleteThread,
//   onShareThread,
//   onExportPdf,
//   onSaveOffline,
//   onSendMessage,
// }: ThreadWorkspaceProps) {
//   const [query, setQuery] = useState("");
//   const [openMenuId, setOpenMenuId] = useState<string | null>(null);
//   const [renamingId, setRenamingId] = useState<string | null>(null);
//   const [renameDraft, setRenameDraft] = useState("");
//   const [shareUrl, setShareUrl] = useState<string | null>(null);

//   const [prompt, setPrompt] = useState("");
//   const [attachMenuOpen, setAttachMenuOpen] = useState(false);
//   const [linkInputOpen, setLinkInputOpen] = useState(false);
//   const [linkUrl, setLinkUrl] = useState("");
//   const [attachments, setAttachments] = useState<ThreadAttachmentDraft[]>([]);

//   const fileInputRef = useRef<HTMLInputElement>(null);
//   const imageInputRef = useRef<HTMLInputElement>(null);

//   const activeThread = threads.find((t) => t.id === activeThreadId) ?? threads[0];

//   const filteredThreads = useMemo(() => {
//     const q = query.trim().toLowerCase();
//     const list = q ? threads.filter((t) => t.title.toLowerCase().includes(q)) : threads;
//     return [...list].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
//   }, [threads, query]);

//   function startRename(t: ThreadSummary) {
//     setOpenMenuId(null);
//     setRenamingId(t.id);
//     setRenameDraft(t.title);
//   }

//   function commitRename(id: string) {
//     const trimmed = renameDraft.trim();
//     if (trimmed) onRenameThread(id, trimmed);
//     setRenamingId(null);
//   }

//   async function handleShare(id: string) {
//     setOpenMenuId(null);
//     const url = await onShareThread(id);
//     if (url) setShareUrl(url);
//   }

//   function handleFiles(files: FileList | null, kind: "file" | "image") {
//     if (!files?.length) return;
//     const next: ThreadAttachmentDraft[] = Array.from(files).map((file) =>
//       kind === "image"
//         ? {
//             id: crypto.randomUUID(),
//             kind: "image",
//             name: file.name,
//             mimeType: file.type,
//             sizeBytes: file.size,
//             file,
//             previewUrl: URL.createObjectURL(file),
//           }
//         : {
//             id: crypto.randomUUID(),
//             kind: "file",
//             name: file.name,
//             mimeType: file.type,
//             sizeBytes: file.size,
//             file,
//           },
//     );
//     setAttachments((prev) => [...prev, ...next]);
//     setAttachMenuOpen(false);
//   }

//   function addLink() {
//     const trimmed = linkUrl.trim();
//     if (!trimmed) return;
//     setAttachments((prev) => [...prev, { id: crypto.randomUUID(), kind: "link", url: trimmed }]);
//     setLinkUrl("");
//     setLinkInputOpen(false);
//     setAttachMenuOpen(false);
//   }

//   function removeAttachment(id: string) {
//     setAttachments((prev) => {
//       const target = prev.find((a) => a.id === id);
//       if (target?.kind === "image") URL.revokeObjectURL(target.previewUrl);
//       return prev.filter((a) => a.id !== id);
//     });
//   }

//   function submitMessage(e: React.FormEvent) {
//     e.preventDefault();
//     if (!prompt.trim() && attachments.length === 0) return;
//     onSendMessage({ text: prompt.trim(), attachments });
//     setPrompt("");
//     setAttachments([]);
//   }

//   return (
//     <div className="flex h-[calc(100dvh-4rem)] overflow-hidden rounded-2xl border bg-background">
//       {/* 1. Sidebar */}
//       <aside className="flex w-72 shrink-0 flex-col border-r bg-muted/30">
//         <div className="flex flex-col gap-2.5 p-3">
//           <button
//             type="button"
//             onClick={onCreateThread}
//             className="flex items-center justify-center gap-2 rounded-xl bg-foreground px-3 py-2 text-sm font-medium text-background transition hover:bg-foreground/90"
//           >
//             <Plus className="size-4" />
//             New chat
//           </button>

//           <label className="relative block">
//             <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
//             <input
//               value={query}
//               onChange={(e) => setQuery(e.target.value)}
//               placeholder="Search chats..."
//               className="w-full rounded-xl border bg-background py-1.5 pr-3 pl-8 text-sm outline-none focus:ring-2 focus:ring-ring"
//             />
//           </label>
//         </div>

//         <nav className="flex-1 space-y-1 overflow-y-auto px-2 pb-3" aria-label="Chat threads">
//           {filteredThreads.map((t) => {
//             const active = t.id === activeThread?.id;
//             return (
//               <div
//                 key={t.id}
//                 className={`group relative flex items-center rounded-xl px-2.5 py-2 text-sm transition ${
//                   active ? "bg-muted font-medium" : "hover:bg-muted/60"
//                 }`}
//               >
//                 {renamingId === t.id ? (
//                   <input
//                     autoFocus
//                     value={renameDraft}
//                     onChange={(e) => setRenameDraft(e.target.value)}
//                     onBlur={() => commitRename(t.id)}
//                     onKeyDown={(e) => {
//                       if (e.key === "Enter") commitRename(t.id);
//                       if (e.key === "Escape") setRenamingId(null);
//                     }}
//                     className="w-full rounded bg-background px-1.5 py-0.5 text-sm outline-none ring-1 ring-ring"
//                   />
//                 ) : (
//                   <button
//                     type="button"
//                     onClick={() => onSelectThread(t.id)}
//                     className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
//                   >
//                     {t.pinned && <Pin className="size-3.5 shrink-0 text-muted-foreground" />}
//                     <span className={`truncate ${t.completed ? "line-through opacity-60" : ""}`}>
//                       {t.title}
//                     </span>
//                   </button>
//                 )}

//                 <button
//                   type="button"
//                   aria-label={`Actions for ${t.title}`}
//                   onClick={() => setOpenMenuId((cur) => (cur === t.id ? null : t.id))}
//                   className="rounded-lg p-1 text-muted-foreground opacity-70 hover:bg-background hover:text-foreground group-hover:opacity-100"
//                 >
//                   <MoreVertical className="size-4" />
//                 </button>

//                 {openMenuId === t.id && (
//                   <div
//                     role="menu"
//                     className="absolute top-9 right-2 z-20 w-44 rounded-xl border bg-popover p-1 text-popover-foreground shadow-md"
//                   >
//                     <button
//                       type="button"
//                       role="menuitem"
//                       onClick={() => startRename(t)}
//                       className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-muted"
//                     >
//                       <Pencil className="size-3.5" /> Rename
//                     </button>
//                     <button
//                       type="button"
//                       role="menuitem"
//                       onClick={() => handleShare(t.id)}
//                       className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-muted"
//                     >
//                       <Share2 className="size-3.5" /> Share
//                     </button>
//                     <button
//                       type="button"
//                       role="menuitem"
//                       onClick={() => {
//                         setOpenMenuId(null);
//                         onTogglePin(t.id);
//                       }}
//                       className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-muted"
//                     >
//                       <Pin className="size-3.5" /> {t.pinned ? "Unpin" : "Pin"}
//                     </button>
//                     <button
//                       type="button"
//                       role="menuitem"
//                       onClick={() => {
//                         setOpenMenuId(null);
//                         onToggleDone(t.id);
//                       }}
//                       className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-muted"
//                     >
//                       <CheckCircle2 className="size-3.5" />
//                       {t.completed ? "Reopen" : "Mark as done"}
//                     </button>
//                     <button
//                       type="button"
//                       role="menuitem"
//                       onClick={() => {
//                         setOpenMenuId(null);
//                         onDeleteThread(t.id);
//                       }}
//                       className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-destructive hover:bg-destructive/10"
//                     >
//                       <Trash2 className="size-3.5" /> Delete
//                     </button>
//                   </div>
//                 )}
//               </div>
//             );
//           })}
//         </nav>
//       </aside>

//       {/* 2. Main Message Area */}
//       <section className="flex min-w-0 flex-1 flex-col">
//         <header className="flex items-center justify-between gap-3 border-b px-4 py-3">
//           <div className="min-w-0">
//             <h1 className="truncate text-sm font-semibold">{activeThread?.title ?? "New thread"}</h1>
//             {shareUrl && (
//               <p className="truncate text-xs text-muted-foreground">
//                 Share link: <span className="select-all underline">{shareUrl}</span>
//               </p>
//             )}
//           </div>
//           {activeThread && (
//             <div className="flex shrink-0 items-center gap-1.5">
//               <button
//                 type="button"
//                 onClick={() => onSaveOffline(activeThread.id)}
//                 className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs hover:bg-muted"
//               >
//                 <WifiOff className="size-3.5" />
//                 {activeThread.offlineSaved ? "Saved offline" : "Save offline"}
//               </button>
//               <button
//                 type="button"
//                 onClick={() => onExportPdf(activeThread.id)}
//                 className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs hover:bg-muted"
//               >
//                 <Download className="size-3.5" />
//                 PDF
//               </button>
//             </div>
//           )}
//         </header>

//         <div className="flex-1 space-y-5 overflow-y-auto px-5 py-6">
//           {messages.map((m) => (
//             <MessageView key={m.id} message={m} threadId={activeThread?.id} />
//           ))}
//         </div>

//         {/* 3. Composer with file, image, and link attachments */}
//         <form onSubmit={submitMessage} className="relative border-t p-3">
//           {attachments.length > 0 && (
//             <div className="mb-2 flex flex-wrap gap-2">
//               {attachments.map((a) => (
//                 <span
//                   key={a.id}
//                   className="inline-flex items-center gap-1.5 rounded-lg border bg-muted/50 px-2.5 py-1 text-xs"
//                 >
//                   {a.kind === "link" ? a.url : a.name}
//                   <button type="button" onClick={() => removeAttachment(a.id)} aria-label="Remove attachment">
//                     <X className="size-3" />
//                   </button>
//                 </span>
//               ))}
//             </div>
//           )}

//           {attachMenuOpen && (
//             <div className="absolute bottom-16 left-3 z-20 w-56 rounded-xl border bg-popover p-1.5 shadow-md">
//               <button
//                 type="button"
//                 onClick={() => fileInputRef.current?.click()}
//                 className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs hover:bg-muted"
//               >
//                 <FileUp className="size-4" /> Upload document (PDF, DOC, slides)
//               </button>
//               <button
//                 type="button"
//                 onClick={() => imageInputRef.current?.click()}
//                 className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs hover:bg-muted"
//               >
//                 <ImagePlus className="size-4" /> Upload image
//               </button>
//               <button
//                 type="button"
//                 onClick={() => setLinkInputOpen((v) => !v)}
//                 className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs hover:bg-muted"
//               >
//                 <Link2 className="size-4" /> Add website / social link
//               </button>
//               {linkInputOpen && (
//                 <div className="mt-1 flex gap-1 px-1 pb-1">
//                   <input
//                     value={linkUrl}
//                     onChange={(e) => setLinkUrl(e.target.value)}
//                     placeholder="https://..."
//                     className="min-w-0 flex-1 rounded-md border bg-background px-2 py-1 text-xs"
//                   />
//                   <button
//                     type="button"
//                     onClick={addLink}
//                     className="rounded-md bg-foreground px-2 py-1 text-xs text-background"
//                   >
//                     Add
//                   </button>
//                 </div>
//               )}
//             </div>
//           )}

//           <input
//             ref={fileInputRef}
//             type="file"
//             multiple
//             accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md"
//             className="hidden"
//             onChange={(e) => handleFiles(e.target.files, "file")}
//           />
//           <input
//             ref={imageInputRef}
//             type="file"
//             multiple
//             accept="image/*"
//             className="hidden"
//             onChange={(e) => handleFiles(e.target.files, "image")}
//           />

//           <div className="flex items-end gap-2 rounded-2xl border bg-muted/30 px-3 py-2">
//             <button
//               type="button"
//               aria-label="Attach files, images, or links"
//               onClick={() => setAttachMenuOpen((o) => !o)}
//               className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
//             >
//               <Paperclip className="size-4" />
//             </button>
//             <textarea
//               rows={1}
//               value={prompt}
//               onChange={(e) => setPrompt(e.target.value)}
//               placeholder="Ask anything about your files or links..."
//               className="max-h-36 flex-1 resize-none bg-transparent py-1.5 text-sm outline-none"
//             />
//             <button
//               type="submit"
//               disabled={isSending}
//               aria-label="Send message"
//               className="rounded-xl bg-foreground p-2 text-background transition hover:bg-foreground/90 disabled:opacity-50"
//             >
//               <Send className="size-4" />
//             </button>
//           </div>
//         </form>
//       </section>
//     </div>
//   );
// }
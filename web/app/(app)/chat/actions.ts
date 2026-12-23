// "use server";

// import { revalidatePath } from "next/cache";
// import { redirect } from "next/navigation";
// import { toUIMessages } from "@/lib/rag/messages";
// import { requireUser } from "@/lib/supabase/server";

// const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// export async function newChat() {
//   const { supabase } = await requireUser();

//   // Reuse a chat that was opened but never used, so empty "New chat" rows don't pile up.
//   const { data: recent } = await supabase
//     .from("conversations")
//     .select("id, messages(count)")
//     .order("updated_at", { ascending: false })
//     .limit(20);
//   const unused = recent?.find((c) => c.messages[0]?.count === 0);
//   if (unused) redirect(`/chat/${unused.id}`);

//   const { data, error } = await supabase.from("conversations").insert({}).select("id").single();
//   if (error) {
//     console.error("newChat failed:", error.message);
//     throw new Error("Couldn't start a new chat.");
//   }
//   revalidatePath("/chat", "layout"); // the sidebar lists the new chat
//   redirect(`/chat/${data.id}`);
// }

// /** A user-chosen title stops auto-titling from replacing it. */
// export async function renameConversation(id: string, title: string) {
//   const clean = title.replace(/\s+/g, " ").trim();
//   if (!UUID.test(id) || clean.length < 1 || clean.length > 200) return { ok: false as const, error: "Titles can be 1–200 characters." };
//   const { supabase } = await requireUser();
//   const { data, error } = await supabase
//     .from("conversations")
//     .update({ title: clean, title_is_auto: false })
//     .eq("id", id)
//     .select("id");
//   if (error || !data?.length) return { ok: false as const, error: "Couldn't rename the chat." };
//   revalidatePath("/chat", "layout");
//   return { ok: true as const };
// }

// export async function deleteConversation(id: string) {
//   if (!UUID.test(id)) return;
//   const { supabase } = await requireUser();
//   const { error } = await supabase.from("conversations").delete().eq("id", id);
//   if (error) {
//     console.error("deleteConversation failed:", error.message);
//     throw new Error("Couldn't delete the chat.");
//   }
//   revalidatePath("/chat", "layout");
//   redirect("/chat");
// }

// /**
//  * The chat's saved messages. Used after a dropped connection: the server finishes and saves
//  * an answer even when the phone loses signal, so the client reloads it from here.
//  */
// export async function savedMessages(id: string) {
//   if (!UUID.test(id)) return { ok: false as const };
//   const { supabase } = await requireUser();
//   const { data, error } = await supabase
//     .from("messages")
//     .select("id, role, content, sources")
//     .eq("conversation_id", id)
//     .order("created_at");
//   if (error) return { ok: false as const };
//   return { ok: true as const, messages: toUIMessages(data) };
// }


"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { toUIMessages } from "@/lib/rag/messages";
import { requireUser } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;


// export async function newChat() {
//   const { supabase } = await requireUser();

//   // Reuse a chat that was opened but never used, so empty "New chat" rows don't pile up.
//   const { data: recent } = await supabase
//     .from("conversations")
//     .select("id, messages(count)")
//     .eq("is_archived", false)
//     .eq("is_completed", false)
//     .order("updated_at", { ascending: false })
//     .limit(20);
//   const unused = recent?.find((c) => c.messages[0]?.count === 0);
//   if (unused) redirect(`/chat/${unused.id}`);

//   const { data, error } = await supabase.from("conversations").insert({}).select("id").single();
//   if (error) {
//     console.error("newChat failed:", error.message);
//     throw new Error("Couldn't start a new chat.");
//   }
//   revalidatePath("/chat", "layout"); // the sidebar lists the new chat
//   redirect(`/chat/${data.id}`);
// }
export async function newChat() {
  const { supabase } = await requireUser();

  const { data, error } = await supabase
    .from("conversations")
    .insert({})
    .select("id")
    .single();

  if (error) {
    console.error("newChat failed:", error.message);
    throw new Error("Couldn't start a new chat.");
  }

  revalidatePath("/chat", "layout");
  redirect(`/chat/${data.id}`);
}

/** A user-chosen title stops auto-titling from replacing it. */
export async function renameConversation(id: string, title: string) {
  const clean = title.replace(/\s+/g, " ").trim();
  if (!UUID.test(id) || clean.length < 1 || clean.length > 200) return { ok: false as const, error: "Titles can be 1–200 characters." };
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("conversations")
    .update({ title: clean, title_is_auto: false })
    .eq("id", id)
    .select("id");
  if (error || !data?.length) return { ok: false as const, error: "Couldn't rename the chat." };
  revalidatePath("/chat", "layout");
  return { ok: true as const };
}

export async function deleteConversation(id: string) {
  if (!UUID.test(id)) return;
  const { supabase } = await requireUser();
  const { error } = await supabase.from("conversations").delete().eq("id", id);
  if (error) {
    console.error("deleteConversation failed:", error.message);
    throw new Error("Couldn't delete the chat.");
  }
  revalidatePath("/chat", "layout");
  redirect("/chat");
}

/** Update one workflow flag at a time. RLS restricts updates to the owner. */
export async function setConversationFlag(id: string, flag: "is_pinned" | "is_completed" | "is_archived", value: boolean) {
  if (!UUID.test(id) || !["is_pinned", "is_completed", "is_archived"].includes(flag) || typeof value !== "boolean") {
    return { ok: false as const, error: "Invalid chat action." };
  }
  const { supabase } = await requireUser();
  const updateData: {
  is_pinned?: boolean;
  is_completed?: boolean;
  is_archived?: boolean;
} = {
  [flag]: value,
};

const { data, error } = await supabase
  .from("conversations")
  .update(updateData)
  .eq("id", id)
  .select("id");

  if (error || !data?.length) return { ok: false as const, error: "Couldn't update the chat." };
  revalidatePath("/chat", "layout");
  return { ok: true as const };
}

/**
 * The chat's saved messages. Used after a dropped connection: the server finishes and saves
 * an answer even when the phone loses signal, so the client reloads it from here.
 */
export async function savedMessages(id: string) {
  if (!UUID.test(id)) return { ok: false as const };
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("messages")
    .select("id, role, content, sources")
    .eq("conversation_id", id)
    .order("created_at");
  if (error) return { ok: false as const };
  return { ok: true as const, messages: toUIMessages(data) };
}

"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type SaveSchoolState = { error: string | null };

export async function saveSchool(_prev: SaveSchoolState, formData: FormData): Promise<SaveSchoolState> {
  const schoolId = formData.get("schoolId");
  if (typeof schoolId !== "string" || !UUID.test(schoolId)) {
    return { error: "Please choose your school." };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) redirect("/login");

  const { data, error } = await supabase
    .from("profiles")
    .update({ school_id: schoolId })
    .eq("id", userId)
    .select("id");

  if (error || !data?.length) {
    if (error) console.error("saveSchool failed", error.message);
    return { error: "Couldn't save your school. Please try again." };
  }

  redirect("/");
}

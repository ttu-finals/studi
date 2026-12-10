"use server";

import { revalidatePath } from "next/cache";
import type { PlanTier } from "@/lib/plans";
import { requireUser } from "@/lib/supabase/server";

export type PlanState = { error: string | null };

/** Pilot only: switches plan without payment. Replace with checkout when billing exists. */
export async function switchPlan(plan: PlanTier): Promise<PlanState> {
  if (plan !== "free" && plan !== "premium") return { error: "Unknown plan." };
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("set_my_plan", { p_plan: plan });
  if (error) {
    console.error("switchPlan failed:", error.message);
    return { error: "Couldn't change your plan. Please try again." };
  }
  revalidatePath("/", "layout");
  return { error: null };
}

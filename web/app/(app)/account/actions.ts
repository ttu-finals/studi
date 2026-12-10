"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/server";

export type WaitlistState = { error: string | null };

export async function joinPremiumWaitlist(): Promise<WaitlistState> {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("join_premium_waitlist");
  if (error) {
    console.error("joinPremiumWaitlist failed:", error.message);
    return { error: "Couldn't add you to the waitlist. Please try again." };
  }
  revalidatePath("/account");
  return { error: null };
}

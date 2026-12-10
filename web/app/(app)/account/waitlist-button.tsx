"use client";

import { useActionState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { joinPremiumWaitlist, type WaitlistState } from "./actions";

export function WaitlistButton() {
  const [state, action, pending] = useActionState<WaitlistState, FormData>(joinPremiumWaitlist, { error: null });
  return (
    <form action={action} className="flex flex-col gap-2">
      <Button type="submit" size="lg" disabled={pending} className="h-11 w-full rounded-xl bg-brand text-brand-foreground hover:bg-brand/90">
        <Sparkles />
        {pending ? "Joining…" : "Upgrade to Premium"}
      </Button>
      <p className="text-center text-xs text-white/60">
        Payments open soon. Join the waitlist and we&apos;ll upgrade you first.
      </p>
      {state.error && (
        <p role="alert" className="text-center text-xs text-red-300">
          {state.error}
        </p>
      )}
    </form>
  );
}

"use client";

import { useState, useTransition } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import type { PlanTier } from "@/lib/plans";
import { switchPlan } from "./actions";

function usePlanSwitch(plan: PlanTier) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = () =>
    start(async () => {
      setError(null);
      const result = await switchPlan(plan);
      if (result.error) setError(result.error);
      else toast(plan === "premium" ? "You're on Premium. Enjoy!" : "You're back on Free");
    });
  return { pending, error, run };
}

export function UpgradeButton() {
  const { pending, error, run } = usePlanSwitch("premium");
  return (
    <div className="flex flex-col gap-2">
      <Button
        size="lg"
        disabled={pending}
        onClick={run}
        className="h-11 w-full rounded-xl bg-brand text-brand-foreground hover:bg-brand/90"
      >
        {pending ? <Loader2 className="animate-spin" /> : <Sparkles />}
        {pending ? "Upgrading…" : "Upgrade to Premium"}
      </Button>
      <p className="text-center text-xs text-white/60">Free during the pilot. No payment needed yet.</p>
      {error && (
        <p role="alert" className="text-center text-xs text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}

export function DowngradeButton() {
  const { pending, error, run } = usePlanSwitch("free");
  return (
    <div className="flex flex-col items-center gap-1">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (confirm("Switch back to the Free plan? Your documents and quizzes are kept.")) run();
        }}
        className="text-xs text-white/60 underline underline-offset-4 hover:text-white disabled:opacity-50"
      >
        {pending ? "Switching…" : "Switch back to Free"}
      </button>
      {error && (
        <p role="alert" className="text-xs text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}

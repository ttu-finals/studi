"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Loader2, RotateCcw } from "lucide-react";
import { createReviewQuiz } from "@/app/(app)/quizzes/actions";
import { toast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Builds a quiz from the questions due for review and opens it. */
export function ReviewButton({
  count,
  className,
  variant = "default",
}: {
  count: number;
  className?: string;
  variant?: "default" | "outline" | "brand";
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const n = Math.min(count, 10);
  return (
    <Button
      size="lg"
      variant={variant === "brand" ? "default" : variant}
      disabled={pending}
      className={cn(
        "h-11 rounded-xl px-5",
        variant === "brand" && "bg-brand text-brand-foreground hover:bg-brand/90",
        className,
      )}
      onClick={() =>
        start(async () => {
          const r = await createReviewQuiz();
          if (r.ok) router.push(`/quizzes/${r.id}`, { transitionTypes: ["nav-forward"] });
          else toast(r.error, "error");
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" /> : <RotateCcw />}
      {pending ? "Getting questions…" : `Revise ${n} ${n === 1 ? "mistake" : "mistakes"}`}
    </Button>
  );
}

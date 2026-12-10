import type { Database } from "@/lib/supabase/database.types";

export type PlanTier = Database["public"]["Enums"]["plan_tier"];

/**
 * Display copy for each plan. The limits themselves are enforced in the database
 * (public.plan_limits); keep these numbers in step with that function.
 */
export const PLANS: Record<
  PlanTier,
  { name: string; price: string; tagline: string; features: string[]; comingSoon?: string[] }
> = {
  free: {
    name: "Free",
    price: "GH₵0",
    tagline: "Try Studi with your own course materials.",
    features: ["Up to 5 documents", "PDFs up to 20 MB", "15 questions a day", "Answers with sources from your files"],
  },
  premium: {
    name: "Premium",
    price: "GH₵25 / month",
    tagline: "For steady revision all semester.",
    features: [
      "Up to 100 documents",
      "PDFs up to 50 MB",
      "200 questions a day",
      "Revision quizzes from your notes, with scores",
      "Progress insights: mastery per document and what to revise",
      "Answers with sources from your files",
    ],
  },
};

export function formatMegabytes(bytes: number) {
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { FileText } from "lucide-react";
import { formatMegabytes, PLANS } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";
import { computeInsights } from "@/lib/quiz/insights";
import { loadQuizHistory } from "@/lib/quiz/load";
import { EmptyState } from "@/components/empty-state";
import { PageTransition, Reveal } from "@/components/motion/page-transition";
import { Skeleton, SkeletonList } from "@/components/ui/skeleton";
import { DocumentList } from "./document-list";
import { UploadDialog } from "./upload-dialog";
import { connection } from "next/server";

// Server actions on this page start embedding with after(); give them the full budget.
export const maxDuration = 300;

export default function DocumentsPage() {
  return (
    <PageTransition>
      <div className="mx-auto max-w-3xl py-2 sm:py-6">
        <Reveal fallback={<LibrarySkeleton />}>
          <Library />
        </Reveal>
      </div>
    </PageTransition>
  );
}

async function Library() {
  await connection();
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) redirect("/login?next=/documents");

  const [{ data: plan, error: planError }, { data: docs, error }, history] = await Promise.all([
    supabase.rpc("my_plan").single(),
    supabase
      .from("documents")
      .select("id, title, type, status, error, chunk_count, embedded_count, created_at")
      .order("created_at", { ascending: false }),
    // Mastery is a nice-to-have here: never fail the library over it.
    loadQuizHistory(supabase).catch(() => []),
  ]);

  if (error || planError || !plan || !docs) {
    console.error("Loading documents failed:", (error ?? planError)?.message);
    return (
      <p role="alert" className="text-sm text-destructive">
        Couldn&apos;t load your documents. Please refresh the page.
      </p>
    );
  }

  const dialogProps = {
    plan: plan.plan,
    maxPdfBytes: plan.max_pdf_bytes,
    maxDocuments: plan.max_documents,
    documentsUsed: plan.documents_used,
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold">Documents</h1>
          <p className="text-sm text-muted-foreground">
            {plan.documents_used} of {plan.max_documents} on {PLANS[plan.plan].name} · up to {formatMegabytes(plan.max_pdf_bytes)}{" "}
            each
            {plan.plan === "free" && (
              <>
                {" · "}
                <Link href="/account#plans" className="font-medium text-brand-ink underline underline-offset-4">
                  Upgrade
                </Link>
              </>
            )}
          </p>
        </div>
        {docs.length > 0 && <UploadDialog {...dialogProps} />}
      </div>

      <DocumentList
        initial={docs}
        userId={userId}
        mastery={Object.fromEntries(
          computeInsights(history)
            .documents.filter((d) => d.documentId)
            .map((d) => [d.documentId!, { mastery: d.mastery, level: d.level }]),
        )}
        empty={
          <EmptyState
            icon={FileText}
            title="Your library is empty"
            action={<UploadDialog {...dialogProps} variant="empty" />}
          >
            Add past questions, handouts or notes. Studi reads them so you can ask questions and make quizzes.
          </EmptyState>
        }
      />
    </div>
  );
}

function LibrarySkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold">Documents</h1>
          <Skeleton className="h-4 w-48" />
        </div>
        <Skeleton className="h-10 w-28 rounded-xl" />
      </div>
      <SkeletonList rows={3} />
    </div>
  );
}

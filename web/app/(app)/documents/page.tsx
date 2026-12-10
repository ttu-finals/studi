import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { FileText } from "lucide-react";
import { formatMegabytes, PLANS } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";
import { DocumentList } from "./document-list";
import { UploadDialog } from "./upload-dialog";

// Server actions on this page start embedding with after(); give them the full budget.
export const maxDuration = 300;

export default function DocumentsPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 py-2 sm:py-6">
      <Suspense fallback={<LibrarySkeleton />}>
        <Library />
      </Suspense>
    </div>
  );
}

async function Library() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) redirect("/login?next=/documents");

  const [{ data: plan, error: planError }, { data: docs, error }] = await Promise.all([
    supabase.rpc("my_plan").single(),
    supabase
      .from("documents")
      .select("id, title, type, status, error, chunk_count, embedded_count, created_at")
      .order("created_at", { ascending: false }),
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
    <>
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
        empty={
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed bg-card px-6 py-12 text-center">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-brand-soft text-brand-ink">
              <FileText className="size-7" />
            </span>
            <div className="flex flex-col gap-1">
              <p className="font-semibold">Your library is empty</p>
              <p className="max-w-xs text-sm text-muted-foreground">
                Add past questions, handouts or notes. Studi reads them so you can ask questions and make quizzes.
              </p>
            </div>
            <UploadDialog {...dialogProps} variant="empty" />
          </div>
        }
      />
    </>
  );
}

function LibrarySkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-busy>
      <div className="flex items-start justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold">Documents</h1>
          <div className="h-4 w-48 animate-pulse rounded bg-muted" />
        </div>
        <div className="h-10 w-28 animate-pulse rounded-xl bg-muted" />
      </div>
      <div className="h-56 animate-pulse rounded-2xl border bg-card" />
    </div>
  );
}

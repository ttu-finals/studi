import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DocumentList } from "./document-list";
import { UploadForm } from "./upload-form";

// Server actions on this page start embedding with after(); give them the full budget.
export const maxDuration = 300;

export default function DocumentsPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 py-6">
      <div>
        <h1 className="text-2xl font-semibold">Documents</h1>
        <p className="text-sm text-muted-foreground">
          Upload past questions, handouts, one-pagers and manuals. Studi reads them so you can ask questions.
        </p>
      </div>
      <UploadForm />
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading documents…</p>}>
        <Documents />
      </Suspense>
    </div>
  );
}

async function Documents() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) redirect("/login");

  const { data, error } = await supabase
    .from("documents")
    .select("id, title, type, status, error, chunk_count, embedded_count, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Loading documents failed:", error.message);
    return (
      <p role="alert" className="text-sm text-destructive">
        Couldn&apos;t load your documents. Please refresh the page.
      </p>
    );
  }
  return <DocumentList initial={data} userId={userId} />;
}

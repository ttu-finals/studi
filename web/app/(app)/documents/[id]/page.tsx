import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PageTransition, Reveal } from "@/components/motion/page-transition";
import { Skeleton } from "@/components/ui/skeleton";
import type { DocumentType } from "@/lib/ingest/limits";
import { createClient } from "@/lib/supabase/server";
import { DocumentReader } from "./document-reader";

export const metadata: Metadata = { title: "Document" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function DocumentPage({ params }: PageProps<"/documents/[id]">) {
  return (
    <PageTransition>
      <div className="mx-auto max-w-3xl py-2 sm:py-6">
        <Reveal fallback={<ReaderSkeleton />}>
          <Document params={params} />
        </Reveal>
      </div>
    </PageTransition>
  );
}

async function Document({ params }: Pick<PageProps<"/documents/[id]">, "params">) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) redirect(`/login?next=/documents/${id}`);

  // RLS: found only if it's the user's own document.
  const { data: doc, error } = await supabase.from("documents").select("id, title, type, status").eq("id", id).maybeSingle();
  if (error) throw new Error("Couldn't load the document.");
  if (!doc) notFound();

  return (
    <DocumentReader
      doc={{ id: doc.id, title: doc.title, type: doc.type as DocumentType }}
      ready={doc.status === "ready"}
      userId={userId}
    />
  );
}

function ReaderSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-7 w-2/3" />
      <Skeleton className="aspect-[1/1.414] w-full rounded-xl" />
    </div>
  );
}

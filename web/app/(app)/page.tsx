import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <div className="mx-auto max-w-2xl py-10">
      <h1 className="text-2xl font-semibold">Welcome to Studi</h1>
      <p className="mt-2 text-muted-foreground">Upload your study documents, then ask questions about them.</p>
      <Button className="mt-6" render={<Link href="/documents" />}>
        Go to documents
      </Button>
    </div>
  );
}

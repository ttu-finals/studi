import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <div className="mx-auto max-w-2xl py-10">
      <h1 className="text-2xl font-semibold">Welcome to Studi</h1>
      <p className="mt-2 text-muted-foreground">Upload your study documents, then ask questions about them.</p>
      <div className="mt-6 flex gap-3">
        <Button render={<Link href="/chat" />}>Ask a question</Button>
        <Button variant="outline" render={<Link href="/documents" />}>
          Your documents
        </Button>
      </div>
    </div>
  );
}

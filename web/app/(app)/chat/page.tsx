import Link from "next/link";
import { Button } from "@/components/ui/button";
import { newChat } from "./actions";

export default function ChatIndexPage() {
  return (
    <div className="m-auto flex max-w-md flex-col items-center gap-4 p-6 text-center">
      <h1 className="text-xl font-semibold">Ask about your documents</h1>
      <p className="text-sm text-muted-foreground">
        Start a chat and ask questions. Answers come only from the documents you&apos;ve{" "}
        <Link href="/documents" className="underline underline-offset-4">
          uploaded
        </Link>
        , with the passages they used.
      </p>
      <form action={newChat}>
        <Button type="submit">New chat</Button>
      </form>
    </div>
  );
}

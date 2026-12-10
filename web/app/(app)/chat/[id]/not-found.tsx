import Link from "next/link";

export default function ChatNotFound() {
  return (
    <div className="m-auto flex max-w-md flex-col items-center gap-2 p-6 text-center">
      <h2 className="text-lg font-semibold">Chat not found</h2>
      <p className="text-sm text-muted-foreground">
        It may have been deleted.{" "}
        <Link href="/chat" className="underline underline-offset-4">
          Start a new chat
        </Link>
        .
      </p>
    </div>
  );
}

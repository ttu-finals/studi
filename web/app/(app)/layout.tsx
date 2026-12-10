import Link from "next/link";
import { Suspense } from "react";
import { UserMenu } from "./user-menu";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="flex items-center justify-between border-b px-4 py-3">
        <nav className="flex items-center gap-4">
          <Link href="/" className="font-semibold">
            Studi
          </Link>
          <Link href="/chat" className="text-sm text-muted-foreground hover:text-foreground">
            Chat
          </Link>
          <Link href="/documents" className="text-sm text-muted-foreground hover:text-foreground">
            Documents
          </Link>
        </nav>
        <Suspense fallback={null}>
          <UserMenu />
        </Suspense>
      </header>
      <main className="flex-1 p-4">{children}</main>
    </div>
  );
}

import Link from "next/link";
import { Suspense } from "react";
import { InstallButton } from "@/components/pwa/install-button";
import { SessionWatcher } from "@/components/session-watcher";
import { UserMenu } from "./user-menu";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="flex items-center justify-between gap-2 border-b px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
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
        <div className="flex items-center gap-2">
          <InstallButton />
          <Suspense fallback={null}>
            <UserMenu />
          </Suspense>
        </div>
      </header>
      <main className="flex-1 p-4">{children}</main>
      <SessionWatcher />
    </div>
  );
}

import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/brand/logo";
import { BottomNav, HeaderLinks } from "@/components/nav/bottom-nav";
import { InstallButton } from "@/components/pwa/install-button";
import { SessionWatcher } from "@/components/session-watcher";
import { OfflineSync } from "@/components/offline/offline-sync";
import { Toaster } from "@/components/toast";
import { UserMenu } from "./user-menu";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col bg-canvas">
      <header style={{ viewTransitionName: "site-header" }} className="sticky top-0 z-40 flex items-center justify-between gap-2 border-b bg-background/80 px-4 backdrop-blur pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
        <nav className="flex items-center gap-3 sm:gap-4">
          <Link href="/" aria-label="Studi home" className="mr-1">
            <Logo className="text-base [&_svg]:size-7" />
          </Link>
          <HeaderLinks />
        </nav>
        <div className="flex items-center gap-2">
          <InstallButton />
          <Suspense fallback={null}>
            <UserMenu />
          </Suspense>
        </div>
      </header>
      {/* Bottom padding keeps content clear of the phone bottom nav. */}
      <main className="flex-1 p-4 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-4">{children}</main>
      <BottomNav />
      <Toaster />
      <OfflineSync />
      <SessionWatcher />
    </div>
  );
}

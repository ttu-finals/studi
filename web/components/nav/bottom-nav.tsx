"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { Brain, FileText, MessageSquare, UserRound } from "lucide-react";
import { cn } from "cn";

const ITEMS = [
  { href: "/chat", label: "Chats", icon: MessageSquare },
  { href: "/documents", label: "Documents", icon: FileText },
  { href: "/quizzes", label: "Quizzes", icon: Brain },
  { href: "/account", label: "Account", icon: UserRound },
] as const;

/**
 * Reading the URL must happen inside <Suspense> (cacheComponents); the fallback is the
 * same nav with nothing highlighted, so the shell still prerenders.
 */
export function BottomNav() {
  return (
    <Suspense fallback={<BottomNavView pathname={null} />}>
      <BottomNavActive />
    </Suspense>
  );
}

export function HeaderLinks() {
  return (
    <Suspense fallback={<HeaderLinksView pathname={null} />}>
      <HeaderLinksActive />
    </Suspense>
  );
}

function BottomNavActive() {
  return <BottomNavView pathname={usePathname()} />;
}

function HeaderLinksActive() {
  return <HeaderLinksView pathname={usePathname()} />;
}

const isActive = (pathname: string | null, href: string) =>
  pathname !== null && (pathname === href || pathname.startsWith(`${href}/`));

/** Phone navigation, fixed to the bottom. Hidden from md up, where the header links show. */
function BottomNavView({ pathname }: { pathname: string | null }) {
  return (
    <nav
      aria-label="Main"
      style={{ viewTransitionName: "bottom-nav" }}
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="mx-auto grid h-16 max-w-md grid-cols-4">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium transition-[color,transform] duration-150 active:scale-90",
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-12 items-center justify-center rounded-full transition-[background-color,color,width] duration-300 ease-[var(--ease-out)]",
                    active && "bg-brand-soft text-brand-ink",
                  )}
                >
                  <Icon className="size-5" strokeWidth={active ? 2.25 : 1.75} />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Desktop header links with the same active state. */
function HeaderLinksView({ pathname }: { pathname: string | null }) {
  return (
    <div className="hidden items-center gap-1 md:flex">
      {ITEMS.slice(0, 3).map(({ href, label }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-lg px-3 py-1.5 text-sm transition-colors",
              active ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </Link>
        );
      })}
    </div>
  );
}

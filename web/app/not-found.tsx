import type { Metadata } from "next";
import { Compass } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { NotFoundState } from "@/components/not-found-state";

export const metadata: Metadata = { title: "Page not found · Studi" };

/** Any URL that matches no page. Outside the app shell, so it brings the logo. */
export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center bg-canvas px-5 pt-10 pb-6 sm:justify-center">
      <Logo />
      <NotFoundState icon={Compass} title="This page doesn't exist" href="/" label="Go to Studi">
        The link may be mistyped or out of date.
      </NotFoundState>
    </main>
  );
}

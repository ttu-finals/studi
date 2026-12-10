import { type ReactNode, Suspense, ViewTransition } from "react";

/**
 * Wrap each page's content (not layouts: they persist, so enter/exit never fire there).
 * Tab switches crossfade; links tagged nav-forward / nav-back slide.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition
      enter={{ "nav-forward": "nav-forward", "nav-back": "nav-back", default: "page-fade" }}
      exit={{ "nav-forward": "nav-forward", "nav-back": "nav-back", default: "page-fade" }}
      default="none"
    >
      {children}
    </ViewTransition>
  );
}

/** Suspense whose skeleton fades out and whose content fades up when it arrives. */
export function Reveal({ fallback, children, className }: { fallback: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Suspense
      fallback={
        <ViewTransition exit="reveal-out" default="none">
          <div aria-busy className={className}>
            {fallback}
          </div>
        </ViewTransition>
      }
    >
      <ViewTransition enter="reveal-in" default="none">
        {children}
      </ViewTransition>
    </Suspense>
  );
}

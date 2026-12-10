import { cn } from "cn";

/** The app icon: an open book on a dark rounded square (same drawing as public/icons/icon.svg): navy, white book, coral spine. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" aria-hidden="true" className={cn("size-8", className)}>
      <rect width="512" height="512" rx="112" fill="#0B1220" />
      <g
        transform="translate(106 106) scale(12.5)"
        fill="none"
        stroke="#fafafa"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
      </g>
      {/* The book's spine in the brand coral */}
      <path d="M256 193.5v175" stroke="#FF4D2E" strokeWidth="25" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-lg font-bold tracking-tight", className)}>
      <LogoMark />
      <span className={compact ? "hidden sm:inline" : undefined}>Studi</span>
    </span>
  );
}

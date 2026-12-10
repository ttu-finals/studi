"use client";

// Replaces the root layout when it fails, so it brings its own document and inline styles
// (the app's CSS may be what failed to load). Colours match the brand: navy, coral, slate.
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = (error as { digest?: string } | null)?.digest;
  return (
    <html lang="en">
      <body
        style={{
          fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
          display: "grid",
          placeItems: "center",
          minHeight: "100dvh",
          margin: 0,
          background: "#f8fafc",
          color: "#0b1220",
        }}
      >
        <title>Studi</title>
        <div role="alert" style={{ textAlign: "center", padding: 24, maxWidth: 360 }}>
          <svg viewBox="0 0 512 512" width="48" height="48" aria-hidden="true" style={{ marginBottom: 16 }}>
            <rect width="512" height="512" rx="112" fill="#0B1220" />
            <path d="M256 193.5v175" stroke="#FF4D2E" strokeWidth="25" strokeLinecap="round" />
          </svg>
          <h1 style={{ fontSize: 20, margin: "0 0 8px" }}>Studi couldn&apos;t load</h1>
          <p style={{ color: "#64748b", margin: "0 0 20px", lineHeight: 1.5 }}>
            Something went wrong on our side, or your connection dropped. Your documents and chats are safe.
          </p>
          <button
            onClick={() => retry()}
            style={{
              padding: "10px 20px",
              borderRadius: 12,
              border: 0,
              background: "#0b1220",
              color: "#fff",
              fontSize: 15,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
          {digest && <p style={{ color: "#94a3b8", fontSize: 12, marginTop: 16 }}>Reference: {digest}</p>}
        </div>
      </body>
    </html>
  );
}

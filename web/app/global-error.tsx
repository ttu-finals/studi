"use client";

// Replaces the root layout when it fails, so it brings its own document and plain styles.
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100dvh", margin: 0 }}>
        <title>Studi</title>
        <div role="alert" style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ fontSize: 20 }}>Studi couldn&apos;t load</h1>
          <p style={{ color: "#666" }}>Please try again in a moment.</p>
          <button onClick={() => retry()} style={{ padding: "8px 16px", borderRadius: 8, border: "1px solid #ccc", background: "#fff" }}>
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}

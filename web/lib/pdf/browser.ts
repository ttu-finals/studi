"use client";

import { extractText, type ExtractProgress } from "./extract";
import { ignoreCropBox } from "./ignore-crop-box";

/** pdf.js with its Web Worker started (once per page). Also warms both into the offline cache. */
export async function loadPdfjs() {
  const pdfjs = await import("pdfjs-dist");
  if (!pdfjs.GlobalWorkerOptions.workerPort) {
    pdfjs.GlobalWorkerOptions.workerPort = new Worker(
      new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url),
      { type: "module" },
    );
  }
  return pdfjs;
}

/**
 * Opens a PDF in the browser with pdf.js. Parsing runs in pdf.js's own Web Worker, so the
 * page stays responsive; only the light text assembly runs on the main thread.
 */
export async function extractPdfInBrowser(
  file: File,
  onProgress?: (p: ExtractProgress) => void,
  signal?: AbortSignal,
) {
  const pdfjs = await loadPdfjs();

  const data = ignoreCropBox(new Uint8Array(await file.arrayBuffer()));
  const task = pdfjs.getDocument({ data });
  signal?.addEventListener("abort", () => void task.destroy(), { once: true });
  const pdf = await task.promise;
  try {
    return await extractText(pdf, onProgress, signal);
  } finally {
    await task.destroy();
  }
}

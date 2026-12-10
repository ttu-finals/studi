"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { FileWarning, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { loadPdfjs } from "@/lib/pdf/browser";

const ZOOMS = [1, 1.5, 2];
/** Caps the canvas size so big pages on high-density phones don't run out of memory. */
const MAX_PIXELS = 5_000_000;

/** The PDF's real pages, rendered as they scroll into view. Works offline from a saved Blob. */
export function PdfReader({ file }: { file: Blob }) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [ratio, setRatio] = useState(1.414); // A4 until page 1 is measured
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(0);
  const [current, setCurrent] = useState(1);

  useEffect(() => {
    let cancelled = false;
    let task: { destroy: () => Promise<void> } | null = null;
    void (async () => {
      try {
        const pdfjs = await loadPdfjs();
        const loading = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
        task = loading;
        const loaded = await loading.promise;
        const first = (await loaded.getPage(1)).getViewport({ scale: 1 });
        if (cancelled) return;
        setRatio(first.height / first.width);
        setPdf(loaded);
      } catch (error) {
        console.error("Opening PDF failed:", error);
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      void task?.destroy();
    };
  }, [file]);

  if (failed) {
    return (
      <div role="alert" className="m-auto flex max-w-sm flex-col items-center gap-3 py-12 text-center">
        <FileWarning className="size-8 text-muted-foreground" />
        <p className="font-medium">Couldn&apos;t open this PDF</p>
        <p className="text-sm text-muted-foreground">The file may be damaged. Try saving it again while online.</p>
      </div>
    );
  }
  if (!pdf) {
    return (
      <div aria-busy className="flex flex-col gap-3">
        <Skeleton className="aspect-[1/1.414] w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="sticky top-2 z-10 flex items-center justify-between gap-2 self-center rounded-full border bg-background/95 px-2 py-1 shadow-sm backdrop-blur">
        <Button size="icon-sm" variant="ghost" aria-label="Zoom out" disabled={zoom === 0} onClick={() => setZoom(zoom - 1)}>
          <Minus />
        </Button>
        <span className="min-w-24 text-center text-xs text-muted-foreground tabular-nums" aria-live="polite">
          Page {current} of {pdf.numPages}
        </span>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Zoom in"
          disabled={zoom === ZOOMS.length - 1}
          onClick={() => setZoom(zoom + 1)}
        >
          <Plus />
        </Button>
      </div>
      <div className="overflow-x-auto">
        <div className="flex flex-col gap-3" style={{ width: `${ZOOMS[zoom]! * 100}%` }}>
          {Array.from({ length: pdf.numPages }, (_, i) => (
            <PdfPage key={i} pdf={pdf} number={i + 1} ratio={ratio} zoom={ZOOMS[zoom]!} onVisible={setCurrent} />
          ))}
        </div>
      </div>
    </div>
  );
}

function PdfPage({
  pdf,
  number,
  ratio,
  zoom,
  onVisible,
}: {
  pdf: PDFDocumentProxy;
  number: number;
  ratio: number;
  zoom: number;
  onVisible: (page: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(false);
  const [pageRatio, setPageRatio] = useState(ratio);
  const [drawn, setDrawn] = useState(false);

  // Render pages near the screen only; report the page that's in view for the counter.
  useEffect(() => {
    const el = box.current!;
    const nearby = new IntersectionObserver(([e]) => e?.isIntersecting && setNear(true), { rootMargin: "1200px 0px" });
    const inView = new IntersectionObserver(([e]) => e?.isIntersecting && onVisible(number), { threshold: 0.5 });
    nearby.observe(el);
    inView.observe(el);
    return () => {
      nearby.disconnect();
      inView.disconnect();
    };
  }, [number, onVisible]);

  useEffect(() => {
    if (!near) return;
    let cancelled = false;
    let task: { cancel: () => void; promise: Promise<void> } | null = null;
    void (async () => {
      const page = await pdf.getPage(number);
      if (cancelled || !canvas.current || !box.current) return;
      const base = page.getViewport({ scale: 1 });
      setPageRatio(base.height / base.width);
      const cssWidth = box.current.clientWidth;
      let scale = (cssWidth / base.width) * Math.min(window.devicePixelRatio || 1, 2.5);
      const pixels = base.width * base.height * scale * scale;
      if (pixels > MAX_PIXELS) scale *= Math.sqrt(MAX_PIXELS / pixels);
      const viewport = page.getViewport({ scale });
      const el = canvas.current;
      el.width = Math.floor(viewport.width);
      el.height = Math.floor(viewport.height);
      task = page.render({ canvas: el, viewport });
      try {
        await task.promise;
        if (!cancelled) setDrawn(true);
      } catch {
        // cancelled by a zoom change or unmount
      }
    })();
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [near, pdf, number, zoom]);

  return (
    <div
      ref={box}
      className="relative w-full overflow-hidden rounded-lg border bg-white shadow-sm"
      style={{ aspectRatio: `1 / ${pageRatio}` }}
    >
      {!drawn && <div className="skeleton absolute inset-0" aria-hidden />}
      <canvas ref={canvas} aria-label={`Page ${number}`} className="block size-full" />
    </div>
  );
}

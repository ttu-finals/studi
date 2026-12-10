"use client";

import { useLayoutEffect, useRef, useState } from "react";

type Point = { at: string; percent: number; quizTitle: string };

const HEIGHT = 180;
const PAD = { top: 12, right: 12, bottom: 24, left: 36 };
const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Accra" });

/**
 * Quiz score per attempt, oldest to newest. One series, so no legend: the card title names it.
 * Crosshair + tooltip on pointer/touch, arrow keys when focused; the table view holds every value.
 */
export function ScoreChart({ points }: { points: Point[] }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry!.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (points.length === 1 ? plotW / 2 : (i / (points.length - 1)) * plotW);
  const y = (p: number) => PAD.top + plotH - (p / 100) * plotH;
  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.percent).toFixed(1)}`).join("");
  const area = points.length > 1 ? `${line}L${x(points.length - 1)},${y(0)}L${x(0)},${y(0)}Z` : "";

  function nearest(clientX: number) {
    const rect = boxRef.current!.getBoundingClientRect();
    const px = clientX - rect.left;
    let best = 0;
    points.forEach((_, i) => {
      if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
    });
    setActive(best);
  }

  const a = active === null ? null : points[active]!;
  const tipLeft = active === null ? 0 : Math.min(Math.max(x(active), 80), width - 80);

  return (
    <div className="flex flex-col gap-3">
      <div ref={boxRef} className="relative select-none" style={{ height: HEIGHT }}>
        {width > 0 && (
          <svg
            width={width}
            height={HEIGHT}
            role="img"
            aria-label={`Quiz scores for your last ${points.length} attempts. Latest ${points.at(-1)?.percent}%.`}
            tabIndex={0}
            className="touch-pan-y rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
            onPointerMove={(e) => nearest(e.clientX)}
            onPointerDown={(e) => nearest(e.clientX)}
            onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
            onFocus={() => setActive((v) => v ?? points.length - 1)}
            onBlur={() => setActive(null)}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft") setActive((v) => Math.max(0, (v ?? points.length) - 1));
              if (e.key === "ArrowRight") setActive((v) => Math.min(points.length - 1, (v ?? -1) + 1));
              if (e.key === "Escape") setActive(null);
            }}
          >
            {/* Recessive hairline grid at 0, 50 and 100%. */}
            {[0, 50, 100].map((g) => (
              <g key={g}>
                <line x1={PAD.left} x2={width - PAD.right} y1={y(g)} y2={y(g)} className="stroke-border" strokeWidth={1} />
                <text x={PAD.left - 8} y={y(g)} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-[11px]">
                  {g}%
                </text>
              </g>
            ))}
            <text x={x(0)} y={HEIGHT - 6} textAnchor={points.length === 1 ? "middle" : "start"} className="fill-muted-foreground text-[11px]">
              {dateFmt.format(new Date(points[0]!.at))}
            </text>
            {points.length > 1 && (
              <text x={x(points.length - 1)} y={HEIGHT - 6} textAnchor="end" className="fill-muted-foreground text-[11px]">
                {dateFmt.format(new Date(points.at(-1)!.at))}
              </text>
            )}

            {area && <path d={area} className="fill-series" fillOpacity={0.1} />}
            <path d={line} fill="none" className="stroke-series" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

            {a && active !== null && (
              <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={y(0)} className="stroke-muted-foreground" strokeWidth={1} />
            )}
            {points.map((p, i) => (
              <circle
                key={i}
                cx={x(i)}
                cy={y(p.percent)}
                r={i === active ? 6 : 4}
                className="fill-series stroke-card"
                strokeWidth={2}
              />
            ))}
          </svg>
        )}

        {a && (
          <div
            role="status"
            className="pointer-events-none absolute top-0 z-10 w-max max-w-40 -translate-x-1/2 rounded-lg border bg-popover px-2.5 py-1.5 text-xs shadow-md"
            style={{ left: tipLeft }}
          >
            <p className="flex items-center gap-1.5">
              <span aria-hidden className="inline-block h-0.5 w-3 rounded-full bg-series" />
              <strong className="text-sm tabular-nums">{a.percent}%</strong>
            </p>
            <p className="truncate text-muted-foreground">{a.quizTitle}</p>
            <p className="text-muted-foreground">{dateFmt.format(new Date(a.at))}</p>
          </div>
        )}
      </div>

      <details className="text-sm">
        <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">Show as table</summary>
        <table className="mt-2 w-full text-left text-xs">
          <thead className="text-muted-foreground">
            <tr>
              <th className="py-1 font-medium">Date</th>
              <th className="py-1 font-medium">Quiz</th>
              <th className="py-1 text-right font-medium">Score</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {[...points].reverse().map((p, i) => (
              <tr key={i}>
                <td className="py-1.5 whitespace-nowrap">{dateFmt.format(new Date(p.at))}</td>
                <td className="max-w-0 truncate py-1.5 pr-2">{p.quizTitle}</td>
                <td className="py-1.5 text-right tabular-nums">{p.percent}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

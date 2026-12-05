"use client";
import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import type { Rect } from "../../lib/search";
import { renderInto } from "./pdf";

/** Wait this long before drawing a page that just came near the view, so a fast scroll does not paint pages it flies past. */
const SETTLE_MS = 60;

interface Props {
  doc: PDFDocumentProxy | null;
  n: number;
  total: number;
  width: number;
  height: number;
  /** near the viewport: hold a canvas. Otherwise the slot is an empty page-sized placeholder. */
  live: boolean;
  rects: Rect[];
  activeMark: number;
  onAspect: (n: number, aspect: number) => void;
  onPainted: (n: number) => void;
}

/** One page of the stack: a fixed-size placeholder that draws its canvas only while it is live. */
export default function PageSlot({ doc, n, total, width, height, live, rects, activeMark, onAspect, onPainted }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [painted, setPainted] = useState(false);

  useEffect(() => {
    if (!live || !doc) return;
    let dead = false, task: RenderTask | null = null;
    const timer = setTimeout(async () => {
      try {
        const p = await doc.getPage(n);
        if (dead || !canvas.current) return;
        const base = p.getViewport({ scale: 1 });
        onAspect(n, base.height / base.width);
        const r = renderInto(p, canvas.current, width);
        task = r.task;
        await task.promise;
        if (dead) return;
        setPainted(true);
        onPainted(n);
      } catch { /* cancelled or failed: the placeholder stays */ }
    }, SETTLE_MS);
    return () => { dead = true; clearTimeout(timer); task?.cancel(); };
  }, [doc, n, width, live, onAspect, onPainted]);

  // leaving the window frees the bitmap now rather than whenever the canvas is collected
  useEffect(() => {
    if (!live) return;
    const el = canvas.current;
    return () => { if (el) { el.width = 0; el.height = 0; } setPainted(false); };
  }, [live]);

  return (
    <div className="pagewrap" data-slot={n} data-painted={live && painted ? "true" : undefined} style={{ width, height }}>
      {live && <canvas ref={canvas} aria-label={`Page ${n} of ${total}`} role="img" />}
      {live && rects.length > 0 && (
        <div className="marks" aria-hidden="true">
          {rects.map((r, i) => <span key={i} className={`mk${i === activeMark ? " active" : ""}`} data-active={i === activeMark ? "true" : undefined}
            style={{ left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.w * 100}%`, height: `${r.h * 100}%` }} />)}
        </div>
      )}
    </div>
  );
}

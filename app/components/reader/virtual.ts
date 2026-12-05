/** Layout maths for the continuous-scroll reader. Pure, so it is unit-tested without a browser. */

export interface Layout { tops: number[]; heights: number[]; total: number }

/** Stack pages top to bottom with `gap` between them. Index 0 is page 1. */
export function layoutPages(heights: number[], gap: number): Layout {
  const tops: number[] = [];
  let y = 0;
  for (const h of heights) { tops.push(y); y += h + gap; }
  return { tops, heights, total: Math.max(0, y - gap) };
}

/** Index of the page that contains `y`, or the one just above it when `y` falls in a gap. */
export function pageAt(l: Layout, y: number): number {
  let lo = 0, hi = l.tops.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (l.tops[mid] <= y) lo = mid; else hi = mid - 1;
  }
  return lo;
}

export interface View {
  /** 1-based page with the most of itself in the viewport (ties go to the lower number) */
  current: number;
  /** 1-based pages that should hold a canvas, ascending, never more than `cap` */
  active: number[];
}

/**
 * `y` is the scroll position in layout coordinates, `viewH` the viewport height.
 * Pages within `margin` of the viewport are rendered ahead of time; if that is more than `cap`,
 * the ones nearest the viewport centre win.
 */
export function viewFor(l: Layout, y: number, viewH: number, margin: number, cap: number): View {
  const n = l.tops.length;
  if (!n) return { current: 1, active: [] };
  const end = y + viewH;
  let current = pageAt(l, Math.max(0, y)), best = -1;
  const near: number[] = [];
  for (let i = pageAt(l, Math.max(0, y - margin)); i < n; i++) {
    const top = l.tops[i], bottom = top + l.heights[i];
    if (top > end + margin) break;
    if (bottom < y - margin) continue;
    near.push(i);
    const seen = Math.min(bottom, end) - Math.max(top, y);
    if (seen > best) { best = seen; current = i; }
  }
  const mid = y + viewH / 2;
  const dist = (i: number) => Math.abs(l.tops[i] + l.heights[i] / 2 - mid);
  const keep = near.length > cap ? near.sort((a, b) => dist(a) - dist(b)).slice(0, cap).sort((a, b) => a - b) : near;
  return { current: current + 1, active: keep.map((i) => i + 1) };
}

/** Scroll position (layout coordinates) that shows `frac` of the way down page `page`. */
export function yFor(l: Layout, page: number, frac = 0): number {
  const i = Math.min(Math.max(page - 1, 0), l.tops.length - 1);
  return l.tops[i] + frac * l.heights[i];
}

/** The page and fraction under the top of the viewport; the inverse of `yFor`. */
export function anchorAt(l: Layout, y: number): { page: number; frac: number } {
  const i = pageAt(l, Math.max(0, y));
  const frac = l.heights[i] ? Math.min(1, Math.max(0, (y - l.tops[i]) / l.heights[i])) : 0;
  return { page: i + 1, frac };
}

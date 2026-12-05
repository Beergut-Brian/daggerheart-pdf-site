import { describe, expect, it } from "vitest";
import { anchorAt, layoutPages, pageAt, viewFor, yFor } from "../../app/components/reader/virtual";

const book = (n: number, h = 1000, gap = 16) => layoutPages(Array.from({ length: n }, () => h), gap);

describe("reader virtual layout", () => {
  it("stacks pages with the gap and knows the total height", () => {
    const l = book(3, 100, 10);
    expect(l.tops).toEqual([0, 110, 220]);
    expect(l.total).toBe(320);
  });

  it("finds the page under a y, treating a gap as the page above", () => {
    const l = book(3, 100, 10);
    expect(pageAt(l, 0)).toBe(0);
    expect(pageAt(l, 105)).toBe(0);
    expect(pageAt(l, 110)).toBe(1);
    expect(pageAt(l, 9999)).toBe(2);
  });

  it("current page is the one with most of it in view", () => {
    const l = book(10, 1000, 0);
    expect(viewFor(l, 0, 800, 0, 8).current).toBe(1);
    expect(viewFor(l, 600, 800, 0, 8).current).toBe(1); // 400 of page 1, 400 of page 2: tie goes to the lower page
    expect(viewFor(l, 700, 800, 0, 8).current).toBe(2); // 300 of page 1, 500 of page 2
    expect(viewFor(l, 5000, 800, 0, 8).current).toBe(6);
  });

  it("an anchor round-trips through yFor", () => {
    const l = book(50, 1234, 16);
    const y = yFor(l, 17, 0.4);
    const a = anchorAt(l, y);
    expect(a.page).toBe(17);
    expect(a.frac).toBeCloseTo(0.4, 5);
  });

  it("scrolling a 300-page book to the end never holds more than the cap", () => {
    const l = book(300, 1100, 16);
    const view = 900, cap = 8;
    let peak = 0;
    const seen = new Set<number>();
    for (let y = 0; y <= l.total - view; y += 137) {
      const v = viewFor(l, y, view, view * 0.75, cap);
      peak = Math.max(peak, v.active.length);
      v.active.forEach((n) => seen.add(n));
      expect(v.active).toContain(v.current);
    }
    expect(peak).toBeLessThanOrEqual(cap);
    expect(peak).toBeGreaterThan(1);
    expect(seen.has(300)).toBe(true); // it did reach the end
    expect(seen.size).toBe(300); // and drew every page along the way, one window at a time
  });

  it("zoomed far out, the cap wins and the pages nearest the view stay", () => {
    const l = book(300, 120, 4); // tiny pages: ~30 fit in the window
    const v = viewFor(l, 20000, 900, 700, 8);
    expect(v.active.length).toBe(8);
    expect(v.active).toEqual([...v.active].sort((a, b) => a - b));
    const mid = pageAt(l, 20000 + 450) + 1;
    expect(Math.abs(v.active[0] - mid)).toBeLessThanOrEqual(8);
  });

  it("with no pages it is empty rather than throwing", () => {
    expect(viewFor(layoutPages([], 16), 0, 800, 100, 8)).toEqual({ current: 1, active: [] });
  });
});

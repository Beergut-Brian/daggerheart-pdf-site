import { describe, expect, it } from "vitest";
import { along, hop, riseCurve, tumble } from "../../public/table/js/dice-flight.js";
import { bounceInto } from "../../public/table/js/dice-table.js";

// The throw as the centre of a die sees it: the rise to the hand (420 ms), then the throw (1150 ms), at 60 fps,
// on a seeded batch of throws across the rolling area. The old throw hung at its top and buzzed sideways there.
const LIFT_MS = 420, THROW_MS = 1150, FRAME = 1000 / 60;
const AREA = { x0: -3.2, x1: 3.2, z0: 4.55, z1: 5.85 };
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

type P = { x: number; y: number; z: number };
function throwPath(r: () => number) {
  const rad = 0.27;
  const end = { x: AREA.x0 + rad + r() * (AREA.x1 - AREA.x0 - 2 * rad), z: AREA.z0 + rad + r() * (AREA.z1 - AREA.z0 - 2 * rad) };
  const start = { x: Math.min(AREA.x1 - rad, Math.max(AREA.x0 + rad, end.x + (r() - 0.5) * 0.3)), z: Math.min(AREA.z1 - rad, end.z + 0.45 + r() * 0.25) };
  const p0 = { x: Math.min(AREA.x1, Math.max(AREA.x0, end.x + (r() - 0.5) * 2)), z: 5 + r() * 0.6 };   // a die lying on the table: the picked-up Duality dice lie near the area
  const h0 = 1.25 + r() * 0.5, via = { ...end };
  if (r() < 0.55) { const wx = end.x >= start.x ? AREA.x1 - rad : AREA.x0 + rad; if (Math.abs(end.x - wx) < 1) via.x = 2 * wx - end.x; }
  const pts: P[] = [];
  for (let t = 0; t < LIFT_MS; t += FRAME) {
    const u = t / LIFT_MS, e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    pts.push({ x: p0.x + (start.x - p0.x) * e, y: h0 * riseCurve(u), z: p0.z + (start.z - p0.z) * e });
  }
  const lifted = pts.length;
  for (let t = 0; t <= THROW_MS; t += FRAME) {
    const u = t / THROW_MS, a = along(u);
    const f = bounceInto({ x: start.x + (via.x - start.x) * a, z: start.z + (via.z - start.z) * a }, rad, AREA);
    pts.push({ x: f.x, y: hop(u, h0), z: f.z });
  }
  return { pts, lifted, h0 };
}
const hSpeed = (a: P, b: P) => Math.hypot(b.x - a.x, b.z - a.z) / (FRAME / 1000);

describe("the throw's flight", () => {
  const r = rng(12345);
  const batch = Array.from({ length: 200 }, () => throwPath(r));

  it("never hangs at the top: within 0.5% of the apex for at most four frames", () => {
    for (const { pts, h0 } of batch) {
      let run = 0, worst = 0;
      for (const p of pts) { run = p.y > h0 * 0.995 ? run + 1 : 0; worst = Math.max(worst, run); }
      expect(worst).toBeLessThanOrEqual(4);   // an arc is flat for a moment at its peak; the old hold sat exactly at the apex for ~14 frames
    }
  });
  it("sideways speed does not jump or buzz near the top", () => {
    for (const { pts, h0, lifted } of batch) {
      const speeds = pts.slice(1).map((p, i) => hSpeed(pts[i], p));
      const top = pts.slice(1).map((p, i) => ({ s: speeds[i], near: p.y > h0 * 0.9 })).filter((o) => o.near);
      const peak = Math.max(...speeds);
      // frame to frame the speed changes smoothly in the throw (no step of more than 15% of the peak)
      const flip = (i: number) => i < 1 || i >= pts.length - 1 ? false : ["x", "z"].some((k) => { const q = k as "x" | "z"; return (pts[i + 1][q] - pts[i][q]) * (pts[i][q] - pts[i - 1][q]) < 0; });   // a frame that straddles an edge's rebound shows a shorter step
      for (let i = lifted; i < speeds.length; i++) if (![i - 1, i, i + 1].some(flip)) expect(Math.abs(speeds[i] - speeds[i - 1]), `speed step at frame ${i} (y ${pts[i].y.toFixed(2)}/${h0.toFixed(2)}, peak ${peak.toFixed(2)})`).toBeLessThanOrEqual(Math.max(0.15 * peak, 0.35));
      // and near the top it is not the throw's fastest part
      for (const o of top) expect(o.s).toBeLessThanOrEqual(peak * 0.8 + 0.2);
      // no sideways reversals while high up (a buzz flips the direction every few frames)
      let flips = 0;
      for (let i = 2; i < pts.length; i++) { if (pts[i - 1].y < h0 * 0.5) continue; const d1 = pts[i - 1].x - pts[i - 2].x, d2 = pts[i].x - pts[i - 1].x; if (d1 * d2 < -1e-9) flips++; }
      expect(flips).toBeLessThanOrEqual(1);
    }
  });
  it("lands inside the rolling area and ends at rest", () => {
    for (const { pts } of batch) {
      for (const p of pts) { expect(p.x).toBeGreaterThanOrEqual(AREA.x0); expect(p.x).toBeLessThanOrEqual(AREA.x1); expect(p.z).toBeGreaterThanOrEqual(AREA.z0); expect(p.z).toBeLessThanOrEqual(AREA.z1 + 0.01); }
      expect(hSpeed(pts[pts.length - 2], pts[pts.length - 1])).toBeLessThan(0.4);
    }
  });
  it("curve ends meet: along 0..1, tumble 0..1, hop starts at the apex and lands", () => {
    expect(along(0)).toBe(0); expect(along(1)).toBe(1); expect(tumble(0)).toBe(0); expect(tumble(1)).toBe(1);
    expect(hop(0, 1.5)).toBe(1.5); expect(hop(0.359, 1.5)).toBeLessThan(0.02);
    expect(riseCurve(1)).toBeCloseTo(1, 6);
    let prev = 0; for (let i = 1; i <= 100; i++) { const a = along(i / 100); expect(a).toBeGreaterThanOrEqual(prev); prev = a; }
  });
});

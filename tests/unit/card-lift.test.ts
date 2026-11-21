import { describe, expect, it } from "vitest";
import { applyLift, createLiftState, LIFT_DOWN_MS, LIFT_POSE, LIFT_UP_MS } from "../../public/table/js/card-lift.js";

describe("the attack card's pick-up", () => {
  it("hover raises it with a short ease and leaving sets it back down", () => {
    const l = createLiftState();
    l.hover(true);
    expect(l.step(0)).toBe(0);
    const mid = l.step(LIFT_UP_MS / 2000);
    expect(mid).toBeGreaterThan(0.3); expect(mid).toBeLessThan(0.7);
    expect(l.step(1)).toBe(1);
    l.hover(false);
    expect(l.step(LIFT_DOWN_MS / 2000)).toBeLessThan(0.7);
    expect(l.step(1)).toBe(0);
  });
  it("choosing an attack sets it down and it stays down until the pointer has left the card", () => {
    const l = createLiftState();
    l.hover(true); l.step(1);
    l.drop(); l.hover(true);          // the pointer is still over the card
    expect(l.up).toBe(false); expect(l.step(1)).toBe(0);
    l.hover(false); l.hover(true);    // moved off and back on
    expect(l.up).toBe(true);
  });
  it("a tap picks it up (touch) and release sets it down", () => {
    const l = createLiftState();
    l.pick(); expect(l.up).toBe(true); l.release(); expect(l.up).toBe(false);
  });
  it("reduced motion: no ease, just the raised and lowered states", () => {
    const l = createLiftState({ calm: true });
    l.pick(); expect(l.step(0.001)).toBe(1);
    l.release(); expect(l.step(0.001)).toBe(0);
  });
  it("the pose moves the mesh toward the viewer, tilts and grows it, and restores exactly", () => {
    type V = Record<string, number>;
    const mesh = { position: { set(x: number, y: number, z: number) { Object.assign(this, { x, y, z }); } } as V & { set(x: number, y: number, z: number): void }, rotation: { set(x: number, y: number) { Object.assign(this, { x, y }); } } as V & { set(x: number, y: number): void }, scale: { v: 0, setScalar(v: number) { this.v = v; } }, updateMatrixWorld() {} };
    const rest = { x: -5.55, y: 0, z: 3.55, rx: 0, ry: 0.2 };
    applyLift(mesh as never, rest, 1);
    expect(mesh.position.y).toBeCloseTo(LIFT_POSE.y); expect(mesh.position.z).toBeGreaterThan(rest.z); expect(mesh.rotation.x).toBeGreaterThan(0.5); expect(mesh.scale.v).toBeCloseTo(LIFT_POSE.grow);
    applyLift(mesh as never, rest, 0);
    expect(mesh.position).toMatchObject({ x: -5.55, y: 0, z: 3.55 }); expect(mesh.rotation).toMatchObject({ x: 0, y: 0.2 }); expect(mesh.scale.v).toBe(1);
  });
});

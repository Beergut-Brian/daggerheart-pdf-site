import { afterEach, describe, expect, it, vi } from "vitest";
import { canDrawHtmlInCanvas } from "../../app/components/PreviewTag";

function fakeDom(protoKeys: string[], glKeys: string[] | null) {
  const proto: Record<string, unknown> = {};
  for (const k of protoKeys) proto[k] = true;
  vi.stubGlobal("HTMLCanvasElement", { prototype: proto });
  vi.stubGlobal("document", {
    createElement: () => ({
      getContext: () => {
        if (!glKeys) return null;
        const gl: Record<string, unknown> = {};
        for (const k of glKeys) gl[k] = () => undefined;
        return gl;
      },
    }),
  });
}

afterEach(() => vi.unstubAllGlobals());

describe("canDrawHtmlInCanvas (can the /table scene run here)", () => {
  it("is true with HTML-in-Canvas", () => {
    fakeDom(["layoutSubtree"], ["texElementImage2D"]);
    expect(canDrawHtmlInCanvas()).toBe(true);
  });
  it("is true with WebGL 2 alone: /table falls back to painted surfaces (Opera GX, Firefox, Safari)", () => {
    fakeDom([], ["texImage2D"]);
    expect(canDrawHtmlInCanvas()).toBe(true);
    fakeDom(["layoutSubtree"], ["texImage2D"]);
    expect(canDrawHtmlInCanvas()).toBe(true);
  });
  it("is false without WebGL 2", () => {
    fakeDom(["layoutSubtree"], null);
    expect(canDrawHtmlInCanvas()).toBe(false);
  });
});

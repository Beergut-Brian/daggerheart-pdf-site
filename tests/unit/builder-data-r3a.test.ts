/* eslint-disable @typescript-eslint/no-explicit-any -- the data files are untyped JSON, walked generically */
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

// Fixes from the R3a fact-check of the Hope and Fear data (review/R3a-factcheck.md). Each test failed on the D3 data.
const dataDir = path.resolve(__dirname, "../../app/data/daggerheart");
const read = (f: string): any => JSON.parse(fs.readFileSync(path.join(dataDir, f + ".json"), "utf8"));

describe("R3a fixes", () => {
  it("Reborne's Found Family keeps the trade-in rule (pdf 32, card pdf 204)", () => {
    const c = read("communities").find((x: any) => x.id === "reborne");
    expect(c.feature.id).toBe("found-family");
    expect(c.feature.summary).toMatch(/swap this card/i);
    expect(c.feature.summary).toMatch(/new community|old one/i);
  });

  it("Voice of Dread magically speaks to a creature and the target is frozen with terror (pdf 181)", () => {
    const c = read("domain-cards").find((x: any) => x.id === "voice-of-dread");
    expect(c.summary).toMatch(/magically speak/i);
    expect(c.summary).toMatch(/frozen with terror/i);
    expect(c.summary).not.toMatch(/into the mind/i);
  });
});

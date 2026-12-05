import { describe, expect, it } from "vitest";
import { marlowe } from "../../app/lib/builder/character";
import { derive } from "../../app/lib/builder/derive";
import { core } from "../../app/lib/builder/cite";
import { packCharacter, packedFromHash, reportText, shareUrl, unpackCharacter } from "../../app/lib/builder/share";
import { exportText, importText } from "../../app/lib/builder/storage";

describe("share link", () => {
  it("packs the character into the fragment and reads the same character back", async () => {
    const c = { ...marlowe(), customEntries: [{ id: "n1", kind: "note" as const, text: "Carries a star chart", homebrew: true as const }] };
    const url = await shareUrl("https://x.test", c);
    expect(url.startsWith("https://x.test/builder/sheet#s=z1.")).toBe(true);
    const r = await unpackCharacter(packedFromHash(new URL(url).hash)!);
    expect(r.ok && r.character).toEqual(c);
  });
  it("is short enough for a URL", async () => { expect((await packCharacter(marlowe())).length).toBeLessThan(1500); });
  it("refuses damaged links and unknown ids", async () => {
    expect(await unpackCharacter("z1.@@@")).toMatchObject({ ok: false });
    expect(await unpackCharacter("q9.abc")).toMatchObject({ ok: false });
    expect(await unpackCharacter(await packCharacter({ ...marlowe(), classId: "pirate" }))).toMatchObject({ ok: false, error: expect.stringContaining("pirate") });
  });
  it("has no fragment when there is nothing to read", () => { expect(packedFromHash("")).toBeNull(); expect(packedFromHash("#other=1")).toBeNull(); });
});

describe("import shape", () => {
  it("refuses a file with parts of the wrong kind", () => {
    for (const bad of [{ traits: "x" }, { experiences: [] }, { domainCardIds: [1] }, { featureChoices: { a: 1 } }, { name: 5 }, { ancestry: { kind: "alien" } }])
      expect(importText(JSON.stringify({ ...marlowe(), ...bad }))).toMatchObject({ ok: false });
  });
  it("fills gaps from a blank character", () => {
    const { background, ...rest } = marlowe(); void background;
    const r = importText(JSON.stringify(rest));
    expect(r.ok && r.character.background).toEqual([]);
  });
  it("keeps homebrew entries and numbers unchanged", () => {
    const c = marlowe(), withHb = { ...c, customEntries: [{ id: "a", kind: "note" as const, text: "x", homebrew: true as const }] };
    const r = importText(exportText(withHb));
    expect(r.ok && r.character.customEntries).toHaveLength(1);
    expect(r.ok && derive(r.character)).toEqual(derive(c));
  });
});

describe("report text", () => {
  const c = { ...marlowe(), name: "Secret Name", customEntries: [{ id: "a", kind: "note" as const, text: "private homebrew", homebrew: true as const }] };
  const text = reportText(c, derive(c), [core(46)], "the thresholds look off", "https://x.test");
  it("names the data version, numbers, page link and the note", () => {
    expect(text).toContain("Rules data version:"); expect(text).toContain("Evasion 10"); expect(text).toContain("https://x.test/resources/core-rulebook?p=47"); expect(text).toContain("the thresholds look off");
  });
  it("leaves out the name and homebrew text", () => { expect(text).not.toContain("Secret Name"); expect(text).not.toContain("private homebrew"); });
});

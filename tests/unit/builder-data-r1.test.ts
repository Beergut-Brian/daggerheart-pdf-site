/* eslint-disable @typescript-eslint/no-explicit-any -- the data files are untyped JSON, walked generically */
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

// Fixes from the R1 fact-check (review/R1-factcheck.md). Each test failed on the D1 data and passes on the fixed data.
const dataDir = path.resolve(__dirname, "../../app/data/daggerheart");
const read = (f: string): any => JSON.parse(fs.readFileSync(path.join(dataDir, f + ".json"), "utf8"));

describe("R1 fixes", () => {
  it("Clank's Purposeful Design carries its permanent +1 Experience bonus (pdf 54)", () => {
    const clank = read("ancestries").find((a: any) => a.id === "clank");
    const f = clank.features.find((x: any) => x.id === "purposeful-design");
    expect(f.effects).toEqual([{ stat: "experience", op: "add", value: 1, when: "creation", choice: "one Experience of the player's pick" }]);
  });

  it("names and card labels keep a lower-case s after an apostrophe (Nature's Tongue, pdf 339)", () => {
    const cards = read("domain-cards");
    const nt = cards.find((c: any) => c.id === "natures-tongue");
    expect(nt.name).toBe("Nature’s Tongue");
    expect(nt.src.card).toBe("Nature’s Tongue (DH Core 209/270)");
    for (const file of ["classes", "subclasses", "ancestries", "communities", "domain-cards", "weapons", "armor"]) {
      for (const r of read(file)) expect(r.name, `${file}/${r.id}`).not.toMatch(/[a-z][’']S\b/);
    }
  });

  it("rules.json holds the level-up table (pdf 110-112, printed 109-111)", () => {
    const lu = read("rules").levelUp;
    expect(lu.src.pdf).toBe(111);
    expect(lu.advancementsPerLevel).toBe(2);
    expect(lu.tiers.map((t: any) => [t.tier, t.levels])).toEqual([[2, [2, 4]], [3, [5, 7]], [4, [8, 10]]]);
    expect(lu.tiers.map((t: any) => t.achievement.levelAt)).toEqual([2, 5, 8]);
    expect(lu.tiers.map((t: any) => t.achievement.clearsTraitMarks)).toEqual([false, true, true]);
    expect(lu.tiers.every((t: any) => t.achievement.experience.count === 1 && t.achievement.experience.modifier === 2 && t.achievement.proficiency === 1)).toBe(true);
    const slots = (id: string) => lu.options.find((o: any) => o.id === id).slots;
    expect(slots("traits")).toEqual({ 2: 3, 3: 3, 4: 3 });
    expect(slots("hp")).toEqual({ 2: 2, 3: 2, 4: 2 });
    expect(slots("stress")).toEqual({ 2: 2, 3: 2, 4: 2 });
    expect(slots("experiences")).toEqual({ 2: 1, 3: 1, 4: 1 });
    expect(slots("domainCard")).toEqual({ 2: 1, 3: 1, 4: 1 });
    expect(slots("evasion")).toEqual({ 2: 1, 3: 1, 4: 1 });
    expect(slots("subclassCard")).toEqual({ 2: 0, 3: 1, 4: 1 });
    expect(slots("proficiency")).toEqual({ 2: 0, 3: 1, 4: 1 });
    expect(slots("multiclass")).toEqual({ 2: 0, 3: 1, 4: 1 });
    expect(lu.options.find((o: any) => o.id === "proficiency").picks).toBe(2);
    expect(lu.options.find((o: any) => o.id === "multiclass").picks).toBe(2);
    expect(lu.options.find((o: any) => o.id === "domainCard").maxLevel).toEqual({ 2: 4, 3: 7, 4: null });
    expect(["hp", "stress", "evasion"].map((id) => lu.options.find((o: any) => o.id === id).grants)).toEqual([{ stat: "hp", by: 1 }, { stat: "stress", by: 1 }, { stat: "evasion", by: 1 }]);
    expect(lu.eachLevelUp).toEqual({ thresholdsPlus: 1, domainCard: true });
  });

  it("rules.json holds the starting equipment (pdf 19-20)", () => {
    const eq = read("rules").startingEquipment;
    expect(eq.src.pdf).toBe(20);
    expect(eq.items).toEqual(["torch", "50 feet of rope", "basic supplies", "a handful of gold"]);
    expect(eq.potionChoice).toEqual({ options: [{ name: "Minor Health Potion", clears: "hp", die: "d4" }, { name: "Minor Stamina Potion", clears: "stress", die: "d4" }] });
    expect(eq.gold).toEqual({ amount: null, note: "the book prints no number: one handful" });
    expect(eq.weaponChoice).toEqual(["one two-handed primary", "one one-handed primary and one one-handed secondary"]);
    expect(eq.armorChoice).toBe("one Tier 1 armor");
  });
});

describe("R1 sample: summaries that dropped a condition", () => {
  const all = (file: string) => JSON.stringify(read(file));
  it("keeps the conditions the page prints", () => {
    expect(all("subclasses")).toContain("Presence Roll made in conversation");
    const illiat = read("domain-cards").find((c: any) => c.id === "book-of-illiat").summary;
    expect(illiat).toMatch(/Spellcast Roll/);
    expect(illiat).toMatch(/until it takes damage/);
    expect(illiat).toMatch(/until your next rest/);
    expect(read("domain-cards").find((c: any) => c.id === "gifted-tracker").summary).toMatch(/tracking list/);
  });
});

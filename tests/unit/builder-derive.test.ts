import { describe, expect, it } from "vitest";
import { derive, ancestryFeatures } from "../../app/lib/builder/derive";
import { marlowe, newCharacter } from "../../app/lib/builder/character";
import { CLASSES, getArmor } from "../../app/lib/builder/data";
import { COMPANION, MIXED_SLOTS, MULTICLASS, STARTING_GOLD, STALWART_CUMULATIVE, THRESHOLD_BONUS_APPLIES_TO, READINGS } from "../../app/lib/builder/rules";
import type { Character } from "../../app/lib/builder/types";

const base = (over: Partial<Character>): Character => ({ ...newCharacter("2026-12-05T00:00:00Z", "t"), ...over });
const guardian = (over: Partial<Character> = {}) => base({ classId: "guardian", subclassId: "vengeance", ancestry: { kind: "single", id: "elf" }, communityId: "highborne", armorId: "leather-armor", ...over });

describe("golden: Marlowe Fairwind (Core p.22-23)", () => {
  const d = derive(marlowe());
  it("matches the book", () => {
    expect(d.evasion).toBe(10); expect(d.hp).toBe(6); expect(d.stress).toBe(6); expect(d.hope).toBe(2);
    expect(d.thrMajor).toBe(7); expect(d.thrSevere).toBe(14); expect(d.armorScore).toBe(3);
    expect(d.weapons[0].damage).toBe("1d6+3 magic"); expect(d.proficiency).toBe(1); expect(d.spellcastTrait).toBe("instinct");
    expect(d.experiences.map((e) => e.bonus)).toEqual([2, 2]);
  });
  it("has a why row for every number", () => {
    expect(d.why.thresholds.map((r) => r.value)).toContain("6 / 13");
    for (const k of Object.keys(d.why) as (keyof typeof d.why)[]) expect(d.why[k].length, k).toBeGreaterThan(0);
    for (const r of Object.values(d.why).flat()) expect(r.src, r.label).toBeTruthy();
  });
});

describe("every class baseline", () => {
  for (const c of CLASSES) it(`${c.id}: Evasion, HP and Stress from the class`, () => {
    const d = derive(base({ classId: c.id, subclassId: c.subclassIds[0], primaryId: "dagger" }));
    expect(d.evasion).toBe(c.evasion); expect(d.hp).toBe(c.hp); expect(d.stress).toBe(6);
    expect(d.armorScore).toBe(0); expect(d.thrMajor).toBeGreaterThanOrEqual(1);
  });
});

describe("number-changing features, each alone", () => {
  const anc = (id: string) => guardian({ ancestry: { kind: "single", id } });
  const g = () => derive(guardian({ ancestry: { kind: "single", id: "elf" } }));
  it("Giant Endurance +1 HP", () => expect(derive(anc("giant")).hp).toBe(g().hp + 1));
  it("Human High Stamina +1 Stress", () => expect(derive(anc("human")).stress).toBe(g().stress + 1));
  it("Simiah Nimble +1 Evasion", () => expect(derive(anc("simiah")).evasion).toBe(g().evasion + 1));
  it("Galapa Shell adds Proficiency to both thresholds", () => { const d = derive(anc("galapa")), e = g(); expect(d.thrMajor).toBe(e.thrMajor + 1); expect(d.thrSevere).toBe(e.thrSevere + 1); });
  it("Earthkin Stoneskin +1 Armor Score and thresholds", () => { const d = derive(anc("earthkin")), e = g(); expect(d.armorScore).toBe(e.armorScore + 1); expect(d.thrMajor).toBe(e.thrMajor + 1); });
  it("Clank: the picked Experience reads +3", () => {
    const d = derive(anc("clank")); expect(d.experiences.map((e) => e.bonus)).toEqual([2, 2]);
    expect(derive({ ...anc("clank"), featureChoices: { "clank-experience": "1" } }).experiences.map((e) => e.bonus)).toEqual([2, 3]);
  });
  it("Stalwart Unwavering +1 to both thresholds", () => { const d = derive(guardian({ subclassId: "stalwart" })), e = derive(guardian()); expect(d.thrMajor).toBe(e.thrMajor + 1); expect(d.thrSevere).toBe(e.thrSevere + 1); });
  it("Vengeance At Ease +1 Stress", () => expect(derive(guardian()).stress).toBe(7));
  it("School of War Battlemage +1 HP", () => expect(derive(base({ classId: "wizard", subclassId: "school-of-war" })).hp).toBe(6));
  it("School of Knowledge Prepared: three cards", () => { expect(derive(base({ classId: "wizard", subclassId: "school-of-knowledge" })).domainCardCount).toBe(3); expect(derive(base({ classId: "wizard", subclassId: "school-of-war" })).domainCardCount).toBe(2); });
  it("later-tier cards (Nightwalker Fleeting Shadow) are not counted at level 1, and count when unlocked", () => { const c = base({ classId: "rogue", subclassId: "nightwalker" }); expect(derive(c).evasion).toBe(12); expect(derive(c, { subclassTiers: ["foundation", "specialization", "mastery"] }).evasion).toBe(13); });
  it("Brawler with no weapons: Brawler's Strike and +1 Evasion; with a weapon, neither", () => {
    const none = derive(base({ classId: "brawler", subclassId: "juggernaut", featureChoices: { "brawler-trait": "strength" } }));
    expect(none.evasion).toBe(11); expect(none.weapons[0].damage).toBe("1d8+1d6 physical"); expect(none.weapons[0].trait).toBe("strength");
    expect(derive(base({ classId: "brawler", subclassId: "juggernaut", primaryId: "mace" })).evasion).toBe(10);
  });
  it("Warrior Combat Training adds the level to physical damage only", () => {
    expect(derive(base({ classId: "warrior", subclassId: "call-of-the-brave", primaryId: "broadsword" })).weapons[0].damage).toBe("1d8+1 physical");
  });
});

describe("gear modifiers", () => {
  const w = (over: Partial<Character>) => derive(guardian({ armorId: null, ...over }));
  for (const [id, ev] of [["gambeson-armor", 1], ["chainmail-armor", -1], ["full-plate-armor", -2], ["banded-armor", -1]] as const)
    it(`${id} Evasion ${ev}`, () => expect(w({ armorId: id }).evasion).toBe(w({}).evasion + ev));
  it("Full Plate −1 Agility; Scale Mail −1 Finesse", () => {
    expect(w({ armorId: "full-plate-armor", traits: { ...newCharacter().traits, agility: 1 } }).traits.agility).toEqual({ base: 1, effective: 0 });
    expect(w({ armorId: "scale-mail-armor", traits: { ...newCharacter().traits, finesse: 1 } }).traits.finesse.effective).toBe(0);
  });
  for (const id of ["greatsword", "warhammer"]) it(`${id} −1 Evasion`, () => expect(w({ primaryId: id }).evasion).toBe(w({}).evasion - 1));
  it("Halberd and Longbow −1 Finesse", () => { for (const id of ["halberd", "longbow"]) expect(w({ primaryId: id, traits: { ...newCharacter().traits, finesse: 2 } }).traits.finesse.effective).toBe(1); });
  it("Round Shield +1 and Tower Shield +2 Armor Score; Tower −1 Evasion", () => {
    const b = w({ primaryId: "dagger", armorId: "leather-armor" });
    expect(w({ primaryId: "dagger", secondaryId: "round-shield", armorId: "leather-armor" }).armorScore).toBe(b.armorScore + 1);
    const t = w({ primaryId: "dagger", secondaryId: "tower-shield", armorId: "leather-armor" }); expect(t.armorScore).toBe(b.armorScore + 2); expect(t.evasion).toBe(b.evasion - 1);
  });
  it("Rune Shield +1 Armor Score", () => expect(w({ primaryId: "dagger", secondaryId: "rune-shield", armorId: "leather-armor" }).armorScore).toBe(4));
  it("Heavy-Frame Wheelchair −1 Evasion", () => expect(w({ primaryId: "heavy-frame-wheelchair" }).evasion).toBe(w({}).evasion - 1));
  it("Mage Robes add the Spellcast trait to thresholds", () => {
    const d = derive(base({ classId: "wizard", subclassId: "school-of-war", armorId: "mage-robes", traits: { ...newCharacter().traits, knowledge: 2 } }));
    expect(d.thrMajor).toBe(4 + 1 + 2); expect(d.thrSevere).toBe(10 + 1 + 2);
    expect(derive(guardian({ armorId: "mage-robes" })).thrMajor).toBe(5);
  });
  it("no armor: Major = level, Severe = 2 × level, Armor Score 0", () => { const d = w({}); expect([d.armorScore, d.thrMajor, d.thrSevere, d.hasArmor]).toEqual([0, 1, 2, false]); });
  it("damage multiplies the die by Proficiency; the flat bonus is not multiplied", () => expect(w({ primaryId: "katana" }).weapons[0].damage).toBe("1d10+3 physical"));
  it("the caps hold", () => { const d = derive(guardian({ ancestry: { kind: "single", id: "giant" } })); expect(d.raw.hp).toBe(8); expect(d.hp).toBeLessThanOrEqual(12); });
});

describe("custom entries never change a number", () => {
  it("same numbers with and without homebrew entries", () => {
    const m = marlowe(); const withHb = { ...m, customEntries: [{ id: "a", kind: "item" as const, text: "Star chart +3 Evasion", homebrew: true as const }, { id: "b", kind: "experience" as const, text: "Royal Mage", homebrew: true as const }] };
    expect(derive(withHb)).toEqual(derive(m));
  });
});

describe("our readings DHB13-18", () => {
  it("DHB13 a: Stalwart thresholds are cumulative (+1, +3, +6)", () => {
    expect(STALWART_CUMULATIVE).toBe(true);
    const c = guardian({ subclassId: "stalwart" }), at = (t: ("foundation" | "specialization" | "mastery")[]) => derive(c, { subclassTiers: t }).thrMajor - derive(guardian()).thrMajor;
    expect(at(["foundation"])).toBe(1); expect(at(["foundation", "specialization"])).toBe(3); expect(at(["foundation", "specialization", "mastery"])).toBe(6);
  });
  it("DHB14 a: mixed ancestry is slot 1 of A plus slot 2 of B", () => {
    expect(MIXED_SLOTS).toEqual({ first: 1, second: 2 });
    const f = ancestryFeatures(base({ ancestry: { kind: "mixed", label: "Goblin-Orc", first: "goblin", second: "orc" } }));
    expect(f.map((x) => x.name)).toEqual(["Surefooted", "Tusks"]);
  });
  it("DHB15 a: Ranger companion 3 Stress, up to 6", () => { expect(COMPANION.stressStart).toBe(3); expect(COMPANION.stressMax).toBe(6); });
  it("DHB16 a: multiclass grants the class feature, one foundation card and one domain only", () => expect(MULTICLASS.grants).toEqual(["classFeature", "foundationCard", "domain"]));
  it("DHB17 a: starting gold is a blank free field", () => { expect(STARTING_GOLD).toBe(""); expect(newCharacter().gold).toBe(""); });
  it("DHB18 a: a threshold bonus hits Major and Severe both", () => {
    expect(THRESHOLD_BONUS_APPLIES_TO).toEqual(["thrMajor", "thrSevere"]);
    const a = derive(guardian({ primaryId: "dagger", secondaryId: "fighting-cloak", armorId: "leather-armor" })), b = derive(guardian({ primaryId: "dagger", armorId: "leather-armor" }));
    expect([a.thrMajor - b.thrMajor, a.thrSevere - b.thrSevere]).toEqual([2, 2]);
    expect(getArmor("leather-armor")).toBeTruthy();
  });
  it("each reading has a page and the text says it is ours", () => { expect(READINGS.map((r) => r.id)).toEqual(["DHB13", "DHB14", "DHB15", "DHB16", "DHB17", "DHB18", "BB1"]); for (const r of READINGS) { expect(r.text).toMatch(/Our reading/); expect(r.src.pdf).toBeGreaterThan(0); } });
});

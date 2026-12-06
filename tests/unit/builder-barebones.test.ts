import { describe, expect, it } from "vitest";
import { newCharacter } from "../../app/lib/builder/character";
import { derive } from "../../app/lib/builder/derive";
import { BARE_BONES } from "../../app/lib/builder/rules";
import { validate } from "../../app/lib/builder/validate";
import { exportText, importText } from "../../app/lib/builder/storage";
import { packCharacter, unpackCharacter } from "../../app/lib/builder/share";
import { CLASSES, getCard } from "../../app/lib/builder/data";
import type { Character } from "../../app/lib/builder/types";

const guardian = (over: Partial<Character> = {}, str = 2): Character => ({
  ...newCharacter(), classId: "guardian", subclassId: "stalwart", ancestry: { kind: "single", id: "human" }, communityId: "highborne",
  traits: { agility: 1, strength: str, finesse: -1, instinct: 0, presence: 1, knowledge: 0 }, primaryId: "battleaxe", potion: "health", classItem: 0,
  experiences: [{ name: "a" }, { name: "b" }], domainCardIds: [BARE_BONES.cardId, "get-back-up"], ...over,
});

describe("Bare Bones (Valor card, Core p.341)", () => {
  it("the card is in the data at Core p.341 (pdf 342) and the constants match its text", () => {
    const k = getCard(BARE_BONES.cardId)!;
    expect(k.domain).toBe("valor"); expect(k.src).toMatchObject({ page: 341, pdf: 342 }); expect(k.summary).toContain("9/19");
    expect([BARE_BONES.baseScore, BARE_BONES.thresholds.major, BARE_BONES.thresholds.severe]).toEqual([3, 9, 19]);
  });
  for (const str of [2, 0, -1]) it(`no armor + the card, Strength ${str}: Armor Score ${3 + str}, thresholds 9/19 plus level (and Stalwart still stacks)`, () => {
    const plain = derive(guardian({ domainCardIds: ["get-back-up"] }, str)), d = derive(guardian({}, str));
    expect(d.bareBones).toBe(true); expect(plain.bareBones).toBe(false);
    const extra = plain.thrMajor - plain.level; // Stalwart's bonus (and anything else) on top of the unarmored level
    expect(d.armorScore).toBe(3 + str);
    expect(d.thrMajor).toBe(9 + d.level + extra); expect(d.thrSevere).toBe(19 + d.level + (plain.thrSevere - 2 * plain.level));
    expect(d.hasArmor).toBe(true);
    expect(d.why.armorScore.map((r) => r.label)).toEqual(["Bare Bones, base Armor Score", "Your Strength"]);
    expect(d.why.armorScore[0].src).toMatchObject({ page: 341 });
  });
  it("at level 1 with Strength +2 the unarmored Guardian has 5 Armor Score and 10 / 20 + Stalwart", () => {
    const d = derive(guardian({}, 2)); expect(d.armorScore).toBe(5); expect(d.thrMajor).toBe(10 + 1); expect(d.thrSevere).toBe(20 + 1); // Stalwart +1 to both at level 1
  });
  it("armor worn: the card does nothing and the numbers are the armor's; real armor is unchanged", () => {
    const worn = derive(guardian({ armorId: "chainmail-armor" })), without = derive(guardian({ armorId: "chainmail-armor", domainCardIds: ["get-back-up"] }));
    expect(worn.bareBones).toBe(false); expect(worn.armorScore).toBe(without.armorScore); expect(worn.thrMajor).toBe(without.thrMajor);
  });
  it("without the card there is no effect, and the plain unarmored numbers stay", () => {
    const d = derive(guardian({ domainCardIds: [] })); expect(d.bareBones).toBe(false); expect(d.armorScore).toBe(0); expect(d.hasArmor).toBe(false);
  });
  it("V-BAREBONES: Bare Bones armor without the card is an error; with the card it is fine; the card with real armor is an info note", () => {
    const ids = (c: Character) => validate(c).map((i) => `${i.id}:${i.level}`);
    expect(ids(guardian({ armorId: "bare-bones", domainCardIds: ["get-back-up"] }))).toContain("V-BAREBONES:error");
    expect(ids(guardian({ armorId: "bare-bones" }))).not.toContain("V-BAREBONES:error");
    expect(ids(guardian({ armorId: "bare-bones" })).filter((x) => x.startsWith("V-ARMOR"))).toEqual([]);
    expect(ids(guardian({ armorId: "chainmail-armor" }))).toContain("V-BAREBONES-INFO:info");
    expect(ids(guardian({ armorId: null }))).not.toContain("V-ARMOR:warn"); // the card is the armor answer
    expect(ids(guardian({ armorId: null, domainCardIds: ["get-back-up"] }))).toContain("V-ARMOR:warn");
    expect(validate(guardian({ armorId: "chainmail-armor" })).filter((i) => i.level === "error").map((i) => i.id)).not.toContain("V-BAREBONES");
  });
  it("is offered where the class has the Valor domain: Guardian, Seraph, Brawler (from the data, no list)", () => {
    expect(CLASSES.filter((k) => k.domains.includes("valor")).map((k) => k.id).sort()).toEqual(["brawler", "guardian", "seraph"]);
  });
  it("share links and exports carry it; an old character without it is unaffected", async () => {
    const c = guardian({ armorId: "bare-bones" });
    const f = importText(exportText(c)); expect(f.ok && f.character.armorId).toBe("bare-bones");
    const l = await unpackCharacter(await packCharacter(c)); expect(l.ok && l.character.armorId).toBe("bare-bones");
    const old = guardian({ armorId: "chainmail-armor", domainCardIds: ["get-back-up"] }); expect(derive(old).bareBones).toBe(false);
  });
});

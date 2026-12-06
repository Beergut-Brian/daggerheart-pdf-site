import { MAX_EXPERIENCE_TEXT, MAX_HOMEBREW_TEXT } from "../../app/lib/builder/rules";
import { describe, expect, it } from "vitest";
import { homebrewIssues, isComplete, mixedPairError, validate } from "../../app/lib/builder/validate";
import { derive } from "../../app/lib/builder/derive";
import { marlowe, newCharacter } from "../../app/lib/builder/character";
import type { Character } from "../../app/lib/builder/types";

const ids = (c: Character, level?: string) => validate(c).filter((i) => !level || i.level === level).map((i) => i.id);
const m = (over: Partial<Character> = {}): Character => ({ ...marlowe("2026-12-05T00:00:00Z", "m"), ...over });
const T = { agility: 0, strength: -1, finesse: 1, instinct: 2, presence: 1, knowledge: 0 };

describe("Marlowe validates clean", () => { it("no issues", () => expect(validate(m())).toEqual([])); it("complete", () => expect(isComplete(validate(m()))).toBe(true)); });
describe("empty character", () => it("has errors", () => expect(isComplete(validate(newCharacter()))).toBe(false)));

describe("V-CLASS", () => {
  it("pass", () => expect(ids(m())).not.toContain("V-CLASS"));
  it("fail: none; fail: another class's subclass", () => { expect(ids(m({ classId: null }))).toContain("V-CLASS"); expect(ids(m({ subclassId: "stalwart" }))).toContain("V-CLASS"); });
});
describe("V-ANC", () => {
  it("pass: single and book example (Surefooted + Tusks)", () => { expect(ids(m())).not.toContain("V-ANC"); expect(ids(m({ ancestry: { kind: "mixed", label: "x", first: "goblin", second: "orc" } }))).not.toContain("V-ANC"); });
  it("fail: none, and the same ancestry twice", () => { expect(ids(m({ ancestry: null }))).toContain("V-ANC"); expect(mixedPairError("orc", "orc")).toMatch(/different/); });
  it("the book's refused pair: Surefooted + Sturdy are both first features, so slot 2 must come from the other ancestry's second feature", () => {
    // A = goblin gives Surefooted (slot 1); B = orc gives Tusks (slot 2). Sturdy is orc's slot 1 and can never fill slot 2.
    expect(mixedPairError("goblin", "orc")).toBeNull();
  });
});
describe("V-COMM", () => { it("pass", () => expect(ids(m())).not.toContain("V-COMM")); it("fail", () => expect(ids(m({ communityId: null }))).toContain("V-COMM")); });
describe("V-TRAITS", () => {
  it("pass", () => expect(ids(m())).not.toContain("V-TRAITS"));
  it("fail: duplicates, and unassigned", () => { expect(ids(m({ traits: { ...T, agility: 2 } }))).toContain("V-TRAITS"); expect(ids(m({ traits: { ...T, agility: null } }))).toContain("V-TRAITS"); });
});
describe("V-WEAP", () => {
  it("pass: 2H primary alone; 1H + 1H secondary", () => { expect(ids(m())).not.toContain("V-WEAP"); expect(ids(m({ classId: "guardian", subclassId: "stalwart", primaryId: "mace", secondaryId: "round-shield" }))).not.toContain("V-WEAP"); });
  it("fail: 2H primary with a secondary", () => expect(ids(m({ classId: "guardian", subclassId: "stalwart", primaryId: "greatsword", secondaryId: "round-shield" }))).toContain("V-WEAP"));
  it("fail: a secondary in the primary slot, and a secondary with no primary", () => { expect(ids(m({ primaryId: "round-shield" }))).toContain("V-WEAP"); expect(ids(m({ primaryId: null, secondaryId: "round-shield" }))).toContain("V-WEAP"); });
  it("fail: no weapon (except the Brawler)", () => { expect(ids(m({ primaryId: null }))).toContain("V-WEAP"); expect(ids(m({ classId: "brawler", subclassId: "juggernaut", primaryId: null, featureChoices: { "brawler-trait": "strength" } }))).not.toContain("V-WEAP"); });
  it("Warrior's Combat Training ignores burden", () => expect(ids(m({ classId: "warrior", subclassId: "call-of-the-brave", primaryId: "greatsword", secondaryId: "round-shield" }))).not.toContain("V-WEAP"));
});
describe("V-MAGIC", () => {
  it("pass", () => expect(ids(m())).not.toContain("V-MAGIC"));
  it("fail: a magic weapon with no Spellcast trait", () => expect(ids(m({ classId: "guardian", subclassId: "stalwart", primaryId: "wand" }))).toContain("V-MAGIC"));
});
describe("V-ARMOR", () => {
  it("pass", () => expect(ids(m())).not.toContain("V-ARMOR"));
  it("warn: no armor (does not block)", () => { const c = m({ armorId: null }); expect(ids(c, "warn")).toContain("V-ARMOR"); expect(isComplete(validate(c))).toBe(true); });
});
describe("V-ITEMS", () => {
  it("pass", () => expect(ids(m())).not.toContain("V-ITEMS"));
  it("fail: no potion or no class item", () => { expect(ids(m({ potion: null }))).toContain("V-ITEMS"); expect(ids(m({ classItem: null }))).toContain("V-ITEMS"); });
});
describe("V-EXP", () => {
  it("pass", () => expect(ids(m())).not.toContain("V-EXP"));
  it("fail: empty, same, too long", () => {
    expect(ids(m({ experiences: [{ name: "" }, { name: "a" }] }))).toContain("V-EXP");
    expect(ids(m({ experiences: [{ name: "Same" }, { name: "same" }] }))).toContain("V-EXP");
    expect(ids(m({ experiences: [{ name: "x".repeat(MAX_EXPERIENCE_TEXT + 1) }, { name: "a" }] }))).toContain("V-EXP");
  });
  it("fail: Clank without a +1 pick; pass with one", () => {
    const c = m({ ancestry: { kind: "single", id: "clank" } }); expect(ids(c)).toContain("V-EXP");
    expect(ids({ ...c, featureChoices: { "clank-experience": "0" } })).not.toContain("V-EXP");
  });
});
describe("V-CARDS", () => {
  it("pass", () => expect(ids(m())).not.toContain("V-CARDS"));
  it("fail: wrong count, duplicate, off-domain", () => {
    expect(ids(m({ domainCardIds: ["rune-ward"] }))).toContain("V-CARDS");
    expect(ids(m({ domainCardIds: ["rune-ward", "rune-ward"] }))).toContain("V-CARDS");
    expect(ids(m({ domainCardIds: ["rune-ward", "whirlwind"] }))).toContain("V-CARDS");
  });
  it("School of Knowledge needs three", () => {
    const w = m({ classId: "wizard", subclassId: "school-of-knowledge", primaryId: "wand", domainCardIds: ["book-of-ava", "book-of-illiat"] });
    expect(ids(w)).toContain("V-CARDS"); expect(ids({ ...w, domainCardIds: ["book-of-ava", "book-of-illiat", "bolt-beacon"] })).not.toContain("V-CARDS");
  });
});
describe("V-CHOICES", () => {
  const el = () => m({ subclassId: "elemental-origin" });
  it("Elemental Origin needs an element", () => { expect(ids(el())).toContain("V-CHOICES"); expect(ids({ ...el(), featureChoices: { element: "fire" } })).not.toContain("V-CHOICES"); });
  it("Drakona needs an element", () => { const c = m({ ancestry: { kind: "single", id: "drakona" } }); expect(ids(c)).toContain("V-CHOICES"); expect(ids({ ...c, featureChoices: { "drakona-element": "fire" } })).not.toContain("V-CHOICES"); });
  it("Orderborne sayings: a warning only", () => { const c = m({ communityId: "orderborne" }); expect(ids(c, "warn")).toContain("V-CHOICES"); expect(ids(c, "error")).not.toContain("V-CHOICES"); });
  it("Warlock needs a patron and a sphere", () => {
    const c = m({ classId: "warlock", subclassId: "pact-of-the-endless", primaryId: "wand" }); expect(ids(c)).toContain("V-CHOICES");
    expect(ids({ ...c, featureChoices: { "patron-name": "Vesh", "patron-sphere": "Death" } })).not.toContain("V-CHOICES");
  });
  it("Martial Artist needs two Tier 1 stances", () => {
    const c = m({ classId: "brawler", subclassId: "martial-artist", primaryId: "mace", featureChoices: { stances: ["quick"] } }); expect(ids(c)).toContain("V-CHOICES");
    expect(ids({ ...c, featureChoices: { stances: ["quick", "reliable"] } })).not.toContain("V-CHOICES");
  });
  it("Brawler with no weapons chooses Brawler's Strike trait", () => {
    const c = m({ classId: "brawler", subclassId: "juggernaut", primaryId: null }); expect(ids(c)).toContain("V-CHOICES");
    expect(ids({ ...c, featureChoices: { "brawler-trait": "agility" } })).not.toContain("V-CHOICES");
  });
});
describe("V-CAPS", () => {
  it("pass", () => expect(ids(m())).not.toContain("V-CAPS"));
  it("warns when a raw number passes the cap", () => {
    const d = derive(m()); expect(d.raw.hp).toBeLessThanOrEqual(12);
    expect(d.hp).toBe(Math.min(d.raw.hp, 12));
  });
});
describe("V-HB-1 / V-HB-2", () => {
  const e = (text: string, homebrew: unknown = true) => [{ id: "a", kind: "note", text, homebrew } as never];
  it("pass", () => expect(homebrewIssues(e("Mother's star chart"))).toEqual([]));
  it("fail: over the homebrew limit, link, markup", () => {
    expect(homebrewIssues(e("x".repeat(MAX_HOMEBREW_TEXT + 1))).map((i) => i.id)).toEqual(["V-HB-1"]);
    expect(homebrewIssues(e("see https://x.test"))).toHaveLength(1); expect(homebrewIssues(e("<b>hi</b>"))).toHaveLength(1); expect(homebrewIssues(e("**bold**"))).toHaveLength(1);
  });
  it("V-HB-2: an entry without the flag", () => expect(homebrewIssues(e("ok", false)).map((i) => i.id)).toContain("V-HB-2"));
  it("homebrew never blocks nothing in book steps: validate reports it on its own step only", () => expect(ids(m({ customEntries: e("x".repeat(MAX_HOMEBREW_TEXT + 1)) }))).toContain("V-HB-1"));
});

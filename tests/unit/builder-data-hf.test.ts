/* eslint-disable @typescript-eslint/no-explicit-any -- the data files are untyped JSON, walked generically */
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

// Hope & Fear rows (run D3). The OCR drops white-on-dark numbers, so every number pinned here was read off the page image
// (pass B, compared with the parser: work/diff-hf.md, resolved in scripts/builder-data/resolutions-hf.json).
const root = path.resolve(__dirname, "../..");
const dir = path.join(root, "app/data/daggerheart");
const read = (f: string): any => JSON.parse(fs.readFileSync(path.join(dir, f + ".json"), "utf8"));
const hf = (rows: any[]) => rows.filter((r) => r.book === "hope-and-fear");
const classes = hf(read("classes")), subclasses = hf(read("subclasses")), questions = hf(read("questions")), ancestries = hf(read("ancestries"));
const communities = hf(read("communities")), cards = hf(read("domain-cards")), weapons = hf(read("weapons")), armor = hf(read("armor"));
const version = read("version");
const text = JSON.parse(fs.readFileSync(path.join(root, "public/search/hope-and-fear.json"), "utf8")).t as string[];
const flat = (s: string) => s.toLowerCase().replace(/[’‘`]/g, "'").replace(/[−–—]/g, "-").replace(/[^a-z0-9+/'-]/g, "");
const page = (pdf: number) => flat(text[pdf - 1] ?? "");

describe("Hope & Fear counts (DATA-PLAN §1)", () => {
  it("has the level 1 rows", () => {
    expect(classes.map((c) => c.id).sort()).toEqual(["assassin", "brawler", "warlock", "witch"]);
    expect(subclasses).toHaveLength(8);
    expect(questions).toHaveLength(4);
    expect(ancestries.map((a) => a.id).sort()).toEqual(["aetheris", "earthkin", "emberkin", "gnome", "skykin", "tidekin"]);
    expect(communities.map((c) => c.id).sort()).toEqual(["duneborne", "freeborne", "frostborne", "hearthborne", "reborne", "warborne"]);
    expect(cards.map((c) => c.id).sort()).toEqual(["blighting-strike", "umbral-veil", "voice-of-dread"]);
    expect(weapons.filter((w) => w.slot === "primary" && w.category === "physical")).toHaveLength(6);
    expect(weapons.filter((w) => w.slot === "primary" && w.category === "magic")).toHaveLength(6);
    expect(weapons.filter((w) => w.slot === "secondary")).toHaveLength(6);
    expect(armor).toHaveLength(4);
    expect(version.counts["hope-and-fear"]).toEqual({ classes: 4, subclasses: 8, ancestries: 6, communities: 6, domainCards: 3, weapons: 18, armor: 4 });
  });
  it("every row, feature and sub-row carries book hope-and-fear and a page", () => {
    const bad: string[] = [];
    const walk = (o: any, where: string) => {
      if (Array.isArray(o)) return o.forEach((x, i) => walk(x, `${where}[${i}]`));
      if (!o || typeof o !== "object") return;
      if (o.src) { if (o.src.book !== "hope-and-fear" || o.src.pdf - o.src.page !== 1 || !Number.isInteger(o.src.page)) bad.push(where); }
      for (const [k, v] of Object.entries(o)) if (k !== "src" && k !== "alsoSrc") walk(v, `${where}.${k}`);
    };
    for (const rows of [classes, subclasses, questions, ancestries, communities, cards, weapons, armor]) rows.forEach((r) => { if (!r.src) bad.push(r.id); walk(r, r.id ?? r.classId); });
    expect(bad).toEqual([]);
  });
  it("2 subclasses per class; 2 features per ancestry; 1 per community; 3 + 3 questions", () => {
    for (const c of classes) {
      expect(subclasses.filter((s) => s.classId === c.id).map((s) => s.id).sort(), c.id).toEqual([...c.subclassIds].sort());
      expect(c.backgroundQs).toBe(3); expect(c.connectionQs).toBe(3);
    }
    for (const a of ancestries) expect(a.features.map((f: any) => f.position), a.id).toEqual([1, 2]);
  });
  it("ids stay unique across both books", () => {
    for (const f of ["classes", "subclasses", "ancestries", "communities", "domain-cards", "weapons", "armor"]) {
      const ids = read(f).map((r: any) => r.id);
      expect(new Set(ids).size, f).toBe(ids.length);
    }
  });
});

describe("numbers read off the page images", () => {
  const by = (rows: any[], id: string) => rows.find((r) => r.id === id);
  it("class Evasion, HP and domains (the OCR lost every HP)", () => {
    const want: Record<string, [number, number, string[]]> = {
      assassin: [12, 5, ["blade", "midnight"]], brawler: [10, 6, ["valor", "bone"]], warlock: [11, 5, ["dread", "grace"]], witch: [10, 6, ["sage", "dread"]],
    };
    for (const [id, [ev, hp, dom]] of Object.entries(want)) expect([by(classes, id).evasion, by(classes, id).hp, by(classes, id).domains], id).toEqual([ev, hp, dom]);
    for (const c of classes) expect(c.hopeFeature.cost.hope, c.id).toBe(3);
  });
  it("Dread is shared by Warlock and Witch; the other domains by their classes", () => {
    expect(classes.filter((c) => c.domains.includes("dread")).map((c) => c.id).sort()).toEqual(["warlock", "witch"]);
    for (const c of cards) expect(classes.some((k) => k.domains.includes(c.domain)), c.id).toBe(true);
  });
  it("armor base scores (the OCR lost all four) and thresholds", () => {
    const want: Record<string, [number, number, number]> = { "mage-robes": [4, 10, 2], "brigandine-armor": [6, 12, 3], "scale-mail-armor": [7, 14, 3], "banded-armor": [8, 16, 4] };
    for (const [id, [maj, sev, score]] of Object.entries(want)) expect([by(armor, id).baseThresholds.major, by(armor, id).baseThresholds.severe, by(armor, id).baseScore], id).toEqual([maj, sev, score]);
    expect(by(armor, "banded-armor").effects).toEqual([{ stat: "evasion", op: "add", value: -1 }]);
    expect(by(armor, "scale-mail-armor").effects).toEqual([{ stat: "finesse", op: "add", value: -1 }]);
  });
  it("Dread level 1 cards: level, recall, type", () => {
    const want: Record<string, number> = { "blighting-strike": 1, "umbral-veil": 1, "voice-of-dread": 0 };
    for (const [id, recall] of Object.entries(want)) expect([by(cards, id).level, by(cards, id).recall, by(cards, id).type, by(cards, id).domain], id).toEqual([1, recall, "spell", "dread"]);
  });
  it("Tier 1 weapons", () => {
    const want: Record<string, [string, string, string, number, string, number]> = {
      katana: ["agility", "melee", "d10", 3, "phy", 2], "brass-knuckles": ["strength", "melee", "d8", 1, "phy", 1], scimitar: ["presence", "melee", "d8", 1, "phy", 1],
      "twisted-dagger": ["knowledge", "melee", "d8", 0, "phy", 1], whipsword: ["finesse", "veryClose", "d8", 0, "phy", 1], "rope-dart": ["instinct", "close", "d6", 1, "phy", 2],
      brightsword: ["strength", "melee", "d10", 3, "mag", 2], shadowblade: ["presence", "melee", "d8", 0, "phy/mag", 1], "enchanted-chakram": ["finesse", "close", "d6", 1, "mag", 1],
      "casting-dagger": ["instinct", "close", "d6", 0, "mag", 1], "runelock-pistol": ["knowledge", "far", "d6", 3, "mag", 1], "arcane-rifle": ["agility", "veryFar", "d10", 3, "mag", 2],
      hatchet: ["agility", "melee", "d8", 0, "phy", 1], "offhand-brass-knuckles": ["strength", "melee", "d8", 0, "phy", 1], "throwing-knives": ["finesse", "melee", "d8", 0, "phy", 1],
      "fighting-cloak": ["presence", "melee", "d4", 0, "phy", 1], "rune-shield": ["knowledge", "melee", "d4", 0, "mag", 1], "focus-runes": ["instinct", "veryClose", "d6", 0, "mag", 1],
    };
    expect(Object.keys(want).sort()).toEqual(weapons.map((w) => w.id).sort());
    for (const [id, [trait, range, dice, mod, type, burden]] of Object.entries(want)) {
      const w = by(weapons, id);
      expect([w.trait, w.range, w.damage.dice, w.damage.mod, w.damage.type, w.burden], id).toEqual([trait, range, dice, mod, type, burden]);
    }
    // dashes in the Feature column
    for (const id of ["brass-knuckles", "scimitar", "rope-dart", "brightsword"]) expect(by(weapons, id).feature, id).toBeNull();
    expect(by(weapons, "fighting-cloak").effects).toEqual([{ stat: "thrMajor", op: "add", value: 2 }, { stat: "thrSevere", op: "add", value: 2 }]);
    expect(by(weapons, "rune-shield").effects).toEqual([{ stat: "armorScore", op: "add", value: 1 }]);
  });
});

describe("new creation choices and sheet effects", () => {
  const by = (rows: any[], id: string) => rows.find((r) => r.id === id);
  it("Earthkin Stoneskin: +1 Armor Score and +1 to both thresholds at creation; no other H&F ancestry or community moves a number", () => {
    const stone = by(ancestries, "earthkin").features[0];
    expect(stone.name).toBe("Stoneskin");
    expect(stone.effects).toEqual([
      { stat: "armorScore", op: "add", value: 1, when: "creation" }, { stat: "thrMajor", op: "add", value: 1, when: "creation" }, { stat: "thrSevere", op: "add", value: 1, when: "creation" },
    ]);
    const others = [...ancestries.flatMap((a) => a.features.map((f: any) => [a.id, f])), ...communities.map((c) => [c.id, c.feature])].filter(([id, f]: any) => f.effects?.length && id !== "earthkin");
    expect(others).toEqual([]);
  });
  it("Juggernaut Rugged: +3 Severe threshold (permanent); Martial Artist and Juggernaut print no Spellcast trait", () => {
    expect(by(subclasses, "juggernaut").foundation[0]).toMatchObject({ name: "Rugged", effects: [{ stat: "thrSevere", op: "add", value: 3 }] });
    expect(by(subclasses, "juggernaut").spellcastTrait).toBeNull();
    expect(by(subclasses, "martial-artist").spellcastTrait).toBeNull();
    const traits = Object.fromEntries(subclasses.map((s) => [s.id, s.spellcastTrait]));
    expect(traits).toMatchObject({ "executioners-guild": "agility", "poisoners-guild": "knowledge", "pact-of-the-endless": "presence", "pact-of-the-wrathful": "presence", hedge: "knowledge", moon: "instinct" });
  });
  it("Martial Artist: choose two Tier 1 stances from four; Focus holds 6", () => {
    const ma = by(subclasses, "martial-artist");
    expect(ma.stanceChoice).toEqual({ tier: 1, count: 2 });
    expect(ma.focus).toEqual({ max: 6 });
    expect(ma.stances.map((s: any) => s.name)).toEqual(["Favored", "Invigorating", "Quick", "Reliable"]);
    for (const s of ma.stances) expect(s.tier).toBe(1);
  });
  it("Brawler's Strike: Melee, d8+d6 physical, any trait, +1 Evasion while it is the only active weapon; Combo Die starts at d4", () => {
    const b = by(classes, "brawler");
    expect(b.grantedWeapon).toMatchObject({ name: "Brawler's Strike", trait: "choice", range: "melee", damage: "d8+d6 phy", evasionBonus: 1 });
    expect(b.comboDie).toBe("d4");
  });
  it("Warlock patron: 3 Favor to start, Patron Die d6 rising to d8 at level 5, 24 example spheres", () => {
    const p = by(classes, "warlock").patron;
    expect(p).toMatchObject({ startingFavor: 3, patronDie: "d6", patronDieUpgrade: { level: 5, die: "d8" } });
    expect(p.spheres).toHaveLength(24);
    expect(p.spheres).toEqual(expect.arrayContaining(["Nature", "Death", "War", "Wisdom", "Mischief"]));
  });
  it("Witch Commune and Moon Lunar Phases keep the rows the OCR lost (the 6 and the 4)", () => {
    expect(by(classes, "witch").classFeatures.map((f: any) => f.name)).toEqual(["Hex", "Commune"]);
    expect(by(subclasses, "moon").mastery[0].summary).toMatch(/4 Full/);
    expect(by(classes, "witch").classFeatures[1].summary).toMatch(/6/);
  });
  it("Pummeljoy is the printed name", () => {
    expect(by(subclasses, "juggernaut").mastery.map((f: any) => f.name)).toContain("Pummeljoy");
  });
});

describe("cross-sources: the printable pages (pdf 183, 184, 198-204) agree with the chapter rows", () => {
  it("Tier 1 gear equals the printable on pdf 183", () => {
    const p = page(183);
    for (const w of weapons) {
      expect(w.alsoSrc?.pdf, w.id).toBe(183);
      expect(p.includes(flat(`${w.damage.dice}${w.damage.mod ? "+" + w.damage.mod : ""} ${w.damage.type}`)), `${w.id} damage`).toBe(true);
      expect(p.includes(flat(w.name.split(" ").pop()!)), w.id).toBe(true);
    }
    for (const a of armor) {
      expect(a.alsoSrc?.pdf, a.id).toBe(183);
      expect(p.includes(flat(`${a.baseThresholds.major}/${a.baseThresholds.severe}`)), a.id).toBe(true);
    }
  });
  it("Dread level 1 cards, subclass cards, ancestry and community cards are on their printable pages", () => {
    for (const c of cards) expect(c.alsoSrc?.pdf, c.id).toBe(198);
    // the book prints the subclass cards on pdf 200-202 and ancestry cards on 203; only three community cards fit on 204
    expect(Object.fromEntries(subclasses.map((s) => [s.id, s.alsoSrc?.pdf]))).toEqual({
      "executioners-guild": 200, "poisoners-guild": 200, juggernaut: 201, "martial-artist": 201, "pact-of-the-endless": 201, "pact-of-the-wrathful": 202, hedge: 202, moon: 202,
    });
    for (const a of ancestries) expect(a.alsoSrc?.pdf, a.id).toBe(203);
    expect(communities.filter((c) => c.alsoSrc).map((c) => c.id).sort()).toEqual(["hearthborne", "reborne", "warborne"]);
    expect(by184()).toBe(true);
  });
  function by184() {
    const ma = subclasses.find((s) => s.id === "martial-artist")!;
    return ma.stances.every((s: any) => s.alsoSrc?.pdf === 184 && page(184).includes(flat(s.name + ":")));
  }
  it("the printable Dread pages 199-200 are headed BLOOD DOMAIN in the book itself (the label is a misprint: pdf 198 is headed DREAD DOMAIN and the cards on 199-200 are the same domain's)", () => {
    expect(page(199).startsWith("blooddomain")).toBe(true);
    expect(page(198)).toContain("dreaddomain");
  });
});

describe("Hope & Fear data keeps the R1 rules", () => {
  it("the effect stat list includes experience, and the Core Clank rule is untouched", () => {
    const clank = read("ancestries").find((a: any) => a.id === "clank");
    expect(clank.features[0].effects[0].stat).toBe("experience");
  });
  it("version.json names both PDFs with their SHA-256", () => {
    expect(Object.keys(version.books).sort()).toEqual(["core", "hope-and-fear"]);
    for (const b of Object.values(version.books) as any[]) expect(b.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(version.books["hope-and-fear"].pages).toBe(204);
  });
});

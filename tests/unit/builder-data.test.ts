/* eslint-disable @typescript-eslint/no-explicit-any -- the data files are untyped JSON, walked generically */
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

// Data-integrity tests for app/data/daggerheart/*.json (DATA-PLAN §3). Rows from another book (Hope & Fear, run D3)
// are checked against that book's search text through BOOK_SLUG, with no change to the checks.
const root = path.resolve(__dirname, "../..");
const dataDir = path.join(root, "app/data/daggerheart");
const BOOK_SLUG: Record<string, string> = { core: "core-rulebook", "hope-and-fear": "hope-and-fear" };

type Src = { book: string; page: number; pdf: number; card?: string };
type Effect = { stat: string; op: string; value: number | string; when?: string };
type Feature = { id: string; name: string; summary: string; position?: number; effects?: Effect[]; scaling?: unknown; src: Src };
type Row = { id: string; name: string; book?: string; src: Src; alsoSrc?: { book: string; pdf: number; card: string } } & Record<string, any>;

const read = <T = Row[]>(f: string): T => JSON.parse(fs.readFileSync(path.join(dataDir, f + ".json"), "utf8"));
// every row, both books (the generic checks), and the Core rows alone (the Core counts, pairs and cross-sources)
const allClasses = read("classes");
const allSubclasses = read("subclasses");
const allQuestions = read<any[]>("questions");
const allAncestries = read("ancestries");
const allCommunities = read("communities");
const allCards = read("domain-cards");
const allWeapons = read("weapons");
const allArmor = read("armor");
const coreRows = <T extends { book?: string }>(rows: T[]): T[] => rows.filter((r) => (r.book ?? "core") === "core");
const classes = coreRows(allClasses);
const subclasses = coreRows(allSubclasses);
const questions = coreRows(allQuestions);
const ancestries = coreRows(allAncestries);
const communities = coreRows(allCommunities);
const cards = coreRows(allCards);
const weapons = coreRows(allWeapons);
const armor = coreRows(allArmor);
const rules = read<any>("rules");
const version = read<any>("version");

const searchCache: Record<string, { t: string[] }> = {};
function pageText(book: string, pdf: number): string {
  const slug = BOOK_SLUG[book];
  searchCache[slug] ??= JSON.parse(fs.readFileSync(path.join(root, "public/search", slug + ".json"), "utf8"));
  return searchCache[slug].t[pdf - 1] ?? "";
}
// compare text across the book's glyph quirks: ligature swaps, curly quotes, minus signs, case, spacing
const norm = (s: string) =>
  s.replace(/ɇ/g, "ff").replace(/Ɋ/g, "fi").replace(/Ɉ/g, "ffi").replace(/[’‘`í]/g, "'").replace(/[−–—]/g, "-").replace(/\s+:/g, ":").replace(/\s+/g, " ").toLowerCase().trim();
// Hope & Fear is OCR text that runs words together ("MarkedforDeath"), so its names are also looked for without spaces
const nospace = (s: string) => norm(s).replace(/\s+/g, "");
// Known OCR misreads of a printed name (checked on the page image): "Otherworldly Ire" is read with a lowercase L for the I
const OCR_VARIANTS: Record<string, string> = { "otherworldly ire": "otherworldly lre" };
// A table row's name can be split over two lines of the flat text ("Brass ... Knuckles"), so each word is looked for on the page too
const has = (book: string, pdf: number, needle: string) => {
  const page = norm(pageText(book, pdf));
  if (page.includes(norm(needle))) return true;
  if (book === "core") return false;
  const flat = nospace(pageText(book, pdf));
  return (
    flat.includes(nospace(needle)) ||
    (OCR_VARIANTS[norm(needle)] !== undefined && flat.includes(nospace(OCR_VARIANTS[norm(needle)]))) ||
    (norm(needle).includes(" ") && norm(needle).split(" ").every((w) => flat.includes(w)))
  );
};

const allRows: [string, Row[]][] = [
  ["classes", allClasses], ["subclasses", allSubclasses], ["questions", allQuestions as Row[]], ["ancestries", allAncestries],
  ["communities", allCommunities], ["domain-cards", allCards], ["weapons", allWeapons], ["armor", allArmor],
];

describe("every row cites a book and a page", () => {
  for (const [file, rows] of allRows) {
    it(`${file}: each row and each nested feature has src {book, page, pdf}`, () => {
      const missing: string[] = [];
      const check = (where: string, s: Src | undefined) => {
        if (!s || !s.book || !BOOK_SLUG[s.book] || !Number.isInteger(s.page) || !Number.isInteger(s.pdf)) missing.push(where);
        else if (s.pdf - s.page !== 1) missing.push(where + " (page/pdf offset)"); // Core: printed page = pdf page - 1
      };
      for (const r of rows) {
        check(`${r.id}`, r.src);
        for (const k of ["hopeFeature", "feature"]) if (r[k]?.src !== undefined || (k === "feature" && file === "communities")) check(`${r.id}.${k}`, r[k]?.src);
        for (const k of ["classFeatures", "features", "foundation", "specialization", "mastery"]) for (const f of r[k] ?? []) check(`${r.id}.${f.id}`, f.src);
        if (r.qSrc) check(`${r.id}.qSrc`, r.qSrc);
      }
      expect(missing).toEqual([]);
    });
  }
  it("rules.json constants each cite a page", () => {
    const walk = (o: any, p: string, out: string[]) => {
      if (o && typeof o === "object" && "value" in o && !o.src) out.push(p);
      if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) if (k !== "src") walk(v, `${p}.${k}`, out);
    };
    const bad: string[] = [];
    walk(rules, "rules", bad);
    expect(bad).toEqual([]);
    expect(rules.traitModifiers.src.pdf).toBe(18);
  });
  it("ids are unique within each file", () => {
    for (const [file, rows] of allRows) {
      if (file === "questions") continue;
      const ids = rows.map((r) => r.id);
      expect(new Set(ids).size, file).toBe(ids.length);
    }
  });
});

describe("citation check: the cited page text holds the row's name", () => {
  it("rows and features are found on their pdf page", () => {
    const missing: string[] = [];
    const need = (r: { src: Src }, name: string, label: string) => { if (!has(r.src.book, r.src.pdf, name)) missing.push(`${label} not on pdf ${r.src.pdf}`); };
    for (const [file, rows] of allRows) {
      if (file === "questions") continue;
      for (const r of rows) {
        need(r, r.name, `${file}/${r.id}`);
        for (const k of ["classFeatures", "features", "foundation", "specialization", "mastery"]) for (const f of r[k] ?? []) need(f, f.name, `${file}/${r.id}/${f.id}`);
        if (r.hopeFeature) need(r.hopeFeature, r.hopeFeature.name, `${file}/${r.id}/hope`);
        if (file === "communities") need(r.feature, r.feature.name, `${file}/${r.id}/feature`);
        if (r.feature && file !== "communities") need(r, r.feature.name, `${file}/${r.id}/feature`);
      }
    }
    expect(missing).toEqual([]);
  });
  it("question pages hold the BACKGROUND QUESTIONS heading", () => {
    for (const q of allQuestions) expect(has(q.src.book, q.src.pdf, "BACKGROUND QUESTIONS"), q.classId).toBe(true);
  });
});

describe("counts", () => {
  it("has the Core level 1 rows", () => {
    expect(classes).toHaveLength(9);
    expect(subclasses).toHaveLength(18);
    expect(ancestries).toHaveLength(18);
    expect(communities).toHaveLength(9);
    expect(cards).toHaveLength(27);
    expect(weapons.filter((w) => w.slot === "primary" && w.category === "physical")).toHaveLength(15);
    expect(weapons.filter((w) => w.slot === "primary" && w.category === "magic")).toHaveLength(10);
    expect(weapons.filter((w) => w.slot === "secondary")).toHaveLength(7);
    expect(weapons.filter((w) => w.slot === "wheelchair")).toHaveLength(3);
    expect(armor).toHaveLength(4);
    expect(questions).toHaveLength(9);
    expect(version.counts.core).toMatchObject({ classes: 9, subclasses: 18, ancestries: 18, communities: 9, domainCards: 27, weapons: 35, armor: 4 });
  });
  it("has 2 subclasses per class, each with the three tiers", () => {
    for (const c of classes) {
      const subs = subclasses.filter((s) => s.classId === c.id);
      expect(subs.map((s) => s.id).sort(), c.id).toEqual([...c.subclassIds].sort());
      expect(subs, c.id).toHaveLength(2);
      for (const s of subs) for (const t of ["foundation", "specialization", "mastery"]) expect(s[t].length, `${s.id}.${t}`).toBeGreaterThan(0);
    }
  });
  it("has exactly 2 features per ancestry (positions 1, 2) and 1 per community", () => {
    for (const a of ancestries) expect(a.features.map((f: Feature) => f.position), a.id).toEqual([1, 2]);
    for (const c of communities) expect(c.feature.name, c.id).toBeTruthy();
  });
  it("has 3 level 1 cards per domain", () => {
    const by: Record<string, number> = {};
    for (const c of cards) by[c.domain] = (by[c.domain] ?? 0) + 1;
    expect(Object.keys(by).sort()).toEqual(["arcana", "blade", "bone", "codex", "grace", "midnight", "sage", "splendor", "valor"]);
    for (const [d, n] of Object.entries(by)) expect(n, d).toBe(3);
    for (const c of cards) expect(c.level).toBe(1);
  });
  it("has 3 background and 3 connection questions per class", () => {
    for (const q of questions) { expect(q.background, q.classId).toHaveLength(3); expect(q.connections, q.classId).toHaveLength(3); }
    for (const c of classes) { expect(c.backgroundQs).toBe(3); expect(c.connectionQs).toBe(3); }
  });
});

describe("domain pairs (Core p.24-26)", () => {
  it("every domain is used by exactly 2 classes, and every class has 2 domains", () => {
    const use: Record<string, string[]> = {};
    for (const c of classes) {
      expect(c.domains, c.id).toHaveLength(2);
      for (const d of c.domains) (use[d] ??= []).push(c.id);
    }
    for (const [d, who] of Object.entries(use)) expect(who, d).toHaveLength(2);
    expect(Object.keys(use)).toHaveLength(9);
    // a class's level 1 cards come only from its own two domains
    for (const c of cards) expect(classes.some((k) => k.domains.includes(c.domain)), c.id).toBe(true);
  });
});

describe("value ranges", () => {
  it("classes", () => {
    for (const c of allClasses) {
      expect(c.evasion, c.id).toBeGreaterThanOrEqual(9);
      expect(c.evasion, c.id).toBeLessThanOrEqual(12);
      expect(c.hp, c.id).toBeGreaterThanOrEqual(5);
      expect(c.hp, c.id).toBeLessThanOrEqual(7);
      expect(c.hopeFeature.cost.hope, c.id).toBe(3);
      expect(c.classItems, c.id).toHaveLength(2);
      expect(c.classFeatures.length, c.id).toBeGreaterThan(0);
    }
  });
  it("domain cards", () => {
    for (const c of allCards) {
      expect(c.recall, c.id).toBeGreaterThanOrEqual(0);
      expect(c.recall, c.id).toBeLessThanOrEqual(4);
      expect(["ability", "spell", "grimoire"], c.id).toContain(c.type);
    }
  });
  it("weapons", () => {
    for (const w of allWeapons) {
      expect(["d4", "d6", "d8", "d10", "d12", "d20"], w.id).toContain(w.damage.dice);
      expect([1, 2], w.id).toContain(w.burden);
      expect(["phy", "mag", "phy/mag"], w.id).toContain(w.damage.type); // "phy/mag": the damage cell prints both (Hope & Fear Shadowblade)
      expect(["melee", "veryClose", "close", "far", "veryFar"], w.id).toContain(w.range);
      expect(w.tier).toBe(1);
      expect(Number.isInteger(w.damage.mod), w.id).toBe(true);
      // magic weapons need a Spellcast trait; the wheelchair's own trait is "spellcast"
      if (w.damage.type !== "phy") expect(w.category, w.id).toBe("magic");
    }
  });
  it("armor", () => {
    for (const a of allArmor) {
      // Core Tier 1 scores are 3-4; Hope & Fear Mage Robes is 2 (read off the page image, pdf 53)
      expect(a.baseScore, a.id).toBeGreaterThanOrEqual(a.book === "hope-and-fear" ? 2 : 3);
      expect(a.baseScore, a.id).toBeLessThanOrEqual(4);
      expect(a.baseThresholds.major, a.id).toBeLessThan(a.baseThresholds.severe);
      expect(a.tier).toBe(1);
    }
  });
  it("effects use known stats", () => {
    const stats = ["evasion", "hp", "stress", "hope", "experience", "armorScore", "thrMajor", "thrSevere", "domainCards", "agility", "strength", "finesse", "instinct", "presence", "knowledge"];
    const all: Effect[] = [];
    for (const r of [...allClasses, ...allSubclasses, ...allAncestries, ...allCommunities, ...allWeapons, ...allArmor] as Row[]) {
      for (const k of ["classFeatures", "features", "foundation", "specialization", "mastery"]) for (const f of r[k] ?? []) all.push(...(f.effects ?? []));
      if (r.feature?.effects) all.push(...r.feature.effects);
      if (Array.isArray(r.effects)) all.push(...r.effects);
    }
    expect(all.length).toBeGreaterThan(10);
    for (const e of all) {
      expect(stats).toContain(e.stat);
      expect(e.op).toBe("add");
      expect(typeof e.value === "number" || e.value === "proficiency").toBe(true);
    }
  });
});

describe("cross-sources agree", () => {
  it("Tier 1 gear equals the quick sheet (pdf 349)", () => {
    const q = norm(pageText("core", 349));
    const RANGE: Record<string, string> = { melee: "Melee", veryClose: "Very Close", close: "Close", far: "Far", veryFar: "Very Far" };
    for (const w of weapons.filter((x) => x.slot !== "wheelchair")) {
      const dmg = `${w.damage.dice}${w.damage.mod ? "+" + w.damage.mod : ""} ${w.damage.type}`;
      const row = `${w.name} ${w.trait} ${RANGE[w.range]} ${dmg} ${w.burden === 1 ? "One-Handed" : "Two-Handed"}`;
      expect(q.includes(norm(row)), row).toBe(true);
    }
    for (const a of armor) expect(q.includes(norm(`${a.name} ${a.baseThresholds.major} / ${a.baseThresholds.severe} ${a.baseScore}`)), a.id).toBe(true);
  });
  it("level 1 cards equal the card art pages (pdf 368-370) on name, level, recall and type", () => {
    const text = norm([368, 369, 370].map((n) => pageText("core", n)).join(" "));
    for (const c of cards) {
      const name = norm(c.name).replace(/'/g, "");
      const t = text.replace(/'/g, "");
      const m = t.match(new RegExp(`(\\d) (?:(\\d) ${c.type}|${c.type} (\\d)) ${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
      expect(m, `art page for ${c.name}`).not.toBeNull();
      expect([+m![1], +(m![2] ?? m![3])].sort(), c.name).toEqual([c.level, c.recall].sort());
      expect(c.src.card, c.id).toMatch(/\(DH Core \d{3}\/270\)$/);
    }
  });
  it("subclass card names appear on the subclass card pages (pdf 389-394)", () => {
    const text = norm([389, 390, 391, 392, 393, 394].map((n) => pageText("core", n)).join(" "));
    for (const s of subclasses) {
      for (const t of ["foundation", "specialization", "mastery"]) {
        const f = s[t][0];
        expect(text.includes(norm(f.src.card)), f.src.card).toBe(true);
        for (const x of s[t]) expect(text.includes(norm(x.name) + ":"), `${s.id} ${x.name}`).toBe(true);
      }
      if (s.spellcastTrait) expect(text.includes(`${norm(s.name)} foundation spellcast trait: ${s.spellcastTrait}`.replace(/^.*?(?=\w)/, "")) || text.includes(`spellcast trait: ${s.spellcastTrait}`), s.id).toBe(true);
    }
  });
  it("ancestry and community features equal the card pages (pdf 395-397)", () => {
    const text = norm([395, 396, 397].map((n) => pageText("core", n)).join(" "));
    for (const a of ancestries) {
      expect(a.alsoSrc!.card, a.id).toMatch(/\(DH Core \d{3}\/270\)$/);
      for (const f of a.features) expect(text.includes(norm(f.name) + ":"), `${a.id} ${f.name}`).toBe(true);
    }
    for (const c of communities) expect(text.includes(norm(c.feature.name) + ":"), c.id).toBe(true);
    const ids = [...ancestries, ...communities].map((r) => r.alsoSrc!.card.match(/\d{3}/)![0]);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("golden example: the book's sample Sorcerer (Core p.22-23)", () => {
  it("comes out to its printed numbers", () => {
    const sorc = classes.find((c) => c.id === "sorcerer")!;
    const leather = armor.find((a) => a.id === "leather-armor")!;
    const dualstaff = weapons.find((w) => w.id === "dualstaff")!;
    const elf = ancestries.find((a) => a.id === "elf")!;
    const level = 1;
    const eff = (list: Effect[], stat: string) => list.filter((e) => e.stat === stat && typeof e.value === "number").reduce((n, e) => n + (e.value as number), 0);
    const all: Effect[] = [...(leather.effects ?? []), ...elf.features.flatMap((f: Feature) => f.effects ?? [])];
    expect(sorc.evasion + eff(all, "evasion")).toBe(10);
    expect(sorc.hp + eff(all, "hp")).toBe(6);
    expect(rules.startingStress.value + eff(all, "stress")).toBe(6);
    expect(rules.startingHope.value).toBe(2);
    expect(rules.startingProficiency.value).toBe(1);
    expect(leather.baseThresholds.major + level).toBe(7);
    expect(leather.baseThresholds.severe + level).toBe(14);
    expect(leather.baseScore).toBe(3);
    expect(dualstaff).toMatchObject({ trait: "instinct", range: "far", damage: { dice: "d6", mod: 3, type: "mag" }, burden: 2 });
    expect(rules.traitModifiers.values.reduce((a: number, b: number) => a + b, 0)).toBe(3);
  });
});

describe("worked sample in DATA-PLAN §8 matches the built data exactly", () => {
  const fx = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/builder-sample.json"), "utf8"));
  it("Guardian class", () => expect(classes.find((c) => c.id === "guardian")).toEqual(fx.classes[0]));
  it("Stalwart and Vengeance", () => {
    for (const s of fx.subclasses) expect(subclasses.find((x) => x.id === s.id), s.id).toEqual(s);
  });
  it("Giant ancestry", () => expect(ancestries.find((a) => a.id === "giant")).toEqual(fx.ancestries[0]));
});

describe("effects audit", () => {
  const rows = (): { id: string; summary: string; effects: Effect[]; scope: string }[] => {
    const out: { id: string; summary: string; effects: Effect[]; scope: string }[] = [];
    for (const r of [...allClasses, ...allSubclasses, ...allAncestries, ...allCommunities] as Row[]) {
      for (const k of ["classFeatures", "features", "foundation", "specialization", "mastery"]) for (const f of r[k] ?? []) out.push({ id: `${r.id}/${f.id}`, summary: f.summary, effects: f.effects ?? [], scope: r.id });
      if (r.hopeFeature) out.push({ id: `${r.id}/${r.hopeFeature.id}`, summary: r.hopeFeature.summary, effects: [], scope: r.id });
      if (r.feature && "summary" in r.feature) out.push({ id: `${r.id}/${r.feature.id}`, summary: r.feature.summary, effects: r.feature.effects ?? [], scope: r.id });
    }
    for (const r of [...allWeapons, ...allArmor] as Row[]) if (r.feature) out.push({ id: r.id, summary: r.feature.summary, effects: r.effects ?? [], scope: r.id });
    return out;
  };
  it("lists every feature that has effects", () => {
    const withEffects = rows().filter((r) => r.effects.length);
    expect(withEffects.length).toBeGreaterThan(10);
    fs.mkdirSync(path.join(root, "test-results"), { recursive: true });
    fs.writeFileSync(path.join(root, "test-results/builder-effects-audit.txt"), withEffects.map((r) => `${r.id}: ${JSON.stringify(r.effects)}`).join("\n") + "\n");
  });
  it("a summary that states a permanent number change has an effect for it", () => {
    // ids where the summary names an extra Hit Point or similar, but it is something the target marks, not a sheet number
    // (Hope & Fear: Death Strike makes the target mark an extra Hit Point; Pummeljoy gives extra Hope and Stress on a critical, per attack)
    const conditional = new Set<string>(["school-of-war/thrive-in-chaos", "executioners-guild/death-strike", "juggernaut/pummeljoy"]);
    const bad: string[] = [];
    for (const r of rows()) {
      if (conditional.has(r.id)) continue;
      const m = r.summary.match(/(?:permanent(?:ly)?|extra|additional|\+\d+)[^.]{0,40}(Evasion|Hit Point|Stress|threshold|Armor Score)/i);
      if (m && !r.effects.length && /permanent|additional|extra/i.test(m[0])) bad.push(`${r.id}: "${m[0]}"`);
    }
    expect(bad).toEqual([]);
  });
});

describe("no long verbatim passages ship (DHB4 a)", () => {
  const LIMIT_CHARS = 420; // longest shipped string
  const RUN_WORDS = 12; // longest run of words copied from the cited pages
  const strings: { where: string; text: string; pdfs: Src[] }[] = [];
  const collect = (o: any, where: string, pdfs: Src[]) => {
    if (typeof o === "string") { strings.push({ where, text: o, pdfs }); return; }
    if (Array.isArray(o)) { o.forEach((x, i) => collect(x, `${where}[${i}]`, pdfs)); return; }
    if (o && typeof o === "object") {
      const mine = [...pdfs, ...(o.src?.pdf ? [o.src] : []), ...(o.qSrc ? [o.qSrc] : []), ...(o.alsoSrc ? [{ book: o.alsoSrc.book, pdf: o.alsoSrc.pdf, page: o.alsoSrc.pdf - 1 }] : [])];
      for (const [k, v] of Object.entries(o)) if (k !== "src" && k !== "qSrc" && k !== "alsoSrc") collect(v, `${where}.${k}`, mine);
    }
  };
  for (const [file, rows] of allRows) rows.forEach((r) => collect(r, `${file}/${(r as any).id ?? (r as any).classId}`, []));
  const words = (s: string) => norm(s).replace(/[^a-z0-9' +-]/g, " ").split(/\s+/).filter(Boolean);
  const grams = (ws: string[], n: number) => { const out = new Set<string>(); for (let i = 0; i + n <= ws.length; i++) out.add(ws.slice(i, i + n).join(" ")); return out; };

  it("no shipped string is longer than the limit", () => {
    const long = strings.filter((s) => s.text.length > LIMIT_CHARS).map((s) => `${s.where} (${s.text.length})`);
    expect(long).toEqual([]);
  });
  it(`no shipped string repeats ${RUN_WORDS} words in a row from its cited pages`, () => {
    const hits: string[] = [];
    for (const s of strings) {
      const sw = words(s.text);
      if (sw.length < RUN_WORDS) continue;
      const mine = grams(sw, RUN_WORDS);
      for (const src of s.pdfs) {
        const page = grams(words(pageText(src.book, src.pdf)), RUN_WORDS);
        if ([...mine].some((g) => page.has(g))) { hits.push(`${s.where}: copied run from pdf ${src.pdf}`); break; }
      }
    }
    expect(hits).toEqual([]);
  });
  it("Hope & Fear summaries share no 50-character run with their pages even once the OCR's missing spaces are ignored", () => {
    const flat = (t: string) => norm(t).replace(/[^a-z0-9]/g, "");
    const hits: string[] = [];
    for (const s of strings) {
      const f = flat(s.text);
      for (const src of s.pdfs.filter((x) => x.book === "hope-and-fear")) {
        const page = flat(pageText(src.book, src.pdf));
        for (let i = 0; i + 50 <= f.length; i++) if (page.includes(f.slice(i, i + 50))) { hits.push(`${s.where}: ${f.slice(i, i + 50)}`); break; }
      }
    }
    expect(hits).toEqual([]);
  });
  it("the exact-wording check file is outside the repo and not among the served data", () => {
    expect(fs.readdirSync(dataDir).filter((f) => /exact/i.test(f))).toEqual([]);
    for (const f of fs.readdirSync(dataDir)) expect(fs.readFileSync(path.join(dataDir, f), "utf8")).not.toMatch(/"exact"/);
  });
});

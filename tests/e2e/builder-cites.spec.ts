import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

/**
 * Cite sweep (release QA). For every data row in both books, the chip on its option card (steps 1, 2, 5, 8) and on the sheet
 * links the row's own book and pdf page, and the reader opens that page. Desktop only: the chips are the same on the phone.
 * Set CITE_OUT to a file to write the counts and rows.
 */
const DATA = path.join(__dirname, "../../app/data/daggerheart");
const read = <T>(f: string): T => JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8")) as T;
type Src = { book: "core" | "hope-and-fear"; page?: number; pdf: number };
type Rec = { id: string; name: string; src: Src; [k: string]: unknown };
const SLUG = { core: "core-rulebook", "hope-and-fear": "hope-and-fear" } as const;
const href = (s: Src) => `/resources/${SLUG[s.book]}?p=${s.pdf}`;
const classes = read<(Rec & { subclassIds: string[]; domains: string[]; classItems: string[] })[]>("classes.json");
const subclasses = read<(Rec & { classId: string; foundation: Rec[]; specialization: Rec[]; mastery: Rec[]; stances?: Rec[] })[]>("subclasses.json");
const ancestries = read<(Rec & { features: Rec[] })[]>("ancestries.json");
const communities = read<(Rec & { feature: Rec })[]>("communities.json");
const cards = read<(Rec & { domain: string; level: number })[]>("domain-cards.json");
const weapons = read<(Rec & { tier: number; slot: string })[]>("weapons.json");
const armors = read<(Rec & { tier: number })[]>("armor.json");

const out = { checked: 0, wrong: [] as string[], missing: [] as string[], unmapped: [] as { label: string; ctx: string }[], readerPages: 0, readerWrong: [] as string[], where: {} as Record<string, number> };
const check = (where: string, row: string, chip: string | null, want: Src) => {
  out.checked++; out.where[where] = (out.where[where] ?? 0) + 1;
  if (chip === null) { out.missing.push(`${where}: ${row} has no chip`); return; }
  if (chip !== href(want)) out.wrong.push(`${where}: ${row} chip ${chip}, row ${href(want)}`);
};
const chipOf = (page: Page, sel: string) => page.locator(sel).first().evaluate((el) => el.getAttribute("data-cite"), null, { timeout: 2000 }).catch(() => null);

test.describe.configure({ mode: "serial" });
test.beforeEach(({}, info) => { test.skip(info.project.name !== "desktop-1440", "the chips are the same on the phone"); });

let base = "";
async function seed(page: Page) {
  { // every test has its own browser storage, so each makes its own character
    await page.goto("/builder");
    await page.getByRole("button", { name: /Load the book’s example/ }).click();
    await page.waitForURL(/step=class/);
    base = page.url().replace(/step=class.*/, "step=");
  }
  await page.goto(base + "class");
  await page.getByRole("heading", { name: "Choose a class" }).waitFor();
}

test("step 1: class and subclass chips match their rows", async ({ page }) => {
  await seed(page);
  for (const k of classes) {
    const card = page.locator(`li[data-opt="${k.id}"]`);
    check("step1 class", k.id, await card.locator(".opt-head a.cite").first().getAttribute("data-cite"), k.src);
    await card.locator(".opt-head h3").click();
    for (const sid of k.subclassIds) {
      const s = subclasses.find((x) => x.id === sid)!;
      check("step1 subclass", sid, await chipOf(page, `li[data-sub="${sid}"] a.cite`), s.src);
      await page.locator(`li[data-sub="${sid}"]`).click();
      for (const f of s.foundation) {
        const row = page.locator(".feat-row", { has: page.locator("b", { hasText: new RegExp(`^${f.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\.$`) }) });
        const h = await row.locator("a.cite").first().getAttribute("data-cite").catch(() => null);
        check("step1 foundation feature", `${sid}/${f.id}`, h, f.src);
      }
      for (const st of s.stances ?? []) {
        const h = await page.locator(`li.bsub:has(#st-${st.id}) a.cite`).first().getAttribute("data-cite").catch(() => null);
        if (h !== null) check("step1 stance", st.id, h, st.src);
      }
    }
  }
});

test("steps 2 and 5: ancestry, community, weapon and armor chips", async ({ page }) => {
  await seed(page);
  await page.goto(base + "heritage"); await page.locator("#step-h").waitFor();
  for (const a of ancestries) check("step2 ancestry", a.id, await chipOf(page, `li[data-opt="a-${a.id}"] .opt-head a.cite`), a.src);
  for (const c of communities) check("step2 community", c.id, await chipOf(page, `li[data-opt="c-${c.id}"] .opt-head a.cite`), c.src);
  await page.goto(base + "equipment"); await page.locator("#step-h").waitFor();
  for (const w of weapons.filter((x) => x.tier === 1)) {
    const chip = await chipOf(page, `li[data-opt="${w.id}"] .opt-head a.cite`);
    check("step5 weapon", w.id, chip, w.src);
  }
  for (const a of armors.filter((x) => x.tier === 1)) check("step5 armor", a.id, await chipOf(page, `li[data-opt="${a.id}"] .opt-head a.cite`), a.src);
  const unlisted = weapons.filter((w) => w.tier === 1).length - out.where["step5 weapon"];
  expect(unlisted, "every tier 1 weapon row has an option card").toBe(0);
});

test("step 8: every level-1 domain card chip matches its row, through every class", async ({ page }) => {
  const seen = new Set<string>();
  for (const k of classes) {
    await seed(page);
    await page.locator(`li[data-opt="${k.id}"] .opt-head h3`).click();
    await page.waitForTimeout(450);
    await page.goto(base + "cards"); await page.locator("#step-h").waitFor();
    for (const card of cards.filter((c) => k.domains.includes(c.domain) && c.level === 1)) {
      seen.add(card.id);
      check("step8 card", `${k.id}/${card.id}`, await chipOf(page, `li[data-opt="${card.id}"] .opt-head a.cite`), card.src);
    }
  }
  expect(seen.size, "every level-1 card shows up for some class").toBe(cards.filter((c) => c.level === 1).length);
});

const WORD = (s: string) => new RegExp(`(^|[^A-Za-z])${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^A-Za-z]|$)`);

test("sheet: every chip links the row it sits on", async ({ page }) => {
  // names -> every src a row of that name may carry
  const names = new Map<string, Src[]>();
  const add = (n: string, s?: Src) => { if (s) names.set(n, [...(names.get(n) ?? []), s]); };
  for (const k of classes) { add(k.name, k.src); }
  for (const s of subclasses) { add(s.name, s.src); for (const f of [...s.foundation, ...s.specialization, ...s.mastery]) add(f.name, f.src); }
  for (const a of ancestries) { add(a.name, a.src); for (const f of a.features) add(f.name, f.src); }
  for (const c of communities) { add(c.name, c.src); add(c.feature.name, c.feature.src); }
  for (const c of cards) add(c.name, c.src);
  for (const w of weapons) add(w.name, w.src);
  for (const a of armors) add(a.name, a.src);
  for (const k of classes as unknown as { hopeFeature: Rec; classFeatures: Rec[] }[]) { add(k.hopeFeature.name, k.hopeFeature.src); for (const f of k.classFeatures) add(f.name, f.src); }

  const prim = weapons.filter((w) => w.tier === 1 && w.slot === "primary"), sec = weapons.filter((w) => w.tier === 1 && w.slot === "secondary"), arm = armors.filter((a) => a.tier === 1);
  const N = 26;
  const chars = Array.from({ length: N }, (_, i) => {
    const k = classes[i % classes.length];
    const subs = subclasses.filter((s) => s.classId === k.id);
    const mixed = i >= 24;
    const cardIds = cards.filter((c) => k.domains.includes(c.domain) && c.level === 1).slice(i % 3, (i % 3) + 2).map((c) => c.id);
    const nonCore = (id: string) => id;
    return {
      schema: 1, id: `sweep-${i}`, created: "2026-12-05T00:00:00.000Z", updated: "2026-12-05T00:00:00.000Z", name: `Sweep ${i}`, pronouns: "", description: "", level: 1,
      classId: k.id, subclassId: subs[Math.floor(i / classes.length) % subs.length].id, featureChoices: { element: "fire" },
      ancestry: mixed ? { kind: "mixed", label: "Mix", first: nonCore(ancestries[i % ancestries.length].id), second: ancestries[(i + 5) % ancestries.length].id } : { kind: "single", id: ancestries[i % ancestries.length].id },
      communityId: communities[i % communities.length].id, adjectives: [], traits: { agility: 2, strength: 1, finesse: 1, instinct: 0, presence: 0, knowledge: -1 },
      primaryId: prim[i % prim.length].id, secondaryId: sec[i % sec.length].id, armorId: arm[i % arm.length].id, potion: "health", classItem: 0, spellFocus: "", gold: "1 handful",
      experiences: [{ text: "Sailor" }, { text: "Scholar" }], domainCardIds: cardIds, background: [], connections: [], customEntries: [], dataVersion: "1.1.0",
    };
  });
  await page.goto("/builder");
  await page.evaluate((cs) => { localStorage.setItem("dhb:characters:v1", JSON.stringify(Object.fromEntries(cs.map((c) => [c.id, c])))); }, chars);
  const rules = new Map<string, number>();
  for (const c of chars) {
    await page.goto(`/builder/sheet?c=${c.id}`);
    await page.getByTestId("sheet").waitFor();
    const chips = await page.locator("[data-testid=sheet] a.cite").evaluateAll((els) => els.map((e) => ({
      label: (e.textContent ?? "").trim(), href: e.getAttribute("data-cite") ?? "",
      ctx: (e.parentElement?.textContent ?? "").replace(e.textContent ?? "", "").trim().slice(0, 140),
      ctx2: (e.parentElement?.parentElement?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 200),
    })));
    expect(chips.length, `sheet of ${c.id} has chips`).toBeGreaterThan(10);
    for (const ch of chips) {
      out.checked++; out.where["sheet chip"] = (out.where["sheet chip"] ?? 0) + 1;
      const m = ch.label.match(/^(Core|H&F) p\.(\d+)/);
      if (!m || ch.href !== `/resources/${m[1] === "Core" ? "core-rulebook" : "hope-and-fear"}?p=${Number(m[2]) + 1}`) { out.wrong.push(`sheet ${c.id}: label ${ch.label} vs ${ch.href}`); continue; }
      const hits = [...names.entries()].filter(([n]) => WORD(n).test(ch.ctx));
      if (!hits.length) { rules.set(`${ch.label} | ${ch.ctx.slice(0, 60)}`, (rules.get(`${ch.label} | ${ch.ctx.slice(0, 60)}`) ?? 0) + 1); continue; }
      // the longest name that matches is the row's own name
      hits.sort((a, b) => b[0].length - a[0].length);
      const own = hits[0];
      if (!own[1].some((s) => href(s) === ch.href)) out.wrong.push(`sheet ${c.id}: row "${own[0]}" (ctx: ${ch.ctx.slice(0, 60)}) chip ${ch.href}, rows say ${own[1].map(href).join(" or ")}`);
    }
  }
  for (const [k, n] of rules) out.unmapped.push({ label: k, ctx: String(n) });
});

test("the reader opens the page of every chip and every data row", async ({ page }) => {
  test.setTimeout(900_000);
  const all = new Set<string>();
  const addS = (s?: Src) => { if (s) all.add(href(s)); };
  const walk = (o: unknown) => { if (!o || typeof o !== "object") return; const r = o as Record<string, unknown>; if (r.src && typeof r.src === "object") addS(r.src as Src); for (const v of Object.values(r)) walk(v); };
  for (const f of ["classes", "subclasses", "ancestries", "communities", "domain-cards", "weapons", "armor", "questions"]) walk(read<unknown>(`${f}.json`));
  const urls = [...all].sort();
  for (const u of urls) {
    const p = Number(u.split("p=")[1]);
    await page.goto(u);
    await page.waitForFunction(() => document.body.dataset.firstPageMs, null, { timeout: 90_000 });
    const shown = await page.getByLabel("Go to page").inputValue();
    out.readerPages++;
    if (parseInt(shown, 10) !== p) out.readerWrong.push(`${u} shows ${shown}`);
  }
});

test.afterAll(() => {
  if (process.env.CITE_OUT && out.checked > 0) fs.writeFileSync(process.env.CITE_OUT, JSON.stringify(out, null, 1));
});

test("sweep result: nothing wrong, nothing missing", () => {
  expect(out.wrong).toEqual([]);
  expect(out.missing).toEqual([]);
  expect(out.readerWrong).toEqual([]);
  expect(out.checked).toBeGreaterThan(200);
});

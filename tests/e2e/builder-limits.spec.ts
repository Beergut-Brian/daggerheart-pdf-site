import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import * as R from "../../app/lib/builder/rules";
import { desktopOnly } from "./desktop-only";

desktopOnly(); // logic only: not repeated on the phone

/**
 * Free-text limits (Dec 5): the inputs take the new limits, a character with every field at its limit wraps cleanly on the sheet
 * (390 and 1440), and prints without clipped text, orphaned headings or a split page 2 (page counts are recorded).
 * LIMIT_SHOTS=<folder> writes screens; LIMIT_OUT=<file.json> writes the print page counts.
 */
const SHOTS = process.env.LIMIT_SHOTS;
const fill = (n: number, w: string) => (w + " ").repeat(Math.ceil(n / (w.length + 1))).slice(0, n).trimEnd().padEnd(n, "x");
const solid = (n: number, w: string) => w.repeat(Math.ceil(n / w.length)).slice(0, n); // no spaces at all: the hardest case for wrapping
const DATA = path.join(__dirname, "../../app/data/daggerheart");
const rd = <T>(f: string): T => JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8")) as T;
const weapons = rd<{ id: string; tier: number; slot: string; burden: number; feature: { summary: string } | null }[]>("weapons.json");
const armors = rd<{ id: string; tier: number; feature: { summary: string } | null }[]>("armor.json");
const cardsData = rd<{ id: string; domain: string; level: number; summary: string }[]>("domain-cards.json");
const wizDomains = rd<{ id: string; domains: string[] }[]>("classes.json").find((k) => k.id === "wizard")!.domains;
const wizardCards = cardsData.filter((c) => wizDomains.includes(c.domain) && c.level === 1).sort((a, b) => b.summary.length - a.summary.length).slice(0, 3).map((c) => c.id);
const longest = <T extends { feature: { summary: string } | null }>(l: T[]) => [...l].sort((a, b) => (b.feature?.summary.length ?? 0) - (a.feature?.summary.length ?? 0))[0];

const full = (id: string, f: (n: number, w: string) => string, over: Record<string, unknown> = {}) => ({
  schema: 1, id, created: "2026-12-05T00:00:00.000Z", updated: "2026-12-05T00:00:00.000Z", name: f(R.MAX_NAME, "Wolfgang"), pronouns: f(R.MAX_PRONOUNS, "they/them"), description: f(R.MAX_DESCRIPTION, "description"), level: 1,
  classId: "wizard", subclassId: "school-of-knowledge", featureChoices: { element: f(R.MAX_SHORT, "water"), "orderborne-sayings": [f(R.MAX_SAYING, "saying"), f(R.MAX_SAYING, "value"), f(R.MAX_SAYING, "creed")] },
  ancestry: { kind: "mixed", label: f(R.MAX_LABEL, "Mixed"), first: "goblin", second: "orc" }, communityId: "orderborne", adjectives: ["ambitious", "benevolent", "pensive", "prudent", "sardonic", "stoic"], transformationId: "vampire",
  traits: { agility: 0, strength: -1, finesse: 0, instinct: 1, presence: 1, knowledge: 2 },
  primaryId: longest(weapons.filter((w) => w.tier === 1 && w.slot === "primary" && w.burden === 1)).id, secondaryId: longest(weapons.filter((w) => w.tier === 1 && w.slot === "secondary")).id, armorId: longest(armors.filter((a) => a.tier === 1)).id,
  potion: "health", classItem: 0, spellFocus: f(R.MAX_LABEL, "tome"), gold: f(R.MAX_SHORT, "gold"),
  experiences: [{ name: f(R.MAX_EXPERIENCE_TEXT, "Royal"), description: f(R.MAX_EXPERIENCE_DESCRIPTION, "meaning") }, { name: f(R.MAX_EXPERIENCE_TEXT, "Mage"), description: f(R.MAX_EXPERIENCE_DESCRIPTION, "story") }], domainCardIds: wizardCards,
  background: [0, 1, 2].map((i) => ({ q: f(R.MAX_QUESTION, `Question ${i}`), a: f(R.MAX_ANSWER, "answer") })), connections: [0, 1, 2].map((i) => ({ character: f(R.MAX_CONN_CHARACTER, `Friend${i}`), question: f(R.MAX_QUESTION, `Link ${i}`), answer: f(R.MAX_ANSWER, "reply") })),
  customEntries: [0, 1, 2].map((i) => ({ id: `n${i}`, kind: "note", text: f(R.MAX_HOMEBREW_TEXT, `note${i}`), homebrew: true })).concat([{ id: "i1", kind: "item", text: f(R.MAX_HOMEBREW_TEXT, "item"), homebrew: true }]),
  dataVersion: "1.2.0", ...over,
});
async function seed(page: Page, ...cs: Record<string, unknown>[]) {
  await page.goto("/builder");
  await page.evaluate((l) => localStorage.setItem("dhb:characters:v1", JSON.stringify(Object.fromEntries(l.map((c) => [c.id as string, c])))), cs);
}
const w = (page: Page) => (page.viewportSize()!.width < 900 ? "390" : "1440");

test.describe("limits", () => {
  test("the inputs take the new limits and the hints show them", async ({ page }) => {
    await seed(page, full("lim-in", fill, { classId: "ranger", subclassId: "beastbound", communityId: "orderborne" }));
    const ml = async (url: string, sel: string) => { await page.goto(url); return page.locator(sel).first().getAttribute("maxlength"); };
    const e = (s: string) => `/builder/edit?c=lim-in&step=${s}`;
    expect(await ml(e("background"), "#name")).toBe(String(R.MAX_NAME));
    expect(await ml(e("background"), "#pronouns")).toBe(String(R.MAX_PRONOUNS));
    expect(await ml(e("background"), "#description")).toBe(String(R.MAX_DESCRIPTION));
    expect(await ml(e("experiences"), "#exp-0")).toBe(String(R.MAX_EXPERIENCE_TEXT));
    await expect(page.getByText(`Up to ${R.MAX_EXPERIENCE_TEXT} characters.`).first()).toBeVisible();
    expect(await ml(e("connections"), "#conn-a-0")).toBe(String(R.MAX_ANSWER));
    expect(await ml(e("equipment"), "#gold")).toBe(String(R.MAX_SHORT));
    expect(await ml(e("equipment"), "#focus")).toBe(String(R.MAX_LABEL));
    expect(await ml(e("heritage"), "input[aria-label='Saying 1']")).toBe(String(R.MAX_SAYING));
    expect(await ml(e("class"), "#comp-name")).toBe(String(R.MAX_LABEL));
    await page.goto(e("experiences")); await page.locator("#exp-0").fill(fill(R.MAX_EXPERIENCE_TEXT + 20, "x y"));
    expect((await page.locator("#exp-0").inputValue()).length).toBe(R.MAX_EXPERIENCE_TEXT);
  });

  test("sheet and steps at every limit: nothing overflows sideways or is clipped, spaces or not", async ({ page }) => {
    test.setTimeout(240_000);
    if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
    await seed(page, full("lim-a", fill), full("lim-b", solid as never, { classId: "warlock", subclassId: "pact-of-the-endless", transformationId: "werewolf", featureChoices: { "patron-name": solid(R.MAX_LABEL, "P"), "patron-sphere": solid(R.MAX_SHORT, "S"), "orderborne-sayings": [solid(R.MAX_SAYING, "s"), "b", "c"] }, domainCardIds: [] }));
    const check = async (name: string) => {
      const bad = await page.evaluate(() => {
        const out: string[] = [];
        const dw = document.documentElement.scrollWidth, iw = window.innerWidth;
        if (dw > iw + 1) out.push(`page is ${dw}px wide in a ${iw}px window`);
        for (const el of Array.from(document.querySelectorAll<HTMLElement>("main *, [data-testid=sheet] *"))) {
          if (el.closest("svg") || el.closest("[aria-hidden=true]") || el.closest(".hsg-cite") || el.matches(".hsg-ph, .hsg-page__top, .b-layout")) continue; // (a chip's invisible 44px hit area pokes out of its header; .b-layout holds the full-bleed summary dock)
          const cs = getComputedStyle(el); if (cs.display === "inline" || cs.visibility === "hidden") continue;
          if (el.scrollWidth > el.clientWidth + (el.querySelector(".hsg-cite") ? 14 : 2) && cs.overflowX !== "auto" && cs.overflowX !== "scroll" && el.clientWidth > 4 && !el.matches(".sr-only") && el.tagName !== "TEXTAREA" && el.tagName !== "INPUT")
            out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]} scrolls sideways (${el.scrollWidth} > ${el.clientWidth}): "${(el.textContent ?? "").trim().slice(0, 30)}"`);
        }
        return out.slice(0, 8);
      });
      expect(bad, name).toEqual([]);
    };
    for (const id of ["lim-a", "lim-b"]) {
      await page.goto(`/builder/sheet?c=${id}`); await page.getByTestId("sheet").waitFor(); await check(`sheet ${id}`);
      if (SHOTS) { await page.screenshot({ path: path.join(SHOTS, `sheet-${id}-${w(page)}.png`), fullPage: true }); await page.screenshot({ path: path.join(SHOTS, `sheet-${id}-${w(page)}-first.png`) }); }
      for (const s of ["class", "heritage", "equipment", "background", "experiences", "connections", "review"]) {
        await page.goto(`/builder/edit?c=${id}&step=${s}`); await page.locator("#step-h").waitFor(); await check(`${id} step ${s}`);
        if (SHOTS && id === "lim-a" && ["background", "connections", "heritage", "review"].includes(s)) await page.screenshot({ path: path.join(SHOTS, `step-${s}-${id}-${w(page)}.png`), fullPage: true });
      }
    }
  });

  test("print at the new limits flows cleanly: page counts, margins, no orphaned heading, page 2's features together", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop-1440", "print is checked once");
    test.setTimeout(300_000);
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const cases: Record<string, unknown>[] = [
      full("p1", fill), full("p2", fill, { classId: "warlock", subclassId: "pact-of-the-wrathful", transformationId: "werewolf", communityId: "seaborne", domainCardIds: [] }),
      full("p3", solid as never),
    ];
    await seed(page, ...cases);
    await page.setViewportSize({ width: 816, height: 1056 });
    const rows: Record<string, unknown>[] = [], bad: string[] = [];
    for (const c of cases) {
      await page.emulateMedia({ media: "screen" });
      await page.goto(`/builder/sheet?c=${c.id}`); await page.getByTestId("sheet").waitFor();
      await page.emulateMedia({ media: "print" });
      for (const fmt of ["Letter", "A4"] as const) {
        const doc = await pdfjs.getDocument({ data: new Uint8Array(await page.pdf({ format: fmt, preferCSSPageSize: true })) }).promise;
        const pages: { title: string[]; lines: { s: string; y: number }[] }[] = [];
        let worst = 99;
        for (let n = 1; n <= doc.numPages; n++) {
          const pg = await doc.getPage(n), vw = pg.getViewport({ scale: 1 });
          const items = (await pg.getTextContent()).items.filter((i): i is typeof i & { str: string; transform: number[]; width: number } => "str" in i && !!i.str.trim());
          for (const it of items) worst = Math.min(worst, Math.min(it.transform[4], vw.width - (it.transform[4] + it.width), it.transform[5], vw.height - it.transform[5]) / 72);
          const lines = items.map((i) => ({ s: i.str.replace(/\s+/g, " ").trim(), y: i.transform[5] })).sort((a, b) => b.y - a.y);
          // panel titles are letter-spaced capitals ("S U B C L A S S"): squash the spaces
          const squash = (s: string) => s.replace(/\s/g, "").toUpperCase();
          const titles = lines.filter((l) => /^(SUBCLASS|ANCESTRY|COMMUNITY|TRANSFORMATION|DOMAINCARDS|BACKGROUND|CONNECTIONS|DESCRIPTIONANDNOTES|SHEET)/.test(squash(l.s)) && l.s.length > 5).map((l) => squash(l.s));
          pages.push({ title: titles, lines });
          const tail = lines.slice(-3).map((l) => squash(l.s));
          if (tail.some((t) => /^(SUBCLASS|ANCESTRY|COMMUNITY|TRANSFORMATION|DOMAINCARDS|BACKGROUND|CONNECTIONS|DESCRIPTIONANDNOTES)·/.test(t) && lines.length > 3)) bad.push(`${c.id} ${fmt}: a heading ends page ${n}: ${tail.join(" | ")}`);
        }
        const at = (k: string) => pages.findIndex((p) => p.title.some((t) => t.startsWith(`${k}·`)));
        if (!(at("SUBCLASS") === at("ANCESTRY") && at("ANCESTRY") === at("COMMUNITY") && at("SUBCLASS") >= 0)) bad.push(`${c.id} ${fmt}: page 2's features are split: subclass p${at("SUBCLASS") + 1}, ancestry p${at("ANCESTRY") + 1}, community p${at("COMMUNITY") + 1}`);
        if (worst < 0.35) bad.push(`${c.id} ${fmt}: text ${worst.toFixed(2)}in from the edge`);
        if (doc.numPages > 6) bad.push(`${c.id} ${fmt}: ${doc.numPages} pages`);
        rows.push({ who: c.id, format: fmt, pages: doc.numPages, worstMarginIn: Math.round(worst * 100) / 100, pageStarts: pages.map((p) => p.lines[0]?.s.slice(0, 40)) });
      }
    }
    if (process.env.LIMIT_OUT) fs.writeFileSync(process.env.LIMIT_OUT, JSON.stringify({ rows, problems: bad }, null, 1));
    expect(bad).toEqual([]);
  });
});

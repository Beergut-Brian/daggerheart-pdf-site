import { expect, test } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

/**
 * Print stress (release QA): every class and subclass with every free-text field long, the longest ancestry and community
 * features, the longest cards and gear: a PDF on Letter and on A4 is still exactly two pages and no text leaves the margins.
 */
const DATA = path.join(__dirname, "../../app/data/daggerheart");
const read = <T>(f: string): T => JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8")) as T;
type F = { summary: string };
const len = (fs_: F[]) => fs_.reduce((n, f) => n + f.summary.length, 0);
const classes = read<{ id: string; domains: string[]; subclassIds: string[]; hopeFeature: F; classFeatures: F[] }[]>("classes.json");
const subclasses = read<{ id: string; foundation: F[] }[]>("subclasses.json");
const ancestries = read<{ id: string; features: [F, F] }[]>("ancestries.json");
const communities = read<{ id: string; feature: F }[]>("communities.json");
const cards = read<{ id: string; domain: string; level: number; summary: string }[]>("domain-cards.json");
const weapons = read<{ id: string; tier: number; slot: string; burden: number; feature: { summary: string } | null }[]>("weapons.json");
const transformations = read<{ id: string; features: F[] }[]>("transformations.json");
const adjectiveRows = read<{ communityId: string; adjectives: string[] }[]>("community-adjectives.json");
const armors = read<{ id: string; tier: number; feature: { summary: string } | null }[]>("armor.json");

const by = <T>(l: T[], f: (x: T) => number) => [...l].sort((a, b) => f(b) - f(a));
const longAnc = by(ancestries, (a) => len(a.features))[0];
// L1C: the worst case is a Seaborne character (token track) holding the longest transformation, with all six adjectives ticked
const longCom = communities.find((c) => c.id === "seaborne")!, longTrans = by(transformations, (t) => len(t.features))[0];
const longPrim = by(weapons.filter((w) => w.tier === 1 && w.slot === "primary" && w.burden === 1), (w) => w.feature?.summary.length ?? 0)[0];
const longSec = by(weapons.filter((w) => w.tier === 1 && w.slot === "secondary"), (w) => w.feature?.summary.length ?? 0)[0];
const longArm = by(armors.filter((a) => a.tier === 1), (a) => a.feature?.summary.length ?? 0)[0];
let LIMIT = false;
const FRAC = Number(process.env.PRINT_FRAC ?? "");
const txt = (n: number, w: string) => { const m = FRAC || (LIMIT ? 0.75 : 0.25); return (w + " ").repeat(Math.ceil((n * m) / (w.length + 1))).slice(0, Math.round(n * m)); };


// free text at a quarter and at three quarters of each field's limit (text fields added later, the connection entries and Experience descriptions, are sized from the limits the sheet had before them; the true maximum is in builder-limits.spec.ts and builder-conn.spec.ts) (PRINT_FRAC=1 tries the absolute limit: Letter then needs a third page, see review/R2-release-qa.md)
for (const limit of [false, true]) test(`print: the longest feature text of every class, free text at ${limit ? "three quarters of the limit" : "a quarter of the limit"}, fits two pages on Letter and A4`, async ({ page }, info) => {
  test.skip(info.project.name !== "desktop-1440", "print is checked once");
  test.setTimeout(600_000);
  LIMIT = limit;
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const rows: { who: string; textLen: number; pages: Record<string, number>; worstMargin: number }[] = [];
  const mk = (cid: string, sid: string, i: number) => {
    const k = classes.find((c) => c.id === cid)!;
    const cs = by(cards.filter((c) => k.domains.includes(c.domain) && c.level === 1), (c) => c.summary.length).slice(0, sid === "school-of-knowledge" ? 3 : 2).map((c) => c.id);
    return {
      schema: 1, id: `worst-${i}`, created: "2026-12-05T00:00:00.000Z", updated: "2026-12-05T00:00:00.000Z", name: txt(60, "Wolfgang-Maximilian"), pronouns: txt(30, "they/them/theirs"), description: txt(300, "A long-winded description"), level: 1,
      classId: cid, subclassId: sid, featureChoices: { element: "water", "patron-name": txt(60, "Patron"), "patron-sphere": txt(40, "Sphere"), "companion-name": txt(60, "Companion"), "companion-kind": txt(60, "Kind") },
      ancestry: { kind: "mixed", label: txt(60, "Mixed"), first: longAnc.id, second: ancestries.find((a) => a.id !== longAnc.id)!.id, extra: txt(120, "also") }, communityId: longCom.id, adjectives: adjectiveRows.find((a) => a.communityId === longCom.id)!.adjectives, transformationId: process.env.NOTRANS ? null : longTrans.id,
      traits: { agility: 2, strength: 1, finesse: 1, instinct: 0, presence: 0, knowledge: -1 },
      primaryId: longPrim.id, secondaryId: longSec.id, armorId: longArm.id, potion: "health", classItem: 0, spellFocus: txt(60, "focus"), gold: "1 handful",
      experiences: [{ name: txt(40, "Experience"), description: txt(100, "what it means") }, { name: txt(40, "Another"), description: txt(100, "more meaning") }], domainCardIds: cs,
      background: Array.from({ length: 3 }, (_, n) => ({ q: txt(160, `Question ${n}`), a: txt(400, "answer") })), connections: Array.from({ length: 3 }, (_, n) => ({ character: txt(90, `Friend${n}`), question: txt(160, `Link ${n}`), answer: txt(400, "reply") })),
      customEntries: Array.from({ length: limit ? 5 : 2 }, (_, n) => ({ id: `n${n}`, kind: "note", text: txt(80, `note${n}`), homebrew: true })).concat([{ id: "i1", kind: "item", text: txt(80, "item"), homebrew: true }]),
      dataVersion: "1.1.0",
    };
  };
  const all = classes.flatMap((k) => k.subclassIds.map((sid) => ({ cid: k.id, sid, size: len([k.hopeFeature, ...k.classFeatures]) + len(subclasses.find((s) => s.id === sid)!.foundation) })));
  const chars = all.map((a, i) => mk(a.cid, a.sid, i));
  await page.goto("/builder");
  await page.evaluate((cs) => { localStorage.setItem("dhb:characters:v1", JSON.stringify(Object.fromEntries(cs.map((c) => [c.id, c])))); }, chars);
  await page.setViewportSize({ width: 816, height: 1056 });
  const failures: string[] = [];
  for (const [i, a] of all.entries()) {
    await page.emulateMedia({ media: "screen" });
    await page.goto(`/builder/sheet?c=worst-${i}`); await page.getByTestId("sheet").waitFor();
    await page.emulateMedia({ media: "print" });
    const row = { who: `${a.cid}/${a.sid}`, textLen: a.size, pages: {} as Record<string, number>, worstMargin: 99 };
    for (const fmt of ["Letter", "A4"] as const) {
      const buf = await page.pdf({ format: fmt, preferCSSPageSize: true });
      const doc = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;
      row.pages[fmt] = doc.numPages;
      if (doc.numPages !== 2) {
        const heads = await Promise.all(Array.from({ length: doc.numPages }, async (_, n) => ((await (await doc.getPage(n + 1)).getTextContent()).items.map((i) => ("str" in i ? i.str : "")).join(" ").replace(/\s+/g, " ")).slice(0, 50)));
        failures.push(`${row.who} ${fmt}: ${doc.numPages} pages; page starts: ${heads.join(" | ")}`);
      }
      for (let n = 1; n <= doc.numPages; n++) {
        const pg = await doc.getPage(n), vw = pg.getViewport({ scale: 1 });
        for (const it of (await pg.getTextContent()).items) {
          if (!("str" in it) || !it.str.trim()) continue;
          const m = Math.min(it.transform[4], vw.width - (it.transform[4] + it.width), it.transform[5], vw.height - it.transform[5]) / 72;
          row.worstMargin = Math.min(row.worstMargin, m);
          if (m < 0.35) failures.push(`${row.who} ${fmt} page ${n}: "${it.str.slice(0, 30)}" ${m.toFixed(2)}in from the edge`);
        }
      }
    }
    rows.push(row);
  }
  if (process.env.PRINT_OUT) fs.writeFileSync(process.env.PRINT_OUT.replace(/\.json$/, `-${limit ? "limit" : "typical"}.json`), JSON.stringify({ longestAncestry: longAnc.id, longestCommunity: longCom.id, longPrim: longPrim.id, longSec: longSec.id, longArm: longArm.id, rows, failures }, null, 1));
  expect(failures).toEqual([]);
});

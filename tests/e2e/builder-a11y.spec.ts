import { expect, test } from "@playwright/test";
import fs from "node:fs";

/**
 * Accessibility sweep (release QA): axe (wcag2a, wcag2aa, wcag21a, wcag21aa) on every step, the review, the sheet and the start screen.
 * Needs axe-core's file: AXE_JS=/path/to/axe.min.js. Without it the test is skipped. AXE_OUT writes the results as JSON.
 */
const AXE = process.env.AXE_JS;
test.skip(!AXE, "set AXE_JS to axe.min.js to run the axe sweep");

test("axe finds no violations on any builder screen", async ({ page }, info) => {
  test.setTimeout(240_000);
  const proj = info.project.name;
  const results: Record<string, { id: string; impact: string | null | undefined; nodes: number; first: string }[]> = {};
  const incomplete: Record<string, number> = {};
  const scan = async (name: string) => {
    await page.addScriptTag({ content: fs.readFileSync(AXE!, "utf8") });
    const r = await page.evaluate(async () => {
      // @ts-expect-error axe is injected above
      const res = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
      (window as unknown as { __axeInc: number }).__axeInc = res.incomplete.filter((i: { id: string }) => i.id === "color-contrast").reduce((n: number, i: { nodes: unknown[] }) => n + i.nodes.length, 0);
      return res.violations.map((v: { id: string; impact: string; nodes: { target: unknown[] }[] }) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, first: v.nodes.slice(0, 4).map((n) => String(n.target)).join(" ; ") }));
    });
    results[`${proj} ${name}`] = r;
    incomplete[`${proj} ${name}`] = await page.evaluate(() => (window as unknown as { __axeInc: number }).__axeInc);
  };
  await page.goto("/builder");
  await scan("start");
  await page.getByRole("button", { name: /Load the book’s example/ }).click();
  await page.waitForURL(/step=class/);
  const base = page.url().replace(/step=class.*/, "step=");
  await scan("start (with a saved character)").catch(() => {});
  for (const s of ["class", "heritage", "traits", "numbers", "equipment", "background", "experiences", "cards", "connections", "review"]) {
    await page.goto(base + s); await page.locator("#step-h").waitFor();
    await scan(`step ${s}`);
  }
  // states with more controls open: a Warlock (patron fields), a Martial Artist (stances), mixed ancestry, a Beastbound Ranger and an Elemental Origin Sorcerer
  await page.goto(base + "class"); await page.locator("#step-h").waitFor();
  await page.locator('li[data-opt="warlock"] .opt-head h3').click(); await scan("class: Warlock open");
  await page.locator('li[data-opt="brawler"] .opt-head h3').click(); await page.locator('li[data-sub="martial-artist"]').click(); await scan("class: Brawler, Martial Artist open");
  await page.locator('li[data-opt="ranger"] .opt-head h3').click(); await page.locator('li[data-sub="beastbound"]').click(); await scan("class: Ranger, Beastbound open");
  await page.locator('li[data-opt="sorcerer"] .opt-head h3').click(); await page.locator('li[data-sub="elemental-origin"]').click(); await scan("class: Sorcerer, Elemental Origin open");
  await page.goto(base + "heritage"); await page.locator("#step-h").waitFor();
  await page.getByRole("radio", { name: /Mixed ancestry/ }).click(); await scan("heritage: mixed");
  // L1C: a Seaborne community with its adjectives, and a chosen transformation (details open)
  await page.goto(base + "heritage"); await page.locator("#step-h").waitFor();
  await page.getByRole("radio", { name: /^Seaborne/ }).click();
  await page.locator('[data-adj="fierce"]').click(); await page.getByTestId("adj-roll").click();
  await page.getByRole("radio", { name: /^Vampire/ }).click(); await scan("heritage: Seaborne, adjectives, Vampire open");
  await page.goto(base + "equipment"); await page.locator("#step-h").waitFor(); await scan("equipment: class guide hint");
  // later changes: Experiences with descriptions, connection entries, the traits panel (open on the traits step), Bare Bones on the equipment step
  await page.goto(base + "connections"); await page.locator("#step-h").waitFor();
  await page.getByRole("button", { name: "Add a connection" }).click(); await page.locator("#conn-char-0").fill("Tris"); await page.locator("#conn-pick-0").selectOption({ index: 1 }); await page.getByRole("button", { name: "Add a connection" }).click();
  await scan("connections: two entries");
  await page.goto(base + "experiences"); await page.locator("#step-h").waitFor(); await page.locator("#exp-0-desc").fill("What it means."); await scan("experiences: with a description");
  await page.goto(base.replace("/builder/edit?c=", "/builder/sheet?c=").replace(/&step=$/, ""));
  await page.getByTestId("sheet").waitFor();
  await scan("sheet");
  // Open/Edit and sharing: the saved list, an unfinished sheet (Not finished + Finish building), and the two "not in this browser" pages
  await page.evaluate(() => { const m = JSON.parse(localStorage.getItem("dhb:characters:v1")!); const c = Object.values(m)[0] as { traits: Record<string, null> }; for (const k of Object.keys(c.traits)) c.traits[k] = null; localStorage.setItem("dhb:characters:v1", JSON.stringify(m)); });
  await page.reload(); await page.getByTestId("unfinished").waitFor(); await scan("sheet: not finished");
  await page.goto("/builder/sheet?c=nothing"); await page.getByRole("heading", { name: "Character not found" }).waitFor(); await scan("sheet: not found");
  await page.goto("/builder/edit?c=nothing&step=class"); await page.getByRole("heading", { name: "Character not found" }).waitFor(); await scan("edit: not found");
  if (process.env.AXE_OUT) fs.writeFileSync(`${process.env.AXE_OUT}.${proj}.json`, JSON.stringify({ violations: results, colorContrastNeedsReview: incomplete }, null, 1));
  const bad = Object.entries(results).filter(([, v]) => v.length);
  expect(bad, JSON.stringify(bad, null, 1)).toEqual([]);
});

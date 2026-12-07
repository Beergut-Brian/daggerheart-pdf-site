import { test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

/** Cite chip screens (npm run screens): every step, the sheet, and a chip at rest, hovered and focused. */
const OUT = process.env.CITE_SHOTS;
const mk = (id: string, over: Record<string, unknown> = {}) => ({
  schema: 1, id, created: "2026-12-05T00:00:00.000Z", updated: "2026-12-05T00:00:00.000Z", name: "Marlowe Fairwind", pronouns: "she/her", description: "", level: 1, classId: "sorcerer", subclassId: "primal-origin", featureChoices: {},
  ancestry: { kind: "single", id: "elf" }, communityId: "seaborne", adjectives: ["fierce"], transformationId: "vampire", traits: { agility: 0, strength: -1, finesse: 1, instinct: 2, presence: 1, knowledge: 0 },
  primaryId: "dualstaff", secondaryId: null, armorId: "leather-armor", potion: "stamina", classItem: 0, spellFocus: "", gold: "", experiences: [{ text: "Royal Mage" }, { text: "Not On My Watch" }], domainCardIds: ["rune-ward", "rain-of-blades"],
  background: [], connections: [], customEntries: [], dataVersion: "1.2.0", ...over,
});
async function seed(page: Page) {
  await page.goto("/builder");
  await page.evaluate((c) => localStorage.setItem("dhb:characters:v1", JSON.stringify({ [c.id]: c })), mk("cc1"));
}

test("screens: every step, the sheet, and a chip at rest, hovered and focused", async ({ page, isMobile }, info) => {
  test.skip(!OUT, "set CITE_SHOTS to a folder");
  test.setTimeout(240_000);
  fs.mkdirSync(OUT!, { recursive: true });
  const w = info.project.name === "phone-390" ? "390" : "1440";
  await seed(page);
  const snap = async (name: string) => { await page.waitForTimeout(150); await page.screenshot({ path: path.join(OUT!, `${name}-${w}.png`), fullPage: true }); await page.screenshot({ path: path.join(OUT!, `${name}-${w}-first.png`) }); };
  for (const s of ["class", "heritage", "traits", "numbers", "equipment", "background", "experiences", "cards", "connections", "review"]) {
    await page.goto(`/builder/edit?c=cc1&step=${s}`); await page.locator("#step-h").waitFor(); await snap(`step-${s}`);
  }
  await page.goto("/builder/sheet?c=cc1"); await page.getByTestId("sheet").waitFor(); await snap("sheet");
  // close-ups: the chip in the heritage intro at rest, hovered, focused (an H&F chip and a card chip too)
  await page.goto("/builder/edit?c=cc1&step=heritage"); await page.locator("#step-h").waitFor();
  const crop = async (name: string, loc: ReturnType<Page["locator"]>) => {
    const b = (await loc.boundingBox())!;
    await page.screenshot({ path: path.join(OUT!, `chip-${name}-${w}.png`), clip: { x: Math.max(0, b.x - 24), y: Math.max(0, b.y - 20), width: 220, height: b.height + 40 }, animations: "disabled" });
  };
  const chip = page.locator(".hsg-intro a.cite").first();
  await chip.scrollIntoViewIfNeeded();
  await crop("rest", chip);
  if (!isMobile) { await chip.hover(); await page.waitForTimeout(400); await crop("hover", chip); await page.mouse.move(0, 0); }
  await page.locator("body").click({ position: { x: 5, y: 5 } }); await page.keyboard.press("Tab"); await page.keyboard.press("Tab");
  await chip.focus(); await page.keyboard.press("Shift+Tab"); await page.keyboard.press("Tab"); await page.waitForTimeout(400); await crop("focus", chip);
  const hf = page.locator("a.hsg-cite--hf").first(); await hf.scrollIntoViewIfNeeded(); await crop("hf-rest", hf);
  if (!isMobile) { await hf.hover(); await page.waitForTimeout(400); await crop("hf-hover", hf); }
  await page.goto("/builder/sheet?c=cc1"); await page.getByTestId("sheet").waitFor();
  const ink = page.locator("a.hsg-cite--ink").first(); await ink.scrollIntoViewIfNeeded(); await crop("parchment-rest", ink);
  if (!isMobile) { await ink.hover(); await page.waitForTimeout(400); await crop("parchment-hover", ink); }
});

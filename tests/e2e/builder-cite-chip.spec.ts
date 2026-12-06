import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

/** Cite chip: a small book icon at rest; the page label opens on hover and on keyboard focus; the page stays in the accessible name and the title. */
const OUT = process.env.CITE_SHOTS; // a folder: screens of every step and the sheet, and close-ups of one chip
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
const box = async (page: Page, sel: string) => (await page.locator(sel).first().boundingBox())!;

test.describe("cite chip", () => {
  test("icon only at rest; name and title carry the page; label opens on hover and focus with no layout shift", async ({ page, isMobile }) => {
    await seed(page);
    await page.goto("/builder/edit?c=cc1&step=heritage");
    const chip = page.locator("p.sh-note a.cite, .hsg-intro a.cite").first();
    await expect(chip).toHaveAttribute("aria-label", /^Core rulebook page 16, opens in a new tab$/);
    await expect(chip).toHaveAttribute("title", "Core rulebook page 16");
    await expect(chip).toHaveAttribute("data-cite", "/resources/core-rulebook?p=17");
    await expect(page.getByRole("link", { name: /^Core rulebook page 16/ }).first()).toBeVisible();
    await expect(page.locator("a.cite[data-cite*='hope-and-fear'][aria-label^='Hope and Fear page']").first()).toBeAttached();
    const rest = await chip.boundingBox();
    expect(rest!.width).toBeLessThanOrEqual(24); expect(rest!.height).toBeLessThanOrEqual(24);
    const label = chip.locator(".hsg-cite__t");
    await expect(label).toHaveText("Core p.16");
    expect(Number(await label.evaluate((e) => getComputedStyle(e).opacity))).toBe(0);
    const pillW = (c: typeof chip) => c.locator(".hsg-cite__pill").evaluate((e) => e.getBoundingClientRect().width);
    const restW = await pillW(chip);
    const sib = await box(page, ".hsg-intro p");
    if (!isMobile) {
      await chip.hover();
      await expect(label).toHaveCSS("opacity", "1");
      await expect.poll(() => pillW(chip)).toBeGreaterThan(restW + 30);
      expect(await chip.boundingBox()).toEqual(rest); // the box (and so the text around it) did not move
      expect(await box(page, ".hsg-intro p")).toEqual(sib);
      await page.mouse.move(0, 0);
      await expect.poll(() => pillW(chip)).toBe(restW);
    }
    await chip.focus(); await page.keyboard.press("Shift+Tab"); await page.keyboard.press("Tab"); // keyboard focus
    await expect(chip).toBeFocused();
    await expect(label).toHaveCSS("opacity", "1");
    await expect.poll(() => pillW(chip)).toBeGreaterThan(restW + 30);
    expect(await chip.boundingBox()).toEqual(rest);
  });

  test("44px hit area stays; reduced motion has no transition", async ({ page }) => {
    await seed(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/builder/edit?c=cc1&step=heritage");
    const chip = page.locator("a.cite").first();
    const hit = await chip.evaluate((e) => { const s = getComputedStyle(e, "::after"); return [parseFloat(s.width), parseFloat(s.height)]; });
    expect(hit[0]).toBeGreaterThanOrEqual(44); expect(hit[1]).toBeGreaterThanOrEqual(44);
    expect(await chip.locator(".hsg-cite__pill").evaluate((e) => getComputedStyle(e).transitionDuration)).toMatch(/^0s/);
  });

  test("the guide chip and the H&F chip keep their marks; print shows the label as text without the icon", async ({ page }, info) => {
    await seed(page);
    await page.goto("/builder/edit?c=cc1&step=traits");
    await expect(page.locator(".hsg-cite--guide .hsg-cite__t")).toHaveText("Class guide p.17");
    await page.goto("/builder/edit?c=cc1&step=heritage");
    await expect(page.locator("a.hsg-cite--hf .hsg-cite__mark").first()).toBeAttached();
    if (info.project.name !== "desktop-1440") return;
    await page.goto("/builder/sheet?c=cc1"); await page.getByTestId("sheet").waitFor();
    await page.emulateMedia({ media: "print" });
    const c = page.getByTestId("sheet").locator("a.cite").first();
    await expect(c.locator("svg")).toBeHidden();
    await expect(c.locator(".hsg-cite__t")).toBeVisible();
    expect(Number(await c.locator(".hsg-cite__t").evaluate((e) => getComputedStyle(e).opacity))).toBe(1);
  });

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
});

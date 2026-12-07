import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { desktopOnly } from "./desktop-only";

desktopOnly(); // logic only: not repeated on the phone

/** Experiences with a name and an optional description. EXP_SHOTS=<folder> writes screens of the step and the sheet. */
const SHOTS = process.env.EXP_SHOTS;
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.waitForTimeout(150);
  const w = page.viewportSize()!.width < 900 ? "390" : "1440";
  await page.screenshot({ path: path.join(SHOTS, `${name}-${w}.png`), fullPage: true });
  await page.screenshot({ path: path.join(SHOTS, `${name}-${w}-first.png`) });
};
// the shape saved before Experiences had a description: `text`
const old = (id: string) => ({
  schema: 1, id, created: "2026-12-05T00:00:00.000Z", updated: "2026-12-05T00:00:00.000Z", name: "Marlowe Fairwind", pronouns: "she/her", description: "", level: 1, classId: "sorcerer", subclassId: "primal-origin", featureChoices: {},
  ancestry: { kind: "single", id: "elf" }, communityId: "loreborne", adjectives: [], traits: { agility: 0, strength: -1, finesse: 1, instinct: 2, presence: 1, knowledge: 0 },
  primaryId: "dualstaff", secondaryId: null, armorId: "leather-armor", potion: "stamina", classItem: 0, spellFocus: "", gold: "", experiences: [{ text: "Royal Mage" }, { text: "Not On My Watch" }], domainCardIds: ["rune-ward", "rain-of-blades"],
  background: [], connections: [], customEntries: [], dataVersion: "1.2.0",
});
async function seed(page: Page, c: { id: string } & Record<string, unknown>) {
  await page.goto("/builder");
  await page.evaluate((x) => localStorage.setItem("dhb:characters:v1", JSON.stringify({ [x.id]: x })), c);
}

test.describe("Experiences: name and description", () => {
  test("a character saved with the old single text loads: the text is the name, no description", async ({ page }) => {
    await seed(page, old("e1"));
    await page.goto("/builder/edit?c=e1&step=experiences");
    await expect(page.locator("#exp-0")).toHaveValue("Royal Mage");
    await expect(page.locator("#exp-1")).toHaveValue("Not On My Watch");
    await expect(page.locator("#exp-0-desc")).toHaveValue("");
    await shot(page, "step-experiences-empty-description");
    await page.goto("/builder/sheet?c=e1");
    await expect(page.getByTestId("sheet").locator(".hsg-rows--exp")).toContainText("Royal Mage");
    await expect(page.getByTestId("sheet").locator(".hsg-exp-desc")).toHaveCount(0);
  });

  test("name with +2, optional description under it; both reach the review, the sheet, the export and a reload", async ({ page }) => {
    await seed(page, old("e2"));
    await page.goto("/builder/edit?c=e2&step=experiences");
    await expect(page.getByLabel(/^Experience 1 name \(\+2\)/)).toHaveValue("Royal Mage");
    await expect(page.getByText("What this Experience means for your character").first()).toBeVisible();
    await expect(page.getByTestId("experience-0").getByText("Name (+2)")).toBeVisible();
    await page.getByLabel("Description of Experience 1 (optional)").fill("Trained at court from the age of nine, and never stopped looking over their shoulder.");
    await page.getByLabel(/^Experience 2 name/).fill("Not On My Watch");
    await shot(page, "step-experiences");
    await page.reload();
    await expect(page.getByLabel("Description of Experience 1 (optional)")).toHaveValue(/Trained at court/);
    // an empty name is still the only error; a description alone does not satisfy it
    await page.getByLabel(/^Experience 2 name/).fill("");
    await page.getByLabel("Description of Experience 2 (optional)").fill("only a description");
    await page.goto("/builder/edit?c=e2&step=review");
    await expect(page.getByTestId("review-errors")).toContainText("Write both Experiences");
    await page.goto("/builder/edit?c=e2&step=experiences");
    await page.getByLabel(/^Experience 2 name/).fill("Not On My Watch");
    await page.goto("/builder/edit?c=e2&step=review");
    const exp = page.locator("li", { has: page.getByRole("heading", { name: "Experiences" }) });
    await expect(exp).toContainText("Royal Mage +2"); await expect(exp).toContainText("Trained at court"); await expect(exp).toContainText("Not On My Watch +2");
    await shot(page, "review");
    await page.goto("/builder/sheet?c=e2");
    const rows = page.getByTestId("sheet").locator(".hsg-rows--exp li");
    await expect(rows.first()).toContainText("Royal Mage"); await expect(rows.first().locator(".bonus")).toHaveText("+2");
    await expect(rows.first().locator(".hsg-exp-desc")).toContainText("Trained at court");
    await expect(rows.nth(1).locator(".hsg-exp-desc")).toHaveText("only a description");
    await shot(page, "sheet");
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export file" }).click()]);
    const out = JSON.parse(fs.readFileSync((await dl.path())!, "utf8"));
    expect(out.experiences[0]).toEqual({ name: "Royal Mage", description: "Trained at court from the age of nine, and never stopped looking over their shoulder." });
    expect(out.experiences[1]).toEqual({ name: "Not On My Watch", description: "only a description" });
  });

  test("the description limit is 300 and the sheet wraps a long one", async ({ page }) => {
    await seed(page, { ...old("e3"), experiences: [{ name: "Royal Mage", description: "w".repeat(300) }, { name: "Quiet", description: "word ".repeat(60).trim() }] });
    await page.goto("/builder/edit?c=e3&step=experiences");
    await expect(page.locator("#exp-0-desc")).toHaveAttribute("maxlength", "300");
    await page.goto("/builder/sheet?c=e3"); await page.getByTestId("sheet").waitFor();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    const li = page.getByTestId("sheet").locator(".hsg-rows--exp li").first();
    expect(await li.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
  });
});

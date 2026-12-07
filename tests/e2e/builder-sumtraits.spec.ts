import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import subclasses from "../../app/data/daggerheart/subclasses.json";
import { desktopOnly } from "./desktop-only";

desktopOnly(); // logic only: not repeated on the phone

/** The six traits in "Sheet so far". EXP_SHOTS=<folder> writes before and after screens. */
const SHOTS = process.env.EXP_SHOTS;
const phone = (page: Page) => page.viewportSize()!.width < 900;
const bard = {
  schema: 1, id: "st1", created: "2026-12-05T00:00:00.000Z", updated: "2026-12-05T00:00:00.000Z", name: "Tris", pronouns: "", description: "", level: 1, classId: "bard", subclassId: (subclasses as { id: string; classId: string }[]).find((s) => s.classId === "bard")!.id, featureChoices: {},
  ancestry: { kind: "single", id: "human" }, communityId: "highborne", adjectives: [], traits: { agility: null, strength: null, finesse: null, instinct: null, presence: null, knowledge: null },
  primaryId: "rapier", secondaryId: null, armorId: "gambeson-armor", potion: "health", classItem: 0, spellFocus: "", gold: "", experiences: [{ name: "Busker" }, { name: "Cook" }], domainCardIds: [], background: [], connections: [], customEntries: [], dataVersion: "1.2.0",
};
async function open(page: Page) {
  const bar = page.getByLabel("Sheet so far");
  const toggle = bar.getByRole("button", { name: /Show the sheet so far/ });
  if (await toggle.isVisible()) await toggle.click();
  return bar;
}
const snap = async (page: Page, name: string) => {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(SHOTS, `${name}-${phone(page) ? "390" : "1440"}.png`) });
};

test("traits in Sheet so far: dashes first, live values after Use suggested, trait colours, accessible names", async ({ page }) => {
  await page.goto("/builder");
  await page.evaluate((c) => localStorage.setItem("dhb:characters:v1", JSON.stringify({ [c.id]: c })), bard);
  await page.goto("/builder/edit?c=st1&step=traits");
  if (phone(page)) await expect(page.getByTestId("sum-traits")).toBeHidden(); // the closed bar stays as it was
  const bar = await open(page);
  const list = bar.getByTestId("sum-traits");
  await expect(list.getByRole("listitem")).toHaveCount(6);
  const order = await list.locator("li").evaluateAll((els) => els.map((e) => e.getAttribute("data-sum-trait")));
  expect(order).toEqual(["agility", "strength", "finesse", "instinct", "presence", "knowledge"]); // the sheet's order
  await expect(list.locator('[data-sum-trait="agility"] b')).toHaveText("–");
  await expect(list.locator('[data-sum-trait="agility"]')).toContainText("Agility not set");
  await snap(page, "sumtraits-before");
  await page.getByTestId("use-suggested").click();
  const want: Record<string, [string, string, string]> = { agility: ["AGI", "0", "Agility zero"], strength: ["STR", "−1", "Strength minus 1"], finesse: ["FIN", "+1", "Finesse plus 1"], instinct: ["INS", "0", "Instinct zero"], presence: ["PRE", "+2", "Presence plus 2"], knowledge: ["KNO", "+1", "Knowledge plus 1"] };
  for (const [t, [ab, v, spoken]] of Object.entries(want)) {
    const li = list.locator(`[data-sum-trait="${t}"]`);
    await expect(li.locator(".hsg-lbl")).toHaveText(ab); await expect(li.locator("b")).toHaveText(v); await expect(li).toContainText(spoken);
  }
  await expect(list.locator('[data-sum-trait="presence"]')).toHaveClass(/hsg-trait--pos/);
  await expect(list.locator('[data-sum-trait="presence"]')).toHaveClass(/hsg-trait--top/);
  await expect(list.locator('[data-sum-trait="strength"]')).toHaveClass(/hsg-trait--neg/);
  await snap(page, "sumtraits-after");
  // live: change one trait by hand
  await page.locator('[data-trait="presence"]').click();
  await expect(list.locator('[data-sum-trait="presence"] b')).toHaveText("–");
  await expect(list.locator('[data-sum-trait="presence"]')).not.toHaveClass(/hsg-trait--top/);
  await page.locator('[data-val="2"]').first().click();
  await page.locator('[data-trait="agility"]').click();
  await expect(list.locator('[data-sum-trait="agility"] b')).toHaveText("+2");
  await expect(list.locator('[data-sum-trait="agility"]')).toHaveClass(/hsg-trait--top/);
});

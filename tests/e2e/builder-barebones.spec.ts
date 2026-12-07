import { expect, test, type Page } from "@playwright/test";
import { desktopOnly } from "./desktop-only";

desktopOnly(); // logic only: not repeated on the phone

/** Bare Bones armor option (Valor card, Core p.341). */
const g = (id: string, over: Record<string, unknown> = {}) => ({
  schema: 1, id, created: "2026-12-05T00:00:00.000Z", updated: "2026-12-05T00:00:00.000Z", name: id, pronouns: "", description: "", level: 1, classId: "guardian", subclassId: "stalwart", featureChoices: {},
  ancestry: { kind: "single", id: "human" }, communityId: "highborne", adjectives: [], traits: { agility: 1, strength: 2, finesse: -1, instinct: 0, presence: 1, knowledge: 0 },
  primaryId: "battleaxe", secondaryId: null, armorId: "chainmail-armor", potion: "health", classItem: 0, spellFocus: "", gold: "", experiences: [{ name: "Guard" }, { name: "Porter" }], domainCardIds: ["get-back-up"],
  background: [], connections: [], customEntries: [], dataVersion: "1.2.0", ...over,
});
async function seed(page: Page, ...cs: ReturnType<typeof g>[]) {
  await page.goto("/builder");
  await page.evaluate((l) => localStorage.setItem("dhb:characters:v1", JSON.stringify(Object.fromEntries(l.map((c) => [c.id, c])))), cs);
}
const bb = (page: Page) => page.getByRole("radio", { name: /^Bare Bones/ });
const stat = async (page: Page) => { const bar = page.getByLabel("Sheet so far"); const t = bar.getByRole("button", { name: /Show the sheet so far/ }); if (await t.isVisible()) await t.click(); return bar; };

test.describe("Bare Bones", () => {
  test("offered only to classes with the Valor domain", async ({ page }) => {
    await seed(page, g("v1"), g("v2", { classId: "wizard", subclassId: "school-of-knowledge", primaryId: "dualstaff", domainCardIds: [] }), g("v3", { classId: "seraph", subclassId: "divine-wielder", domainCardIds: [] }));
    await page.goto("/builder/edit?c=v1&step=equipment"); await expect(bb(page)).toBeVisible();
    await page.goto("/builder/edit?c=v3&step=equipment"); await expect(bb(page)).toBeVisible();
    await page.goto("/builder/edit?c=v2&step=equipment"); await expect(page.getByRole("radio", { name: /^Gambeson/ })).toBeVisible(); await expect(bb(page)).toHaveCount(0);
  });

  test("choosing it takes the card into a free slot; the numbers, summary and sheet show 3 + Strength and the 9 / 19 base", async ({ page }) => {
    await seed(page, g("b1"));
    await page.goto("/builder/edit?c=b1&step=equipment");
    await expect(bb(page)).toContainText("Armor Score 3 + Strength = 5"); await expect(bb(page)).toContainText("Thresholds 10 / 20");
    await expect(page.locator('li[data-opt="bare-bones"] a.cite')).toHaveAttribute("data-cite", "/resources/core-rulebook?p=342");
    await bb(page).click(); await expect(bb(page)).toHaveAttribute("aria-checked", "true");
    await expect(page.getByText("Our reading").first()).toBeVisible();
    const bar = await stat(page);
    await expect(bar.locator(".hsg-tile", { hasText: "Armor Score" })).toContainText("5");
    await expect(bar.locator(".hsg-tile", { hasText: "Thresholds" })).toContainText("11/21"); // 9 / 19 + level + Stalwart +1
    await bar.getByRole("button", { name: "Why is Armor Score 5?" }).click();
    await expect(bar.getByText("Bare Bones, base Armor Score")).toBeVisible(); await expect(bar.getByText("Your Strength")).toBeVisible();
    await page.goto("/builder/edit?c=b1&step=cards");
    await expect(page.getByRole("checkbox", { name: /Bare Bones/ })).toHaveAttribute("aria-checked", "true");
    await page.goto("/builder/sheet?c=b1");
    const sh = page.getByTestId("sheet");
    await expect(sh.getByText("Bare Bones", { exact: true }).first()).toBeVisible();
    await expect(sh.locator('[data-sheet="armor"]')).toHaveText("5");
    await expect(sh.getByText("3 + Strength (+2)")).toBeVisible();
    await expect(sh.getByText(/Bare Bones 9 \/ 19, plus 1/)).toBeVisible();
  });

  test("both card slots taken: the option says it needs the card and 'Swap a card' goes to the cards step; no slot is spent", async ({ page }) => {
    await seed(page, g("b2", { domainCardIds: ["get-back-up", "i-am-your-shield"] }));
    await page.goto("/builder/edit?c=b2&step=equipment");
    await expect(bb(page)).toHaveAttribute("aria-disabled", "true");
    await expect(page.getByText(/both of your level 1 domain card slots are taken/)).toBeVisible();
    await page.getByRole("link", { name: "Swap a card" }).click();
    await expect(page).toHaveURL(/step=cards/);
    await page.getByRole("checkbox", { name: /Get Back Up/ }).click(); // free a slot
    await page.getByRole("checkbox", { name: /Bare Bones/ }).click();
    await page.goto("/builder/edit?c=b2&step=equipment");
    await bb(page).click(); await expect(bb(page)).toHaveAttribute("aria-checked", "true");
  });

  test("taking the card off while Bare Bones armor is chosen clears the armor and says so; V-BAREBONES blocks a missing card", async ({ page }) => {
    await seed(page, g("b3", { armorId: "bare-bones", domainCardIds: ["bare-bones", "get-back-up"] }), g("b4", { armorId: "bare-bones", domainCardIds: ["get-back-up"] }));
    await page.goto("/builder/edit?c=b3&step=cards");
    await page.getByRole("checkbox", { name: /Bare Bones/ }).click();
    await page.goto("/builder/edit?c=b3&step=equipment");
    await expect(page.getByTestId("bb-removed")).toBeVisible();
    await expect(page.getByRole("radio", { name: /^No armor/ })).toHaveAttribute("aria-checked", "true");
    await page.getByRole("radio", { name: /^Chainmail/ }).click();
    await expect(page.getByTestId("bb-removed")).toHaveCount(0);
    await page.goto("/builder/edit?c=b4&step=equipment");
    await expect(page.locator("#step-errors")).toContainText("Bare Bones needs the Bare Bones card");
    await page.goto("/builder/edit?c=b4&step=review");
    await expect(page.getByTestId("review-errors")).toContainText("Bare Bones needs the Bare Bones card");
  });

  test("the card with real armor is fine and shows an info note", async ({ page }) => {
    await seed(page, g("b5", { domainCardIds: ["bare-bones", "get-back-up"] }));
    await page.goto("/builder/edit?c=b5&step=equipment");
    await expect(page.getByTestId("bb-info")).toContainText("the card does nothing");
    await page.goto("/builder/edit?c=b5&step=review");
    await expect(page.getByTestId("review-info")).toContainText("does nothing");
    await expect(page.getByTestId("review-errors")).toHaveCount(0);
  });
});

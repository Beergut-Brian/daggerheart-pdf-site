import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import questions from "../../app/data/daggerheart/questions.json";

/** Connections as entries: character, question, their answer. CONN_SHOTS=<folder> writes screens. */
const SHOTS = process.env.CONN_SHOTS;
const book = (questions as { classId: string; connections: string[] }[]).find((q) => q.classId === "sorcerer")!.connections;
const shot = async (page: Page, name: string, full = true) => {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.waitForTimeout(200);
  const w = page.viewportSize()!.width < 900 ? "390" : "1440";
  await page.screenshot({ path: path.join(SHOTS, `${name}-${w}.png`), fullPage: full });
};
const mk = (id: string, over: Record<string, unknown> = {}) => ({
  schema: 1, id, created: "2026-12-05T00:00:00.000Z", updated: "2026-12-05T00:00:00.000Z", name: "Marlowe Fairwind", pronouns: "she/her", description: "", level: 1, classId: "sorcerer", subclassId: "primal-origin", featureChoices: {},
  ancestry: { kind: "single", id: "elf" }, communityId: "loreborne", adjectives: [], traits: { agility: 0, strength: -1, finesse: 1, instinct: 2, presence: 1, knowledge: 0 },
  primaryId: "dualstaff", secondaryId: null, armorId: "leather-armor", potion: "stamina", classItem: 0, spellFocus: "", gold: "", experiences: [{ name: "Royal Mage" }, { name: "Not On My Watch" }], domainCardIds: ["rune-ward", "rain-of-blades"],
  background: [], connections: [], customEntries: [], dataVersion: "1.2.0", ...over,
});
async function seed(page: Page, c: ReturnType<typeof mk>) {
  await page.goto("/builder");
  await page.evaluate((x) => localStorage.setItem("dhb:characters:v1", JSON.stringify({ [x.id]: x })), c);
}

test.describe("connections", () => {
  test("empty, add four entries by keyboard-friendly buttons, pick a book question, remove one; focus moves sensibly", async ({ page }) => {
    await seed(page, mk("c1"));
    await page.goto("/builder/edit?c=c1&step=connections");
    await expect(page.getByText("Ask each player at the table a question or two. Add one entry per question.")).toBeVisible();
    await expect(page.getByTestId("conn-empty")).toBeVisible();
    await shot(page, "connections-empty");
    const add = page.getByRole("button", { name: "Add a connection" });
    for (let i = 0; i < 4; i++) { await add.click(); await expect(page.locator(`#conn-char-${i}`)).toBeFocused(); } // a new entry starts at its Character field
    await expect(page.getByTestId("conn-entry")).toHaveCount(4);
    const names = ["Tris", "Ona", "Tris", ""];
    for (const [i, n] of names.entries()) if (n) await page.locator(`#conn-char-${i}`).fill(n);
    // pick a book question: it fills the text, which stays editable
    await page.locator("#conn-pick-0").selectOption({ index: 1 });
    await expect(page.locator("#conn-q-0")).toHaveValue(book[0]);
    await page.locator("#conn-q-0").fill(book[0] + " (and why?)");
    await expect(page.locator("#conn-q-0")).toHaveValue(book[0] + " (and why?)");
    await page.locator("#conn-pick-1").selectOption({ index: 2 }); await page.locator("#conn-a-1").fill("She never told me.");
    await page.locator("#conn-q-2").fill("Own question for Tris?"); await page.locator("#conn-a-2").fill("Maybe.");
    await page.locator("#conn-q-3").fill("Who are you again?");
    await page.locator("#conn-a-0").fill("Over a pot of tea, years ago.");
    await shot(page, "connections-4-entries");
    // remove has an accessible name, and focus lands on the next entry's Remove button
    await expect(page.getByRole("button", { name: "Remove connection with Ona" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Remove connection 4" })).toBeVisible(); // unnamed
    await page.getByRole("button", { name: "Remove connection with Ona" }).click();
    await expect(page.getByTestId("conn-entry")).toHaveCount(3);
    await expect(page.locator("#conn-remove-1")).toBeFocused();
    await shot(page, "connections-after-remove");
    // removing the last one goes back to Add; removing the only one too
    await page.getByRole("button", { name: "Remove connection 3" }).click();
    await expect(page.locator("#conn-remove-1")).toBeFocused();
    await page.reload();
    await expect(page.getByTestId("conn-entry")).toHaveCount(2);
    await expect(page.locator("#conn-char-0")).toHaveValue("Tris");
    await page.getByRole("button", { name: /Remove connection with Tris/ }).first().click(); await page.getByRole("button", { name: /Remove connection/ }).first().click();
    await expect(page.locator("#conn-add")).toBeFocused();
    await expect(page.getByTestId("conn-empty")).toBeVisible();
  });

  test("the ceiling: Add is off at 24 and says why", async ({ page }) => {
    await seed(page, mk("c2", { connections: Array.from({ length: 24 }, (_, i) => ({ character: `P${i}`, question: "q", answer: "a" })) }));
    await page.goto("/builder/edit?c=c2&step=connections");
    await expect(page.getByRole("button", { name: "Add a connection" })).toBeDisabled();
    await expect(page.locator("#conn-full")).toContainText("24");
  });

  test("an old character with three { q, a } rows loads as entries without a name; blank book rows are dropped", async ({ page }) => {
    await seed(page, mk("c3", { connections: [{ q: book[0], a: "" }, { q: book[1], a: "Over tea." }, { q: "Own question?", a: "" }] }));
    await page.goto("/builder/edit?c=c3&step=connections");
    await expect(page.getByTestId("conn-entry")).toHaveCount(2);
    await expect(page.locator("#conn-char-0")).toHaveValue(""); await expect(page.locator("#conn-q-0")).toHaveValue(book[1]); await expect(page.locator("#conn-a-0")).toHaveValue("Over tea.");
    await expect(page.locator("#conn-q-1")).toHaveValue("Own question?");
  });

  test("sheet groups by character, unnamed last; review says how many; print shows them too", async ({ page }, info) => {
    await seed(page, mk("c4", { connections: [
      { character: "Tris", question: book[0], answer: "Tea." }, { character: "", question: "Loose question?", answer: "" }, { character: "Ona", question: "Why?", answer: "Because." }, { character: "tris", question: "Second?", answer: "Yes." }] }));
    await page.goto("/builder/edit?c=c4&step=review");
    await expect(page.locator("li", { has: page.getByRole("heading", { name: "Connections" }) })).toContainText("4 connections with 2 characters");
    await page.goto("/builder/sheet?c=c4");
    const groups = page.getByTestId("sheet").getByTestId("conn-group");
    await expect(groups.locator("h3")).toHaveText(["Tris", "Ona", "Unnamed"]);
    await expect(groups.first().locator("li")).toHaveCount(2);
    await expect(groups.first().locator(".hsg-qa__q").first()).toHaveText(book[0]);
    await expect(groups.first().locator(".hsg-qa__a").first()).toHaveText("Tea.");
    await expect(groups.last().locator(".hsg-qa__a")).toHaveText("Ask them");
    await page.getByTestId("sheet").locator(".hsg-conns").scrollIntoViewIfNeeded();
    await shot(page, "sheet-connections", false);
    if (info.project.name === "desktop-1440") { await page.emulateMedia({ media: "print" }); await expect(groups.first()).toBeVisible(); await expect(page.getByTestId("sheet").getByText("Because.")).toBeVisible(); }
    await seed(page, mk("c5")); await page.goto("/builder/edit?c=c5&step=review");
    await expect(page.locator("li", { has: page.getByRole("heading", { name: "Connections" }) })).toContainText("Left for the table");
    await page.goto("/builder/sheet?c=c5"); await expect(page.getByTestId("sheet").getByText("Ask the party").first()).toBeVisible(); // blank sheet keeps the book's questions as prompts
  });

  test("background step is unchanged: three class questions, write-your-own", async ({ page }) => {
    await seed(page, mk("c6"));
    await page.goto("/builder/edit?c=c6&step=background");
    await expect(page.getByRole("button", { name: /Write my own question/ })).toHaveCount(3);
    await shot(page, "background");
  });
});

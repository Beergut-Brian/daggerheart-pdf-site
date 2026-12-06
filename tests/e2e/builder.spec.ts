import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const SHOTS = process.env.BUILDER_SHOTS; // a folder: write a screenshot of each step into it

const shot = async (page: Page, project: string, name: string) => {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(SHOTS, `${project}-${name}.png`), fullPage: true });
};
const radio = (page: Page, name: string | RegExp) => page.getByRole("radio", { name });
const next = (page: Page) => page.getByRole("button", { name: /^Next:/ });
const stat = async (page: Page) => {
  const bar = page.getByLabel("Sheet so far");
  const toggle = bar.getByRole("button", { name: /Show the sheet so far/ });
  if (await toggle.isVisible()) await toggle.click();
  return bar;
};
async function startNew(page: Page) {
  await page.goto("/builder");
  await page.getByRole("button", { name: "New character" }).click();
  await expect(page.getByRole("heading", { name: "Choose a class" })).toBeVisible();
}
async function assignTraits(page: Page, vals: Record<string, string>) {
  for (const [trait, v] of Object.entries(vals)) {
    await page.locator(`[data-val="${v}"]`).first().click();
    await page.locator(`[data-trait="${trait}"]`).click();
  }
}
const nums = async (page: Page) => {
  const bar = page.getByLabel("Sheet so far");
  const t = ((await bar.locator(".sum-stats").first().textContent()) ?? "").replace(/\s+/g, "");
  return t;
};

test.describe("builder", () => {
  test("start screen: new, saved list, reload keeps it, delete asks", async ({ page }) => {
    await page.goto("/builder");
    await expect(page.getByTestId("empty")).toBeVisible();
    await shot(page, test.info().project.name, "start-empty");
    await page.getByRole("button", { name: /Load the book’s example/ }).click();
    await expect(page).toHaveURL(/\/builder\/edit\?c=.+&step=class/);
    await page.goto("/builder");
    await expect(page.getByTestId("saved").getByRole("heading", { name: "Marlowe Fairwind", exact: true })).toBeVisible();
    await shot(page, test.info().project.name, "start-saved");
    await page.getByRole("button", { name: /^Delete/ }).click();
    await expect(page.getByRole("button", { name: "Delete for good" })).toBeVisible();
    await page.getByRole("button", { name: "Keep" }).click();
    await expect(page.getByTestId("saved").getByRole("heading", { name: "Marlowe Fairwind", exact: true })).toBeVisible();
    await page.getByRole("button", { name: /^Duplicate/ }).click();
    await expect(page.getByTestId("saved").getByRole("heading", { name: "Marlowe Fairwind (copy)" })).toBeVisible();
  });

  test("core character, steps 1 to 5: Guardian, Stalwart, Giant, Highborne", async ({ page }) => {
    const p = test.info().project.name;
    await startNew(page);
    await expect(next(page)).toBeDisabled();
    await shot(page, p, "step1-empty");
    await radio(page, /^Guardian/).click();
    await expect(next(page)).toBeDisabled(); // subclass missing
    await page.getByRole("radio", { name: "Stalwart" }).click();
    await expect(page.getByText("Our reading").first()).toBeVisible();
    await shot(page, p, "step1-class");
    await next(page).click();

    await expect(page.getByRole("heading", { name: "Heritage" })).toBeVisible();
    await radio(page, /^Giant/).click();
    await radio(page, /^Highborne/).click();
    await shot(page, p, "step2-heritage");
    await next(page).click();

    await expect(page.getByRole("heading", { name: "Assign traits" })).toBeVisible();
    await expect(next(page)).toBeDisabled();
    await assignTraits(page, { strength: "2", agility: "1", finesse: "1", instinct: "0", presence: "0", knowledge: "-1" });
    await shot(page, p, "step3-traits");
    await next(page).click();

    await expect(page.getByRole("heading", { name: "Your numbers" })).toBeVisible();
    await expect(page.locator('[data-stat="evasion"]')).toHaveText("9");
    await expect(page.locator('[data-stat="hp"]')).toHaveText("8");
    await page.getByRole("button", { name: /Why is Hit Points 8/ }).first().click();
    await expect(page.getByText("Endurance (ancestry)").first()).toBeVisible();
    await shot(page, p, "step4-numbers");
    await next(page).click();

    await expect(page.getByRole("heading", { name: "Starting equipment" })).toBeVisible();
    await expect(next(page)).toBeDisabled();
    await radio(page, /^Mace/).click();
    await radio(page, /^Round Shield/).click();
    await radio(page, /^Leather Armor/).click();
    await radio(page, /Minor Health Potion/).click();
    await radio(page, /a totem from your mentor/i).click();
    await shot(page, p, "step5-equipment");
    await expect(next(page)).toBeEnabled();
    // 3 base + 1 Round Shield; thresholds 6/13 + level 1 + Stalwart 1
    const bar = await stat(page);
    await expect(bar.locator(".sum-stats").first()).toContainText("8/15");
    expect(await nums(page)).toBe("Evasion9HP8Stress6Hope2Armor4Thresh.8/15");
    await bar.getByRole("button", { name: /Why are Thresholds 8\/15|Why is Thresholds 8\/15/ }).click();
    await expect(bar.getByText("Stalwart", { exact: false }).first()).toBeVisible();
    await shot(page, p, "step5-why");
    await next(page).click();
    await expect(page.getByRole("heading", { name: "Background" })).toBeVisible();

    // reload: the character is still there
    await page.reload();
    await expect(page.getByRole("heading", { name: "Background" })).toBeVisible();
    await expect(page.getByLabel("Sheet so far").locator(".sum-stats").first()).toContainText("8/15");
  });

  test("Hope and Fear character: Warlock, mixed ancestry, Mage Robes", async ({ page }) => {
    const p = test.info().project.name;
    await startNew(page);
    await radio(page, /^Warlock/).click();
    await page.getByRole("radio", { name: /^Pact of the Endless/ }).click();
    await expect(next(page)).toBeDisabled();
    await page.getByLabel("Patron's name").fill("Vesh");
    await page.getByLabel("Sphere of influence").selectOption("Death");
    await shot(page, p, "hf-step1");
    await expect(next(page)).toBeEnabled();
    await next(page).click();

    await radio(page, /^Mixed ancestry/).click();
    await expect(next(page)).toBeDisabled();
    await page.getByLabel("Your heritage's name").fill("Goblin-Orc");
    await page.getByLabel("First feature, from").selectOption("goblin");
    await page.getByLabel("Second feature, from").selectOption("orc");
    await expect(page.getByText("Our reading").first()).toBeVisible();
    await radio(page, /^Duneborne/).click();
    await shot(page, p, "hf-step2");
    await expect(next(page)).toBeEnabled();
    await next(page).click();

    await assignTraits(page, { presence: "2", agility: "1", finesse: "1", instinct: "0", strength: "0", knowledge: "-1" });
    await next(page).click(); await next(page).click();

    await radio(page, /^Wand/).click();
    await radio(page, /^Mage Robes/).click();
    await radio(page, /Minor Stamina Potion/).click();
    await radio(page, /a carving that symbolizes your patron/i).click();
    // Mage Robes 4/10 + level 1 + Presence 2
    expect(await nums(page)).toBe("Evasion11HP5Stress6Hope2Armor2Thresh.7/13");
    await shot(page, p, "hf-step5");
    await expect(next(page)).toBeEnabled();
  });

  test("Brawler with no weapon: Brawler's Strike, +1 Evasion, trait choice", async ({ page }) => {
    await startNew(page);
    await radio(page, /^Brawler/).click();
    await page.getByRole("radio", { name: /^Juggernaut/ }).click();
    await next(page).click();
    await radio(page, /^Human/).click(); await radio(page, /^Highborne/).click(); await next(page).click();
    await assignTraits(page, { strength: "2", agility: "1", finesse: "1", instinct: "0", presence: "0", knowledge: "-1" });
    await next(page).click(); await next(page).click();
    await radio(page, /^No weapon/).click();
    await expect(next(page)).toBeDisabled();
    await page.getByRole("radio", { name: "Strength" }).click();
    await radio(page, /^Gambeson/).click(); await radio(page, /Minor Health/).click(); await radio(page, /hand wraps/i).click();
    await expect(next(page)).toBeEnabled();
    // 10 class + 1 Brawler's Strike + 1 Gambeson
    expect(await nums(page)).toBe("Evasion12HP6Stress7Hope2Armor3Thresh.6/15");
  });

  test("blocked options say why: a two-handed primary leaves no room for a secondary; magic needs a Spellcast trait", async ({ page }) => {
    await startNew(page);
    await radio(page, /^Guardian/).click(); await page.getByRole("radio", { name: "Stalwart" }).click(); await next(page).click();
    await radio(page, /^Human/).click(); await radio(page, /^Highborne/).click(); await next(page).click();
    await assignTraits(page, { strength: "2", agility: "1", finesse: "1", instinct: "0", presence: "0", knowledge: "-1" });
    await next(page).click(); await next(page).click();
    await expect(radio(page, /^Wand/)).toHaveAttribute("aria-disabled", "true");
    await radio(page, /^Greatsword/).click();
    await expect(radio(page, /^Round Shield/)).toHaveAttribute("aria-disabled", "true");
    await expect(page.getByText("Both hands are in use").first()).toBeVisible();
  });

  test("every cite chip links to the right reader page, and one opens", async ({ page, context }) => {
    await startNew(page);
    const chips = await page.locator("a.cite").evaluateAll((els) => els.map((e) => ({ label: e.textContent ?? "", href: (e as HTMLAnchorElement).getAttribute("href") ?? "" })));
    expect(chips.length).toBeGreaterThan(13);
    for (const c of chips) {
      const m = c.label.match(/^(Core|H&F) p\.(\d+)/)!;
      expect(m, c.label).toBeTruthy();
      expect(c.href).toBe(`/resources/${m[1] === "Core" ? "core-rulebook" : "hope-and-fear"}?p=${Number(m[2]) + 1}`);
    }
    const [pop] = await Promise.all([context.waitForEvent("page"), page.getByRole("link", { name: /Core rulebook page 36/ }).first().click()]);
    await expect(pop).toHaveURL(/\/resources\/core-rulebook\?p=37/);
  });

  test("/builder sends noindex", async ({ request }) => {
    const res = await request.get("/builder");
    expect(res.headers()["x-robots-tag"]).toContain("noindex");
  });
});

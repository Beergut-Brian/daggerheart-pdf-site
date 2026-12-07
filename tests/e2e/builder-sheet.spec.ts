import { expect, test, type Page, type Locator } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const SHOTS = process.env.BUILDER_SHOTS;
const shot = async (page: Page, name: string, full = true) => {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(SHOTS, `${test.info().project.name}-${name}.png`), fullPage: full });
};
const radio = (page: Page, name: string | RegExp) => page.getByRole("radio", { name });
const next = (page: Page) => page.getByRole("button", { name: /^Next:/ });
async function assignTraits(page: Page, vals: Record<string, string>) {
  for (const [trait, v] of Object.entries(vals)) {
    await page.locator(`[data-val="${v}"]`).first().click();
    await page.locator(`[data-trait="${trait}"]`).click();
  }
}
async function startNew(page: Page) {
  await page.goto("/builder");
  await page.getByRole("button", { name: "New character" }).click();
  await expect(page.getByRole("heading", { name: "Choose a class" })).toBeVisible();
}

/** Steps 1-5 for a Guardian (Stalwart, Giant, Highborne): Evasion 9, HP 8, Armor 4, thresholds 8/15. */
async function guardian15(page: Page) {
  await startNew(page);
  await radio(page, /^Guardian/).click(); await page.getByRole("radio", { name: "Stalwart" }).click(); await next(page).click();
  await radio(page, /^Giant/).click(); await radio(page, /^Highborne/).click(); await next(page).click();
  await assignTraits(page, { strength: "2", agility: "1", finesse: "1", instinct: "0", presence: "0", knowledge: "-1" });
  await next(page).click(); await next(page).click();
  await radio(page, /^Mace/).click(); await radio(page, /^Round Shield/).click(); await radio(page, /^Leather Armor/).click();
  await radio(page, /Minor Health Potion/).click(); await radio(page, /a totem from your mentor/i).click();
  await next(page).click();
}
/** Steps 1-5 for a Warlock (Pact of the Endless, Goblin-Orc mixed, Duneborne, Wand, Mage Robes). */
async function warlock15(page: Page) {
  await startNew(page);
  await radio(page, /^Warlock/).click(); await page.getByRole("radio", { name: /^Pact of the Endless/ }).click();
  await page.getByLabel("Patron's name").fill("Vesh"); await page.getByLabel("Sphere of influence").selectOption("Death"); await next(page).click();
  await radio(page, /^Mixed ancestry/).click();
  await page.getByLabel("Your heritage's name").fill("Goblin-Orc");
  await page.getByLabel("First feature, from").selectOption("goblin"); await page.getByLabel("Second feature, from").selectOption("orc");
  await radio(page, /^Duneborne/).click(); await next(page).click();
  await assignTraits(page, { presence: "2", agility: "1", finesse: "1", instinct: "0", strength: "0", knowledge: "-1" });
  await next(page).click(); await next(page).click();
  await radio(page, /^Wand/).click(); await radio(page, /^Mage Robes/).click(); await radio(page, /Minor Stamina Potion/).click();
  await radio(page, /a carving that symbolizes your patron/i).click();
  await next(page).click();
}
const check = (page: Page, name: string | RegExp) => page.getByRole("checkbox", { name });

async function steps6to9(page: Page, name: string, cards: [string, string], exps: [string, string]) {
  await expect(page.getByRole("heading", { name: "Background" })).toBeVisible();
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Pronouns").fill("they/them");
  await page.getByLabel("Your answer to question 1").fill("I carried the wrong person out.");
  await page.getByRole("button", { name: "Write my own question 2" }).click();
  await page.getByLabel("Your own question 2").fill("Where did the rope come from?");
  await shot(page, "6-background");
  await next(page).click();

  await expect(page.getByRole("heading", { name: "Experiences" })).toBeVisible();
  await expect(next(page)).toBeDisabled();
  await page.getByLabel(/^Experience 1/).fill(exps[0]);
  await page.getByLabel(/^Experience 2/).fill(exps[0]);
  await expect(next(page)).toBeDisabled(); // identical
  await expect(page.getByText("must be different").first()).toBeVisible();
  await page.getByLabel(/^Experience 2/).fill(exps[1]);
  await shot(page, "7-experiences");
  await expect(next(page)).toBeEnabled();
  await next(page).click();

  await expect(page.getByRole("heading", { name: "Domain cards" })).toBeVisible();
  await expect(next(page)).toBeDisabled();
  await check(page, new RegExp(`^${cards[0]}`)).click();
  await check(page, new RegExp(`^${cards[1]}`)).click();
  const third = page.getByRole("checkbox").filter({ hasNot: page.locator("[aria-checked=true]") }).and(page.locator("[aria-disabled=true]")).first();
  await expect(third).toBeVisible();
  await shot(page, "8-cards");
  await next(page).click();

  await expect(page.getByRole("heading", { name: "Connections" })).toBeVisible();
  await page.getByLabel("Note", { exact: true }).fill("see https://example.com");
  await expect(page.getByText("no links or markup").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Add homebrew note" })).toBeDisabled();
  await page.getByLabel("Note", { exact: true }).fill("Ale-stained map");
  await page.getByRole("button", { name: "Add homebrew note" }).click();
  await expect(page.getByText("Not from the book. Changes no numbers.").first()).toBeVisible();
  await shot(page, "9-connections");
  await next(page).click();

  await expect(page.getByRole("heading", { name: "Review" })).toBeVisible();
  await shot(page, "review");
  await page.getByRole("link", { name: "View sheet" }).click();
  await expect(page.getByTestId("sheet")).toBeVisible();
}

test.describe("builder: steps 6-9, review, sheet, saves, sharing", () => {
  test("core character: start to sheet, reload, export, import, share link in a fresh context @quick", async ({ page, browser, context, baseURL }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await guardian15(page);
    await steps6to9(page, "Brannoch Vale", ["Bare Bones", "Whirlwind"], ["Bridge Warden", "Never Late"]);

    const sheet = page.getByTestId("sheet");
    await expect(page.getByRole("heading", { name: "Brannoch Vale" })).toBeVisible();
    await expect(sheet.locator('[data-sheet="evasion"]')).toHaveText("9");
    await expect(sheet.locator('[data-sheet="armor"]')).toHaveText("4");
    await expect(sheet.locator('[data-sheet="major"]')).toHaveText("8");
    await expect(sheet.locator('[data-sheet="severe"]')).toHaveText("15");
    await expect(sheet.getByText("Sheet · page 1 of 2")).toBeVisible();
    await expect(sheet.getByText(/Sheet · page 2 of 2/)).toBeVisible();
    await expect(sheet.getByText("Ale-stained map (Homebrew)")).toBeVisible();
    await expect(sheet.getByText("Where did the rope come from?")).toBeVisible();
    await expect(sheet.getByText("I carried the wrong person out.")).toBeVisible();
    await expect(sheet.getByText("Bare Bones", { exact: true })).toBeVisible();
    await shot(page, "sheet");
    const sheetUrl = page.url();

    // reload keeps it (saved in this browser)
    await page.reload();
    await expect(page.getByRole("heading", { name: "Brannoch Vale" })).toBeVisible();
    await expect(sheet.locator('[data-sheet="major"]')).toHaveText("8");

    // report link copies text without the name or the homebrew note
    await page.getByText("Something wrong? Copy a report").click();
    await page.getByLabel(/What looks wrong/).fill("Check the Mace damage");
    await page.getByRole("button", { name: "Copy report" }).click();
    await expect(page.getByTestId("sheet-status")).toHaveText("Report copied.");
    const report = await page.evaluate(() => navigator.clipboard.readText());
    expect(report).toContain("Rules data version:"); expect(report).toContain("Check the Mace damage"); expect(report).toContain("/resources/core-rulebook?p=");
    expect(report).not.toContain("Brannoch"); expect(report).not.toContain("Ale-stained");

    // export a file
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export file" }).click()]);
    expect(dl.suggestedFilename()).toBe("brannoch-vale.dhchar.json");
    const file = test.info().outputPath("brannoch.dhchar.json");
    await dl.saveAs(file);
    const exported = JSON.parse(fs.readFileSync(file, "utf8"));
    expect(exported.classId).toBe("guardian");
    expect(exported.customEntries[0]).toMatchObject({ text: "Ale-stained map", homebrew: true });

    // import it back from the start screen: a second saved character with the same sheet
    await page.goto("/builder");
    await page.locator('input[type="file"]').setInputFiles(file);
    await expect(page).toHaveURL(/\/builder\/edit\?c=.+&step=class/);
    await page.goto("/builder");
    await expect(page.getByTestId("saved").getByRole("heading", { name: "Brannoch Vale" })).toHaveCount(2);
    const href = await page.getByRole("link", { name: /^Edit/ }).first().getAttribute("href"); // Open goes to the sheet; Edit to the steps
    await page.goto(href!.replace(/step=\w+/, "step=review"));
    await page.getByRole("link", { name: "View sheet" }).click();
    await expect(sheet.locator('[data-sheet="severe"]')).toHaveText("15");
    await expect(sheet.getByText("Ale-stained map (Homebrew)")).toBeVisible();

    // a corrupted file is refused with a reason
    await page.goto("/builder");
    await page.locator('input[type="file"]').setInputFiles({ name: "bad.dhchar.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ ...exported, classId: "pirate" })) });
    await expect(page.getByRole("alert").filter({ hasText: "pirate" })).toBeVisible();

    // share link: copies a URL; a fresh context (no saves) shows the same sheet
    await page.goto(sheetUrl);
    await page.getByRole("button", { name: "Share link" }).click();
    await expect(page.getByTestId("sheet-status")).toHaveText("Share link copied.");
    const link = await page.evaluate(() => navigator.clipboard.readText());
    expect(link).toContain("/builder/sheet#s=");
    expect(link.length).toBeLessThan(3000);
    const fresh = await browser.newContext({ baseURL, viewport: page.viewportSize() ?? undefined, hasTouch: test.info().project.name === "phone-390" });
    const p2 = await fresh.newPage();
    await p2.goto(link);
    await expect(p2.getByRole("heading", { name: "Brannoch Vale" })).toBeVisible();
    await expect(p2.getByText("A shared copy")).toBeVisible();
    for (const [k, v] of [["evasion", "9"], ["armor", "4"], ["major", "8"], ["severe", "15"]]) await expect(p2.getByTestId("sheet").locator(`[data-sheet="${k}"]`)).toHaveText(v);
    await expect(p2.getByText("Ale-stained map (Homebrew)")).toBeVisible();
    expect(await p2.evaluate(() => localStorage.getItem("dhb:characters:v1"))).toBeNull(); // viewing saved nothing
    await shot(p2, "sheet-shared");
    await p2.getByRole("button", { name: "Save a copy in this browser" }).click();
    await expect(p2).toHaveURL(/\/builder\/sheet\?c=/);
    await expect(p2.getByRole("heading", { name: "Brannoch Vale" })).toBeVisible();
    await expect(p2.getByText("Saved in this browser.")).toBeVisible();
    // a damaged link says so
    await p2.goto("/builder/sheet#s=z1.not-a-real-link");
    await expect(p2.getByRole("alert").filter({ hasText: "damaged" })).toBeVisible();
    await fresh.close();
  });

  test("Hope and Fear character: start to sheet, with H&F chips, and a reload", async ({ page }) => {
    await warlock15(page);
    await steps6to9(page, "Ilsa Dray", ["Umbral Veil", "Enrapture"], ["Pact Signer", "Dune Runner"]);
    const sheet = page.getByTestId("sheet");
    await expect(sheet.locator('[data-sheet="evasion"]')).toHaveText("11");
    await expect(sheet.locator('[data-sheet="major"]')).toHaveText("7");
    await expect(sheet.locator('[data-sheet="severe"]')).toHaveText("13");
    await expect(sheet.getByText("Patron:", { exact: true })).toBeVisible();
    await expect(sheet.getByText(/Patron: Vesh/)).toBeVisible();
    await expect(sheet.locator('a.cite[href*="hope-and-fear"]').first()).toBeVisible();
    for (const h of await sheet.locator("a.cite").evaluateAll((els) => els.map((e) => [e.textContent ?? "", e.getAttribute("href") ?? ""]))) {
      const m = h[0].match(/^(Core|H&F) p\.(\d+)/)!;
      expect(m, h[0]).toBeTruthy();
      expect(h[1]).toBe(`/resources/${m[1] === "Core" ? "core-rulebook" : "hope-and-fear"}?p=${Number(m[2]) + 1}`);
    }
    await shot(page, "sheet-hf");
    await page.reload();
    await expect(sheet.locator('[data-sheet="severe"]')).toHaveText("13");
  });

  test("Hope and Fear share link: a fresh context shows the same sheet, with H&F chips and the Dread cards", async ({ page, browser, context, baseURL }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
    await warlock15(page);
    await steps6to9(page, "Ilsa Dray", ["Umbral Veil", "Enrapture"], ["Pact Signer", "Dune Runner"]);
    await page.getByRole("button", { name: "Share link" }).click();
    await expect(page.getByTestId("sheet-status")).toHaveText("Share link copied.");
    const link = await page.evaluate(() => navigator.clipboard.readText());
    expect(link).toContain("/builder/sheet#s=");
    const fresh = await browser.newContext({ baseURL, viewport: page.viewportSize() ?? undefined, hasTouch: test.info().project.name === "phone-390" });
    const p2 = await fresh.newPage();
    await p2.goto(link);
    await expect(p2.getByRole("heading", { name: "Ilsa Dray" })).toBeVisible();
    for (const [k, v] of [["evasion", "11"], ["major", "7"], ["severe", "13"]]) await expect(p2.getByTestId("sheet").locator(`[data-sheet="${k}"]`)).toHaveText(v);
    await expect(p2.getByText(/Patron: Vesh/)).toBeVisible();
    await expect(p2.getByText("Umbral Veil").first()).toBeVisible();
    await expect(p2.getByTestId("sheet").locator('a.cite[href*="hope-and-fear"]').first()).toBeVisible();
    expect(await p2.evaluate(() => localStorage.getItem("dhb:characters:v1"))).toBeNull();
    await fresh.close();
  });

  test("review shows a missing choice in red and blocks the sheet; the fix link goes to the step", async ({ page }) => {
    await startNew(page);
    await radio(page, /^Guardian/).click(); await page.getByRole("radio", { name: "Stalwart" }).click();
    await page.goto(page.url().replace("step=class", "step=review"));
    await expect(page.getByRole("heading", { name: "Review" })).toBeVisible();
    await expect(page.getByTestId("review-errors")).toContainText("Choose an ancestry");
    await expect(page.getByRole("link", { name: "View sheet" })).toHaveAttribute("aria-disabled", "true");
    await page.getByTestId("review-errors").getByRole("link", { name: /Fix/ }).first().click();
    await expect(page).toHaveURL(/step=heritage|step=traits|step=equipment|step=experiences|step=cards/);
  });

  test("storage blocked: banner says so and the character can still be exported", async ({ page }) => {
    await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException("blocked", "QuotaExceededError"); }; });
    await page.goto("/builder");
    await page.getByRole("button", { name: "New character" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "would not save" })).toBeVisible();
    await radio(page, /^Guardian/).click();
    await expect(page.getByText("Not saved in this browser: export the file to keep it.")).toBeVisible();
    await shot(page, "storage-blocked", false);
  });

  test("homebrew entries (an item and a note) change nothing else on the sheet's first page", async ({ page }) => {
    await page.goto("/builder");
    await page.getByRole("button", { name: /Load the book’s example/ }).click();
    await page.waitForURL(/step=class/);
    const edit = page.url(), sheet = edit.replace("/builder/edit?c=", "/builder/sheet?c=").replace(/&step=.*/, "");
    const firstPage = async () => { await page.goto(sheet); await page.getByTestId("sheet").waitFor(); return page.locator("#p1").evaluate((el) => { const c = el.cloneNode(true) as HTMLElement; c.querySelectorAll(".inv").forEach((n) => n.remove()); return (c.textContent ?? "").replace(/\s+/g, " "); }); };
    const before = await firstPage();
    await page.goto(edit.replace("step=class", "step=equipment"));
    await page.getByLabel("Item or note").fill("Star chart +3 Evasion"); await page.getByRole("button", { name: "Add homebrew item" }).click();
    await page.goto(edit.replace("step=class", "step=connections"));
    await page.getByLabel("Note", { exact: true }).fill("Armor +5 and 20 more HP"); await page.getByRole("button", { name: "Add homebrew note" }).click();
    await page.waitForTimeout(500);
    const after = await firstPage();
    expect(after).toBe(before);
    await expect(page.getByText("Star chart +3 Evasion (Homebrew)")).toBeVisible();
    await expect(page.getByTestId("sheet").locator('[data-sheet="evasion"]')).toHaveText("10");
  });

  test("our readings DHB13 to DHB18 are labelled 'Our reading' with the book page, where they apply", async ({ page }) => {
    const mk = (id: string, over: Record<string, unknown>) => ({
      schema: 1, id, created: "2026-12-05T00:00:00.000Z", updated: "2026-12-05T00:00:00.000Z", name: id, pronouns: "", description: "", level: 1, classId: "guardian", subclassId: "stalwart", featureChoices: {},
      ancestry: { kind: "mixed", label: "Mix", first: "faerie", second: "orc" }, communityId: "highborne", adjectives: [], traits: { agility: 1, strength: 2, finesse: 1, instinct: 0, presence: 0, knowledge: -1 },
      primaryId: "mace", secondaryId: null, armorId: "leather-armor", potion: "health", classItem: 0, spellFocus: "", gold: "", experiences: [{ text: "A" }, { text: "B" }], domainCardIds: [],
      background: [], connections: [], customEntries: [], dataVersion: "1.1.0", ...over,
    });
    const chars = [mk("g1", {}), mk("r1", { classId: "ranger", subclassId: "beastbound", ancestry: { kind: "single", id: "human" } })];
    await page.goto("/builder");
    await page.evaluate((cs) => localStorage.setItem("dhb:characters:v1", JSON.stringify(Object.fromEntries(cs.map((c) => [c.id, c])))), chars);
    // DHB13 Stalwart p.36, DHB14 mixed ancestry p.71, DHB15 companion p.40, DHB17 gold p.104, DHB18 thresholds p.114 (reader links are the pdf page, +1)
    const want: Record<string, string[]> = { g1: ["p=37", "p=72", "p=105", "p=115"], r1: ["p=41", "p=105", "p=115"] };
    for (const [id, pages] of Object.entries(want)) {
      await page.goto(`/builder/edit?c=${id}&step=review`);
      await page.getByRole("heading", { name: "Review" }).waitFor();
      const box = page.locator(".feat", { has: page.locator(".feat-k", { hasText: "Our reading" }) });
      expect(await box.count(), `${id} readings shown`).toBe(pages.length);
      expect(await box.locator("a.cite").evaluateAll((els) => els.map((e) => (e.getAttribute("href") ?? "").split("?")[1]).sort())).toEqual([...pages].sort());
    }
    // each reading is on the step it belongs to, too
    await page.goto("/builder/edit?c=g1&step=class"); await expect(page.locator(".feat-k", { hasText: "Our reading" })).toBeVisible();
    await page.goto("/builder/edit?c=g1&step=heritage"); await expect(page.locator(".feat-k", { hasText: "Our reading" })).toBeVisible();
    await page.goto("/builder/edit?c=g1&step=equipment"); await expect(page.locator(".feat-k", { hasText: "Our reading" })).toBeVisible();
  });

  test("mixed-ancestry Wizard, School of Knowledge: three domain cards, the fourth is blocked, the sheet lists all three", async ({ page }) => {
    const c = {
      schema: 1, id: "wiz", created: "2026-12-05T00:00:00.000Z", updated: "2026-12-05T00:00:00.000Z", name: "Mixa Wiz", pronouns: "", description: "", level: 1, classId: "wizard", subclassId: "school-of-knowledge", featureChoices: {},
      ancestry: { kind: "mixed", label: "Goblin-Orc", first: "goblin", second: "orc" }, communityId: "loreborne", adjectives: [], traits: { agility: 0, strength: -1, finesse: 1, instinct: 1, presence: 0, knowledge: 2 },
      primaryId: "dualstaff", secondaryId: null, armorId: "leather-armor", potion: "health", classItem: 0, spellFocus: "", gold: "", experiences: [{ text: "Scribe" }, { text: "Climber" }], domainCardIds: [],
      background: [], connections: [], customEntries: [], dataVersion: "1.1.0",
    };
    await page.goto("/builder");
    await page.evaluate((x) => localStorage.setItem("dhb:characters:v1", JSON.stringify({ [x.id]: x })), c);
    await page.goto("/builder/edit?c=wiz&step=cards");
    await expect(page.getByRole("heading", { name: "Domain cards" })).toBeVisible();
    await expect(page.getByText(/Pick 3 level 1 cards/)).toBeVisible();
    const boxes = page.getByRole("checkbox");
    await boxes.nth(0).click(); await boxes.nth(1).click(); await boxes.nth(2).click();
    await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(3);
    await expect(page.locator("[role=checkbox][aria-disabled=true]").first()).toBeVisible(); // the fourth is blocked
    await page.goto("/builder/sheet?c=wiz");
    await expect(page.getByTestId("sheet").locator(".dcard")).toHaveCount(3);
    await expect(page.getByTestId("sheet").getByText("Surefooted").first()).toBeVisible(); // Goblin's first feature
    await expect(page.getByTestId("sheet").getByText("Tusks").first()).toBeVisible(); // Orc's second feature
  });

  test("storage blocked: the whole build still works in this tab, to the sheet and the export", async ({ page }) => {
    await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException("blocked", "QuotaExceededError"); }; });
    await page.goto("/builder");
    await page.getByRole("button", { name: /Load the book’s example/ }).click();
    await expect(page.getByRole("heading", { name: "Choose a class" })).toBeVisible();
    for (let i = 0; i < 9; i++) await next(page).click(); // client-side only: a reload would lose the unsaved character
    await expect(page.getByRole("heading", { name: "Review" })).toBeVisible();
    await page.getByRole("link", { name: "View sheet" }).click();
    await expect(page.getByRole("heading", { name: "Marlowe Fairwind" })).toBeVisible();
    await expect(page.getByText("Not saved in this browser: export the file to keep it.")).toBeVisible();
    await expect(page.getByTestId("sheet").locator('[data-sheet="evasion"]')).toHaveText("10");
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export file" }).click()]);
    expect(dl.suggestedFilename()).toMatch(/marlowe-fairwind\.dhchar\.json$/);
  });

  test("storage denied outright (localStorage throws on access): no crash, banner, share links still open", async ({ page, browser, baseURL }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => { Object.defineProperty(window, "localStorage", { get() { throw new DOMException("denied", "SecurityError"); } }); });
    await page.goto("/builder");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.getByRole("button", { name: "New character" }).click();
    await expect(page.getByRole("heading", { name: "Choose a class" })).toBeVisible();
    await radio(page, /^Guardian/).click();
    await expect(page.getByText("Not saved in this browser: export the file to keep it.")).toBeVisible();
    await expect(radio(page, /^Guardian/)).toHaveAttribute("aria-checked", "true");
    await page.goto("/builder/sheet?c=nothing");
    await expect(page.getByRole("heading", { name: "Character not found" })).toBeVisible();
    // a share link made elsewhere still opens here
    const maker = await browser.newContext({ baseURL });
    await maker.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseURL }).catch(() => {});
    const mp = await maker.newPage();
    await mp.goto("/builder"); await mp.getByRole("button", { name: /Load the book’s example/ }).click(); await mp.waitForURL(/step=class/);
    const url = mp.url().replace("/builder/edit?c=", "/builder/sheet?c=").replace(/&step=.*/, "");
    await mp.goto(url);
    await mp.getByRole("button", { name: "Share link" }).click();
    const manual = mp.locator("#manual-copy");
    await expect(manual.or(mp.getByTestId("sheet-status").filter({ hasText: "copied" }))).toBeVisible();
    const link = (await manual.isVisible()) ? await manual.inputValue() : await mp.evaluate(() => navigator.clipboard.readText());
    expect(link).toContain("/builder/sheet#s=");
    await maker.close();
    await page.goto(link);
    await expect(page.getByRole("heading", { name: "Marlowe Fairwind" })).toBeVisible();
    await expect(page.getByTestId("sheet").locator('[data-sheet="evasion"]')).toHaveText("10");
    expect(errors).toEqual([]);
  });

  test("print: both sheet pages, Letter, nothing clipped", async ({ page }) => {
    test.skip(test.info().project.name !== "desktop-1440", "print is checked once");
    await guardian15(page);
    await steps6to9(page, "Brannoch Vale", ["Bare Bones", "Whirlwind"], ["Bridge Warden", "Never Late"]);
    await page.setViewportSize({ width: 816, height: 1056 });
    await page.emulateMedia({ media: "print" });
    await expect(page.locator(".site-nav, .sh-actions").first()).toBeHidden();
    // no box overflows its own width, and the page is as wide as the paper
    const bad = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>(".sh-page *")).filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== "visible").map((e) => e.className));
    expect(bad).toEqual([]);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    expect(wide).toBe(true);
    // the real print path: a PDF on Letter and on A4 is exactly two pages, one per sheet page
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const dir = process.env.BUILDER_SHOTS ?? test.info().outputDir;
    fs.mkdirSync(dir, { recursive: true });
    for (const [fmt, file] of [["Letter", "print-letter.pdf"], ["A4", "print-a4.pdf"]] as const) {
      await page.pdf({ path: path.join(dir, file), format: fmt, preferCSSPageSize: true });
      const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(path.join(dir, file))) }).promise;
      expect(doc.numPages, `${fmt} pages`).toBe(2);
      const text = (await Promise.all([1, 2].map(async (n) => (await (await doc.getPage(n)).getTextContent()).items.map((i) => ("str" in i ? i.str : "")).join(" ")))).map((t) => t.replace(/\s+/g, " "));
      // nothing runs off the paper: every text run sits inside the page, with the 0.4in margin
      for (const n of [1, 2]) {
        const pg = await doc.getPage(n), vw = pg.getViewport({ scale: 1 });
        const runs = (await pg.getTextContent()).items.filter((i): i is typeof i & { str: string; transform: number[]; width: number } => "str" in i && i.str.trim() !== "");
        const out = runs.filter((i) => i.transform[4] < 0.35 * 72 || i.transform[4] + i.width > vw.width - 0.35 * 72 || i.transform[5] < 0.35 * 72 || i.transform[5] > vw.height - 0.35 * 72).map((i) => i.str);
        expect(out, `${fmt} page ${n}: text outside the margins`).toEqual([]);
      }
      expect(text[0], `${fmt} page 1`).toContain("Brannoch Vale"); expect(text[0]).toContain("Mace");
      expect(text[1], `${fmt} page 2`).toContain("Bare Bones"); expect(text[1]).toContain("Ale-stained map");
    }
    if (process.env.BUILDER_SHOTS) {
      await page.addStyleTag({ content: "body{padding:0.4in !important}" });
      await page.screenshot({ path: path.join(dir, "print-letter-screen.png"), fullPage: true });
    }
    await expect(page.getByText("Ale-stained map (Homebrew)")).toBeVisible(); // the words print, not only the style
    await expect(page.locator("a.cite svg").first()).toBeHidden();
  });
});

/** Tab until the locator has focus: no mouse, no programmatic focus. */
async function tabTo(page: Page, target: Locator, max = 500) {
  const first = target.first();
  for (let i = 0; i < max; i++) {
    if (await first.evaluate((el) => el === document.activeElement).catch(() => false)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error(`could not Tab to ${target}`);
}
const key = async (page: Page, target: Locator, k = "Space") => { await tabTo(page, target); await page.keyboard.press(k); };
/** A radio in a roving group: Tab to the group's stop, then Arrow to the one we want, then Space. */
async function pickRadio(page: Page, name: string | RegExp) {
  const target = page.getByRole("radio", { name }).first();
  const group = target.locator('xpath=ancestor::*[@role="radiogroup"][1]');
  await tabTo(page, group.locator('[role=radio][tabindex="0"]'));
  for (let i = 0; i < 60; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) break;
    await page.keyboard.press("ArrowDown");
  }
  await page.keyboard.press("Space");
}

test("keyboard only: a Guardian from the start screen to the sheet", async ({ page }) => {
  await page.goto("/builder");
  await key(page, page.getByRole("button", { name: "New character" }), "Enter");
  await expect(page.getByRole("heading", { name: "Choose a class" })).toBeFocused();
  await pickRadio(page, /^Guardian/);
  await tabTo(page, page.getByRole("radio", { name: "Stalwart" })); await page.keyboard.press("Space");
  await key(page, next(page), "Enter");
  await expect(page.getByRole("heading", { name: "Heritage" })).toBeFocused();
  await pickRadio(page, /^Giant/); await pickRadio(page, /^Highborne/);
  await key(page, next(page), "Enter");
  for (const [t, v] of [["strength", "2"], ["agility", "1"], ["finesse", "1"], ["instinct", "0"], ["presence", "0"], ["knowledge", "-1"]]) {
    await key(page, page.locator(`[data-val="${v}"]`), "Enter"); await key(page, page.locator(`[data-trait="${t}"]`), "Enter");
  }
  await key(page, next(page), "Enter");
  await expect(page.getByRole("heading", { name: "Your numbers" })).toBeFocused();
  await key(page, next(page), "Enter");
  await pickRadio(page, /^Mace/); await pickRadio(page, /^Round Shield/); await pickRadio(page, /^Leather Armor/);
  await pickRadio(page, /Minor Health Potion/); await pickRadio(page, /a totem from your mentor/i);
  await key(page, next(page), "Enter");
  await expect(page.getByRole("heading", { name: "Background" })).toBeFocused();
  await key(page, page.getByLabel("Name", { exact: true }), "Tab"); await page.keyboard.press("Shift+Tab");
  await page.keyboard.type("Keys McTab");
  await key(page, next(page), "Enter");
  await expect(page.getByRole("heading", { name: "Experiences" })).toBeFocused();
  await tabTo(page, page.getByLabel(/^Experience 1/)); await page.keyboard.type("Night Porter");
  await tabTo(page, page.getByLabel(/^Experience 2/)); await page.keyboard.type("Quiet Hands");
  await key(page, next(page), "Enter");
  await expect(page.getByRole("heading", { name: "Domain cards" })).toBeFocused();
  await key(page, check(page, /^Bare Bones/)); await key(page, check(page, /^Whirlwind/));
  await key(page, next(page), "Enter");
  await expect(page.getByRole("heading", { name: "Connections" })).toBeFocused();
  await key(page, next(page), "Enter");
  await expect(page.getByRole("heading", { name: "Review" })).toBeFocused();
  await key(page, page.getByRole("link", { name: "View sheet" }), "Enter");
  await expect(page.getByRole("heading", { name: "Keys McTab" })).toBeFocused();
  await expect(page.getByTestId("sheet").locator('[data-sheet="major"]')).toHaveText("8");
  await key(page, page.getByRole("button", { name: "Export file" }), "Enter"); // actions are reachable too
  await expect(page.getByTestId("sheet-status")).toHaveText("Character file downloaded.");
});

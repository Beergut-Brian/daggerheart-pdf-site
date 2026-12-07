import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { desktopOnly } from "./desktop-only";

desktopOnly(); // logic only: not repeated on the phone

/** Open goes to the sheet; the sheet's address bar is a shareable link; edit URLs and bare ?c= links in another browser get a clear page. SHARE_SHOTS=<folder> writes screens. */
const SHOTS = process.env.SHARE_SHOTS;
const snap = async (page: Page, name: string) => {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(SHOTS, `${name}-${page.viewportSize()!.width < 900 ? "390" : "1440"}.png`), fullPage: true });
};
const mk = (id: string, over: Record<string, unknown> = {}) => ({
  schema: 1, id, created: "2026-12-05T00:00:00.000Z", updated: "2026-12-05T00:00:00.000Z", name: "Marlowe Fairwind", pronouns: "she/her", description: "", level: 1, classId: "sorcerer", subclassId: "primal-origin", featureChoices: {},
  ancestry: { kind: "single", id: "elf" }, communityId: "loreborne", adjectives: [], traits: { agility: 0, strength: -1, finesse: 1, instinct: 2, presence: 1, knowledge: 0 },
  primaryId: "dualstaff", secondaryId: null, armorId: "leather-armor", potion: "stamina", classItem: 0, spellFocus: "", gold: "", experiences: [{ name: "Royal Mage" }, { name: "Not On My Watch" }], domainCardIds: ["rune-ward", "rain-of-blades"],
  background: [], connections: [], customEntries: [], transformationId: null, dataVersion: "1.2.0", ...over,
});
async function seed(page: Page, ...cs: ReturnType<typeof mk>[]) {
  await page.goto("/builder");
  await page.evaluate((l) => localStorage.setItem("dhb:characters:v1", JSON.stringify(Object.fromEntries(l.map((c) => [c.id, c])))), cs);
}
const hashOf = (page: Page) => page.evaluate(() => window.location.hash);
const fresh = async (page: Page) => { const ctx = await page.context().browser()!.newContext({ viewport: page.viewportSize()!, baseURL: test.info().project.use.baseURL }); return { ctx, p: await ctx.newPage() }; };
const done = mk("done1"), unfinished = mk("half1", { name: "Half Built", traits: { agility: null, strength: null, finesse: null, instinct: null, presence: null, knowledge: null }, experiences: [{ name: "" }, { name: "" }] });

test.describe("open, edit and the address bar", () => {
  test("saved list: Open goes to the sheet, Edit (a boxed button like Open) goes to the steps; names carry the character @quick", async ({ page }) => {
    await seed(page, done, unfinished);
    await page.goto("/builder");
    await snap(page, "saved-list");
    const open = page.getByRole("link", { name: "Open Marlowe Fairwind" }), edit = page.getByRole("link", { name: "Edit Marlowe Fairwind" });
    await expect(open).toHaveAttribute("href", "/builder/sheet?c=done1");
    expect(await edit.evaluate((e) => getComputedStyle(e).borderTopColor)).toBe(await open.evaluate((e) => getComputedStyle(e).borderTopColor)); // the same box treatment as its neighbours
    await expect(edit).toHaveAttribute("href", "/builder/edit?c=done1&step=class"); // complete: step 1
    await expect(page.getByRole("link", { name: "Edit Half Built" })).toHaveAttribute("href", "/builder/edit?c=half1&step=traits"); // first step with an error
    await open.click();
    await expect(page).toHaveURL(/\/builder\/sheet\?c=done1/);
    await expect(page.getByRole("heading", { name: "Marlowe Fairwind", level: 1 })).toBeVisible();
    await expect(page.getByTestId("unfinished")).toHaveCount(0);
    await page.goto("/builder");
    await page.getByRole("link", { name: "Edit Marlowe Fairwind" }).click();
    await expect(page).toHaveURL(/\/builder\/edit\?c=done1&step=class/);
    await page.goto("/builder");
    await page.getByRole("link", { name: "Edit Half Built" }).click();
    await expect(page).toHaveURL(/step=traits/);
    await expect(page.getByRole("heading", { name: "Assign traits" })).toBeVisible();
  });

  test("an unfinished character opens on its sheet with 'Not finished' and a Finish building button", async ({ page }) => {
    await seed(page, unfinished);
    await page.goto("/builder");
    await page.getByRole("link", { name: "Open Half Built" }).click();
    await expect(page).toHaveURL(/\/builder\/sheet\?c=half1/);
    const note = page.getByTestId("unfinished");
    await expect(note).toContainText("Not finished: 2 choices left");
    await snap(page, "sheet-unfinished");
    await note.getByRole("link", { name: "Finish building" }).click();
    await expect(page).toHaveURL(/\/builder\/edit\?c=half1&step=traits/);
  });

  test("the sheet's address bar carries a #s= copy with no new history entry; a fresh browser shows it as a shared copy and can save it", async ({ page }) => {
    await seed(page, done);
    await page.goto("/builder");
    await page.getByRole("link", { name: "Open Marlowe Fairwind" }).click();
    await expect.poll(() => hashOf(page)).toMatch(/^#s=z1\./);
    const url = page.url();
    expect(url).toContain("/builder/sheet?c=done1#s=");
    await page.goBack(); // replaceState, not pushState: back is the start screen, not the same sheet without its hash
    await expect(page).toHaveURL(/\/builder$/);
    const { ctx, p } = await fresh(page);
    await p.goto(url);
    await expect(p.getByRole("heading", { name: "Marlowe Fairwind", level: 1 })).toBeVisible();
    await expect(p.getByText(/A shared copy/)).toBeVisible();
    await expect(p.getByTestId("sheet").locator('[data-sheet="evasion"]')).toHaveText("10");
    await snap(p, "shared-copy-from-address-bar");
    expect(await p.evaluate(() => localStorage.getItem("dhb:characters:v1"))).toBeNull(); // viewing saved nothing
    await p.getByRole("button", { name: "Save a copy in this browser" }).click();
    await expect(p).toHaveURL(/\/builder\/sheet\?c=done1/);
    await expect(p.getByText(/Saved in this browser\./)).toBeVisible();
    await p.goto("/builder");
    await expect(p.getByTestId("saved").getByRole("heading", { name: "Marlowe Fairwind" })).toBeVisible();
    // a saved id wins over the payload in the URL
    await p.goto(url.replace(/#s=.*/, "") + "#s=garbage");
    await expect(p.getByRole("heading", { name: "Marlowe Fairwind", level: 1 })).toBeVisible();
    await ctx.close();
  });

  test("edits update the address-bar payload", async ({ page }) => {
    await seed(page, done);
    await page.goto("/builder/sheet?c=done1");
    await expect.poll(() => hashOf(page)).toMatch(/^#s=/);
    const before = await hashOf(page);
    await page.goto("/builder/edit?c=done1&step=background");
    await page.locator("#name").fill("Marlowe the Changed");
    await page.waitForTimeout(600);
    await page.goto("/builder/sheet?c=done1");
    await expect.poll(async () => (await hashOf(page)) !== before && (await hashOf(page)).startsWith("#s=")).toBe(true);
    const url = page.url();
    const { ctx, p } = await fresh(page);
    await p.goto(url);
    await expect(p.getByRole("heading", { name: "Marlowe the Changed", level: 1 })).toBeVisible();
    await ctx.close();
  });

  test("the address-bar payload is the Share link's payload, and a very long character still works", async ({ page, context }, info) => {
    let st = 5; const rnd = () => (st = (st * 1664525 + 1013904223) % 4294967296) / 4294967296;
    const pool = Array.from({ length: 300 }, () => Array.from({ length: 3 + Math.floor(rnd() * 7) }, () => "abcdefghijklmnopqrstuvwxyz"[Math.floor(rnd() * 26)]).join(""));
    const w = (n: number, x: string) => { let t = x + " "; while (t.length < n) t += pool[Math.floor(rnd() * pool.length)] + " "; return t.slice(0, n).trimEnd().padEnd(n, "x"); }; // varied text: it does not compress away
    const long = mk("long1", { name: w(90, "Wolfgang"), description: w(900, "description"), background: [0, 1, 2].map((i) => ({ q: w(240, `q${i}`), a: w(900, "answer") })),
      connections: Array.from({ length: 6 }, (_, i) => ({ character: w(90, `Friend${i}`), question: w(240, "q"), answer: w(900, "reply") })) });
    await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
    await seed(page, long);
    await page.goto("/builder/sheet?c=long1");
    await expect.poll(() => hashOf(page)).toMatch(/^#s=/);
    const bar = await hashOf(page);
    await page.getByRole("button", { name: "Share link" }).click();
    const manual = page.locator("#manual-copy");
    await expect(manual.or(page.getByTestId("sheet-status").filter({ hasText: "copied" }))).toBeVisible();
    const shared = (await manual.count()) ? await manual.inputValue() : await page.evaluate(() => navigator.clipboard.readText());
    expect(shared.split("#")[1]).toBe(bar.slice(1)); // the same kind of link, the same payload
    const url = page.url();
    expect(url.length).toBeGreaterThan(2000);
    const { ctx, p } = await fresh(page);
    await p.goto(url);
    await expect(p.getByTestId("sheet").getByRole("heading", { level: 1 })).toContainText("Wolfgang");
    await expect(p.getByTestId("conn-group")).toHaveCount(6);
    await ctx.close();
    void info;
  });

  test("another browser: an edit URL and a bare sheet ?c= link give a clear page, not a dead end", async ({ page }) => {
    const { ctx, p } = await fresh(page);
    await p.goto("/builder/edit?c=elsewhere&step=class");
    await expect(p.getByRole("heading", { name: "Character not found" })).toBeVisible();
    await expect(p.getByText("This character lives in someone else’s browser. Ask them for the Share link (on their sheet page).")).toBeVisible();
    await snap(p, "message-edit");
    await p.getByRole("link", { name: "Back to the builder" }).click();
    await expect(p).toHaveURL(/\/builder$/);
    await p.goto("/builder/sheet?c=elsewhere");
    await expect(p.getByRole("heading", { name: "Character not found" })).toBeVisible();
    await expect(p.getByTestId("not-found")).toContainText("lives in someone else’s browser");
    await expect(p.getByText("On your sheet, tap Share link and send that.")).toBeVisible();
    await snap(p, "message-sheet");
    await ctx.close();
  });
});

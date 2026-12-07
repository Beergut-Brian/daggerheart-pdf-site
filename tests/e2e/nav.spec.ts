import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";

const AXE = "node_modules/axe-core/axe.min.js";
const SHOTS = process.env.SHOTS_DIR;

async function axe(page: Page, name: string) {
  await page.waitForTimeout(300);
  await page.addScriptTag({ content: fs.readFileSync(AXE, "utf8") });
  const v = await page.evaluate(async () => {
    // @ts-expect-error injected above
    const r = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
    return r.violations.map((x: { id: string; nodes: { target: unknown[] }[] }) => `${x.id}: ${x.nodes.slice(0, 3).map((n) => String(n.target)).join(" ; ")}`);
  });
  expect(v, `axe on ${name}`).toEqual([]);
}
const shot = async (page: Page, name: string, proj: string) => {
  if (!SHOTS) return;
  await page.screenshot({ path: `${SHOTS}/${name}-${proj}.png` });
  await page.screenshot({ path: `${SHOTS}/${name}-${proj}-first.png`, clip: { x: 0, y: 0, width: page.viewportSize()!.width, height: 300 } });
};

const nav = (page: Page) => page.getByRole("navigation", { name: "Main" });

test("the two books are not links in the bar; the account circle is hidden with accounts off", async ({ page }) => {
  await page.goto("/");
  const links = nav(page).locator(".nav-links > li > a");
  await expect(nav(page).getByRole("link", { name: "Core Rulebook" })).toBeHidden();
  await expect(nav(page).locator(".nav-divider, .nav-books")).toHaveCount(0);
  await expect(links.filter({ hasText: "Daggerheart Resources" })).toHaveAttribute("href", "/resources");
  await expect(page.getByRole("link", { name: "Sign in" })).toHaveCount(0);
  await expect(page.locator(".nav-account")).toHaveCount(0);
});

test("the caret opens the books, Escape and an outside click close it, both books are reached @quick @phone", async ({ page }, info) => {
  await page.goto("/");
  const caret = nav(page).getByRole("button", { name: /Daggerheart Resources books/ });
  const menu = page.locator("#nav-books-menu");
  await expect(caret).toHaveAttribute("aria-expanded", "false");
  await expect(caret).toHaveAttribute("aria-controls", "nav-books-menu");
  await expect(menu).toBeHidden();
  await caret.click();
  await expect(caret).toHaveAttribute("aria-expanded", "true");
  await expect(menu.getByRole("link")).toHaveText(["Core Rulebook", "Hope & Fear"]);
  const box = (await menu.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await shot(page, "dropdown-open", info.project.name);
  await axe(page, "home with the dropdown open");
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await caret.click();
  await expect(menu).toBeVisible();
  await page.mouse.click(5, 600);
  await expect(menu).toBeHidden();
  await caret.click();
  await menu.getByRole("link", { name: "Hope & Fear" }).click();
  await expect(page).toHaveURL(/\/resources\/hope-and-fear$/);
  await page.goto("/");
  await caret.click();
  await menu.getByRole("link", { name: "Core Rulebook" }).click();
  await expect(page).toHaveURL(/\/resources\/core-rulebook$/);
});

test("keyboard focus on the link opens the dropdown; axe on /resources with it open", async ({ page }) => {
  await page.goto("/resources");
  const menu = page.locator("#nav-books-menu");
  await nav(page).getByRole("link", { name: "Daggerheart Resources" }).focus();
  await expect(menu).toBeVisible();
  await expect(nav(page).getByRole("link", { name: "Daggerheart Resources" })).toHaveAttribute("aria-current", "page");
  await axe(page, "/resources with the dropdown open");
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
});

test("hover opens it, a short delay lets the pointer travel in, leaving closes it (desktop)", async ({ page }) => {
  test.skip(page.viewportSize()!.width < 900, "hover is desktop only");
  await page.goto("/");
  const link = nav(page).getByRole("link", { name: "Daggerheart Resources" });
  const menu = page.locator("#nav-books-menu");
  await link.hover();
  await expect(menu).toBeVisible();
  const b = (await menu.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y - 2, { steps: 4 }); // across the gap
  await page.waitForTimeout(300);
  await expect(menu).toBeVisible();
  await page.mouse.move(b.x + b.width / 2, b.y + 4);
  await page.mouse.move(700, 700, { steps: 3 });
  await expect(menu).toBeHidden();
});

test("the pill and the dropdown fit at 360", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.getByRole("button", { name: /Daggerheart Resources books/ }).click();
  const b = (await page.locator("#nav-books-menu").boundingBox())!;
  expect(b.x).toBeGreaterThanOrEqual(0);
  expect(b.x + b.width).toBeLessThanOrEqual(360);
});

test("home, closed", async ({ page }, info) => {
  await page.goto("/");
  await page.waitForTimeout(300);
  await shot(page, "home-closed", info.project.name);
});

// Changed on purpose (FB4): FB1/FB3 asserted these pages were NOT in the nav. They now live under the Workshop tab; /admin still does not.
test("Changelog, Roadmap and Ideas Board are in the Workshop tab; /admin is not in the nav", async ({ page }) => {
  for (const path of ["/", "/resources", "/builder", "/changelog", "/ideas", "/ideas/roadmap"]) {
    await page.goto(path);
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav.getByRole("link", { name: "Workshop" }), path).toHaveAttribute("href", "/ideas");
    const menu = page.locator("#nav-workshop-menu");
    await expect(menu.getByRole("link", { name: "Changelog", includeHidden: true }), path).toHaveAttribute("href", "/changelog");
    await expect(menu.getByRole("link", { name: "Roadmap", includeHidden: true }), path).toHaveAttribute("href", "/ideas/roadmap");
    await expect(menu.getByRole("link", { name: "Ideas Board", includeHidden: true }), path).toHaveAttribute("href", "/ideas");
    await expect(nav.getByRole("link", { name: /admin/i, includeHidden: true }), path).toHaveCount(0);
  }
  const r1 = await page.goto("/changelog"); expect(r1?.status()).toBe(200);
  const r2 = await page.goto("/ideas"); expect(r2?.status()).toBe(200);
});

test("the nav keeps its full link names for screen readers", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link", { name: "Daggerheart Resources" })).toHaveCount(1);
  await expect(nav.getByRole("link", { name: "Character Builder" })).toHaveCount(1);
});

test("no Home link in the menu, desktop or phone; the logo is the way home @quick @phone", async ({ page }) => {
  await page.goto("/builder");
  await expect(nav(page).getByRole("link", { name: "Home", exact: true })).toHaveCount(0);
  await expect(nav(page).getByRole("link", { name: "High Sodium Gaming" })).toHaveAttribute("href", "/");
});

test("the menu and the page content share the same left edge on every page width @quick", async ({ page }) => {
  for (const path of ["/changelog", "/ideas/roadmap", "/builder", "/resources"]) {
    await page.goto(path);
    const pill = (await page.locator(".nav-pill").boundingBox())!;
    const main = await page.locator("main#main").evaluate((m) => { const r = m.getBoundingClientRect(), cs = getComputedStyle(m); return r.left + parseFloat(cs.paddingLeft); });
    expect(Math.abs(main - pill.x), path).toBeLessThanOrEqual(1);
  }
});

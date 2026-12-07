import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";

const MOCK = "http://127.0.0.1:54399";
const AXE = "node_modules/axe-core/axe.min.js";
const SHOTS = process.env.SHOTS_DIR;

test.beforeEach(async ({ page }) => {
  await page.request.post(`${MOCK}/__reset`);
  await page.route("https://challenges.cloudflare.com/**", (route) => route.fulfill({
    contentType: "text/javascript",
    body: `window.turnstile = { _n: 0, render(el, o) { setTimeout(() => o.callback("mock-token-" + (++window.turnstile._n)), 100); return "w" + window.turnstile._n; }, reset() {}, remove() {} };`,
  }));
});

async function signIn(page: Page, email: string, next: string) {
  await page.goto(`/signin?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email").fill(email);
  await expect(page.getByRole("button", { name: "Send code" })).toBeEnabled();
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible(); // the code step is up (filling earlier typed the code into the email box)
  await page.getByLabel("6-digit code").fill("123456");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(new RegExp(next.split("?")[0].replace(/\//g, "\\/") + "$"));
}

async function axe(page: Page, name: string) {
  await page.waitForTimeout(400);
  await page.addScriptTag({ content: fs.readFileSync(AXE, "utf8") });
  const v = await page.evaluate(async () => {
    // @ts-expect-error injected above
    const r = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
    return r.violations.map((x: { id: string; nodes: { target: unknown[] }[] }) => `${x.id}: ${x.nodes.slice(0, 3).map((n) => String(n.target)).join(" ; ")}`);
  });
  expect(v, `axe on ${name}`).toEqual([]);
}

async function shot(page: Page, name: string, proj: string) {
  if (!SHOTS) return;
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SHOTS}/${name}-${proj}.png`, fullPage: true });
  await page.screenshot({ path: `${SHOTS}/${name}-${proj}-first.png`, clip: { x: 0, y: 0, width: page.viewportSize()!.width, height: Math.min(page.viewportSize()!.height, 640) } });
}

const circle = (page: Page) => page.locator(".nav-circle");
const menu = (page: Page) => page.locator("#nav-account-menu");

async function onScreen(page: Page, w: number) {
  const b = (await menu(page).boundingBox())!;
  expect(b.x, `menu left edge at ${w}`).toBeGreaterThanOrEqual(0);
  expect(b.x + b.width, `menu right edge at ${w}`).toBeLessThanOrEqual(w);
}

test("signed out: the circle opens a menu with Sign in; Enter, Escape and an outside click", async ({ page }, info) => {
  for (const w of [360, 390, 1440]) {
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto("/ideas");
    await page.waitForTimeout(300);
    await expect(circle(page)).toHaveAttribute("aria-expanded", "false");
    await expect(circle(page)).toHaveAttribute("aria-controls", "nav-account-menu");
    // the circle is round, outside the pill's right end and level with it
    const [pill, round] = await Promise.all([page.locator(".nav-pill").boundingBox(), circle(page).boundingBox()]);
    expect(round!.width).toBeCloseTo(round!.height, 0);
    expect(round!.x).toBeGreaterThanOrEqual(pill!.x + pill!.width);
    expect(Math.abs(round!.y + round!.height / 2 - (pill!.y + pill!.height / 2))).toBeLessThan(1);
    await expect(menu(page)).toBeHidden();
    await circle(page).focus();
    await page.keyboard.press("Enter");
    await expect(circle(page)).toHaveAttribute("aria-expanded", "true");
    await expect(menu(page).getByRole("link")).toHaveText(["Sign in"]);
    await expect(menu(page).getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/signin?next=%2Fideas");
    await onScreen(page, w);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
    if (w === (info.project.name.startsWith("phone") ? 390 : 1440)) { await page.mouse.move(5, 700); await shot(page, "menu-signed-out", info.project.name); await axe(page, `signed-out menu open at ${w}`); }
    await page.keyboard.press("Escape");
    await expect(menu(page)).toBeHidden();
    await expect(circle(page)).toBeFocused();
    await page.keyboard.press("Space");
    await expect(menu(page)).toBeVisible();
    await page.mouse.click(5, 700);
    await expect(menu(page)).toBeHidden();
  }
  // Sign in carries the current path
  await circle(page).click();
  await menu(page).getByRole("link", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/signin\?next=%2Fideas$/);
});

test("a player: name (or email), My characters, Settings, Sign out; no Admin dashboard", async ({ page }) => {
  await signIn(page, "player@example.com", "/resources");
  await expect(page.locator("body")).not.toContainText("player@example.com"); // closed: the email is not on the page
  await expect(page.getByRole("button", { name: /^Account/ })).toHaveText("P"); // no display name: the email's first letter
  for (const w of [360, 390, 1440]) {
    await page.setViewportSize({ width: w, height: 800 });
    await circle(page).click();
    await expect(menu(page).locator(".nav-who")).toHaveText("player@example.com"); // no display name yet: the email, small, not a link
    await expect(menu(page).locator(".nav-who a")).toHaveCount(0);
    await expect(menu(page).getByRole("link")).toHaveText(["My characters", "Settings"]);
    await expect(menu(page).getByRole("link", { name: "My characters" })).toHaveAttribute("href", "/builder");
    await expect(menu(page).getByRole("link", { name: "Settings" })).toHaveAttribute("href", "/account/settings");
    await expect(menu(page).getByRole("button", { name: "Sign out" })).toBeVisible();
    await expect(menu(page).getByRole("link", { name: "Admin dashboard" })).toHaveCount(0);
    await onScreen(page, w);
    await page.keyboard.press("Escape");
  }
  await circle(page).click();
  await menu(page).getByRole("link", { name: "My characters" }).click();
  await expect(page).toHaveURL(/\/builder$/);
  await circle(page).click();
  await menu(page).getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Account menu" })).toBeVisible();
});

test("the GM: display name on top and Admin dashboard first; axe clean with it open", async ({ page }, info) => {
  await signIn(page, "gm@example.com", "/");
  for (const w of [360, 390, 1440]) {
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto("/");
    await expect(circle(page)).toHaveText("K");
    await expect(circle(page)).toHaveAccessibleName("Account: Kaden");
    await circle(page).click();
    await expect(menu(page).locator(".nav-who")).toHaveText("Kaden");
    await expect(menu(page).getByRole("link")).toHaveText(["Admin dashboard", "My characters", "Settings"]);
    await expect(menu(page).getByRole("link", { name: "Admin dashboard" })).toHaveAttribute("href", "/admin");
    await onScreen(page, w);
    await expect(nav(page).getByRole("link", { name: /admin/i })).toHaveCount(0); // the dashboard is in the account menu, not the bar
    if (w === (info.project.name.startsWith("phone") ? 390 : 1440)) { await page.mouse.move(5, 700); await page.waitForTimeout(200); await shot(page, "menu-signed-in-gm", info.project.name); await axe(page, `GM menu open at ${w}`); }
    await page.keyboard.press("Escape");
  }
  await circle(page).click();
  await menu(page).getByRole("link", { name: "Admin dashboard" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await circle(page).click();
  await menu(page).getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Account menu" })).toBeVisible();
});


const nav = (page: Page) => page.getByRole("navigation", { name: "Main" });
const caret = (page: Page) => nav(page).getByRole("button", { name: "Workshop pages" });
const wsMenu = (page: Page) => page.locator("#nav-workshop-menu");

test("the Workshop tab opens and reaches Changelog, Roadmap and Ideas Board; the current page is marked", async ({ page }, info) => {
  await page.goto("/");
  await page.waitForTimeout(300);
  await expect(wsMenu(page)).toBeHidden();
  await caret(page).click();
  await expect(caret(page)).toHaveAttribute("aria-expanded", "true");
  await expect(wsMenu(page).getByRole("link")).toHaveText(["Changelog", "Roadmap", "Ideas Board"]);
  const b = (await wsMenu(page).boundingBox())!;
  expect(b.x).toBeGreaterThanOrEqual(0);
  expect(b.x + b.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.mouse.move(5, 600); // a touch tap or a click leaves the pointer away; the menu stays open
  await shot(page, "home-workshop-open", info.project.name);
  await axe(page, "home with the Workshop tab open");

  await page.keyboard.press("Escape");
  await expect(wsMenu(page)).toBeHidden();
  await caret(page).click();
  await page.mouse.click(5, 600);
  await expect(wsMenu(page)).toBeHidden();

  for (const [name, url, current] of [["Changelog", /\/changelog$/, "changelog"], ["Roadmap", /\/ideas\/roadmap$/, "roadmap"], ["Ideas Board", /\/ideas$/, "ideas"]] as const) {
    await page.goto("/");
    await caret(page).click();
    await wsMenu(page).getByRole("link", { name }).click();
    await expect(page).toHaveURL(url);
    await expect(nav(page).getByRole("link", { name: "Workshop" }), `${name}: tab marked`).toHaveAttribute("aria-current", "page");
    await expect(wsMenu(page).getByRole("link", { name, includeHidden: true }), `${name}: item marked`).toHaveAttribute("aria-current", "page");
    await expect(wsMenu(page).locator("[aria-current]", { hasText: /./ }), `${name}: only one item marked`).toHaveCount(1);
    expect(current).toBeTruthy();
  }
  // the label itself goes to the Ideas Board
  await page.goto("/");
  await nav(page).getByRole("link", { name: "Workshop" }).click();
  await expect(page).toHaveURL(/\/ideas$/);
  await expect(nav(page).getByRole("link", { name: /admin/i, includeHidden: true })).toHaveCount(0);
});

test("keyboard focus on the label opens the tab", async ({ page }) => {
  await page.goto("/ideas/roadmap");
  await nav(page).getByRole("link", { name: "Workshop" }).focus();
  await expect(wsMenu(page)).toBeVisible();
  await axe(page, "roadmap with the tab open");
});

test("hover opens the tab (desktop)", async ({ page }) => {
  test.skip(page.viewportSize()!.width < 900, "hover is desktop only");
  await page.goto("/");
  await nav(page).getByRole("link", { name: "Workshop" }).hover();
  await expect(wsMenu(page)).toBeVisible();
  await page.mouse.move(700, 700, { steps: 3 });
  await expect(wsMenu(page)).toBeHidden();
});

/** The visible box of a nav link or caret: on the phone their boxes carry invisible tap padding, matched by a negative margin (layout unchanged). */
const SEEN = `(e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e), l = -Math.min(parseFloat(cs.marginLeft), 0), t = -Math.min(parseFloat(cs.marginRight), 0); return { left: r.left + l, right: r.right - t, width: r.width - l - t }; }`;

test("the pill, the tab menu and the account circle fit at 360, 390 and 1440, with full names for screen readers", async ({ page }) => {
  for (const w of [360, 390, 1440]) {
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto("/");
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `no sideways scroll at ${w}`).toBeLessThanOrEqual(w);
    await page.getByRole("button", { name: /Daggerheart Resources books/ }).click();
    const bm = (await page.locator("#nav-books-menu").boundingBox())!;
    expect(bm.x, `books menu left edge at ${w}`).toBeGreaterThanOrEqual(0);
    expect(bm.x + bm.width, `books menu right edge at ${w}`).toBeLessThanOrEqual(w);
    await caret(page).click();
    const [pill, circle, m] = await Promise.all([page.locator(".nav-pill").boundingBox(), page.locator(".nav-circle").boundingBox(), wsMenu(page).boundingBox()]);
    expect(circle!.x + circle!.width).toBeLessThanOrEqual(w);
    expect(pill!.x + pill!.width).toBeLessThanOrEqual(circle!.x);
    expect(m!.x).toBeGreaterThanOrEqual(0);
    expect(m!.x + m!.width).toBeLessThanOrEqual(w);
    const edge = await page.evaluate((arg) => {
      const p = document.querySelector(".nav-pill")!.getBoundingClientRect();
      const seen = eval(arg) as (e: Element) => { left: number; right: number; width: number };
      const a = [...document.querySelectorAll(".nav-links > li > a, .nav-menu > a, .nav-caret")].map(seen).filter((r) => r.width > 0);
      return { right: p.right - Math.max(...a.map((r) => r.right)), left: Math.min(...a.map((r) => r.left)) - document.querySelector(".wordmark")!.getBoundingClientRect().right };
    }, SEEN);
    expect(edge.right, `links inside the pill at ${w}`).toBeGreaterThan(2);
    expect(edge.left, `links clear of the logo at ${w}`).toBeGreaterThan(2);
    const links = await nav(page).locator(".nav-links > li > a, .nav-menu > a").evaluateAll((els, arg) => els.map(eval(arg) as (e: Element) => { left: number; right: number; width: number }).filter((r) => r.width > 0), SEEN);
    for (let i = 1; i < links.length; i++) expect(links[i].left, `links do not overlap at ${w}`).toBeGreaterThanOrEqual(links[i - 1].right);
    await expect(nav(page).getByRole("link", { name: "Daggerheart Resources" })).toHaveCount(1);
    await expect(nav(page).getByRole("link", { name: "Character Builder" })).toHaveCount(1);
    await expect(nav(page).getByRole("link", { name: "Workshop" })).toHaveCount(1);
  }
});


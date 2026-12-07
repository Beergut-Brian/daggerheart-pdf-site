import { expect, test, type Page } from "@playwright/test";

const MOCK = "http://127.0.0.1:54399";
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
  await expect(page).toHaveURL(new RegExp(next.replace(/\//g, "\\/") + "$"));
}
const shot = async (page: Page, name: string, proj: string) => {
  if (!SHOTS) return;
  await page.screenshot({ path: `${SHOTS}/${name}-${proj}.png` });
  await page.screenshot({ path: `${SHOTS}/${name}-${proj}-first.png`, clip: { x: 0, y: 0, width: page.viewportSize()!.width, height: 300 } });
};

// Changed on purpose (FB5): the signed-out circle is a button that opens a menu with "Sign in" (it used to be a plain link).
test("signed out: the person icon opens a menu with Sign in and the current path", async ({ page }) => {
  await page.goto("/resources");
  const a = page.getByRole("button", { name: "Account menu" });
  const [pill, circle] = await Promise.all([page.locator(".nav-pill").boundingBox(), a.boundingBox()]);
  expect(circle!.width).toBeCloseTo(circle!.height, 0);
  expect(circle!.x).toBeGreaterThanOrEqual(pill!.x + pill!.width); // outside the pill's right end
  expect(Math.abs(circle!.y + circle!.height / 2 - (pill!.y + pill!.height / 2))).toBeLessThan(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  await a.click();
  const link = page.locator("#nav-account-menu").getByRole("link", { name: "Sign in" });
  await expect(link).toHaveAttribute("href", "/signin?next=%2Fresources");
  await link.click();
  await expect(page).toHaveURL(/\/signin\?next=%2Fresources$/);
});

test("a player sees the initial and a menu without Admin", async ({ page }) => {
  await signIn(page, "player@example.com", "/resources");
  const btn = page.getByRole("button", { name: /^Account/ });
  await expect(btn).toHaveText("P"); // no display name: the email's first letter
  await btn.click();
  await expect(page.locator("#nav-account-menu").getByRole("button", { name: "Sign out" })).toBeVisible();
  await expect(page.locator("#nav-account-menu").getByRole("link", { name: "Admin dashboard" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.locator("#nav-account-menu")).toBeHidden();
});

test("the GM sees the display-name initial, Admin and Sign out", async ({ page }, info) => {
  await signIn(page, "gm@example.com", "/");
  const btn = page.getByRole("button", { name: "Account: Kaden" });
  await expect(btn).toHaveText("K");
  await btn.click();
  const menu = page.locator("#nav-account-menu");
  await expect(menu).toContainText("Kaden");
  await expect(menu.getByRole("link", { name: "Admin dashboard" })).toHaveAttribute("href", "/admin");
  const b = (await menu.boundingBox())!;
  expect(b.x).toBeGreaterThanOrEqual(0);
  expect(b.x + b.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: /admin/i })).toHaveCount(0);
  await page.waitForTimeout(200);
  await shot(page, "account-menu-gm", info.project.name);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Account menu" })).toBeVisible();
});

test("with the circle: the pill fits at 360 and 390, the dropdown stays on screen; screens", async ({ page }, info) => {
  await page.goto("/");
  await page.waitForTimeout(300);
  await shot(page, "home-closed", info.project.name);
  await page.getByRole("button", { name: /Daggerheart Resources books/ }).click();
  await expect(page.locator("#nav-books-menu")).toBeVisible();
  await shot(page, "dropdown-open", info.project.name);
  await page.mouse.move(5, 500);
  for (const w of [360, 390]) {
    await page.setViewportSize({ width: w, height: 740 });
    await page.waitForTimeout(400); // a mouse leaving closes the menu after 200 ms: let that settle before checking
    if (!(await page.locator("#nav-books-menu").isVisible())) await page.getByRole("button", { name: /Daggerheart Resources books/ }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `no sideways scroll at ${w}`).toBeLessThanOrEqual(w);
    const [pill, circle, menu] = await Promise.all([page.locator(".nav-pill").boundingBox(), page.locator(".nav-circle").boundingBox(), page.locator("#nav-books-menu").boundingBox()]);
    expect(circle!.x + circle!.width).toBeLessThanOrEqual(w);
    expect(pill!.x + pill!.width).toBeLessThanOrEqual(circle!.x);
    const edge = await page.evaluate(() => { const p = document.querySelector(".nav-pill")!.getBoundingClientRect(); const a = [...document.querySelectorAll(".nav-links > li > a, .nav-menu > a")].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0); return { right: p.right - Math.max(...a.map((r) => r.right)), left: Math.min(...a.map((r) => r.left)) - (document.querySelector(".wordmark")!.getBoundingClientRect().right) }; });
    expect(edge.right, `links inside the pill at ${w}`).toBeGreaterThan(4);
    expect(edge.left, `links clear of the logo at ${w}`).toBeGreaterThan(4);
    expect(menu!.x + menu!.width).toBeLessThanOrEqual(w);
  }
});

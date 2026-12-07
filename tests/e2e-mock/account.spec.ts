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

test("settings: signed out goes to sign-in and back; a name change is saved and shows in the menu", async ({ page }, info) => {
  await page.goto("/account/settings");
  await expect(page).toHaveURL(/\/signin\?next=%2Faccount%2Fsettings$/);
  await signIn(page, "player@example.com", "/account/settings");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Settings");
  await expect(page.locator("#set-email")).toHaveText("player@example.com");
  expect(await page.locator('meta[name="robots"]').getAttribute("content")).toContain("noindex");
  await expect(nav(page).getByRole("link", { name: /settings/i, includeHidden: true })).toHaveCount(0); // not in the main nav
  await page.waitForTimeout(300);
  await axe(page, "settings");
  await shot(page, "settings", info.project.name);

  await page.getByLabel("Display name").fill("zed@example.com");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.locator(".fb-msg")).toContainText("not an email");
  await page.getByLabel("Display name").fill("");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.locator(".fb-msg")).toContainText("Choose a display name");
  await page.getByLabel("Display name").fill("Zed");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByText("Display name saved.")).toBeVisible();
  await expect(circle(page)).toHaveText("Z");
  await circle(page).click();
  await expect(menu(page).locator(".nav-who")).toHaveText("Zed");
  await page.keyboard.press("Escape");
  const db = (await (await page.request.get(`${MOCK}/__db`)).json()) as { profiles: Record<string, { display_name: string | null }> };
  expect(Object.values(db.profiles).some((p) => p.display_name === "Zed")).toBe(true);

  await page.reload();
  await expect(page.getByLabel("Display name")).toHaveValue("Zed");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Account menu" })).toBeVisible();
});

const nav = (page: Page) => page.getByRole("navigation", { name: "Main" });

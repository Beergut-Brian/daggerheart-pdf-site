import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";

const MOCK = "http://127.0.0.1:54399";
const AXE = "node_modules/axe-core/axe.min.js";
const SHOTS = process.env.SHOTS_DIR;
const IDEA = (n: number) => `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, "0")}`;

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

/** Full-page screen plus a *-first.png crop of the top of the page. */
async function shot(page: Page, name: string, proj: string, full = true) {
  if (!SHOTS) return;
  await page.evaluate(() => window.scrollTo(0, 0));
  if (full) await page.screenshot({ path: `${SHOTS}/${name}-${proj}.png`, fullPage: true });
  await page.screenshot({ path: `${SHOTS}/${name}-${proj}-first.png`, clip: { x: 0, y: 0, width: page.viewportSize()!.width, height: Math.min(page.viewportSize()!.height, 700) } });
}

const nav = (page: Page) => page.getByRole("navigation", { name: "Main" });
const caret = (page: Page) => nav(page).getByRole("button", { name: "Workshop pages" });
const menu = (page: Page) => page.locator("#nav-workshop-menu");

test("the Workshop tab opens and reaches Changelog, Roadmap and Ideas Board; the current page is marked", async ({ page }, info) => {
  await page.goto("/");
  await page.waitForTimeout(300);
  await expect(menu(page)).toBeHidden();
  await caret(page).click();
  await expect(caret(page)).toHaveAttribute("aria-expanded", "true");
  await expect(menu(page).getByRole("link")).toHaveText(["Changelog", "Roadmap", "Ideas Board"]);
  const b = (await menu(page).boundingBox())!;
  expect(b.x).toBeGreaterThanOrEqual(0);
  expect(b.x + b.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.mouse.move(5, 600); // a touch tap or a click leaves the pointer away; the menu stays open
  await shot(page, "home-workshop-open", info.project.name);
  await axe(page, "home with the Workshop tab open");

  await page.keyboard.press("Escape");
  await expect(menu(page)).toBeHidden();
  await caret(page).click();
  await page.mouse.click(5, 600);
  await expect(menu(page)).toBeHidden();

  for (const [name, url, current] of [["Changelog", /\/changelog$/, "changelog"], ["Roadmap", /\/ideas\/roadmap$/, "roadmap"], ["Ideas Board", /\/ideas$/, "ideas"]] as const) {
    await page.goto("/");
    await caret(page).click();
    await menu(page).getByRole("link", { name }).click();
    await expect(page).toHaveURL(url);
    await expect(nav(page).getByRole("link", { name: "Workshop" }), `${name}: tab marked`).toHaveAttribute("aria-current", "page");
    await expect(menu(page).getByRole("link", { name, includeHidden: true }), `${name}: item marked`).toHaveAttribute("aria-current", "page");
    await expect(menu(page).locator("[aria-current]", { hasText: /./ }), `${name}: only one item marked`).toHaveCount(1);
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
  await expect(menu(page)).toBeVisible();
  await axe(page, "roadmap with the tab open");
});

test("hover opens the tab (desktop)", async ({ page }) => {
  test.skip(page.viewportSize()!.width < 900, "hover is desktop only");
  await page.goto("/");
  await nav(page).getByRole("link", { name: "Workshop" }).hover();
  await expect(menu(page)).toBeVisible();
  await page.mouse.move(700, 700, { steps: 3 });
  await expect(menu(page)).toBeHidden();
});

test("the pill, the tab menu and the account circle fit at 360, 390 and 1440, with full names for screen readers", async ({ page }) => {
  for (const w of [360, 390, 1440]) {
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto("/");
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `no sideways scroll at ${w}`).toBeLessThanOrEqual(w);
    await caret(page).click();
    const [pill, circle, m] = await Promise.all([page.locator(".nav-pill").boundingBox(), page.locator(".nav-circle").boundingBox(), menu(page).boundingBox()]);
    expect(circle!.x + circle!.width).toBeLessThanOrEqual(w);
    expect(pill!.x + pill!.width).toBeLessThanOrEqual(circle!.x);
    expect(m!.x).toBeGreaterThanOrEqual(0);
    expect(m!.x + m!.width).toBeLessThanOrEqual(w);
    const edge = await page.evaluate(() => {
      const p = document.querySelector(".nav-pill")!.getBoundingClientRect();
      const a = [...document.querySelectorAll(".nav-links > li > a, .nav-menu > a, .nav-caret")].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0);
      return { right: p.right - Math.max(...a.map((r) => r.right)), left: Math.min(...a.map((r) => r.left)) - document.querySelector(".wordmark")!.getBoundingClientRect().right };
    });
    expect(edge.right, `links inside the pill at ${w}`).toBeGreaterThan(2);
    expect(edge.left, `links clear of the logo at ${w}`).toBeGreaterThan(2);
    const links = await nav(page).locator(".nav-links > li > a, .nav-menu > a").evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0));
    for (let i = 1; i < links.length; i++) expect(links[i].left, `links do not overlap at ${w}`).toBeGreaterThanOrEqual(links[i - 1].right);
    await expect(nav(page).getByRole("link", { name: "Daggerheart Resources" })).toHaveCount(1);
    await expect(nav(page).getByRole("link", { name: "Character Builder" })).toHaveCount(1);
    await expect(nav(page).getByRole("link", { name: "Workshop" })).toHaveCount(1);
  }
});

test("Ideas Board screens, the vote from the card, and the Request a feature button", async ({ page }, info) => {
  await page.goto("/ideas");
  await expect(page.getByRole("button", { name: "Request a feature" })).toHaveAttribute("aria-expanded", "false");
  await page.waitForTimeout(300);
  await shot(page, "ideas", info.project.name);
  await axe(page, "ideas");

  await signIn(page, "bea@example.com", "/ideas");
  const card = page.locator(".fb-idea", { hasText: "Export the sheet as an image" });
  const vote = card.locator(".fb-votebtn");
  await expect(vote.locator(".fb-count")).toHaveText("0");
  await vote.click();
  await expect(vote).toHaveAttribute("aria-pressed", "true");
  await expect(vote.locator(".fb-count")).toHaveText("1");
  await expect(page).toHaveURL(/\/ideas$/); // voted without opening the idea
  await card.getByRole("link", { name: /comment/ }).click();
  await expect(page).toHaveURL(new RegExp(`/ideas/${IDEA(8)}#comments$`));
  await expect(page.getByRole("heading", { name: /^Comments/ })).toBeVisible();

  await page.goto("/ideas");
  await page.getByRole("button", { name: "Request a feature" }).click();
  await expect(page.getByLabel("Title")).toBeVisible();
  await page.waitForTimeout(200);
  await axe(page, "ideas with the form open");
});

test("Roadmap screens", async ({ page }, info) => {
  await page.goto("/ideas/roadmap");
  await expect(page.getByRole("region", { name: /Next/ })).toBeVisible();
  await page.waitForTimeout(300);
  await shot(page, "roadmap", info.project.name);
});

test("GM: Next is a column between Planned and In progress, and a card can be moved there", async ({ page }) => {
  await signIn(page, "gm@example.com", "/admin/ideas");
  await expect(page.locator(".ad-col")).toHaveCount(6);
  const heads = (await page.locator(".ad-col h2").allTextContents()).map((x) => x.replace(/\d+$/, "").trim());
  expect(heads).toEqual(["New", "Planned", "Next", "In progress", "Shipped", "Not planned"]);
  await page.getByLabel("Move “Level up flow for the builder” to").selectOption("next");
  const dlg = page.getByRole("dialog", { name: "Move to Next" });
  await dlg.getByLabel(/Note/).fill("After the dice roller.");
  await dlg.getByRole("button", { name: "Move" }).click();
  await expect(page.locator(`.ad-col[data-status="next"] .ad-card[data-idea="${IDEA(2)}"]`)).toBeVisible();
  const db = (await (await page.request.get(`${MOCK}/__db`)).json()) as { ideas: { id: string; status: string }[]; events: { idea_id: string; status: string; note: string }[] };
  expect(db.ideas.find((i) => i.id === IDEA(2))?.status).toBe("next");
  expect(db.events.filter((e) => e.idea_id === IDEA(2)).at(-1)).toMatchObject({ status: "next", note: "After the dice roller." });
  await page.goto(`/ideas/${IDEA(2)}`);
  await expect(page.locator(".fb-detail .fb-status")).toHaveText("Next");
  await expect(page.locator(".fb-hist")).toContainText("After the dice roller.");
  await page.goto("/ideas/roadmap");
  await expect(page.getByRole("region", { name: /Next/ }).getByText("Level up flow for the builder")).toBeVisible();

});

test("admin ideas board screen", async ({ page }, info) => {
  test.skip(info.project.name.startsWith("phone"), "the admin board screen is a desktop one");
  await signIn(page, "gm@example.com", "/admin/ideas");
  await expect(page.locator('.ad-col[data-status="next"] .ad-card')).toHaveCount(1);
  await page.waitForTimeout(400);
  await axe(page, "admin ideas with Next");
  await shot(page, "admin-ideas", info.project.name);
});

test("detail pages work for every status, including Next", async ({ page }) => {
  for (const [n, label] of [[1, "New"], [2, "Planned"], [3, "In progress"], [4, "Shipped"], [5, "Not planned"], [7, "Next"]] as const) {
    await page.goto(`/ideas/${IDEA(n)}`);
    await expect(page.locator(".fb-detail .fb-status")).toHaveText(label);
    await expect(page.locator(".fb-hist li").first()).toBeVisible();
  }
});

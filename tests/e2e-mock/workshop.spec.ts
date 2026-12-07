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

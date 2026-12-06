import { expect, test } from "@playwright/test";
import fs from "node:fs";

const AXE = "node_modules/axe-core/axe.min.js";
const SHOTS = process.env.SHOTS_DIR;

test("the changelog lists the releases newest first, each linkable", async ({ page }, info) => {
  await page.goto("/changelog");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("new");
  const entries = page.locator(".cl-entry");
  await expect(entries).toHaveCount(7);
  await expect(entries.first()).toHaveAttribute("id", "2026-12-06-a-new-look-for-the-builder");
  await expect(entries.last()).toHaveAttribute("id", "2026-11-15-the-books-go-live");
  const dates = await page.locator(".cl-meta time").evaluateAll((els) => els.map((e) => e.getAttribute("datetime")));
  expect(dates).toEqual([...dates].sort().reverse());
  await expect(entries.first().locator(".cl-version")).toHaveText("Builder 1.1");
  await expect(entries.first().getByRole("heading", { level: 3 }).first()).toHaveText("New");
  await expect(page.getByRole("link", { name: "Request it" })).toHaveAttribute("href", "/ideas");
  await expect(page.getByRole("link", { name: "Submit your idea" })).toHaveAttribute("href", "/ideas");
  await expect(page.locator("body")).not.toContainText(/This Is Us|dpl_|vercel/i);

  // an anchor link scrolls to its entry
  await page.goto("/changelog#2026-11-18-table-dice-and-attacks");
  await expect(page.locator('[id="2026-11-18-table-dice-and-attacks"]')).toBeInViewport();

  await page.waitForTimeout(400);
  await page.addScriptTag({ content: fs.readFileSync(AXE, "utf8") });
  const v = await page.evaluate(async () => {
    // @ts-expect-error injected above
    const r = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
    return r.violations.map((x: { id: string; nodes: { target: unknown[] }[] }) => `${x.id}: ${x.nodes.slice(0, 3).map((n) => String(n.target)).join(" ; ")}`);
  });
  expect(v).toEqual([]);
  if (SHOTS) {
    await page.goto("/changelog");
    await page.screenshot({ path: `${SHOTS}/changelog-${info.project.name}.png`, fullPage: true });
    await page.screenshot({ path: `${SHOTS}/changelog-${info.project.name}-first.png` });
  }
});

test("Changelog and Ideas are in the nav on every page, desktop and phone", async ({ page }) => {
  for (const path of ["/", "/resources", "/builder", "/changelog", "/ideas", "/ideas/roadmap", "/signin"]) {
    await page.goto(path);
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav.getByRole("link", { name: "Changelog" }), path).toBeVisible();
    await expect(nav.getByRole("link", { name: "Ideas" }), path).toBeVisible();
    // every link sits inside the pill (it never spills out on a phone)
    const pill = (await nav.boundingBox())!;
    for (const a of await nav.getByRole("link").all()) {
      const b = await a.boundingBox();
      if (!b) continue;
      expect(b.x, path).toBeGreaterThanOrEqual(pill.x - 1);
      expect(b.x + b.width, path).toBeLessThanOrEqual(pill.x + pill.width + 1);
    }
  }
  await page.goto("/changelog");
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Changelog" })).toHaveAttribute("aria-current", "page");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Ideas" }).click();
  await expect(page).toHaveURL(/\/ideas$/);
});

test("the nav keeps its full link names for screen readers", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link", { name: "Daggerheart Resources" })).toHaveCount(1);
  await expect(nav.getByRole("link", { name: "Character Builder" })).toHaveCount(1);
});

test("with accounts off, the board says so and nothing breaks", async ({ page }) => {
  await page.goto("/ideas");
  await expect(page.getByText("not switched on here yet")).toBeVisible();
  await page.goto("/ideas/roadmap");
  await expect(page.getByText("not switched on here yet")).toBeVisible();
  await page.goto("/signin?next=/ideas");
  await expect(page.getByText("Accounts are not switched on")).toBeVisible();
});

test("the builder shows no sign-in entry until accounts are switched on for it", async ({ page }) => {
  await page.goto("/builder");
  await page.getByRole("button", { name: "New character" }).click();
  await expect(page.locator(".acct-entry")).toHaveCount(0);
});

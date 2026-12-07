import { test } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

// Screenshots of each step with the book's example character (Marlowe), for the side-by-side with the U1 renders.
// Runs only when BUILDER_EVIDENCE names a folder.
const OUT = process.env.BUILDER_EVIDENCE;
test.skip(!OUT, "set BUILDER_EVIDENCE to a folder to write screenshots");

test("steps 1-5 with Marlowe", async ({ page }) => {
  fs.mkdirSync(OUT!, { recursive: true });
  const p = test.info().project.name;
  const snap = async (name: string, full = false) => { await page.waitForTimeout(200); await page.screenshot({ path: path.join(OUT!, `${p}-${name}.png`), fullPage: full }); };
  await page.goto("/builder");
  await page.getByRole("button", { name: /Load the book’s example/ }).click();
  await page.waitForURL(/step=class/);
  const base = page.url().replace(/step=class/, "step=");
  await page.getByRole("heading", { name: "Choose a class" }).waitFor();
  await snap("1-class"); await snap("1-class-full", true);
  for (const [n, s] of [["2-heritage", "heritage"], ["3-traits", "traits"], ["4-numbers", "numbers"], ["5-equipment", "equipment"]] as const) {
    await page.goto(base + s); await page.locator("#step-h").waitFor(); await snap(n);
  }
  const bar = page.getByLabel("Sheet so far");
  const toggle = bar.getByRole("button", { name: /Show the sheet so far/ });
  if (await toggle.isVisible()) await toggle.click();
  await bar.getByRole("button", { name: /Why are the thresholds|Why is Thresholds/ }).click();
  await snap("5-summary-why");
  await page.goto("/builder"); await snap("0-start");

  // U3: steps 6-9, review and the sheet
  for (const [n, s] of [["6-background", "background"], ["7-experiences", "experiences"], ["8-cards", "cards"], ["9-connections", "connections"], ["10-review", "review"]] as const) {
    await page.goto(base + s); await page.locator("#step-h").waitFor(); await snap(n, true);
  }
  await page.goto(base.replace("/builder/edit?c=", "/builder/sheet?c=").replace(/&step=$/, ""));
  await page.getByTestId("sheet").waitFor(); await snap("11-sheet", true);
});

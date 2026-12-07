import { expect, test } from "@playwright/test";

const hero = (page: import("@playwright/test").Page) => page.locator(".hero");

test.describe("landing /", () => {
  test("renders the headline, the tag from book data and a CTA to /resources @quick @phone", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Every rule your party needs.Just keep it out of the fire.");
    await expect(page.getByRole("button", { name: "Preview the new version" })).toBeVisible();
    // The button needs only WebGL 2 (9c364c6): with it, it opens /table; without it, a dialog explains why.
    const hasWebGL2 = await page.evaluate(() => !!document.createElement("canvas").getContext("webgl2"));
    await page.getByRole("button", { name: "Preview the new version" }).click();
    if (hasWebGL2) {
      await expect(page).toHaveURL(/\/table/);
      await page.goto("/");
    } else {
      await expect(page.getByRole("dialog")).toContainText("WebGL 2");
      await page.getByRole("button", { name: "Got it" }).click();
      await expect(page.getByRole("dialog")).toBeHidden();
    }
    const cta = page.getByRole("link", { name: "Daggerheart Resources" }).and(page.locator(".cta"));
    await expect(cta).toHaveAttribute("href", "/resources");
    await cta.click();
    await expect(page).toHaveURL(/\/resources$/);
  });

  test("without WebGL 2 the Preview button explains instead of opening /table", async ({ page }) => {
    await page.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        return type === "webgl2" ? null : (get as (...a: unknown[]) => unknown).call(this, type, ...rest);
      } as typeof get;
    });
    await page.goto("/");
    await page.getByRole("button", { name: "Preview the new version" }).click();
    await expect(page.getByRole("dialog")).toContainText("WebGL 2");
    await expect(page).toHaveURL(/\/$/);
  });

  test("nav shows the salt shaker logo left of the wordmark", async ({ page }) => {
    await page.goto("/");
    const logo = page.locator(".site-nav img.mark");
    await expect(logo).toHaveAttribute("alt", "High Sodium Gaming");
    expect(await logo.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
    const [a, b] = await Promise.all([logo.boundingBox(), page.locator(".site-nav .wordmark").boundingBox()]);
    expect(a!.x).toBeLessThanOrEqual(b!.x + 1);
    expect(a!.height).toBeGreaterThanOrEqual(24);
    expect(a!.height).toBeLessThanOrEqual(28);
  });

  test("has no footer, no unofficial text and no salt", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("footer")).toHaveCount(0);
    const text = (await page.locator("body").innerText()).toLowerCase();
    for (const w of ["unofficial", "fan", "trademark", "salt"]) expect(text).not.toContain(w);
  });

  test("reduced motion: the still, no canvas, no scene data fetched", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    const page = await ctx.newPage();
    const fetched: string[] = [];
    page.on("request", (r) => fetched.push(new URL(r.url()).pathname));
    await page.goto("/", { waitUntil: "load" });
    await page.waitForTimeout(3500);
    await expect(hero(page)).toHaveAttribute("data-splat", "still");
    await expect(page.locator("canvas")).toHaveCount(0);
    const img = page.locator(".hero-media img");
    await expect(img).toBeVisible();
    expect(await img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBe(450);
    expect(fetched.filter((p) => p.startsWith("/splat/") && p !== "/splat/still.webp")).toEqual([]);
    await ctx.close();
  });

  test("motion allowed: the still is the first paint; the splat loads after, from static assets, and animates when WebGL exists", async ({ page }) => {
    const js: string[] = [];
    page.on("response", async (r) => { if (r.url().endsWith(".js")) js.push(await r.text().catch(() => "")); });
    await page.goto("/#perf", { waitUntil: "load" });
    await expect(page.locator(".hero-media img")).toBeVisible();
    await page.waitForFunction(() => (document.querySelector(".hero") as HTMLElement).dataset.splat === "live", null, { timeout: 25_000 }).catch(() => {});
    if ((await hero(page).getAttribute("data-splat")) === "still") test.skip(true, "no WebGL in this browser: the still stays (also covered by the reduced-motion test)");
    await expect(page.locator("canvas.hero-splat[data-ready]")).toHaveCount(1);
    const frames = () => page.evaluate(() => (window as unknown as { __splat: { frames: number } }).__splat.frames);
    const a = await frames();
    await page.waitForTimeout(1500);
    expect(await frames()).toBeGreaterThan(a);
    // the scene (palette indices) is a static asset, not in any JS chunk
    expect(js.some((s) => s.includes('"palette"') && s.includes("fireDepth"))).toBe(false);
  });

  for (const [w, h] of [[390, 844], [375, 667]]) {
    test(`phone ${w}x${h}: the whole CTA sits inside the first screen`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
      const page = await ctx.newPage();
      await page.goto("/");
      const box = await page.locator(".hero .cta").boundingBox();
      expect(box!.y + box!.height).toBeLessThanOrEqual(h);
      await ctx.close();
    });
  }
});

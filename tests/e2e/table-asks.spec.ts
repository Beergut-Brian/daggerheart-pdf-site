import { expect, test, type Page } from "@playwright/test";

// Kaden's asks of 2026-11-21: no skeletons, the attack card ignores camera drags and picks up on hover.
// Both surface paths (painted via #html=off, live HTML-in-Canvas), at 1440 and 390. The game clock is stepped by hand.
const T = "window.__table";
const LIVE_ARGS = ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--enable-blink-features=CanvasDrawElement"];
test.use({ launchOptions: { executablePath: process.env.CHROMIUM_PATH || "/ms-playwright/chromium-1248/chrome-linux64/chrome", args: LIVE_ARGS } });
type Lift = { up: boolean; k: number; eased: number; y: number };
type Pt = { x: number; y: number };

async function ready(page: Page, flags: string) {
  await page.goto(`/table#shot&post=off&dof=off&seed=1&${flags}`);
  await page.waitForFunction(() => document.body.classList.contains("is-ready") && "__table" in window, null, { timeout: 120_000 });
  await page.waitForFunction(() => (window as unknown as { __piecesReady?: boolean; __harvesterReady?: boolean }).__piecesReady && (window as unknown as { __harvesterReady?: boolean }).__harvesterReady, null, { timeout: 240_000 });
  await page.evaluate(`${T}.timeScale(0)`);
  expect(await page.evaluate(() => document.documentElement.dataset.surfaces)).toBe(flags.includes("html=off") ? "painted" : "html");
}
const frames = (page: Page, n = 2) => page.evaluate((k) => new Promise<void>((r) => { let i = 0; const f = () => (++i >= k ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const lift = (page: Page) => page.evaluate(`${T}.lift()`) as Promise<Lift>;
// a frame takes at most 250 ms of game time, so longer steps go in chunks with a frame between
const advance = async (page: Page, ms: number) => { for (let left = ms; left > 0; left -= 200) { await page.evaluate(`${T}.step(${Math.min(200, left)})`); await frames(page, 1); } await frames(page, 2); };
const rowPoint = (page: Page, i: number) => page.evaluate(`${T}.cardPoint(${i}, "row")`) as Promise<Pt>;

for (const [name, flags] of [["painted", "html=off"], ["live HTML", ""]] as const) {
  test.describe(`table asks, ${name} path`, () => {
    test.setTimeout(300_000);

    test("the skeletons are gone: the Harvester is the only monster", async ({ page }) => {
      await ready(page, flags);
      expect(await page.evaluate(`${T}.world.minis.map((m) => m.def.id)`)).toEqual(["harvester"]);
      expect(await page.evaluate(`${T}.attackHeroes().length`)).toBe(8);
    });

    test("hover picks the attack card up; choosing an attack sets it back down", async ({ page, isMobile }) => {
      test.skip(!!isMobile, "mouse hover; the phone test below taps");
      await ready(page, flags);
      expect((await lift(page)).eased).toBe(0);
      const rest = await rowPoint(page, 0);
      await page.mouse.move(rest.x, rest.y); await frames(page);
      await advance(page, 120);
      const mid = await lift(page);
      expect(mid.up).toBe(true); expect(mid.eased, "eases, not a jump").toBeGreaterThan(0); expect(mid.eased).toBeLessThan(1);
      await advance(page, 400);
      const up = await lift(page);
      expect(up.eased).toBe(1); expect(up.y).toBeGreaterThan(0.5);
      // the rows are where the picked-up card draws them: move there and click one
      const row = await rowPoint(page, 1);
      await page.mouse.move(row.x, row.y); await frames(page);
      expect((await lift(page)).up, "still up while on a row").toBe(true);
      await page.mouse.down(); await page.mouse.up(); await frames(page);
      expect((await lift(page)).up, "choosing sets it down").toBe(false);
      await advance(page, 500);
      const down = await lift(page);
      expect(down.eased).toBe(0); expect(down.y).toBe(0);
      // the pointer is still over the card's old place: it does not jump straight back up
      await page.mouse.move(rest.x + 2, rest.y + 2); await advance(page, 500);
      expect((await lift(page)).up).toBe(false);
      // the attack ran
      await advance(page, 2600);
      await expect(page.locator("#log-live")).toContainText(/hit|miss|Critical/i, { timeout: 30_000 });
    });

    test("leaving the card without choosing sets it down", async ({ page, isMobile }) => {
      test.skip(!!isMobile, "mouse hover");
      await ready(page, flags);
      const rest = await rowPoint(page, 0);
      await page.mouse.move(rest.x, rest.y); await advance(page, 500);
      expect((await lift(page)).eased).toBe(1);
      await page.mouse.move(20, 20); await frames(page); await advance(page, 500);
      expect((await lift(page)).eased).toBe(0);
    });

    test("pressing and dragging on the card does not move the camera; dragging elsewhere still does", async ({ page, isMobile }) => {
      test.skip(!!isMobile, "mouse drag");
      await ready(page, flags);
      const cam = () => page.evaluate(`({ az: ${T}.rig.user.az, el: ${T}.rig.user.el })`) as Promise<{ az: number; el: number }>;
      const p = await rowPoint(page, 0);
      await page.mouse.move(p.x, p.y); await advance(page, 500);
      const q = await rowPoint(page, 0);     // the picked-up card is where its rows are now
      await page.mouse.move(q.x, q.y); await frames(page);
      await page.mouse.down(); await page.mouse.move(q.x + 40, q.y + 30, { steps: 6 }); await frames(page, 4);
      await page.mouse.up(); await frames(page);
      expect(await cam()).toEqual({ az: 0, el: 0 });
      const vp = page.viewportSize()!;
      await page.mouse.move(vp.width / 2, 40); await page.mouse.down(); await page.mouse.move(vp.width / 2 + 80, 60, { steps: 6 }); await frames(page, 4);
      await page.mouse.up();
      expect(Math.abs((await cam()).az), "a drag on the open wood still orbits").toBeGreaterThan(0.1);
    });

    test("touch: a first tap picks the card up, a tap on a row chooses, a tap outside sets it down", async ({ browser, isMobile }) => {
      test.skip(!!isMobile, "the card is out of frame on a 390 phone (its Attacks sheet is the way in there); touch is run on a touch screen at 1440");
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, hasTouch: true });
      const page = await ctx.newPage();
      await ready(page, flags);
      const p = await rowPoint(page, 0);
      await page.touchscreen.tap(p.x, p.y); await advance(page, 500);
      expect((await lift(page)).eased, "first tap picks it up").toBe(1);
      await page.touchscreen.tap(5, 5); await advance(page, 500);
      expect((await lift(page)).eased, "a tap outside sets it down").toBe(0);
      await page.touchscreen.tap(p.x, p.y); await advance(page, 500);
      expect((await lift(page)).eased).toBe(1);
      const row = await rowPoint(page, 1);
      await page.touchscreen.tap(row.x, row.y); await frames(page); await advance(page, 500);
      expect((await lift(page)).eased, "a tap on a row chooses and sets it down").toBe(0);
      await ctx.close();
    });
  });
}

test("reduced motion: the card is just raised or lowered, no animation", async ({ browser }) => {
  test.setTimeout(300_000);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await ready(page, "html=off");
  const rest = await rowPoint(page, 0);
  await page.mouse.move(rest.x, rest.y); await frames(page, 3);
  expect((await lift(page)).eased).toBe(1);
  await page.mouse.move(20, 20); await frames(page, 3);
  expect((await lift(page)).eased).toBe(0);
  await ctx.close();
});

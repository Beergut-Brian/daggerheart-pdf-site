import { expect, test, type Page } from "@playwright/test";
import { desktopOnly } from "./desktop-only";

desktopOnly(/^phone:/); // logic only: not repeated on the phone

/** Continuous scroll: pages stack in the stage, only pages near the view hold a canvas, every entry point scrolls to its page. */

const isPhone = (info: { project: { name: string } }) => info.project.name.startsWith("phone");

async function open(page: Page, url = "/resources/core-rulebook") {
  await page.goto(url);
  await page.waitForFunction(() => document.body.dataset.firstPageMs, null, { timeout: 90_000 });
}

/** the page number the bar shows */
async function shown(page: Page, phone: boolean): Promise<number> {
  const t = phone ? await page.locator(".dnum").innerText() : await page.getByLabel("Go to page").inputValue();
  return parseInt(t, 10);
}

/** how far page n's top sits below the top of the stage, in px */
const topOf = (page: Page, n: number) => page.evaluate((k) => {
  const slot = document.querySelector(`[data-slot="${k}"]`), stage = document.querySelector("main.stage");
  return slot && stage ? Math.round(slot.getBoundingClientRect().top - stage.getBoundingClientRect().top) : null;
}, n);

async function expectLanded(page: Page, phone: boolean, n: number) {
  await expect.poll(() => shown(page, phone), { timeout: 15_000 }).toBe(n);
  await expect.poll(() => topOf(page, n), { timeout: 15_000 }).toBeLessThan(60);
  expect(await topOf(page, n)).toBeGreaterThan(-8);
  await expect(page.locator(`[data-slot="${n}"] canvas`)).toBeVisible();
}

const canvasesAlive = (page: Page) => page.evaluate(() => [...document.querySelectorAll(".pagewrap canvas")].filter((c) => (c as HTMLCanvasElement).width > 0).length);
const canvasElements = (page: Page) => page.locator(".pagewrap canvas").count();

/** A real finger drag: touch start, a run of moves, touch end. dy < 0 drags up, which scrolls down the book. */
async function drag(page: Page, dy: number) {
  const cdp = await page.context().newCDPSession(page);
  const box = (await page.locator("main.stage").boundingBox())!;
  const x = box.x + box.width / 2, y0 = box.y + box.height * (dy < 0 ? 0.8 : 0.2);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: y0 }] });
  const steps = 12;
  for (let i = 1; i <= steps; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y0 + (dy * i) / steps }] });
    await page.waitForTimeout(16);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

test("scrolling: wheel (desktop) or touch (phone) moves through the book and the page number follows", async ({ page }, info) => {
  const phone = isPhone(info);
  await open(page);
  expect(await shown(page, phone)).toBe(1);
  const stage = page.locator("main.stage");
  const box = (await stage.boundingBox())!;
  if (phone) { for (let i = 0; i < 4; i++) await drag(page, -(box.height * 0.6)); }
  else { await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 700); }
  await expect.poll(() => shown(page, phone), { timeout: 15_000 }).toBeGreaterThan(1);
  const n = await shown(page, phone);
  // the page now at the top of the view is the one the bar names, and it has drawn
  await expect(page.locator(`[data-slot="${n}"] canvas`)).toBeVisible();
  await expect.poll(() => page.locator(`[data-slot="${n}"]`).getAttribute("data-painted"), { timeout: 15_000 }).toBe("true");
  // back up again
  if (phone) { for (let i = 0; i < 12 && (await shown(page, phone)) > 1; i++) await drag(page, box.height * 0.6); }
  else await page.mouse.wheel(0, -20000);
  await expect.poll(() => shown(page, phone), { timeout: 15_000 }).toBe(1);
});

test("virtual: scrolling a 397-page book to the end holds a handful of canvases, never one per page", async ({ page }, info) => {
  const phone = isPhone(info);
  await open(page);
  const total = await page.locator(".pagewrap").count();
  expect(total).toBe(397); // a placeholder for every page, so the scrollbar is right from the start
  const peak = await page.evaluate(async () => {
    const stage = document.querySelector("main.stage") as HTMLElement;
    const frames = (n: number) => new Promise<void>((r) => { const go = () => (n-- <= 0 ? r() : requestAnimationFrame(go)); go(); });
    let most = 0, mostEls = 0;
    const step = stage.clientHeight * 2.2;
    for (let y = 0; y < stage.scrollHeight; y += step) {
      stage.scrollTop = y;
      await frames(3);
      most = Math.max(most, [...document.querySelectorAll(".pagewrap canvas")].filter((c) => (c as HTMLCanvasElement).width > 0).length);
      mostEls = Math.max(mostEls, document.querySelectorAll(".pagewrap canvas").length);
    }
    stage.scrollTop = stage.scrollHeight;
    await frames(3);
    return { most, mostEls };
  });
  expect(peak.most).toBeLessThanOrEqual(8);
  expect(peak.mostEls).toBeLessThanOrEqual(8);
  await expect.poll(() => shown(page, phone), { timeout: 15_000 }).toBe(397);
  await expect(page.locator('[data-slot="397"] canvas')).toBeVisible();
  await page.waitForTimeout(500);
  expect(await canvasesAlive(page)).toBeLessThanOrEqual(8);
  expect(await canvasElements(page)).toBeLessThanOrEqual(8);
});

test("arrow keys and Page Up/Down scroll to the next and previous page; Home and End go to the ends", async ({ page }, info) => {
  test.skip(isPhone(info), "keyboard");
  await open(page);
  await page.locator("main.stage").click({ position: { x: 5, y: 5 } });
  await page.keyboard.press("ArrowRight");
  await expectLanded(page, false, 2);
  await page.keyboard.press("PageDown");
  await expectLanded(page, false, 3);
  await page.keyboard.press("PageDown");
  await expectLanded(page, false, 4);
  await page.keyboard.press("ArrowLeft");
  await expectLanded(page, false, 3);
  await page.keyboard.press("PageUp");
  await expectLanded(page, false, 2);
  await page.keyboard.press("End");
  await expect.poll(() => shown(page, false), { timeout: 15_000 }).toBe(397);
  await page.keyboard.press("Home");
  await expectLanded(page, false, 1);
});

test("the page box, a thumbnail and a chapter each scroll to their page (desktop)", async ({ page }, info) => {
  test.skip(isPhone(info), "desktop rail");
  await open(page);
  const box = page.getByLabel("Go to page");
  await box.fill("30"); await box.press("Enter");
  await expectLanded(page, false, 30);
  await box.fill("999"); await box.press("Enter");
  await expect(page.locator(".perr")).toContainText("No page 999. This book has 397.");
  await page.getByRole("button", { name: "Page 75", exact: true }).click();
  await expectLanded(page, false, 75);
  await page.getByRole("tab", { name: "Chapters" }).click();
  await page.getByRole("button", { name: /Chapter One: Preparing For Adventure/ }).click();
  await expectLanded(page, false, 12);
  await page.getByRole("tab", { name: "Pages" }).click();
  await expect(page.locator(".th.cur")).toHaveAttribute("aria-label", "Page 12");
  // the current thumbnail follows the scroll
  await page.mouse.move(700, 500); await page.mouse.wheel(0, 3000);
  await expect.poll(() => shown(page, false), { timeout: 15_000 }).toBeGreaterThan(12);
  await expect.poll(async () => `Page ${await shown(page, false)}` === (await page.locator(".th.cur").getAttribute("aria-label")), { timeout: 5_000 }).toBe(true);
});

test("a search hit scrolls to its page and highlights it", async ({ page }, info) => {
  const phone = isPhone(info);
  await open(page);
  if (phone) await page.getByRole("button", { name: "Search" }).click();
  await page.getByRole("searchbox").fill("Hope Fear");
  const first = page.getByRole("option").first();
  await expect(first).toBeVisible({ timeout: 20_000 });
  const label = (await first.getAttribute("aria-label")) ?? "";
  const n = parseInt(/Page (\d+)/.exec(label)![1], 10);
  expect(n).toBeGreaterThan(1);
  await first.click();
  await expect.poll(() => shown(page, phone), { timeout: 15_000 }).toBe(n);
  await expect(page.locator(`[data-slot="${n}"] .mk`).first()).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => page.locator(`[data-slot="${n}"] .mk`).first().evaluate((m) => {
    const s = document.querySelector("main.stage")!.getBoundingClientRect(), r = m.getBoundingClientRect();
    return r.bottom > s.top && r.top < s.bottom;
  }), { timeout: 15_000 }).toBe(true);
});

test("phone: dock pager, the Pages sheet and a chapter scroll to their page", async ({ page }, info) => {
  test.skip(!isPhone(info), "phone dock");
  await open(page);
  await page.getByRole("button", { name: "Next page" }).click();
  await expectLanded(page, true, 2);
  await page.getByRole("button", { name: "Next page" }).click();
  await expectLanded(page, true, 3);
  await page.getByRole("button", { name: "Previous page" }).click();
  await expectLanded(page, true, 2);
  await page.getByRole("button", { name: "Pages", exact: true }).click();
  await page.getByRole("button", { name: "Page 40", exact: true }).click();
  await expectLanded(page, true, 40);
  await page.getByRole("button", { name: "Pages", exact: true }).click();
  await page.getByRole("tab", { name: "Chapters" }).click();
  await page.getByRole("button", { name: /Chapter Two: Playing an Adventure/ }).click();
  await expectLanded(page, true, 88);
  await expect(page.getByRole("tab", { name: "Chapters" })).toHaveCount(0); // the sheet closed
});

test("zoom keeps the page in view", async ({ page }, info) => {
  const phone = isPhone(info);
  await open(page);
  if (phone) {
    await page.getByRole("button", { name: "Pages", exact: true }).click();
    await page.getByRole("button", { name: "Page 50", exact: true }).click();
    await expectLanded(page, true, 50);
    await page.locator("main.stage").dblclick({ position: { x: 150, y: 200 } });
    await expect.poll(() => page.locator('[data-slot="50"]').evaluate((e) => e.getBoundingClientRect().width)).toBeGreaterThan(600);
  } else {
    const box = page.getByLabel("Go to page");
    await box.fill("50"); await box.press("Enter");
    await expectLanded(page, false, 50);
    await page.getByRole("button", { name: "Zoom in" }).click();
    await page.getByRole("button", { name: "Zoom in" }).click();
  }
  await expect.poll(() => shown(page, phone), { timeout: 10_000 }).toBe(50);
  await expect.poll(() => topOf(page, 50), { timeout: 10_000 }).toBeLessThan(60);
  expect(await topOf(page, 50)).toBeGreaterThan(-8);
});

test("a deep link ?p= opens on that page", async ({ page }, info) => {
  const phone = isPhone(info);
  await open(page, "/resources/core-rulebook?p=120");
  await expectLanded(page, phone, 120);
  await expect.poll(() => page.evaluate(() => location.search), { timeout: 5_000 }).toContain("p=120");
});

test("hope & fear (image pages) opens on a deep link and scrolls", async ({ page }, info) => {
  const phone = isPhone(info);
  await open(page, "/resources/hope-and-fear?p=150");
  await expectLanded(page, phone, 150);
  if (phone) await drag(page, -500); else { await page.mouse.move(700, 500); await page.mouse.wheel(0, 1500); }
  await expect.poll(() => shown(page, phone), { timeout: 15_000 }).toBeGreaterThan(150);
});

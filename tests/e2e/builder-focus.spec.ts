import { expect, test } from "@playwright/test";

/** Focus order (release QA): on every screen, Tab visits visible controls only, each with a visible focus ring, in reading order, with no trap. */
test("Tab order on every builder screen: visible, ringed, in reading order, no trap", async ({ page }, info) => {
  test.setTimeout(240_000);
  await page.goto("/builder");
  await page.getByRole("button", { name: /Load the book’s example/ }).click();
  await page.waitForURL(/step=class/);
  const base = page.url().replace(/step=class.*/, "step=");
  const bad: string[] = [];
  const walk = async (name: string) => {
    await page.locator("#step-h, h1").first().waitFor();
    let cycled = false;
    const stops: { key: string; top: number; left: number; main: boolean; ring: boolean; visible: boolean }[] = [];
    for (let i = 0; i < 220; i++) {
      await page.keyboard.press("Tab");
      const s = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return null;
        const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
        const ring = (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2) || cs.boxShadow !== "none";
        const key = `${el.tagName.toLowerCase()}|${el.getAttribute("role") ?? ""}|${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 30)}|${el.getAttribute("href") ?? el.getAttribute("data-trait") ?? el.getAttribute("data-val") ?? ""}`;
        return { key, top: r.top + window.scrollY, left: r.left, main: !!el.closest("main, [data-testid=sheet]") && !el.closest("[aria-label='Sheet so far']"), ring, visible: r.width > 0 && r.height > 0 && cs.visibility !== "hidden" };
      });
      if (!s) { cycled = true; break; } // focus left the page: the end of the cycle
      if (stops.some((x) => x.key === s.key && x.top === s.top && x.left === s.left)) { cycled = true; break; } // back at a stop already seen: Tab went all the way round
      stops.push(s);
    }
    if (!cycled) bad.push(`${name}: Tab did not come round within ${stops.length} stops (a trap?)`);
    expect(stops.length, `${name} has tab stops`).toBeGreaterThan(2);
    for (const s of stops) { if (!s.visible) bad.push(`${name}: hidden stop ${s.key}`); if (!s.ring) bad.push(`${name}: no focus ring on ${s.key}`); }
    const body = stops.filter((s) => s.main);
    // one jump back is the wrap round to the top of the page; any other jump back is out of order
    // (the desktop sheet lays out in columns like the paper sheet, so its order runs down one column, then the next)
    if (!name.endsWith("sheet")) for (let i = 1; i < body.length; i++) if (body[i].top < body[i - 1].top - 40 && body[i].top > 250) bad.push(`${name}: out of reading order, ${body[i - 1].key} (y ${Math.round(body[i - 1].top)}) then ${body[i].key} (y ${Math.round(body[i].top)})`);
  };
  for (const s of ["class", "heritage", "traits", "numbers", "equipment", "background", "experiences", "cards", "connections", "review"]) {
    await page.goto(base + s); await walk(`${info.project.name} ${s}`);
  }
  await page.goto(base.replace("/builder/edit?c=", "/builder/sheet?c=").replace(/&step=$/, "")); await page.getByTestId("sheet").waitFor(); await walk(`${info.project.name} sheet`);
  expect(bad).toEqual([]);
});

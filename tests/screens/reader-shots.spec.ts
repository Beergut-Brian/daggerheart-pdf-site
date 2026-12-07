import { test } from "@playwright/test";

/** Evidence screenshots of the reader mid-scroll. Only runs with SHOTS=<folder>. */
test("screenshot: reader mid-scroll", async ({ page }, info) => {
  test.skip(!process.env.SHOTS, "set SHOTS=<folder> to write screenshots");
  const phone = info.project.name.startsWith("phone");
  await page.goto("/resources/core-rulebook");
  await page.waitForFunction(() => document.body.dataset.firstPageMs, null, { timeout: 90_000 });
  await page.evaluate(() => { const s = document.querySelector("main.stage") as HTMLElement; s.scrollTop = s.scrollHeight * 0.3 + 420; });
  await page.waitForFunction(() => document.querySelectorAll('.pagewrap[data-painted="true"]').length >= 2, null, { timeout: 30_000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${process.env.SHOTS}/reader-midscroll-${phone ? "390" : "1440"}.png` });
});

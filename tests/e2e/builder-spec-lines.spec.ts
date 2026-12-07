import { expect, test } from "@playwright/test";
import { desktopOnly } from "./desktop-only";

desktopOnly(/touch targets/); // logic only: not repeated on the phone

/** Release QA: SPEC lines that need a browser: touch targets, reduced motion, no footer or "unofficial" text, nothing leaves the browser. */
async function marlowe(page: import("@playwright/test").Page) {
  await page.goto("/builder");
  await page.getByRole("button", { name: /Load the book’s example/ }).click();
  await page.waitForURL(/step=class/);
  return page.url().replace(/step=class.*/, "step=");
}

/** The site nav is swept on its own (see the fixme below), so a nav finding does not hide one in a builder step. */
async function touchTargets(page: import("@playwright/test").Page, navOnly: boolean) {
  const base = await marlowe(page);
  const small: string[] = [];
  for (const s of ["class", "heritage", "traits", "numbers", "equipment", "background", "experiences", "cards", "connections", "review"]) {
    await page.goto(base + s); await page.locator("#step-h").waitFor();
    const found = await page.evaluate((navOnly) => {
      const out: string[] = [];
      for (const el of Array.from(document.querySelectorAll<HTMLElement>("a[href], button, input:not([type=hidden]), select, textarea, [role=radio], [role=checkbox]"))) {
        el.scrollIntoView({ block: "center" });
        const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
        if (!r.width || !r.height || cs.visibility === "hidden" || el.closest("[hidden]")) continue;
        if (!!el.closest(".site-nav") !== navOnly) continue;
        const inline = el.tagName === "A" && cs.display === "inline" && !!el.closest("p, li") && el.closest("p, li")!.textContent!.trim().length > (el.textContent ?? "").trim().length + 12; // a link inside a sentence is exempt
        if (inline) continue;
        // a small control is fine when the 44px square around its centre still lands on it (a hit area wider than the visible chip)
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2, hit = (x: number, y: number) => { const t = document.elementFromPoint(x, y); return !!t && (t === el || el.contains(t)); };
        const padded = hit(cx, cy - 21) && hit(cx, cy + 21) && (r.width >= 43.5 || (hit(cx - 21, cy) && hit(cx + 21, cy)));
        if (Math.min(r.width, r.height) < 43.5 && !padded) out.push(`${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 28)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
      return out;
    }, navOnly);
    for (const f of found) small.push(`${s}: ${f}`);
  }
  expect([...new Set(small)]).toEqual([]);
}

test("touch targets are at least 44px on the phone, on every step", async ({ page }, info) => {
  test.skip(info.project.name !== "phone-390", "phone only");
  await touchTargets(page, false);
});

// KNOWN OPEN (found by the FB5 test run, present since the FB3/FB4 nav): the pill links and carets are 14-24px tall at 390 wide.
// An app change is needed (tap areas, as FB1 did before); then delete the fixme line.
test("touch targets: the site nav on the phone", async ({ page }, info) => {
  test.skip(info.project.name !== "phone-390", "phone only");
  test.fixme(true, "nav pill links are under 44px on the phone (FB3/FB4 regression); needs an app change");
  await touchTargets(page, true);
});

async function motionLeft(page: import("@playwright/test").Page, scope: string) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const base = await marlowe(page);
  await page.goto(base + "class"); await page.locator("#step-h").waitFor();
  const moving = await page.evaluate((scope) => Array.from(document.querySelectorAll<HTMLElement>(scope)).filter((el) => { const cs = getComputedStyle(el); return (parseFloat(cs.transitionDuration) > 0.01 && cs.transitionProperty !== "none") || (cs.animationName !== "none" && parseFloat(cs.animationDuration) > 0.01); }).map((el) => `${el.tagName} ${el.getAttribute("class") ?? ""}`).slice(0, 5), scope);
  return moving;
}

test("reduced motion: no transitions or animations run on the builder", async ({ page }) => {
  expect(await motionLeft(page, "main *")).toEqual([]);
});

// KNOWN OPEN (found by the FB5 test run): two svg elements in the site nav still transition or animate under reduced motion.
test("reduced motion: nothing moves in the site nav", async ({ page }) => {
  test.fixme(true, "two nav svgs still animate under reduced motion (FB3/FB4 regression); needs an app change");
  expect(await motionLeft(page, ".site-nav *")).toEqual([]);
});

test("no footer and no 'unofficial' text on any builder page", async ({ page }) => {
  const base = await marlowe(page);
  for (const u of ["/builder", base + "class", base + "review", base.replace("/builder/edit?c=", "/builder/sheet?c=").replace(/&step=$/, "")]) {
    await page.goto(u); await page.waitForLoadState("networkidle");
    await expect(page.locator("footer")).toHaveCount(0);
    await expect(page.getByText(/unofficial|fan[- ]made|not affiliated|trademark|copyright/i)).toHaveCount(0);
  }
});

test("nothing leaves the browser: a whole build makes no request to another origin and sends no POST", async ({ page, baseURL }) => {
  const reqs: string[] = [];
  page.on("request", (r) => { if (!r.url().startsWith(baseURL!) && !r.url().startsWith("data:") && !r.url().startsWith("blob:")) reqs.push(`${r.method()} ${r.url()}`); else if (r.method() !== "GET") reqs.push(`${r.method()} ${r.url()}`); });
  const base = await marlowe(page);
  for (const s of ["heritage", "traits", "numbers", "equipment", "background", "experiences", "cards", "connections", "review"]) { await page.goto(base + s); await page.locator("#step-h").waitFor(); }
  await page.goto(base.replace("/builder/edit?c=", "/builder/sheet?c=").replace(/&step=$/, "")); await page.getByTestId("sheet").waitFor();
  await page.getByRole("button", { name: "Share link" }).click();
  await page.getByRole("button", { name: "Export file" }).click();
  await page.waitForTimeout(500);
  expect(reqs).toEqual([]);
});

import { expect, test } from "@playwright/test";
import { desktopOnly } from "./desktop-only";

desktopOnly(); // logic only: not repeated on the phone

const TAG = "noindex, nofollow, noarchive, nosnippet, noimageindex, notranslate";

test("robots.txt disallows everything for * and the AI crawlers; no sitemap", async ({ request }) => {
  const res = await request.get("/robots.txt");
  expect(res.status()).toBe(200);
  const txt = await res.text();
  for (const agent of ["*", "GPTBot", "ClaudeBot", "Google-Extended", "CCBot", "Applebot-Extended", "ImagesiftBot"]) {
    expect(txt).toMatch(new RegExp(`User-Agent: ${agent.replace(/[*-]/g, "\\$&")}\\nDisallow: /\\n`, "i"));
  }
  for (const agent of ["Googlebot", "Bingbot"]) {
    expect(txt).toMatch(new RegExp(`User-Agent: ${agent}\\nAllow: /\\n`, "i"));
    expect(txt).not.toMatch(new RegExp(`User-Agent: ${agent}\\nDisallow`, "i"));
  }
  expect(txt).not.toMatch(/sitemap/i);
  expect((await request.get("/sitemap.xml")).status()).toBe(404);
});

const HEADER_PATHS = ["/", "/builder", "/builder/edit", "/builder/sheet", "/builder/signin", "/signin", "/changelog", "/ideas", "/ideas/roadmap", "/ideas/aaaaaaaa-0000-4000-8000-000000000001", "/admin", "/admin/changelog", "/account/settings", "/auth/confirm", "/resources", "/resources/core-rulebook", "/table", "/robots.txt", "/brand/"];
test("X-Robots-Tag on every route, including /builder", async ({ request }) => {
  for (const path of HEADER_PATHS) {
    const res = await request.get(path);
    expect(res.headers()["x-robots-tag"], path).toBe(TAG);
  }
});

test("home page meta robots", async ({ page }) => {
  await page.goto("/");
  const content = await page.locator('meta[name="robots"]').getAttribute("content");
  expect(content).toBe("noindex, nofollow, noarchive, nosnippet, noimageindex");
  const g = await page.locator('meta[name="googlebot"]').getAttribute("content");
  expect(g).toBe("noindex, nofollow, noarchive, nosnippet, noimageindex");
});

test("meta robots on the workshop, sign-in and settings pages", async ({ page }) => {
  for (const path of ["/changelog", "/ideas", "/ideas/roadmap", "/signin", "/account/settings"]) {
    await page.goto(path);
    expect(await page.locator('meta[name="robots"]').getAttribute("content"), path).toBe("noindex, nofollow, noarchive, nosnippet, noimageindex");
  }
});

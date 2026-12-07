import { expect, test } from "@playwright/test";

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

for (const path of ["/", "/builder", "/builder/edit", "/builder/sheet", "/builder/signin", "/signin", "/changelog", "/ideas", "/ideas/roadmap", "/ideas/aaaaaaaa-0000-4000-8000-000000000001", "/admin", "/admin/changelog", "/account/settings", "/auth/confirm", "/resources", "/resources/core-rulebook", "/table", "/robots.txt", "/brand/"]) {
  test(`X-Robots-Tag on ${path}`, async ({ request }) => {
    const res = await request.get(path);
    expect(res.headers()["x-robots-tag"]).toBe(TAG);
  });
}

test("home page meta robots", async ({ page }) => {
  await page.goto("/");
  const content = await page.locator('meta[name="robots"]').getAttribute("content");
  expect(content).toBe("noindex, nofollow, noarchive, nosnippet, noimageindex");
  const g = await page.locator('meta[name="googlebot"]').getAttribute("content");
  expect(g).toBe("noindex, nofollow, noarchive, nosnippet, noimageindex");
});

for (const path of ["/changelog", "/ideas", "/ideas/roadmap", "/signin", "/account/settings"]) {
  test(`meta robots on ${path}`, async ({ page }) => {
    await page.goto(path);
    expect(await page.locator('meta[name="robots"]').getAttribute("content")).toBe("noindex, nofollow, noarchive, nosnippet, noimageindex");
  });
}

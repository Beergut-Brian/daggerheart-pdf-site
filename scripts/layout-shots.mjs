// Layout evidence: screenshots + edge check of every page that carries the site menu.
//   node scripts/layout-shots.mjs <baseUrl> <outDir> <label> <widths,comma> [--edges <file>]
// Needs the mock-Supabase build (see playwright.mock.config.ts): it signs in as the GM so /admin pages render.
// Edge check: content box of the page container (main minus its padding; .hero-copy on the home page, which has no container)
// against the menu pill's left edge and the account circle's right edge, 1 px tolerance. On phones: equal side gutters.
import { chromium } from "@playwright/test";
import fs from "node:fs";

const [base, outDir, label, widthsArg, ...rest] = process.argv.slice(2);
const edgesFile = rest[0] === "--edges" ? rest[1] : null;
const widths = widthsArg.split(",").map(Number);
const MOCK = "http://127.0.0.1:54399";
const IDEA = "aaaaaaaa-0000-4000-8000-000000000001";
const PAGES = [
  ["home", "/"], ["resources", "/resources"], ["builder-start", "/builder"], ["builder-edit", "/builder/edit"], ["builder-sheet", "/builder/sheet"],
  ["changelog", "/changelog"], ["roadmap", "/ideas/roadmap"], ["ideas", "/ideas"], ["idea-detail", `/ideas/${IDEA}`],
  ["signin", "/signin"], ["settings", "/account/settings"], ["admin", "/admin"], ["admin-changelog", "/admin/changelog"],
  ["admin-changelog-new", "/admin/changelog/new"], ["admin-ideas", "/admin/ideas"], ["not-found", "/resources/no-such-book"],
  ["forbidden", "/admin", "signed-out"],
];
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || "/ms-playwright/chromium-1248/chrome-linux64/chrome", args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const lines = [];
const gutterSeen = new Map();

async function newPage(w, signedIn) {
  const ctx = await browser.newContext({ baseURL: base, viewport: { width: w, height: 900 }, ...(w < 700 ? { deviceScaleFactor: 2, hasTouch: true, isMobile: true } : {}) });
  const page = await ctx.newPage();
  await page.route("https://challenges.cloudflare.com/**", (r) => r.fulfill({ contentType: "text/javascript", body: `window.turnstile = { _n: 0, render(el, o) { setTimeout(() => o.callback("mock-token-" + (++window.turnstile._n)), 100); return "w1"; }, reset() {}, remove() {} };` }));
  if (signedIn) {
    await page.goto("/signin?next=/");
    await page.getByLabel("Email").fill("gm@example.com");
    await page.waitForFunction(() => [...document.querySelectorAll("button")].some((b) => b.textContent === "Send code" && !b.disabled));
    await page.getByRole("button", { name: "Send code" }).click();
    await page.getByRole("button", { name: "Sign in" }).waitFor();
    await page.getByLabel("6-digit code").fill("123456");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(/\/$/);
  }
  return page;
}

const measure = () => {
  const box = (el) => { const r = el.getBoundingClientRect(); return { l: r.left, r: r.right }; };
  const pill = document.querySelector(".nav-pill"), circle = document.querySelector(".nav-circle");
  const main = document.querySelector("main#main");
  let content;
  if (document.querySelector(".hero-copy")) { const b = box(document.querySelector(".hero-copy")); content = { l: b.l, r: null }; }
  else { const b = box(main), cs = getComputedStyle(main); content = { l: b.l + parseFloat(cs.paddingLeft), r: b.r - parseFloat(cs.paddingRight) }; }
  if (document.querySelector(".hero-copy")) { const hc = document.querySelector(".hero-copy"), cs = getComputedStyle(hc); content.l += parseFloat(cs.paddingLeft); }
  return { vw: document.documentElement.clientWidth, pill: pill && box(pill), circle: circle && box(circle), content, sw: document.documentElement.scrollWidth };
};

for (const w of widths) {
  for (const signedIn of [true, false]) {
    const todo = PAGES.filter((p) => (p[2] === "signed-out") === !signedIn);
    if (!todo.length) continue;
    await fetch(`${MOCK}/__reset`, { method: "POST" });
    const page = await newPage(w, signedIn);
    let charQuery = "";
    if (signedIn) { // one saved character, so /builder shows the row buttons and the sheet and editor have something to draw
      await page.goto("/builder");
      await page.getByRole("button", { name: /Marlowe/ }).click();
      await page.waitForURL(/\/builder\/(edit|sheet)/);
      await page.waitForTimeout(500);
      charQuery = new URL(page.url()).search.match(/c=[^&]+/)?.[0] ?? "";
    }
    for (const [name, path] of todo) {
      await page.goto(path.startsWith("/builder/") && charQuery ? `${path}?${charQuery}` : path, { waitUntil: "load" });
      await page.waitForTimeout(700);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: `${outDir}/${name}-${w}-${label}.png`, fullPage: true });
      const m = await page.evaluate(measure);
      const f = (n) => (n == null ? "  n/a " : n.toFixed(1).padStart(6));
      const right = m.circle ? m.circle.r : m.pill.r;
      const ok = [];
      if (w >= 700) {
        ok.push(Math.abs(m.content.l - m.pill.l) <= 1);
        if (m.content.r != null) ok.push(Math.abs(m.content.r - right) <= 1);
      } else {
        ok.push(Math.abs(m.content.l - m.pill.l) <= 1);
        if (m.content.r != null) ok.push(Math.abs(m.content.l - (m.vw - m.content.r)) <= 1 && Math.abs(m.content.r - right) <= 1);
      }
      if (w < 700) gutterSeen.set(w, [...(gutterSeen.get(w) || []), m.content.l]);
      const gutL = m.content.l, gutR = m.content.r == null ? null : m.vw - m.content.r;
      lines.push(`${ok.every(Boolean) ? "PASS" : "FAIL"} ${String(w).padStart(4)} ${name.padEnd(20)} pillL=${f(m.pill.l)} contentL=${f(m.content.l)} | circleR=${f(m.circle?.r)} pillR=${f(m.pill.r)} contentR=${f(m.content.r)} | gutterL=${f(gutL)} gutterR=${f(gutR)} hscroll=${m.sw > m.vw}`);
    }
    await page.context().close();
  }
}
await browser.close();
for (const w of widths.filter((x) => x < 700)) {
  const set = new Set(gutterSeen.get(w));
  lines.push(`${set.size === 1 ? "PASS" : "FAIL"} ${String(w).padStart(4)} same side gutter on every page: ${[...set].join(", ")} px`);
}
const out = lines.join("\n") + "\n";
if (edgesFile) fs.writeFileSync(edgesFile, out); else process.stdout.write(out);

// Proof set for the 2026-11-21 asks (software GL, so slow).
//   node scripts/table-asks-proof.mjs <outDir> stills|videos [name ...]
// stills: scene without skeletons (1440, 390), the card picked up (1440, 390).
// videos: a Duality roll, and hover-lift then choose (both 1440), frame by frame on the game clock, as .webm.
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const out = path.resolve(process.argv[2]), mode = process.argv[3] || "stills", only = process.argv.slice(4);
fs.mkdirSync(out, { recursive: true });
const root = path.resolve("public");
const CHROME = process.env.CHROMIUM_PATH || "/ms-playwright/chromium-1248/chrome-linux64/chrome";
const FFMPEG = process.env.FFMPEG || fs.readdirSync("/ms-playwright").filter((d) => d.startsWith("ffmpeg")).map((d) => `/ms-playwright/${d}/ffmpeg-linux`)[0];
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png", ".glb": "model/gltf-binary" };
const server = http.createServer((q, s) => {
  let u = decodeURIComponent(q.url.split("?")[0]);
  if (u === "/table") { s.writeHead(301, { location: "/table/" }); return s.end(); }
  if (u.endsWith("/")) u += "index.html";
  const f = path.join(root, u);
  if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(s);
});
await new Promise((r) => server.listen(0, r));
const base = `http://localhost:${server.address().port}`;
const browser = await chromium.launch({ executablePath: CHROME, args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--enable-blink-features=CanvasDrawElement"] });
const say = (m) => console.log(new Date().toISOString().slice(11, 19), m);
const want = (n) => !only.length || only.includes(n);

async function open(hash, { w = 1440, h = 900, phone = false, dpr = 1 } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: phone ? 2 : dpr, ...(phone ? { hasTouch: true, isMobile: true } : {}) });
  const p = await ctx.newPage(); p.setDefaultTimeout(500000);
  p.on("pageerror", (e) => console.error("page error:", e.message));
  p.on("console", (m) => { if (m.type() === "error" || m.type() === "warning" || /\[table\] pieces/.test(m.text())) console.log("console:", m.text().slice(0, 160)); });
  await p.goto(`${base}/table/#${hash}`);
  await p.waitForFunction(() => document.body.classList.contains("is-ready") && window.__table && window.__piecesReady && window.__harvesterReady, null, { timeout: 500000 });
  await p.evaluate(() => window.__table.timeScale(0));
  await frames(p, 6);
  return { p, ctx };
}
const frames = (p, n = 2) => p.evaluate((k) => new Promise((r) => { let i = 0; const f = () => (++i >= k ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const shot = async (p, name) => { await p.screenshot({ path: path.join(out, name) }); say("wrote " + name); };
const mid = async (p, id) => { const a = await p.evaluate((i) => window.__table.pieceAt(i), id); return { x: a.x, y: (a.top + a.bottom) / 2 }; };
const pt = (p, i, part = "row") => p.evaluate(([k, w]) => window.__table.cardPoint(k, w), [i, part]);
const advance = async (p, ms) => { for (let left = ms; left > 0; left -= 200) { await p.evaluate((m) => window.__table.step(m), Math.min(200, left)); await frames(p, 1); } await frames(p, 2); };

if (mode === "stills") {
  if (want("scene")) {
    let s = await open("shot&seed=1", { dpr: 2 }); await shot(s.p, "scene-1440.png"); await s.ctx.close();
    s = await open("shot&seed=1&tier=lite", { w: 390, h: 844, phone: true }); await shot(s.p, "scene-390.png"); await s.ctx.close();
  }
  if (want("card")) {
    let s = await open("shot&seed=1", { dpr: 2 });
    let r = await pt(s.p, 0); await s.p.mouse.move(r.x, r.y); await advance(s.p, 500);
    r = await pt(s.p, 1); await s.p.mouse.move(r.x, r.y); await advance(s.p, 100);
    await shot(s.p, "card-lifted-1440.png"); await s.ctx.close();
    s = await open("shot&seed=1&tier=lite", { w: 390, h: 844, phone: true });
    await s.p.locator("#attacks-chip").tap(); await advance(s.p, 300);
    await shot(s.p, "card-sheet-390.png")   // the card is out of frame on a phone; its Attacks sheet is the picked-up card there; await s.ctx.close();
  }
} else {
  const fps = 12;
  const record = async (name, p, script) => {
    const ff = spawn(FFMPEG, ["-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "pipe:0", "-y", "-an", "-c:v", "libvpx-vp9", "-pix_fmt", "yuv420p", "-crf", "30", "-b:v", "0", "-deadline", "good", "-cpu-used", "4", path.join(out, name + ".webm")], { stdio: ["pipe", "inherit", "inherit"] });
    let broken = null; ff.on("error", (e) => { broken = e; }); ff.stdin.on("error", (e) => { broken = e; });
    // grab(n, between): n frames, each a screenshot then 1/fps of game time
    const grab = async (n, between) => {
      for (let i = 0; i < n; i++) {
        if (broken) throw new Error("ffmpeg: " + broken.message);
        ff.stdin.write(await p.screenshot({ type: "jpeg", quality: 88 }));
        if (between) await between(i);
        await p.evaluate((m) => window.__table.step(m), 1000 / fps); await frames(p, 1);
        if (i % 12 === 0) say(`${name}: frame ${i}/${n}`);
      }
    };
    await script(grab);
    ff.stdin.end(); await new Promise((r) => ff.on("close", r));
    say("wrote " + name + ".webm");
  };
  if (want("duality-roll")) {
    const { p, ctx } = await open("shot&seed=5&dof=off", { dpr: 1 });
    await record("duality-roll-1440", p, async (grab) => { await p.evaluate(() => window.__table.roll("/roll duality")); await grab(Math.round(5.2 * fps)); });
    await ctx.close();
  }
  if (want("multi-roll")) {
    const { p, ctx } = await open("shot&seed=5&dof=off", { dpr: 1 });
    await record("multi-roll-3d6-1440", p, async (grab) => { await p.evaluate(() => window.__table.roll("/roll 3d6+2")); await grab(Math.round(5.2 * fps)); });
    await ctx.close();
  }
  if (want("hover-choose")) {
    const { p, ctx } = await open("shot&seed=5&dof=off", { dpr: 1 });
    await record("hover-lift-choose-1440", p, async (grab) => {
      const r0 = await pt(p, 0);
      await grab(6);                                                 // at rest
      await p.mouse.move(r0.x, r0.y);                                // hover: it picks up
      await grab(10);
      const r1 = await pt(p, 1);
      await p.mouse.move(r1.x, r1.y);                                // onto a row
      await grab(6);
      await p.mouse.down(); await p.mouse.up();                      // choose: it sets back down, the attack runs
      await grab(Math.round(4.5 * fps));
    });
    await ctx.close();
  }
}
await browser.close(); server.close();

// Render PDF pages to PNG with pdf.js inside headless Chromium (pass B reads these images).
// Usage: node scripts/builder-data/render-page.mjs <pdf> <outDir> <pages> [scale]
//   pages: "37", "28-52", or "28-52,54-71"; files are written as <outDir>/pdf-<n>.png
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const require = createRequire(path.join(root, 'package.json'));
const { chromium } = require('playwright-core');
const [pdf, outDir, spec, scale = '2'] = process.argv.slice(2);
if (!pdf || !outDir || !spec) {
  console.error('usage: render-page.mjs <pdf> <outDir> <pages> [scale]');
  process.exit(2);
}
const pages = spec.split(',').flatMap((part) => {
  const [a, b = a] = part.split('-').map(Number);
  return Array.from({ length: b - a + 1 }, (_, i) => a + i);
});
fs.mkdirSync(outDir, { recursive: true });

const pdfjsDir = path.join(root, 'node_modules', 'pdfjs-dist', 'build');
const srv = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  if (u === '/') { res.setHeader('content-type', 'text/html'); return res.end('<canvas id=c></canvas>'); }
  if (u === '/doc.pdf') { res.setHeader('content-type', 'application/pdf'); return fs.createReadStream(pdf).pipe(res); }
  const f = path.join(pdfjsDir, path.basename(u));
  if (fs.existsSync(f)) { res.setHeader('content-type', 'text/javascript'); return fs.createReadStream(f).pipe(res); }
  res.statusCode = 404; res.end();
}).listen(0, '127.0.0.1');
await new Promise((r) => srv.once('listening', r));
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/ms-playwright/chromium-1248/chrome-linux64/chrome',
  args: ['--use-gl=swiftshader', '--no-sandbox'],
});
const p = await browser.newPage();
await p.goto(`http://127.0.0.1:${srv.address().port}/`);
await p.evaluate(async () => {
  const pdfjs = await import('/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  window.__doc = await pdfjs.getDocument({ url: '/doc.pdf', disableAutoFetch: true, rangeChunkSize: 1 << 20 }).promise;
});
for (const n of pages) {
  const dataUrl = await p.evaluate(async ({ n, scale }) => {
    const pg = await window.__doc.getPage(n);
    const vp = pg.getViewport({ scale: Number(scale) });
    const c = document.getElementById('c'); c.width = vp.width; c.height = vp.height;
    await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    return c.toDataURL('image/png');
  }, { n, scale });
  fs.writeFileSync(path.join(outDir, `pdf-${n}.png`), Buffer.from(dataUrl.split(',')[1], 'base64'));
}
await browser.close(); srv.close();
console.log(`wrote ${pages.length} pages to ${outDir}`);

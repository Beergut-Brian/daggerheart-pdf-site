import { defineConfig } from "@playwright/test";

/**
 * `npm run screens`: the screenshot makers and the print stress run (tests/screens). Not part of check or check:full.
 * Output goes to .screens/ (untracked): PNGs and the print page counts.
 */
const port = 3100;
const out = `${process.cwd()}/.screens`;
process.env.SHOTS = out;
process.env.BUILDER_EVIDENCE = out;
process.env.CITE_SHOTS = out;
process.env.PRINT_OUT = `${out}/print-worst.json`;
export default defineConfig({
  testDir: "tests/screens",
  timeout: 600_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${port}`,
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || "/ms-playwright/chromium-1248/chrome-linux64/chrome", args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] },
  },
  projects: [
    { name: "desktop-1440", use: { viewport: { width: 1440, height: 900 } } },
    { name: "phone-390", use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } },
  ],
  webServer: { command: `npx next start -p ${port}`, port, reuseExistingServer: true, timeout: 60_000 },
});

import { defineConfig } from "@playwright/test";

/**
 * Accounts e2e against a mock Supabase (tests/e2e-mock/mock-supabase.mjs). `npm run test:e2e:mock` builds the site with
 * mock public env values into .next-mock, so the normal build and the normal e2e suite never see them.
 */
const port = 3101;
const mockPort = 54399;
export const MOCK_ENV = {
  NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${mockPort}`,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_mock",
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
  NEXT_PUBLIC_BUILDER_ACCOUNTS: "1",
};
export default defineConfig({
  testDir: "tests/e2e-mock",
  timeout: 60_000,
  globalSetup: "./tests/e2e-mock/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${port}`,
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || "/ms-playwright/chromium-1248/chrome-linux64/chrome", args: ["--no-sandbox"] },
  },
  projects: [
    { name: "desktop-1440", use: { viewport: { width: 1440, height: 900 } } },
    { name: "phone-390", use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } },
  ],
  webServer: [
    { command: "node tests/e2e-mock/mock-supabase.mjs", port: mockPort, reuseExistingServer: false },
    { command: `npx next start -p ${port}`, port, env: { ...MOCK_ENV, NEXT_DIST_DIR: ".next-mock" }, reuseExistingServer: false, timeout: 60_000 },
  ],
});

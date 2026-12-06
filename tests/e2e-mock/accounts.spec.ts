import { expect, test, type Page } from "@playwright/test";

const MOCK = "http://127.0.0.1:54399";
const log = async (page: Page): Promise<{ method: string; path: string; body: Record<string, unknown> }[]> => (await page.request.get(`${MOCK}/__log`)).json();

test.beforeEach(async ({ page }) => {
  await page.request.post(`${MOCK}/__reset`);
  // Turnstile stand-in: solves itself a moment after render, and can be reset like the real one
  await page.route("https://challenges.cloudflare.com/**", (route) => route.fulfill({
    contentType: "text/javascript",
    body: `window.turnstile = { _n: 0, render(el, o) { setTimeout(() => o.callback("mock-token-" + (++window.turnstile._n)), 150); return "w" + window.turnstile._n; }, reset() { window.__tsReset = (window.__tsReset||0)+1; const o = window.turnstile; setTimeout(() => {}, 0); }, remove() {} };`,
  }));
});

async function sendCode(page: Page, email = "player@example.com") {
  await page.goto("/builder/signin");
  await page.getByLabel("Email").fill(email);
  await expect(page.getByRole("button", { name: "Send code" })).toBeEnabled();
}

test("a new email asks for a code with shouldCreateUser and the Turnstile token, then signs in with the 6 digits", async ({ page }) => {
  await page.goto("/builder/signin");
  const send = page.getByRole("button", { name: "Send code" });
  await expect(send).toBeDisabled(); // no email yet
  await page.getByLabel("Email").fill("  Player@Example.com ");
  await expect(send).toBeEnabled(); // the challenge solved itself
  await send.click();
  await expect(page.getByRole("status").filter({ hasText: "We sent a code to" })).toContainText("player@example.com");
  const otp = (await log(page)).find((r) => r.path === "/auth/v1/otp")!;
  expect(otp.body).toMatchObject({ email: "player@example.com", create_user: true, gotrue_meta_security: { captcha_token: expect.stringMatching(/^mock-token-/) } });

  await page.getByLabel("6-digit code").fill("000000");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator(".acct-msg")).toContainText("didn't work");
  await page.getByLabel("6-digit code").fill("123 456");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/builder$/);
  const verify = (await log(page)).filter((r) => r.path === "/auth/v1/verify").pop()!;
  expect(verify.body).toMatchObject({ email: "player@example.com", token: "123456", type: "email" });
});

test("Send code waits out a short cooldown", async ({ page }) => {
  await sendCode(page);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByRole("button", { name: /^(New code in \d+s|Send a new code)$/ }).click();
  await expect(page.getByRole("button", { name: /^Send code \(\d+s\)$/ })).toBeDisabled();
});

test("a rate-limit answer is explained, not shown raw", async ({ page }) => {
  await sendCode(page, "ratelimit@example.com");
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.locator(".acct-msg")).toContainText("Too many codes");
  await expect(page.getByLabel("Email")).toBeVisible();
});

test("the crumb row offers Sign in, then shows the email and Sign out", async ({ page }) => {
  await page.goto("/builder");
  await page.getByRole("button", { name: "New character" }).click();
  await expect(page.getByRole("heading", { name: "Choose a class" })).toBeVisible();
  const entry = page.locator(".hsg-crumb .acct-entry");
  await expect(entry).toHaveText("Sign in");
  await entry.click();
  await expect(page).toHaveURL(/\/builder\/signin\?next=%2Fbuilder%2Fedit/);

  await page.goto(`/auth/confirm?token_hash=goodhash&type=email&next=/builder`);
  await expect(page).toHaveURL(/\/builder$/);
  await page.getByRole("button", { name: "New character" }).click();
  await expect(page.locator(".hsg-crumb .acct-entry")).toContainText("Sign out");
  await page.locator(".hsg-crumb").getByRole("button", { name: "Sign out" }).click();
  await expect(page.locator(".hsg-crumb .acct-entry")).toHaveText("Sign in");
  expect((await log(page)).some((r) => r.path === "/auth/v1/logout")).toBe(true);
});

test("/auth/confirm signs in with a good link, and says why a bad one failed", async ({ page }) => {
  await page.goto("/auth/confirm?token_hash=goodhash&type=email&next=https://evil.test/");
  await expect(page).toHaveURL(/localhost:3101\/builder$/);
  await page.context().clearCookies();
  await page.goto("/auth/confirm?token_hash=oldhash&type=email");
  await expect(page).toHaveURL(/\/builder\/signin\?error=expired/);
  await expect(page.locator(".acct-msg")).toContainText("already used or has expired");
});

test("a signed-in visitor on the sign-in page sees who they are", async ({ page }) => {
  await page.goto("/auth/confirm?token_hash=goodhash&type=email");
  await page.goto("/builder/signin");
  await expect(page.getByText("You are signed in as")).toContainText("player@example.com");
  await expect(page.getByRole("link", { name: "Back to the builder" }).first()).toBeVisible();
});

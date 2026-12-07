import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";

const MOCK = "http://127.0.0.1:54399";
const AXE = "node_modules/axe-core/axe.min.js";
const SHOTS = process.env.SHOTS_DIR;
const IDEA = (n: number) => `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, "0")}`;

test.beforeEach(async ({ page }) => {
  await page.request.post(`${MOCK}/__reset`);
  await page.route("https://challenges.cloudflare.com/**", (route) => route.fulfill({
    contentType: "text/javascript",
    body: `window.turnstile = { _n: 0, render(el, o) { setTimeout(() => o.callback("mock-token-" + (++window.turnstile._n)), 100); return "w" + window.turnstile._n; }, reset() {}, remove() {} };`,
  }));
});

/** Signs in through the real page: email, code 123456. Lands wherever `next` says. */
async function signIn(page: Page, email: string, next: string) {
  await page.goto(`/signin?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email").fill(email);
  await expect(page.getByRole("button", { name: "Send code" })).toBeEnabled();
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible(); // the code step is up (filling earlier typed the code into the email box)
  await page.getByLabel("6-digit code").fill("123456");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(new RegExp(next.split("?")[0].replace(/\//g, "\\/") + "$"));
}

async function axe(page: Page, name: string) {
  await page.waitForTimeout(400); // let the nav link's colour transition finish before axe measures contrast
  await page.addScriptTag({ content: fs.readFileSync(AXE, "utf8") });
  const v = await page.evaluate(async () => {
    // @ts-expect-error injected above
    const r = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
    return r.violations.map((x: { id: string; nodes: { target: unknown[] }[] }) => `${x.id}: ${x.nodes.slice(0, 3).map((n) => String(n.target)).join(" ; ")}`);
  });
  expect(v, `axe on ${name}`).toEqual([]);
}

async function shot(page: Page, name: string, proj: string, first = true) {
  if (!SHOTS) return;
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SHOTS}/${name}-${proj}.png`, fullPage: true });
  if (first) await page.screenshot({ path: `${SHOTS}/${name}-${proj}-first.png` });
}

// Changed on purpose (FB4): the board lists only New ideas, has no status filter, shows names and a New tag, and Not planned sits behind a link.
test("signed out: the board lists only New ideas with names and tags; search, sort; voting asks to sign in", async ({ page }, info) => {
  await page.goto("/ideas");
  const cards = page.locator(".fb-idea");
  await expect(cards).toHaveCount(2); // the hidden request is not listed; Planned, Next, In progress, Shipped and Not planned are not on the board
  await expect(page.getByText("Buy my cheap watches")).toHaveCount(0);
  await expect(page.locator(".fb-idea .fb-status")).toHaveCount(0);
  await expect(page.locator("#fb-status")).toHaveCount(0);
  await expect(cards.first()).toContainText("Dark mode for the printed sheet");
  await expect(cards.first()).toContainText("by Bea");
  await expect(cards.first().locator(".fb-newtag")).toHaveText("New"); // posted 2 days ago
  await expect(cards.nth(1)).toContainText("Export the sheet as an image");
  await expect(cards.nth(1).locator(".fb-newtag")).toHaveCount(0); // 12 days old
  await expect(cards.first().getByRole("link", { name: /comment/ })).toHaveAttribute("href", `/ideas/${IDEA(1)}#comments`);
  await expect(page.getByRole("link", { name: "Sign in to request, vote or comment" }).first()).toHaveAttribute("href", "/signin?next=%2Fideas");
  await expect(page.locator("body")).not.toContainText("@example.com");
  await expect(page.locator("#fb-sort")).toHaveValue("votes");
  await expect(page.locator("#fb-title")).toHaveCount(0); // the form is behind the button

  await page.locator("#fb-sort").selectOption("newest");
  await expect(cards.first()).toContainText("Dark mode for the printed sheet");
  await page.locator("#fb-search").fill("export");
  await expect(cards).toHaveCount(1);
  await page.locator("#fb-search").fill("dragon"); // Not planned is not searched on the board
  await expect(page.getByText("No requests match")).toBeVisible();
  await page.locator("#fb-search").fill("zzzz");
  await expect(page.getByText("No requests match")).toBeVisible();
  await page.locator("#fb-search").fill("");

  const vote = cards.first().locator(".fb-votebtn");
  await expect(vote).toHaveAttribute("href", /\/signin\?next=%2Fideas/);
  await axe(page, "ideas signed out");
  await shot(page, "ideas-signed-out", info.project.name);

  const parked = page.getByRole("button", { name: "Not planned (1)" });
  await expect(parked).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("link", { name: "Add a dragon monster to the table" })).toBeHidden();
  await parked.click();
  await expect(page.getByRole("link", { name: "Add a dragon monster to the table" })).toHaveAttribute("href", `/ideas/${IDEA(5)}`);
  await axe(page, "ideas with the not planned list open");
});

test("signed out: detail shows description, history, comments (not hidden ones) and the changelog link", async ({ page }, info) => {
  await page.goto(`/ideas/${IDEA(1)}`);
  await expect(page.getByRole("heading", { name: "Dark mode for the printed sheet" })).toBeVisible();
  await expect(page.locator(".fb-body").first()).toContainText("grayscale");
  await expect(page.locator(".fb-comment")).toHaveCount(1);
  await expect(page.getByText("Spam comment from a bot")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Sign in to request, vote or comment" })).toHaveAttribute("href", new RegExp(`/signin\\?next=%2Fideas%2F${IDEA(1)}`));
  await expect(page.getByText("GM tools")).toHaveCount(0);
  await expect(page.getByLabel("Add a comment")).toHaveCount(0);

  await page.goto(`/ideas/${IDEA(4)}`);
  await expect(page.locator(".fb-hist li")).toHaveCount(2);
  await expect(page.locator(".fb-hist")).toContainText("It is in the builder now.");
  await expect(page.locator(".fb-shipped a")).toHaveAttribute("href", "/changelog#2026-12-06-a-new-look-for-the-builder");
  await axe(page, "detail signed out");
  await shot(page, "idea-detail-signed-out", info.project.name);

  await page.goto(`/ideas/${IDEA(6)}`); // hidden
  await expect(page.getByText("We can’t find that request")).toBeVisible();
  await page.goto("/ideas/not-an-id");
  await expect(page.getByText("We can’t find that request")).toBeVisible();
});

// Changed on purpose (FB4): three columns (Planned, Next, In progress); Shipped is on the changelog.
test("roadmap has exactly Planned, Next and In progress, with votes and comment counts", async ({ page }, info) => {
  await page.goto("/ideas/roadmap");
  await expect(page.getByRole("heading", { level: 2 }).filter({ hasText: /^(Planned|Next|In progress|Shipped)/ })).toHaveCount(3);
  await expect(page.getByRole("heading", { name: /^Planned/ })).toBeVisible();
  await expect(page.getByRole("region", { name: /Planned/ }).getByText("Level up flow for the builder")).toBeVisible();
  await expect(page.getByRole("region", { name: /Next/ }).getByText("Dice roller on the sheet")).toBeVisible();
  await expect(page.getByRole("region", { name: /In progress/ }).getByText("Share a character with a short link")).toBeVisible();
  await expect(page.getByRole("region", { name: /Planned/ }).locator(".fb-meta")).toContainText("2 votes");
  await expect(page.getByRole("region", { name: /Planned/ }).getByRole("link", { name: /comment/ })).toBeVisible();
  await expect(page.getByRole("region", { name: /Shipped/ })).toHaveCount(0);
  await expect(page.getByText("Search inside the builder")).toHaveCount(0); // Shipped
  await expect(page.getByText("Dark mode for the printed sheet")).toHaveCount(0); // New is not on the roadmap
  await expect(page.getByRole("link", { name: "See the changelog" })).toHaveAttribute("href", "/changelog");
  await axe(page, "roadmap");
  await shot(page, "roadmap", info.project.name);
});

test("a player signs in from the board, picks a name with the first post, votes, comments, edits, deletes", async ({ page }, info) => {
  await page.goto("/ideas");
  await page.getByRole("link", { name: "Sign in to request, vote or comment" }).first().click();
  await expect(page).toHaveURL(/\/signin\?next=%2Fideas/);
  await page.getByLabel("Email").fill("player@example.com");
  await expect(page.getByRole("button", { name: "Send code" })).toBeEnabled();
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible(); // the code step is up (filling earlier typed the code into the email box)
  await page.getByLabel("6-digit code").fill("123456");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/ideas$/);

  await expect(page.getByRole("heading", { name: "Request a feature" })).toHaveCount(0); // the form opens from the button, list first
  await page.getByRole("button", { name: "Request a feature" }).click();
  await expect(page.getByRole("heading", { name: "Request a feature" })).toBeVisible();
  await expect(page.getByText("Signed in. You will choose a display name")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("player@example.com");
  await axe(page, "ideas submit form");
  await shot(page, "submit-form", info.project.name);

  // empty and over-long are refused in words
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.locator(".fb-msg")).toContainText("short title");
  await page.getByLabel("Title").fill("Pocket reference cards");
  await page.getByLabel("What would you like, and why?").fill("A page of the rules I use most, to print.");
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.locator(".fb-msg")).toContainText("display name");
  await page.getByLabel("Display name").fill("zed@example.com");
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.locator(".fb-msg")).toContainText("not an email");
  await page.getByLabel("Display name").fill("Zed");
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page).toHaveURL(/\/ideas\/bbbbbbbb-/);
  await expect(page.getByRole("heading", { name: "Pocket reference cards" })).toBeVisible();
  await expect(page.locator(".fb-meta").first()).toContainText("by Zed");
  await expect(page.getByText("GM tools")).toHaveCount(0);

  // edit own text while New
  await page.getByRole("button", { name: "Edit your request" }).click();
  await page.getByLabel("Description").fill("A page of the rules I use most, to print and keep at the table.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.locator(".fb-body").first()).toContainText("keep at the table");

  // comment, then delete it
  await page.getByLabel("Add a comment").fill("Also a Hope and Fear tracker, please.");
  await page.getByRole("button", { name: "Post comment" }).click();
  await expect(page.locator(".fb-comment")).toContainText("Hope and Fear tracker");
  await expect(page.locator(".fb-comment .fb-meta b")).toHaveText("Zed");
  await page.getByRole("button", { name: /Delete your comment/ }).click();
  await expect(page.locator(".fb-comment")).toHaveCount(0);

  // vote on someone else's idea, count moves, toggles back
  await page.goto(`/ideas/${IDEA(5)}`);
  const vote = page.locator(".fb-votebtn").first();
  await expect(vote).toHaveAttribute("aria-pressed", "false");
  await expect(vote.locator(".fb-count")).toHaveText("0");
  await vote.click();
  await expect(vote).toHaveAttribute("aria-pressed", "true");
  await expect(vote.locator(".fb-count")).toHaveText("1");
  await page.reload();
  await expect(page.locator(".fb-votebtn").first().locator(".fb-count")).toHaveText("1");
  await page.locator(".fb-votebtn").first().click();
  await expect(page.locator(".fb-votebtn").first().locator(".fb-count")).toHaveText("0");

  // someone else's idea has no edit, and a Planned one cannot be edited
  await expect(page.getByRole("button", { name: "Edit your request" })).toHaveCount(0);
  await axe(page, "detail player");
  await shot(page, "idea-detail-player", info.project.name);
});

test("the daily cap shows in words", async ({ page }) => {
  await signIn(page, "bea@example.com", "/ideas");
  for (let i = 0; i < 10; i++) {
    await page.goto("/ideas");
    await page.getByRole("button", { name: "Request a feature" }).click();
    await page.getByLabel("Title").fill(`Idea ${i}`);
    await page.getByLabel("What would you like, and why?").fill("x");
    await page.getByRole("button", { name: "Send request" }).click();
    await expect(page).toHaveURL(/\/ideas\/bbbbbbbb-/);
  }
  await page.goto("/ideas");
  await page.getByRole("button", { name: "Request a feature" }).click();
  await page.getByLabel("Title").fill("One too many");
  await page.getByLabel("What would you like, and why?").fill("x");
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.locator(".fb-msg")).toContainText("today's limit of 10");
});

test("the GM moves an idea, hides things and links the changelog; everyone else sees the result", async ({ page, browser }, info) => {
  await signIn(page, "gm@example.com", `/ideas/${IDEA(1)}`);
  await expect(page.getByRole("heading", { name: "GM tools" })).toBeVisible();
  await expect(page.locator(".fb-comment")).toHaveCount(2); // the GM sees the hidden comment
  await expect(page.locator(".fb-comment.is-hidden")).toContainText("Spam comment from a bot");
  await axe(page, "detail GM");
  await shot(page, "idea-detail-gm", info.project.name);

  await page.locator("#gm-status").selectOption("planned");
  await page.getByLabel("Note (shown in the history)").fill("Good one: next after Level up.");
  await page.getByRole("button", { name: "Save status" }).click();
  await expect(page.getByText("Status saved.")).toBeVisible();
  await expect(page.locator(".fb-hist")).toContainText("Good one: next after Level up.");
  await expect(page.locator(".fb-detail .fb-status")).toHaveText("Planned");

  await page.getByRole("button", { name: /Hide the comment by Bea/ }).click();
  await expect(page.locator(".fb-comment.is-hidden")).toHaveCount(2);
  await page.getByRole("button", { name: /Show the comment by Kaden/ }).click();
  await expect(page.locator(".fb-comment.is-hidden")).toHaveCount(1);

  await page.locator("#gm-status").selectOption("shipped");
  await page.getByRole("button", { name: "Save status" }).click();
  await page.locator("#gm-slug").selectOption("2026-12-06-a-new-look-for-the-builder");
  await page.getByRole("button", { name: "Save link" }).click();
  await expect(page.getByText("Changelog entry linked.")).toBeVisible();
  await expect(page.locator(".fb-shipped a")).toHaveAttribute("href", "/changelog#2026-12-06-a-new-look-for-the-builder");

  // a signed-out visitor in a fresh browser sees it
  const ctx = await browser.newContext();
  const out = await ctx.newPage();
  await out.goto(`/ideas/${IDEA(1)}`);
  await expect(out.locator(".fb-hist")).toContainText("Good one: next after Level up.");
  await expect(out.locator(".fb-comment")).toHaveCount(1); // Bea's comment is hidden now, the GM's own is shown
  await expect(out.locator(".fb-comment")).not.toContainText("black-and-white");
  await ctx.close();

  // hide the idea; it leaves the public list and the GM can show it again
  await page.getByRole("button", { name: "Hide this request" }).click();
  await expect(page.getByText("Hidden from everyone but the GM.")).toBeVisible();
  await page.goto("/ideas");
  await expect(page.getByText("Dark mode for the printed sheet")).toHaveCount(0);
  await page.getByLabel("Show hidden requests").check();
  await expect(page.locator(".fb-idea.is-hidden")).toHaveCount(1); // the board lists New only: the watches spam; this idea is Shipped by now
  await shot(page, "ideas-gm", info.project.name);
  await page.goto(`/ideas/${IDEA(1)}`);
  await page.getByRole("button", { name: "Show this request" }).click();
  await expect(page.getByText("Hidden from everyone but the GM.")).toHaveCount(0);
});

test("a player cannot reach the GM actions even by calling them", async ({ page }) => {
  await signIn(page, "bea@example.com", "/ideas");
  const token = await page.evaluate(() => Object.entries(localStorage).concat(Object.entries(sessionStorage)).map(([, v]) => v).find((v) => v.includes("access_token")) ?? "");
  const access = /"access_token":"([^"]+)"/.exec(token)?.[1] ?? "";
  const r = await page.request.post(`${MOCK}/rest/v1/rpc/gm_set_status`, { headers: { authorization: `Bearer ${access}` }, data: { p_idea: IDEA(1), p_status: "shipped" } });
  expect(r.status()).toBe(400);
  expect(((await (await page.request.get(`${MOCK}/__db`)).json()) as { ideas: { id: string; status: string }[] }).ideas.find((i) => i.id === IDEA(1))?.status).toBe("new");
});

test("the old /builder/signin link lands on /signin with its return path", async ({ page }) => {
  await page.goto("/builder/signin?next=/builder/edit");
  await expect(page).toHaveURL(/\/signin\?next=%2Fbuilder%2Fedit/);
  await page.goto("/builder/signin");
  await expect(page).toHaveURL(/\/signin\?next=%2Fbuilder$/);
  await page.goto("/signin?next=https://evil.test/");
  await expect(page.getByRole("link", { name: "Back to where you were" })).toHaveAttribute("href", "/");
});

test("the sign-in page itself passes axe", async ({ page }, info) => {
  await page.goto("/signin?next=/ideas");
  await expect(page.getByLabel("Email")).toBeVisible();
  await axe(page, "signin");
  await shot(page, "signin", info.project.name, false);
});

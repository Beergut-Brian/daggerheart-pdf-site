import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";

const MOCK = "http://127.0.0.1:54399";
const AXE = "node_modules/axe-core/axe.min.js";
const SHOTS = process.env.SHOTS_DIR;
const IDEA = (n: number) => `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, "0")}`;
const NEW_SLUG = "2026-12-07-dice-that-roll-better";

type Db = { ideas: { id: string; status: string; hidden: boolean; changelog_slug: string | null }[]; events: { idea_id: string; status: string; note: string | null }[]; changelog: { slug: string; status: string; title: string; sections: { kind: string; items: string[] }[] }[] };
const dump = async (page: Page): Promise<Db> => (await page.request.get(`${MOCK}/__db`)).json();

test.beforeEach(async ({ page }) => {
  await page.request.post(`${MOCK}/__reset`);
  await page.route("https://challenges.cloudflare.com/**", (route) => route.fulfill({
    contentType: "text/javascript",
    body: `window.turnstile = { _n: 0, render(el, o) { setTimeout(() => o.callback("mock-token-" + (++window.turnstile._n)), 100); return "w" + window.turnstile._n; }, reset() {}, remove() {} };`,
  }));
});

async function signIn(page: Page, email: string, next: string) {
  await page.goto(`/signin?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email").fill(email);
  await expect(page.getByRole("button", { name: "Send code" })).toBeEnabled();
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible(); // the code step is up (filling earlier typed the code into the email box)
  await page.getByLabel("6-digit code").fill("123456");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(new RegExp(next.replace(/\//g, "\\/") + "$"));
}

async function axe(page: Page, name: string) {
  await page.waitForTimeout(400);
  await page.addScriptTag({ content: fs.readFileSync(AXE, "utf8") });
  const v = await page.evaluate(async () => {
    // @ts-expect-error injected above
    const r = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
    return r.violations.map((x: { id: string; nodes: { target: unknown[] }[] }) => `${x.id}: ${x.nodes.slice(0, 3).map((n) => String(n.target)).join(" ; ")}`);
  });
  expect(v, `axe on ${name}`).toEqual([]);
}

async function shot(page: Page, name: string, proj: string) {
  if (!SHOTS) return;
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SHOTS}/${name}-${proj}.png`, fullPage: true });
  await page.screenshot({ path: `${SHOTS}/${name}-${proj}-first.png` });
}

test("signed out and players get 'not available' on every admin page, never the tools", async ({ page }, info) => {
  for (const path of ["/admin", "/admin/changelog", "/admin/changelog/new", "/admin/ideas"]) {
    const r = await page.goto(path);
    expect(r?.status(), path).toBe(403);
    await expect(page.getByRole("heading", { name: "Not available" }), path).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Admin" }), path).toHaveCount(0);
    await expect(page.getByRole("button", { name: /publish|move/i }), path).toHaveCount(0);
  }
  expect((await page.request.post("/api/admin/revalidate")).status()).toBe(403);
  await axe(page, "admin not available");
  await shot(page, "admin-not-available", info.project.name);

  await signIn(page, "player@example.com", "/builder");
  const r = await page.goto("/admin/ideas");
  expect(r?.status()).toBe(403);
  await expect(page.getByRole("heading", { name: "Not available" })).toBeVisible();
  expect((await page.request.post("/api/admin/revalidate")).status()).toBe(403);
});

test("the database refuses the GM functions to a player", async ({ page }) => {
  await signIn(page, "player@example.com", "/builder");
  // Through the mock's own rules: a player's call to a GM function is refused with 42501.
  const sess = await (await page.request.post(`${MOCK}/auth/v1/verify`, { data: { token: "123456", email: "player@example.com" } })).json();
  const res = await page.request.post(`${MOCK}/rest/v1/rpc/gm_delete_changelog`, { headers: { authorization: `Bearer ${sess.access_token}` }, data: { p_slug: "2026-11-15-the-books-go-live" } });
  expect(res.status()).toBe(400);
  expect((await res.json()).code).toBe("42501");
  expect((await dump(page)).changelog).toHaveLength(7);
});

test("/changelog shows the seven entries, read from the database", async ({ page }) => {
  // /changelog is prerendered at build time (no database then) and refreshed every 5 minutes; the GM's revalidate makes it read the mock now,
  // so this test does not depend on how long ago the build was.
  await signIn(page, "gm@example.com", "/admin");
  expect((await page.request.post("/api/admin/revalidate")).status()).toBe(200);
  await page.goto("/changelog");
  const entries = page.locator(".cl-entry");
  await expect(entries).toHaveCount(7);
  await expect(entries.first()).toHaveAttribute("id", "2026-12-06-a-new-look-for-the-builder");
  await expect(entries.last()).toHaveAttribute("id", "2026-11-15-the-books-go-live");
  await expect(entries.first().locator(".cl-version")).toHaveText("Builder 1.1");
  // the idea shipped in that entry is listed under it
  await expect(entries.first().getByRole("link", { name: "Search inside the builder" })).toHaveAttribute("href", `/ideas/${IDEA(4)}`);
});

test("GM: the home shows counts and both tools", async ({ page }, info) => {
  await signIn(page, "gm@example.com", "/admin");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("site");
  await expect(page.getByTestId("count-new")).toHaveText("2"); // (FB4 seed has two New ideas) first visit: every New idea that is not hidden
  await expect(page.getByTestId("count-drafts")).toHaveText("0");
  await expect(page.getByRole("link", { name: "Open the changelog" })).toHaveAttribute("href", "/admin/changelog");
  await expect(page.getByRole("link", { name: "Open the board" })).toHaveAttribute("href", "/admin/ideas");
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: /admin/i })).toHaveCount(0); // not in the site nav
  await page.reload();
  await expect(page.getByTestId("count-new")).toHaveText("0"); // seen now
  await axe(page, "admin home");
  await shot(page, "admin-home", info.project.name);
});

test("GM: write, reorder, preview, save, publish, link an idea, unpublish and delete an entry", async ({ page }, info) => {
  await signIn(page, "gm@example.com", "/admin/changelog");
  await expect(page.locator(".ad-entry")).toHaveCount(7);
  await expect(page.locator(".ad-entry").first()).toContainText("Published");
  await axe(page, "admin changelog list");
  await shot(page, "admin-changelog-list", info.project.name);

  await page.getByRole("link", { name: "New entry" }).first().click();
  await expect(page).toHaveURL(/\/admin\/changelog\/new$/);
  await page.getByLabel("Date").fill("2026-12-07");
  await page.getByLabel("Title", { exact: true }).fill("Dice that roll better!");
  await page.getByLabel("Version label (optional)").fill("Table 1.1");
  await page.getByLabel("Summary").fill("The dice settle faster and read better on a phone.");
  await expect(page.getByText(`#${NEW_SLUG}`)).toBeVisible();

  await page.getByRole("button", { name: "Add to New" }).click();
  await page.keyboard.type("Dice settle in half the time.");
  await page.getByRole("button", { name: "Add to New" }).click();
  await page.keyboard.type("A second thing");
  await page.getByRole("button", { name: "Add to Fixed" }).click();
  await page.keyboard.type("Dice no longer fall off the table.");
  // reorder: move the second New item up, then move the (now first) Fixed item into Improved
  await page.getByRole("button", { name: "Move New item 2 up" }).click();
  await expect(page.getByRole("textbox", { name: "New item 1", exact: true })).toHaveValue("A second thing");
  await page.getByLabel("Group for Fixed item 1").selectOption("Improved");
  await expect(page.getByRole("textbox", { name: "Improved item 1", exact: true })).toHaveValue("Dice no longer fall off the table.");
  await expect(page.getByRole("textbox", { name: /Fixed item/ })).toHaveCount(0);
  await axe(page, "admin changelog editor");
  await shot(page, "admin-changelog-editor", info.project.name);

  // link an idea by searching its title
  await page.getByLabel("Find an idea by title").fill("dragon");
  await page.getByRole("button", { name: "Link Add a dragon monster to the table" }).click();
  await expect(page.getByRole("link", { name: "Add a dragon monster to the table" })).toBeVisible();

  // preview as it will look
  await page.getByRole("button", { name: "Preview" }).first().click();
  const prev = page.locator(".ad-preview .cl-entry");
  await expect(prev).toBeVisible();
  await expect(prev.getByRole("heading", { level: 2 })).toHaveText("Dice that roll better!");
  await expect(prev.locator(".cl-version")).toHaveText("Table 1.1");
  await expect(prev.locator(".cl-sec").nth(0).locator("li").first()).toHaveText("A second thing");
  await expect(prev.getByRole("link", { name: "Add a dragon monster to the table" })).toBeVisible();
  await axe(page, "admin changelog preview");
  await shot(page, "admin-changelog-preview", info.project.name);
  await page.getByRole("button", { name: "Back to editing" }).click();

  // an empty item is refused with a plain message
  await page.getByRole("button", { name: "Add to New" }).click();
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.locator(".fb-msg")).toContainText("New item is empty");
  await page.getByRole("button", { name: "Remove New item 3" }).click();

  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/changelog/${NEW_SLUG}(\\?saved=draft)?$`));
  await expect(page.getByRole("status").filter({ hasText: "Draft saved" })).toBeVisible();
  let db = await dump(page);
  expect(db.changelog.find((e) => e.slug === NEW_SLUG)).toMatchObject({ status: "draft", title: "Dice that roll better!" });
  expect(db.ideas.find((i) => i.id === IDEA(5))?.changelog_slug).toBe(NEW_SLUG);
  await page.goto("/changelog");
  await expect(page.locator(".cl-entry")).toHaveCount(7); // a draft is not public

  // publish: it appears on the public page
  await page.goto(`/admin/changelog/${NEW_SLUG}`);
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("Dice that roll better!");
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Published" })).toBeVisible();
  await page.goto("/changelog");
  await expect(page.locator(".cl-entry")).toHaveCount(8);
  await expect(page.locator(".cl-entry").first()).toHaveAttribute("id", NEW_SLUG);
  await expect(page.locator(".cl-entry").first().getByRole("link", { name: "Add a dragon monster to the table" })).toBeVisible();

  // edit while published: change the summary, save
  await page.goto(`/admin/changelog/${NEW_SLUG}`);
  await page.getByLabel("Summary").fill("Faster dice.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Changes saved" })).toBeVisible();
  await page.goto("/changelog");
  await expect(page.locator(".cl-entry").first()).toContainText("Faster dice.");

  // unpublish, then delete with a confirmation
  await page.goto("/admin/changelog");
  await page.getByRole("button", { name: "Unpublish Dice that roll better!" }).click();
  await expect(page.locator(`[data-slug="${NEW_SLUG}"]`)).toContainText("Draft");
  await page.goto("/changelog");
  await expect(page.locator(".cl-entry")).toHaveCount(7);

  await page.goto("/admin/changelog");
  await page.getByRole("button", { name: "Delete Dice that roll better!" }).click();
  const dlg = page.getByRole("dialog", { name: "Delete this entry?" });
  await expect(dlg).toBeVisible();
  await axe(page, "admin delete dialog");
  await dlg.getByRole("button", { name: "Keep it" }).click();
  await expect(page.locator(`[data-slug="${NEW_SLUG}"]`)).toHaveCount(1);
  await page.getByRole("button", { name: "Delete Dice that roll better!" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete for good" }).click();
  await expect(page.locator(`[data-slug="${NEW_SLUG}"]`)).toHaveCount(0);
  db = await dump(page);
  expect(db.changelog).toHaveLength(7);
  expect(db.ideas.find((i) => i.id === IDEA(5))?.changelog_slug).toBeNull(); // the link went with it
});

test("GM: edit an existing entry and an idea page shows the entry it shipped in", async ({ page }) => {
  await signIn(page, "gm@example.com", "/admin/changelog/2026-11-18-table-dice-and-attacks");
  await expect(page.getByLabel("Title", { exact: true })).not.toHaveValue("");
  const original = await page.getByLabel("Title", { exact: true }).inputValue();
  await page.getByLabel("Title", { exact: true }).fill(original + " (edited)");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Changes saved" })).toBeVisible();
  await page.goto("/changelog#2026-11-18-table-dice-and-attacks");
  await expect(page.locator('[id="2026-11-18-table-dice-and-attacks"] h2')).toHaveText(original + " (edited)");
  // put it back so later tests see the seed text
  await page.goto("/admin/changelog/2026-11-18-table-dice-and-attacks");
  await page.getByLabel("Title", { exact: true }).fill(original);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Changes saved" })).toBeVisible();

  await page.goto(`/ideas/${IDEA(4)}`);
  await expect(page.getByRole("link", { name: /See it in the changelog/ })).toHaveAttribute("href", "/changelog#2026-12-06-a-new-look-for-the-builder");
});

test("GM: the ideas board has a column per status, with counts and hidden ideas", async ({ page }, info) => {
  await signIn(page, "gm@example.com", "/admin/ideas");
  for (const [s, n] of [["new", 3], ["planned", 1], ["next", 1], ["in_progress", 1], ["shipped", 1], ["not_planned", 1]] as const) {
    await expect(page.locator(`.ad-col[data-status="${s}"] .ad-card`)).toHaveCount(n);
  }
  await expect(page.getByRole("heading", { name: /^New/ })).toContainText("3");
  expect((await page.locator(".ad-col h2").allTextContents()).map((x) => x.replace(/\d+$/, "").trim())).toEqual(["New", "Planned", "Next", "In progress", "Shipped", "Not planned"]);
  const hidden = page.locator(`.ad-card[data-idea="${IDEA(6)}"]`);
  await expect(hidden).toContainText("Hidden");
  await axe(page, "admin ideas");
  await shot(page, "admin-ideas", info.project.name);

  // hide / unhide
  await page.getByRole("button", { name: "Unhide Buy my cheap watches" }).click();
  await expect(page.locator(`.ad-card[data-idea="${IDEA(6)}"]`)).not.toContainText("Hidden");
  expect((await dump(page)).ideas.find((i) => i.id === IDEA(6))?.hidden).toBe(false);
  await page.getByRole("button", { name: "Hide Buy my cheap watches" }).click();
  await expect(page.locator(`.ad-card[data-idea="${IDEA(6)}"]`)).toContainText("Hidden");
  await expect(page.locator(`.ad-card[data-idea="${IDEA(1)}"] h3 a`)).toHaveAttribute("href", `/ideas/${IDEA(1)}`);
});

test("GM: drag a card to another column; the note goes into the idea's history", async ({ page }, info) => {
  test.skip(info.project.name.startsWith("phone"), "touch uses the menu on each card; drag is for the desktop");
  await signIn(page, "gm@example.com", "/admin/ideas");
  const from = (await page.locator(`.ad-card[data-idea="${IDEA(1)}"] h3`).boundingBox())!;
  const to = (await page.locator('.ad-col[data-status="planned"] h2').boundingBox())!;
  await page.mouse.move(from.x + 20, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y + 40, { steps: 5 });
  await page.mouse.move(to.x + 40, to.y + 60, { steps: 10 });
  await page.mouse.up();
  const dlg = page.getByRole("dialog", { name: "Move to Planned" });
  await expect(dlg).toBeVisible();
  await dlg.getByLabel(/Note/).fill("Good one, after the builder release.");
  await dlg.getByRole("button", { name: "Move" }).click();
  await expect(page.locator(`.ad-col[data-status="planned"] .ad-card[data-idea="${IDEA(1)}"]`)).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "moved to Planned" })).toBeVisible();
  const db = await dump(page);
  expect(db.ideas.find((i) => i.id === IDEA(1))?.status).toBe("planned");
  expect(db.events.filter((e) => e.idea_id === IDEA(1)).at(-1)).toMatchObject({ status: "planned", note: "Good one, after the builder release." });
  await page.goto(`/ideas/${IDEA(1)}`);
  await expect(page.locator(".fb-hist")).toContainText("Good one, after the builder release.");
});

test("GM: the status menu moves an idea; Shipped offers a changelog link, or a draft from the idea", async ({ page }, info) => {
  await signIn(page, "gm@example.com", "/admin/ideas");
  // menu, no note, cancel first
  await page.getByLabel("Move “Level up flow for the builder” to").selectOption("in_progress");
  await expect(page.getByRole("dialog", { name: "Move to In progress" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  expect((await dump(page)).ideas.find((i) => i.id === IDEA(2))?.status).toBe("planned");

  // Shipped: link an existing entry
  await page.getByLabel("Move “Level up flow for the builder” to").selectOption("shipped");
  const dlg = page.getByRole("dialog", { name: "Move to Shipped" });
  await expect(dlg.getByText("Link an existing entry")).toBeVisible();
  await expect(dlg.getByText("Create a draft entry from this idea")).toBeVisible();
  await dlg.getByLabel("Note").fill("Shipped in the builder.");
  await dlg.getByLabel("Link an existing entry").check();
  await dlg.getByLabel("Changelog entry").selectOption("2026-12-05-character-builder");
  await axe(page, "admin ideas move dialog");
  await shot(page, "admin-ideas-move-shipped", info.project.name);
  await dlg.getByRole("button", { name: "Move" }).click();
  await expect(page.locator(`.ad-col[data-status="shipped"] .ad-card[data-idea="${IDEA(2)}"]`)).toBeVisible();
  let db = await dump(page);
  expect(db.ideas.find((i) => i.id === IDEA(2))).toMatchObject({ status: "shipped", changelog_slug: "2026-12-05-character-builder" });
  expect(db.events.filter((e) => e.idea_id === IDEA(2)).at(-1)).toMatchObject({ status: "shipped", note: "Shipped in the builder." });

  // Shipped: create a draft from the idea
  await page.getByLabel("Move “Dark mode for the printed sheet” to").selectOption("shipped");
  const dlg2 = page.getByRole("dialog", { name: "Move to Shipped" });
  await dlg2.getByLabel("Create a draft entry from this idea").check();
  await dlg2.getByRole("button", { name: "Move" }).click();
  const link = page.getByRole("link", { name: "edit the draft" });
  await expect(link).toBeVisible();
  db = await dump(page);
  const draft = db.changelog.find((e) => e.status === "draft");
  expect(draft?.title).toBe("Dark mode for the printed sheet");
  expect(draft?.sections.find((s) => s.kind === "New")?.items).toEqual(["Dark mode for the printed sheet"]);
  expect(db.ideas.find((i) => i.id === IDEA(1))?.changelog_slug).toBe(draft?.slug);
  await link.click();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("Dark mode for the printed sheet");
  // clean up the draft so the public page stays at seven for later tests
  await page.goto("/admin/changelog");
  await page.getByRole("button", { name: "Delete Dark mode for the printed sheet" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete for good" }).click();
  await expect(page.locator(".ad-entry")).toHaveCount(7);
});

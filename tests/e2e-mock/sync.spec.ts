import { expect, test, type Page } from "@playwright/test";

const MOCK = "http://127.0.0.1:54399";
const ME = "11111111-1111-4111-8111-111111111111"; // player@example.com in the mock
const BEA = "33333333-3333-4333-8333-333333333333";
const SHOTS = process.env.SYNC_SHOTS || "";
const uid = (n: number) => `c0c0c0c0-0000-4000-8000-${String(n).padStart(12, "0")}`;
const mk = (id: string, name: string, updated = "2026-12-05T00:00:00.000Z") => ({
  schema: 1, id, created: "2026-12-05T00:00:00.000Z", updated, name, pronouns: "", description: "", level: 1, classId: "guardian", subclassId: "stalwart", featureChoices: {},
  ancestry: { kind: "single", id: "human" }, communityId: "highborne", adjectives: [], traits: { agility: 1, strength: 2, finesse: 1, instinct: 0, presence: 0, knowledge: -1 },
  primaryId: "mace", secondaryId: null, armorId: "leather-armor", potion: "health", classItem: 0, spellFocus: "", gold: "", experiences: [{ name: "A" }, { name: "B" }], domainCardIds: [],
  background: [], connections: [], customEntries: [], dataVersion: "1.1.0",
});
const row = (c: ReturnType<typeof mk>, user_id = ME, extra = {}) => ({ id: c.id, user_id, schema: 1, data_version: c.dataVersion, name: c.name, class_id: c.classId, data: c, portrait_path: null, client_updated: c.updated, deleted_at: null, created_at: c.created, updated_at: c.updated, ...extra });
const accountRows = async (page: Page): Promise<ReturnType<typeof row>[]> => (await (await page.request.get(`${MOCK}/__db`)).json()).characters;
const writes = async (page: Page) => ((await (await page.request.get(`${MOCK}/__log`)).json()) as { method: string; path: string }[]).filter((r) => r.path === "/rest/v1/characters" && r.method !== "GET");

async function seedLocal(page: Page, chars: ReturnType<typeof mk>[]) {
  await page.goto("/builder");
  await page.evaluate((cs) => localStorage.setItem("dhb:characters:v1", JSON.stringify(Object.fromEntries(cs.map((c) => [c.id, c])))), chars);
}
const signIn = async (page: Page, as = "player@example.com") => { await page.goto(`/auth/confirm?token_hash=goodhash&type=email&next=/builder`); await expect(page).toHaveURL(/\/builder$/); void as; };
const shot = async (page: Page, name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${page.viewportSize()!.width}.png`, fullPage: false }); };

test.beforeEach(async ({ page }) => { await page.request.post(`${MOCK}/__reset`); });

test("a: signed in with 3 browser characters: one banner, Save to my account sends all three, the banner goes", async ({ page }) => {
  await seedLocal(page, [mk(uid(1), "Ash"), mk(uid(2), "Briar"), mk(uid(3), "Cole")]);
  await signIn(page);
  const banner = page.getByTestId("save-banner");
  await expect(banner).toContainText("3 characters on this browser aren’t saved to your account.");
  await expect(page.getByTestId("browser-only")).toHaveCount(3);
  await expect(page.getByRole("dialog")).toHaveCount(0); // no dialog opens by itself
  expect(await accountRows(page)).toHaveLength(0); // nothing is sent without the button
  await shot(page, "banner-before");
  await banner.getByRole("button", { name: "Save to my account" }).click();
  await expect(banner).toHaveCount(0);
  await expect(page.getByTestId("browser-only")).toHaveCount(0);
  const rows = await accountRows(page);
  expect(rows.map((r) => r.id).sort()).toEqual([uid(1), uid(2), uid(3)]);
  expect(rows.every((r) => r.user_id === ME && r.deleted_at === null)).toBe(true);
  expect(rows.find((r) => r.id === uid(1))).toMatchObject({ name: "Ash", client_updated: "2026-12-05T00:00:00.000Z", schema: 1 });
  await expect(page.getByTestId("save-note")).toContainText("Saved 3 characters to your account.");
  await shot(page, "banner-after");
  // local copies are kept and marked as synced to this account
  const meta = await page.evaluate(() => JSON.parse(localStorage.getItem("dhb:sync:v1")!));
  expect(Object.values(meta.links).every((l) => (l as { user: string }).user === ME)).toBe(true);
  expect(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("dhb:characters:v1")!)).length)).toBe(3);
  await page.reload();
  await expect(page.getByTestId("saved").locator("li")).toHaveCount(3);
  await expect(page.getByTestId("save-banner")).toHaveCount(0);
});

test("b: a fresh browser, signed in: the account's characters appear (and come back after a reload)", async ({ page }) => {
  for (const c of [mk(uid(11), "Dara"), mk(uid(12), "Eli")]) await page.request.post(`${MOCK}/__seed_characters`, { data: { rows: [row(c)] } });
  await page.request.post(`${MOCK}/__seed_characters`, { data: { rows: [row(mk(uid(13), "Not Mine"), BEA)] } });
  await signIn(page);
  const list = page.getByTestId("saved");
  await expect(list.getByRole("heading", { name: "Dara" })).toBeVisible();
  await expect(list.getByRole("heading", { name: "Eli" })).toBeVisible();
  await expect(list.locator("li")).toHaveCount(2);
  await expect(page.getByTestId("save-banner")).toHaveCount(0);
  await expect(page.getByTestId("browser-only")).toHaveCount(0);
  expect(await writes(page)).toHaveLength(0);
  // opening one on a fresh browser by its address works too
  await page.goto(`/builder/sheet?c=${uid(11)}`);
  await expect(page.getByTestId("sheet")).toContainText("Dara");
});

test("c: an edit is saved in the browser at once and sent to the account about 2 seconds after the last change", async ({ page }) => {
  const c = mk(uid(21), "Fenn");
  await page.request.post(`${MOCK}/__seed_characters`, { data: { rows: [row(c)] } });
  await signIn(page);
  await expect(page.getByTestId("saved").getByRole("heading", { name: "Fenn" })).toBeVisible();
  await page.goto(`/builder/edit?c=${uid(21)}&step=background`);
  const name = page.getByLabel("Name", { exact: true });
  await name.fill("Fenn the Bold");
  await expect.poll(() => page.evaluate((id) => JSON.parse(localStorage.getItem("dhb:characters:v1")!)[id].name, uid(21))).toBe("Fenn the Bold");
  expect((await writes(page)).length).toBe(0); // the 2 s wait has not passed
  await expect.poll(async () => (await accountRows(page))[0].name, { timeout: 8000 }).toBe("Fenn the Bold");
  expect((await accountRows(page))[0]).toMatchObject({ id: uid(21), user_id: ME });
  await name.fill("Fenn the Bolder"); await name.fill("Fenn the Boldest");
  await expect.poll(async () => (await accountRows(page))[0].name, { timeout: 8000 }).toBe("Fenn the Boldest");
  expect((await writes(page)).length).toBe(2); // two quick edits made one upload
});

test("d: signed out: no banner, no markers, nothing sent, the list is as it was", async ({ page }) => {
  await seedLocal(page, [mk(uid(31), "Gale"), mk(uid(32), "Hale")]);
  await page.reload();
  await expect(page.getByTestId("saved").locator("li")).toHaveCount(2);
  await expect(page.getByTestId("save-banner")).toHaveCount(0);
  await expect(page.getByTestId("browser-only")).toHaveCount(0);
  await expect(page.getByText("Your characters stay in this browser.")).toBeVisible();
  await page.goto(`/builder/edit?c=${uid(31)}&step=background`);
  await page.getByLabel("Name", { exact: true }).fill("Gale II");
  await page.waitForTimeout(2600);
  expect(await writes(page)).toHaveLength(0);
  expect(await page.evaluate(() => localStorage.getItem("dhb:sync:v1"))).toBeNull();
});

test("e: a failed upload shows Try again, the browser copy stays, and Try again sends it", async ({ page }) => {
  await seedLocal(page, [mk(uid(41), "Ivo"), mk(uid(42), "Jun")]);
  await signIn(page);
  await expect(page.getByTestId("save-banner")).toContainText("2 characters");
  await page.request.post(`${MOCK}/__fail_characters`, { data: { n: 1 } }); // the first upload fails, the second goes through
  await page.getByRole("button", { name: "Save to my account" }).click();
  await expect(page.getByTestId("failed")).toHaveCount(1);
  await expect(page.getByTestId("save-note")).toContainText("1 could not be saved");
  await expect(page.getByTestId("save-banner")).toContainText("1 character on this browser isn’t saved to your account.");
  expect(await accountRows(page)).toHaveLength(1);
  expect(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("dhb:characters:v1")!)).length)).toBe(2);
  await page.getByTestId("failed").getByRole("button", { name: /Try again/ }).click();
  await expect(page.getByTestId("failed")).toHaveCount(0);
  await expect(page.getByTestId("save-banner")).toHaveCount(0);
  expect(await accountRows(page)).toHaveLength(2);
});

test("an id that belongs to another account gets a new id; another account's characters on this browser are hidden and not offered", async ({ page }) => {
  await page.request.post(`${MOCK}/__seed_characters`, { data: { rows: [row(mk(uid(51), "Taken"), BEA)] } });
  await seedLocal(page, [mk(uid(51), "Taken"), mk(uid(52), "Kit"), mk(uid(53), "Theirs")]);
  await page.evaluate((id) => localStorage.setItem("dhb:sync:v1", JSON.stringify({ links: { [id]: { user: "someone-else", at: "2026-12-05T00:00:00.000Z" } }, deletes: {} })), uid(53));
  await signIn(page);
  await expect(page.getByTestId("save-banner")).toContainText("2 characters"); // not the third
  await expect(page.getByTestId("saved").getByRole("heading", { name: "Theirs" })).toHaveCount(0);
  await page.getByRole("button", { name: "Save to my account" }).click();
  await expect(page.getByTestId("save-banner")).toHaveCount(0);
  const mine = (await accountRows(page)).filter((r) => r.user_id === ME);
  expect(mine.map((r) => r.name).sort()).toEqual(["Kit", "Taken"]);
  expect(mine.find((r) => r.name === "Taken")!.id).not.toBe(uid(51));
  expect((await accountRows(page)).find((r) => r.id === uid(51))!.user_id).toBe(BEA); // theirs untouched
  expect((await accountRows(page)).some((r) => r.name === "Theirs")).toBe(false); // never uploaded
});

test("deleting while signed in deletes in the account (soft), and a conflict keeps both", async ({ page }) => {
  const a = mk(uid(61), "Lark", "2026-12-05T00:00:00.000Z");
  await page.request.post(`${MOCK}/__seed_characters`, { data: { rows: [row(a), row(mk(uid(62), "Moss"))] } });
  await signIn(page);
  await expect(page.getByTestId("saved").locator("li")).toHaveCount(2);
  await page.getByRole("button", { name: /^Delete/ }).first().click();
  await page.getByRole("button", { name: "Delete for good" }).click();
  await expect.poll(async () => (await accountRows(page)).filter((r) => r.deleted_at).length).toBe(1);
  await expect(page.getByTestId("saved").locator("li")).toHaveCount(1);
  // both changed since the last sync: edit here (offline from the account's view) and in the account, then load
  const keep = (await accountRows(page)).find((r) => !r.deleted_at)!;
  const local = await page.evaluate(() => JSON.parse(localStorage.getItem("dhb:characters:v1")!));
  local[keep.id].name = "Here"; local[keep.id].updated = "2026-12-06T10:00:00.000Z";
  await page.evaluate((l) => localStorage.setItem("dhb:characters:v1", JSON.stringify(l)), local);
  await page.request.post(`${MOCK}/__seed_characters`, { data: { rows: [] } });
  await page.request.post(`${MOCK}/__edit_character`, { data: { id: keep.id, name: "There", updated: "2026-12-06T09:00:00.000Z" } });
  await page.reload();
  await expect(page.getByTestId("saved").getByRole("heading", { name: "Here", exact: true })).toBeVisible();
  await expect(page.getByTestId("saved").getByRole("heading", { name: /^There \(copy from 2026-12-06\)$/ })).toBeVisible();
});

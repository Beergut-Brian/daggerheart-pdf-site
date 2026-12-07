import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import subclasses from "../../app/data/daggerheart/subclasses.json";
import adjectives from "../../app/data/daggerheart/community-adjectives.json";
import { desktopOnly } from "./desktop-only";

desktopOnly(); // logic only: not repeated on the phone

const SHOTS = process.env.BUILDER_SHOTS;
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.waitForTimeout(150);
  const w = test.info().project.name === "phone-390" ? "390" : "1440";
  await page.screenshot({ path: path.join(SHOTS, `${name}-${w}.png`), fullPage: true });
  await page.screenshot({ path: path.join(SHOTS, `${name}-${w}-first.png`) }); // the first screenful
};
const sub = (classId: string) => (subclasses as { id: string; classId: string }[]).find((s) => s.classId === classId)!.id;
const mk = (id: string, over: Record<string, unknown> = {}) => ({
  schema: 1, id, created: "2026-12-05T00:00:00.000Z", updated: "2026-12-05T00:00:00.000Z", name: id, pronouns: "", description: "", level: 1, classId: "bard", subclassId: sub("bard"), featureChoices: {},
  ancestry: { kind: "single", id: "human" }, communityId: "highborne", adjectives: [], traits: { agility: null, strength: null, finesse: null, instinct: null, presence: null, knowledge: null },
  primaryId: "rapier", secondaryId: null, armorId: "gambeson-armor", potion: "health", classItem: 0, spellFocus: "", gold: "", experiences: [{ text: "Busker" }, { text: "Cook" }], domainCardIds: [],
  background: [], connections: [], customEntries: [], dataVersion: "1.2.0", ...over,
});
async function seed(page: Page, ...cs: ReturnType<typeof mk>[]) {
  await page.goto("/builder");
  await page.evaluate((list) => localStorage.setItem("dhb:characters:v1", JSON.stringify(Object.fromEntries(list.map((c) => [c.id, c])))), cs);
}
const sheet = (page: Page) => page.getByTestId("sheet");

test.describe("L1C", () => {
  test("suggested traits: 'Use suggested' fills all six, the player can change them after", async ({ page }) => {
    await seed(page, mk("b1"));
    await page.goto("/builder/edit?c=b1&step=traits");
    const box = page.getByTestId("suggested-traits");
    await expect(box.getByText("Class guide p.2")).toBeVisible();
    await expect(box.locator('[data-sug="presence"]')).toContainText("+2");
    await shot(page, "traits-suggested");
    await box.getByRole("button", { name: "Use suggested traits for Bard" }).click();
    await shot(page, "traits-after-use-suggested");
    const want: Record<string, string> = { agility: "0", strength: "−1", finesse: "+1", instinct: "0", presence: "+2", knowledge: "+1" };
    for (const [t, v] of Object.entries(want)) await expect(page.locator(`[data-trait="${t}"]`)).toHaveText(v);
    // change one afterwards: clear Presence, put +1 into it (values left: +2 is free, take it)
    await page.locator('[data-trait="presence"]').click();
    await expect(page.locator('[data-trait="presence"]')).toHaveText("–");
    await page.locator('[data-val="2"]').first().click();
    await page.locator('[data-trait="agility"]').click(); // replace Agility 0 with +2
    await expect(page.locator('[data-trait="agility"]')).toHaveText("+2");
    await page.reload();
    await expect(page.locator('[data-trait="agility"]')).toHaveText("+2");
    await expect(page.locator('[data-trait="finesse"]')).toHaveText("+1");
  });

  test("a Hope and Fear class gets no suggestion and says so", async ({ page }) => {
    await seed(page, mk("w1", { classId: "witch", subclassId: sub("witch") }));
    await page.goto("/builder/edit?c=w1&step=traits");
    await shot(page, "traits-no-suggestion-hf-class");
    const box = page.getByTestId("suggested-traits");
    await expect(box).toContainText("print no suggested traits for Witch");
    await expect(box.getByRole("button", { name: /Use suggested/ })).toHaveCount(0);
  });

  test("equipment step shows the guide's gear only as a hint, nothing is filled", async ({ page }) => {
    await seed(page, mk("b2", { primaryId: null, armorId: null }));
    await page.goto("/builder/edit?c=b2&step=equipment");
    await expect(page.getByTestId("gear-hint")).toContainText("Rapier, with a Small Dagger, and Gambeson Armor");
    await expect(page.getByRole("radio", { name: /^Rapier/ })).toHaveAttribute("aria-checked", "false");
    await expect(page.getByRole("radio", { name: /^Gambeson Armor/ })).toHaveAttribute("aria-checked", "false");
    await shot(page, "equipment-hint");
  });

  test("community adjectives: tick, roll d6, they print on the sheet; changing community clears them", async ({ page }) => {
    await seed(page, mk("a1", { communityId: "seaborne" }));
    await page.goto("/builder/edit?c=a1&step=heritage");
    const box = page.getByTestId("adjectives");
    await expect(box.locator("[data-adj]")).toHaveCount(6);
    await box.locator('[data-adj="fierce"]').click();
    await expect(box.locator('[data-adj="fierce"]')).toHaveAttribute("aria-pressed", "true");
    await box.getByTestId("adj-roll").click();
    const said = (await box.getByTestId("adj-rolled").textContent()) ?? "";
    const m = /You rolled a (\d): (\w+)\./.exec(said)!;
    const list = adjectives.find((a) => a.communityId === "seaborne")!.adjectives;
    expect(list[Number(m[1]) - 1]).toBe(m[2]); // book order position
    await expect(box.locator(`[data-adj="${m[2]}"]`)).toHaveAttribute("aria-pressed", "true");
    await shot(page, "heritage-adjectives");
    await page.goto("/builder/sheet?c=a1");
    await shot(page, "sheet-adjectives");
    await expect(sheet(page).locator("p", { hasText: "Described as:" })).toContainText("fierce");
    await expect(sheet(page).locator("p", { hasText: "Described as:" })).toContainText(m[2]);
    // another community: the ticks are cleared
    await page.goto("/builder/edit?c=a1&step=heritage");
    await page.getByRole("radio", { name: /^Highborne/ }).click();
    await expect(page.getByTestId("adjectives").locator('[aria-pressed="true"]')).toHaveCount(0);
  });

  test("roll d6 follows the dice: every face maps to its position", async ({ page }) => {
    await seed(page, mk("a2", { communityId: "warborne" }));
    await page.goto("/builder/edit?c=a2&step=heritage");
    const list = adjectives.find((a) => a.communityId === "warborne")!.adjectives;
    for (const [face, r] of [[1, 0], [6, 0.99]] as const) {
      await page.evaluate((x) => { Math.random = () => x; }, r);
      await page.getByTestId("adj-roll").click();
      await expect(page.getByTestId("adj-rolled")).toHaveText(`You rolled a ${face}: ${list[face - 1]}.`);
    }
  });

  test("transformation: optional, one at most, marked GM permission, on review and the sheet with its cite chip", async ({ page }) => {
    await seed(page, mk("t1"));
    await page.goto("/builder/edit?c=t1&step=heritage");
    await expect(page.getByRole("radio", { name: /^No transformation/ })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByText(/needs your GM's permission/).first()).toBeVisible();
    await page.getByRole("radio", { name: /^Vampire/ }).click();
    await expect(page.getByRole("radio", { name: /^Vampire/ })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByRole("radio", { name: /^Demigod/ })).toHaveAttribute("aria-checked", "false");
    await shot(page, "heritage-transformation");
    await page.getByRole("radio", { name: /^Werewolf/ }).click();
    await expect(page.locator('[role=radio][aria-checked=true]', { hasText: /Werewolf|Vampire/ })).toHaveCount(1);
    await page.getByRole("radio", { name: /^Vampire/ }).click();
    await page.goto("/builder/edit?c=t1&step=review");
    await shot(page, "review-transformation");
    await expect(page.getByText(/Vampire \(transformation, needs GM permission\)/)).toBeVisible();
    await expect(page.getByText(/needs your GM's permission/).first()).toBeVisible(); // warning, not an error
    await page.goto("/builder/sheet?c=t1");
    await shot(page, "sheet-transformation");
    const t = page.getByTestId("sheet-transformation");
    await expect(t).toContainText("Fangs"); await expect(t).toContainText("Feed"); await expect(page.getByRole("heading", { name: /Transformation · Vampire · needs GM permission/ })).toBeVisible();
    await expect(sheet(page).locator("section", { has: t }).locator("a.cite")).toHaveAttribute("href", "/resources/hope-and-fear?p=40"); // Vampire: printed p.39, pdf 40
  });

  test("Seaborne 'Know the Tide' token track on the sheet: room for one token at level 1, none for other communities", async ({ page }) => {
    await seed(page, mk("s1", { communityId: "seaborne" }), mk("s2", { communityId: "highborne" }));
    await page.goto("/builder/sheet?c=s1");
    const track = page.getByTestId("tide-track");
    await expect(track).toHaveAttribute("data-max", "1");
    await expect(track.locator(".hsg-pip")).toHaveCount(1);
    await expect(sheet(page).getByText(/Know the Tide/).first()).toBeVisible();
    await expect(sheet(page).locator("a.cite[href*='core-rulebook?p=78']").first()).toBeVisible();
    await shot(page, "sheet-seaborne");
    await page.goto("/builder/sheet?c=s2");
    await expect(page.getByTestId("tide-track")).toHaveCount(0);
  });

  test("share link and export carry the transformation; a link made before L1C still loads", async ({ page }) => {
    const c = mk("x1", { transformationId: "ghost", adjectives: ["amiable"] });
    await seed(page, c);
    await page.goto("/builder/sheet?c=x1");
    await expect(page.getByTestId("sheet-transformation")).toContainText("Ephemeral");
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export file" }).click()]);
    const txt = fs.readFileSync((await dl.path())!, "utf8");
    expect(JSON.parse(txt).transformationId).toBe("ghost");
    // build a share fragment in the page, open it in a clean context
    const hash = await page.evaluate(async (ch) => {
      const bytes = new TextEncoder().encode(JSON.stringify(ch));
      const w = new CompressionStream("deflate-raw"); const wr = w.writable.getWriter(); void wr.write(bytes); void wr.close();
      const u = new Uint8Array(await new Response(w.readable).arrayBuffer());
      let s = ""; for (const b of u) s += String.fromCharCode(b);
      return "z1." + btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    }, c);
    const ctx = await page.context().browser()!.newContext({ viewport: page.viewportSize()! });
    const p2 = await ctx.newPage();
    await p2.goto(`/builder/sheet#s=${hash}`);
    await expect(p2.getByTestId("sheet-transformation")).toContainText("Ephemeral");
    // an old link: the same character without the field
    const old = { ...c } as Record<string, unknown>; delete old.transformationId;
    const oldHash = await page.evaluate(async (ch) => {
      const bytes = new TextEncoder().encode(JSON.stringify(ch));
      const w = new CompressionStream("deflate-raw"); const wr = w.writable.getWriter(); void wr.write(bytes); void wr.close();
      const u = new Uint8Array(await new Response(w.readable).arrayBuffer());
      let s = ""; for (const b of u) s += String.fromCharCode(b);
      return "z1." + btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    }, old);
    await p2.goto(`/builder/sheet#s=${oldHash}`);
    await expect(p2.getByTestId("sheet")).toBeVisible();
    await expect(p2.getByTestId("sheet-transformation")).toHaveCount(0);
    await ctx.close();
  });
});

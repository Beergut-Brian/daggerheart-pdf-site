import { afterEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import { checkDraft, draftOf, entryOf, makeSlug, saveEntry, toAdminEntries, toSections, type Draft } from "../../app/lib/changelog/admin";
import { getChangelog } from "../../app/lib/changelog/db";
import { loadChangelog } from "../../app/lib/changelog/load";
import { parseEntryFile, run } from "../../scripts/ideas-admin.mjs";

const ID = "3f2a9c1e-5b7d-4e08-9a41-0c6d2b8e7f10";
const draft = (over: Partial<Draft> = {}): Draft => ({ date: "2026-12-07", title: "Dice", version: "", summary: "Better dice.", items: { New: ["One"], Improved: [], Fixed: [] }, ...over });

describe("slugs", () => {
  it("makes the address from the date and title, and avoids a clash", () => {
    expect(makeSlug("2026-12-07", "Dice that roll better!")).toBe("2026-12-07-dice-that-roll-better");
    expect(makeSlug("2026-12-07", "Café & crème")).toBe("2026-12-07-cafe-creme");
    expect(makeSlug("2026-12-07", "!!!")).toBe("2026-12-07");
    expect(makeSlug("2026-12-07", "Dice", ["2026-12-07-dice", "2026-12-07-dice-2"])).toBe("2026-12-07-dice-3");
    expect(makeSlug("2026-12-07", "word ".repeat(30)).length).toBeLessThanOrEqual(100);
    expect(makeSlug("2026-12-07", "word ".repeat(30))).toMatch(/^\d{4}-\d{2}-\d{2}(-[a-z0-9]+)*$/);
  });
});

describe("the editor's checks", () => {
  it("accepts a good draft and refuses the usual mistakes in plain words", () => {
    expect(checkDraft(draft())).toBeNull();
    expect(checkDraft(draft({ date: "" }))).toMatch(/date/i);
    expect(checkDraft(draft({ title: "  " }))).toMatch(/title/i);
    expect(checkDraft(draft({ summary: "" }))).toMatch(/summary/i);
    expect(checkDraft(draft({ items: { New: [], Improved: [], Fixed: [] } }))).toMatch(/at least one item/);
    expect(checkDraft(draft({ items: { New: ["ok", " "], Improved: [], Fixed: [] } }))).toMatch(/New item is empty/);
    expect(checkDraft(draft({ items: { New: ["x".repeat(401)], Improved: [], Fixed: [] } }))).toMatch(/400/);
    expect(checkDraft(draft({ title: "t".repeat(141) }))).toMatch(/140/);
  });
  it("sends the items in order, grouped, trimmed, without empty groups", () => {
    expect(toSections(draft({ items: { New: [" a ", "b"], Improved: [], Fixed: ["c"] } }))).toEqual([{ kind: "New", items: ["a", "b"] }, { kind: "Fixed", items: ["c"] }]);
  });
  it("round-trips an entry through the form and into the preview shape", () => {
    const e = loadChangelog()[0];
    const d = draftOf(e);
    expect(d.items.New.length).toBeGreaterThan(0);
    const back = entryOf(e.slug, d, []);
    expect(back.sections).toEqual(e.sections);
    expect(back.title).toBe(e.title);
  });
  it("saves through the one atomic function, with the new/replace flag", async () => {
    const rpc = vi.fn(() => Promise.resolve({ data: null, error: null }));
    const r = await saveEntry({ rpc } as never, "2026-12-07-dice", true, draft({ version: " v2 " }), "draft");
    expect(r.ok).toBe(true);
    expect(rpc).toHaveBeenCalledWith("gm_save_changelog", { p_slug: "2026-12-07-dice", p_new: true, p_date: "2026-12-07", p_title: "Dice", p_version: "v2", p_summary: "Better dice.", p_status: "draft", p_sections: [{ kind: "New", items: ["One"] }] });
  });
  it("turns a database refusal into plain words", async () => {
    const rpc = () => Promise.resolve({ data: null, error: { message: "an entry with this address already exists", code: "23505" } });
    expect(await saveEntry({ rpc } as never, "x", true, draft(), "draft")).toEqual({ ok: false, message: expect.stringMatching(/already exists/) });
    const denied = () => Promise.resolve({ data: null, error: { message: "not allowed", code: "42501" } });
    expect((await saveEntry({ rpc: denied } as never, "x", false, draft(), "draft")).ok).toBe(false);
  });
  it("reads list_changelog rows", () => {
    const rows = [{ slug: "2026-12-06-a", entry_date: "2026-12-06", title: "A", version: null, summary: "S", status: "draft", published_at: null, updated_at: "2026-12-06T10:00:00Z", sections: [{ kind: "New", items: [{ text: "t", ideas: [] }] }], ideas: [{ id: ID, title: "Idea", hidden: true }] }];
    expect(toAdminEntries(rows)[0]).toMatchObject({ slug: "2026-12-06-a", date: "2026-12-06", status: "draft", sections: [{ kind: "New", items: [{ text: "t", ideas: [] }] }], ideas: [{ id: ID, title: "Idea", hidden: true }] });
    expect(toAdminEntries(null)).toEqual([]);
  });
});

describe("the public changelog read", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  it("with accounts off, shows the notes built from content/changelog", async () => {
    expect((await getChangelog()).map((e) => e.slug)).toEqual(loadChangelog().map((e) => e.slug));
  });
  it("asks the database for published entries only and uses the answer", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.test");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_x");
    const f = vi.fn(() => Promise.resolve(new Response(JSON.stringify([{ slug: "2026-12-07-z", entry_date: "2026-12-07", title: "Z", version: null, summary: "S", sections: [], ideas: [] }]))));
    vi.stubGlobal("fetch", f);
    const got = await getChangelog();
    expect(got.map((e) => e.slug)).toEqual(["2026-12-07-z"]);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit & { next?: { tags?: string[] } }];
    expect(url).toBe("https://x.supabase.test/rest/v1/rpc/list_changelog");
    expect(init.body).toBe("{}"); // no p_include_drafts: drafts are never asked for here
    expect(init.next?.tags).toContain("changelog");
    expect(JSON.stringify(init.headers)).not.toMatch(/authorization/i); // signed-out read: the page is cached for everyone
  });
  it("falls back to the built notes when the database errors or the function is missing", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.test");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_x");
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response("{}", { status: 404 }))));
    expect(await getChangelog()).toHaveLength(7);
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("down"))));
    expect(await getChangelog()).toHaveLength(7);
  });
});

describe("ideas-admin changelog commands", () => {
  function fakeDb(rows: Record<string, unknown[]> = {}) {
    const log: { table: string; op: string; arg?: unknown }[] = [];
    const from = (table: string) => {
      const make = (op: string, arg?: unknown) => {
        log.push({ table, op, arg });
        const res = { data: rows[table] ?? [{ id: ID }], error: null };
        const c: Record<string, unknown> = {};
        for (const k of ["eq", "in", "select", "order", "limit"]) c[k] = () => c;
        c.maybeSingle = () => Promise.resolve({ data: (rows[table] ?? [])[0] ?? null, error: null });
        c.then = (a: (v: unknown) => unknown, b?: (e: unknown) => unknown) => Promise.resolve(res).then(a, b);
        return c;
      };
      return { select: (a: unknown) => make("select", a), update: (a: unknown) => make("update", a), insert: (a: unknown) => make("insert", a), delete: () => make("delete") };
    };
    return { db: { from }, log };
  }
  const tmp = (obj: unknown) => { const p = `${fs.mkdtempSync("/tmp/cl-")}/entry.json`; fs.writeFileSync(p, JSON.stringify(obj)); return p; };
  const good = { date: "2026-12-07", title: "Dice that roll better", summary: "Faster dice.", sections: [{ kind: "Fixed", items: ["a"] }, { kind: "New", items: ["b", { text: "c" }] }] };

  it("lists entries with their state", async () => {
    const { db } = fakeDb({ changelog_entries: [{ slug: "2026-12-07-a", status: "draft", entry_date: "2026-12-07", title: "A" }, { slug: "2026-12-06-b", status: "published", entry_date: "2026-12-06", title: "B" }] });
    const o: string[] = [];
    expect(await run(["changelog", "list"], db, (s: string) => o.push(s))).toBe(0);
    expect(o.join("\n")).toMatch(/2026-12-07-a\s+DRAFT/);
    expect(o.join("\n")).toMatch(/2026-12-06-b\s+published/);
  });
  it("adds a draft from a JSON file, items in order, and never publishes", async () => {
    const { db, log } = fakeDb({ changelog_entries: [] });
    const o: string[] = [];
    expect(await run(["changelog", "add", tmp(good)], db, (s: string) => o.push(s))).toBe(0);
    expect(log.find((l) => l.op === "insert" && l.table === "changelog_entries")?.arg).toMatchObject({ slug: "2026-12-07-dice-that-roll-better", status: "draft", version: null });
    expect(log.find((l) => l.table === "changelog_items")?.arg).toEqual([
      { entry_slug: "2026-12-07-dice-that-roll-better", kind: "New", position: 0, text: "b" },
      { entry_slug: "2026-12-07-dice-that-roll-better", kind: "New", position: 1, text: "c" },
      { entry_slug: "2026-12-07-dice-that-roll-better", kind: "Fixed", position: 0, text: "a" },
    ]);
    expect(o[0]).toContain("Added draft");
  });
  it("refuses a bad file without touching the database", async () => {
    const { db, log } = fakeDb();
    const o: string[] = [];
    expect(await run(["changelog", "add", tmp({ ...good, date: "6 Dec" })], db, (s: string) => o.push(s))).toBe(1);
    expect(await run(["changelog", "add", tmp({ ...good, sections: [] })], db, (s: string) => o.push(s))).toBe(1);
    expect(await run(["changelog", "add", "/nonexistent.json"], db, (s: string) => o.push(s))).toBe(1);
    expect(log).toHaveLength(0);
    expect(() => parseEntryFile(JSON.stringify({ ...good, sections: [{ kind: "Broken", items: ["x"] }] }))).toThrow(/New, Improved or Fixed/);
  });
  it("publishes, unpublishes and links, checking the entry exists", async () => {
    const { db, log } = fakeDb({ changelog_entries: [{ slug: "2026-12-07-a", published_at: null }] });
    expect(await run(["changelog", "publish", "2026-12-07-a"], db, () => {})).toBe(0);
    expect(log.find((l) => l.op === "update")?.arg).toMatchObject({ status: "published" });
    expect(await run(["changelog", "unpublish", "2026-12-07-a"], db, () => {})).toBe(0);
    expect(log.filter((l) => l.op === "update").at(-1)?.arg).toMatchObject({ status: "draft" });
    expect(await run(["changelog", "link", ID, "2026-12-07-a"], db, () => {})).toBe(0);
    expect(log.filter((l) => l.table === "ideas").at(-1)?.arg).toMatchObject({ changelog_slug: "2026-12-07-a" });
    expect(await run(["changelog", "link", ID, "-"], db, () => {})).toBe(0);
    const none = fakeDb({ changelog_entries: [] });
    expect(await run(["changelog", "publish", "2026-12-07-zzz"], none.db, () => {})).toBe(1);
    expect(await run(["changelog", "link", ID, "2026-12-07-zzz"], none.db, () => {})).toBe(1);
    expect(await run(["changelog", "link", "nope", "2026-12-07-a"], none.db, () => {})).toBe(1);
  });
  it("never prints the key", () => {
    const src = fs.readFileSync("scripts/ideas-admin.mjs", "utf8");
    expect(src).not.toMatch(/console\.(log|error)\([^)]*\bkey\b/);
  });
});

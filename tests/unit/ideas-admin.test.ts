import { describe, expect, it, vi } from "vitest";
import { parseStatus, run } from "../../scripts/ideas-admin.mjs";

const ID = "3f2a9c1e-5b7d-4e08-9a41-0c6d2b8e7f10";
function fakeDb(rowsByTable: Record<string, unknown[]> = {}, error: { message: string } | null = null) {
  const log: { table: string; op: string; arg?: unknown }[] = [];
  const from = (table: string) => {
    const make = (op: string, arg?: unknown) => {
      log.push({ table, op, arg });
      const res = { data: rowsByTable[table] ?? [{ id: ID }], error };
      const c: Record<string, unknown> = {};
      for (const k of ["eq", "in", "select", "order", "limit"]) c[k] = () => c;
      c.then = (a: (v: unknown) => unknown, b?: (e: unknown) => unknown) => Promise.resolve(res).then(a, b);
      return c;
    };
    return { select: (a: unknown) => make("select", a), update: (a: unknown) => make("update", a), insert: (a: unknown) => make("insert", a) };
  };
  return { db: { from }, log };
}
const lines = () => { const o: string[] = []; return { o, out: (s: string) => o.push(s) }; };

describe("ideas-admin", () => {
  it("parses statuses in words or ids", () => {
    expect(parseStatus("In progress")).toBe("in_progress");
    expect(parseStatus("Next")).toBe("next");
    expect(parseStatus("not-planned")).toBe("not_planned");
    expect(parseStatus("done")).toBeNull();
  });
  it("lists new ideas with votes and comments", async () => {
    const { db } = fakeDb({ ideas: [{ id: ID, title: "Dark mode", status: "new", hidden: false, created_at: "2026-12-06T10:00:00Z" }], idea_votes: [{ idea_id: ID }, { idea_id: ID }], idea_comments: [] });
    const { o, out } = lines();
    expect(await run(["list"], db, out)).toBe(0);
    expect(o.join("\n")).toContain("2 votes  0 comments");
    expect(o.join("\n")).toContain("Dark mode");
  });
  it("sets a status with a note and records the history", async () => {
    const { db, log } = fakeDb();
    const { o, out } = lines();
    expect(await run(["status", ID, "in", "progress", "Started", "today"], db, out)).toBe(0);
    expect(log.find((l) => l.table === "ideas")?.arg).toMatchObject({ status: "in_progress" });
    expect(log.find((l) => l.table === "idea_status_events")?.arg).toEqual({ idea_id: ID, status: "in_progress", note: "Started today" });
    expect(o[0]).toContain("In progress");
  });
  it("hides, unhides, links and clears", async () => {
    for (const [args, expected] of [[["hide", ID], { hidden: true }], [["unhide", ID], { hidden: false }], [["link", ID, "2026-12-06-x"], { changelog_slug: "2026-12-06-x" }], [["link", ID, "-"], { changelog_slug: null }], [["hide-comment", ID], { hidden: true }]] as const) {
      const { db, log } = fakeDb();
      expect(await run([...args], db, () => {})).toBe(0);
      expect(log[0].arg).toMatchObject(expected);
    }
  });
  it("refuses bad input without touching the database", async () => {
    const { db, log } = fakeDb();
    const sink = vi.fn();
    for (const args of [["status", "x", "planned"], ["status", ID, "done"], ["hide", "nope"], ["link", ID, "../x"], ["list", "weird"]]) {
      expect(await run(args, db, sink)).toBe(1);
    }
    expect(log).toHaveLength(0);
  });
  it("says so when no row matches or the database errors", async () => {
    const { o, out } = lines();
    expect(await run(["hide", ID], fakeDb({ ideas: [] }).db, out)).toBe(1);
    expect(o[0]).toMatch(/no such idea/);
    expect(await run(["hide", ID], fakeDb({}, { message: "boom" }).db, out)).toBe(1);
  });
  it("never mentions the key in what it prints", async () => {
    const src = (await import("node:fs")).readFileSync("scripts/ideas-admin.mjs", "utf8");
    expect(src).not.toMatch(/(console\.\w+|out)\([^)]*(\$\{key\}|\bkey\b\s*[,)])/);
  });
});

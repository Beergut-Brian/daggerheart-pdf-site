import { describe, expect, it, vi } from "vitest";
import { addComment, checkComment, checkIdea, checkName, deleteComment, editIdea, friendly, getIdea, gm, listIdeas, setVote, submitIdea, type Db } from "../../app/lib/feedback/api";
import { STATUSES, STATUS_LABEL } from "../../app/lib/feedback/types";

const ok = (data: unknown) => Promise.resolve({ data, error: null });
const err = (message: string, code?: string) => Promise.resolve({ data: null, error: { message, code } });
/** A chainable stand-in for a PostgREST builder: awaiting it (or .single()) gives the result. */
function chain(result: Promise<{ data: unknown; error: unknown }>) {
  const c: Record<string, unknown> = {};
  for (const k of ["eq", "select"]) c[k] = vi.fn(() => c);
  c.single = vi.fn(() => result); c.maybeSingle = vi.fn(() => result);
  c.then = (a: (v: unknown) => unknown, b?: (e: unknown) => unknown) => result.then(a, b);
  return c;
}
function mockDb(result: Promise<{ data: unknown; error: unknown }> = ok([])) {
  const calls: { fn: string; args?: unknown }[] = [];
  const table = (name: string) => ({
    insert: vi.fn((row) => { calls.push({ fn: `${name}.insert`, args: row }); return chain(result); }),
    update: vi.fn((row) => { calls.push({ fn: `${name}.update`, args: row }); return chain(result); }),
    delete: vi.fn(() => { calls.push({ fn: `${name}.delete` }); return chain(result); }),
    select: vi.fn(() => chain(result)),
  });
  const db = { rpc: vi.fn((fn, args) => { calls.push({ fn, args }); return result; }), from: vi.fn(table) } as unknown as Db;
  return { db, calls };
}

describe("validation", () => {
  it("idea: title up to 120, description up to 4,000, neither empty", () => {
    expect(checkIdea("a".repeat(120), "b".repeat(4000))).toBeNull();
    expect(checkIdea("", "x")).toMatch(/title/);
    expect(checkIdea("   ", "x")).toMatch(/title/);
    expect(checkIdea("a".repeat(121), "x")).toMatch(/120/);
    expect(checkIdea("t", "")).toMatch(/little/);
    expect(checkIdea("t", "b".repeat(4001))).toMatch(/4,000/);
  });
  it("comment: 1 to 2,000", () => {
    expect(checkComment("hi")).toBeNull();
    expect(checkComment("  ")).not.toBeNull();
    expect(checkComment("c".repeat(2001))).toMatch(/2,000/);
  });
  it("display name: 1 to 60, never an email", () => {
    expect(checkName("Ada")).toBeNull();
    expect(checkName("")).not.toBeNull();
    expect(checkName("n".repeat(61))).not.toBeNull();
    expect(checkName("ada@example.com")).toMatch(/not an email/);
  });
  it("every status has a label; the six are New, Planned, Next, In progress, Shipped, Not planned", () => {
    expect(STATUSES.map((s) => STATUS_LABEL[s])).toEqual(["New", "Planned", "Next", "In progress", "Shipped", "Not planned"]);
  });
});

describe("friendly errors", () => {
  it("turns the database's refusals into plain words", () => {
    expect(friendly({ message: "idea limit reached for today" })).toMatch(/10 requests/);
    expect(friendly({ message: "comment limit reached for today" })).toMatch(/50 comments/);
    expect(friendly({ message: "set a display name first" })).toMatch(/display name/);
    expect(friendly({ message: "x", code: "42501" })).toMatch(/not allowed/);
    expect(friendly({ message: "boom" })).toMatch(/Something went wrong/);
  });
});

describe("reads", () => {
  it("list_ideas gets the filters in the database's words and returns numbers", async () => {
    const { db, calls } = mockDb(ok([{ id: "1", status: "planned", vote_count: "3", comment_count: "2", total: "7" }]));
    const r = await listIdeas(db, { search: " dark ", statuses: ["planned"], sort: "newest" });
    expect(calls[0]).toEqual({ fn: "list_ideas", args: { p_search: "dark", p_statuses: ["planned"], p_sort: "newest", p_limit: 50, p_offset: 0, p_include_hidden: false } });
    expect(r.ok && r.value.total).toBe(7);
    expect(r.ok && r.value.rows[0]).toMatchObject({ vote_count: 3, comment_count: 2 });
  });
  it("an empty search and 'all' send nulls", async () => {
    const { db, calls } = mockDb();
    await listIdeas(db, { search: "  ", statuses: [] });
    expect(calls[0].args).toMatchObject({ p_search: null, p_statuses: null, p_sort: "votes" });
  });
  it("get_idea: a non-id never reaches the database", async () => {
    const { db, calls } = mockDb();
    expect(await getIdea(db, "../etc")).toEqual({ ok: true, value: null });
    expect(calls).toHaveLength(0);
  });
  it("an unknown status from the database reads as New", async () => {
    const { db } = mockDb(ok([{ id: "3f2a9c1e-5b7d-4e08-9a41-0c6d2b8e7f10", status: "weird" }]));
    const r = await getIdea(db, "3f2a9c1e-5b7d-4e08-9a41-0c6d2b8e7f10");
    expect(r.ok && r.value?.status).toBe("new");
  });
  it("a database error becomes a message, not a throw", async () => {
    const { db } = mockDb(err("boom"));
    expect(await listIdeas(db)).toEqual({ ok: false, message: "Something went wrong. Try again in a moment." });
  });
});

describe("writes", () => {
  it("submitIdea sends trimmed title and body only (no user id, status or hidden)", async () => {
    const { db, calls } = mockDb(ok({ id: "abc" }));
    const r = await submitIdea(db, "  Dark mode ", " please ");
    expect(calls[0]).toEqual({ fn: "ideas.insert", args: { title: "Dark mode", body: "please" } });
    expect(r).toEqual({ ok: true, value: "abc" });
  });
  it("submitIdea checks first and does not call the database", async () => {
    const { db, calls } = mockDb();
    expect((await submitIdea(db, "", "x")).ok).toBe(false);
    expect(calls).toHaveLength(0);
  });
  it("submitIdea reports the daily cap in words", async () => {
    const { db } = mockDb(err("idea limit reached for today", "23514"));
    const r = await submitIdea(db, "t", "b");
    expect(!r.ok && r.message).toMatch(/limit of 10/);
  });
  it("editIdea says so when no row changed (the idea moved past New)", async () => {
    const { db } = mockDb(ok([]));
    const r = await editIdea(db, "id", "t", "b");
    expect(!r.ok && r.message).toMatch(/no longer be edited/);
  });
  it("votes insert or delete; comments send idea_id and body only", async () => {
    const a = mockDb(); await setVote(a.db, "i1", "u1", true);
    expect(a.calls[0]).toEqual({ fn: "idea_votes.insert", args: { idea_id: "i1" } });
    const b = mockDb(); await setVote(b.db, "i1", "u1", false);
    expect(b.calls[0].fn).toBe("idea_votes.delete");
    const c = mockDb(); await addComment(c.db, "i1", " hello ");
    expect(c.calls[0]).toEqual({ fn: "idea_comments.insert", args: { idea_id: "i1", body: "hello" } });
    const d = mockDb(); await deleteComment(d.db, "c1");
    expect(d.calls[0].fn).toBe("idea_comments.delete");
  });
  it("GM actions are function calls", async () => {
    const { db, calls } = mockDb();
    await gm(db, "gm_set_status", { p_idea: "i", p_status: "planned", p_note: "soon" });
    expect(calls[0]).toEqual({ fn: "gm_set_status", args: { p_idea: "i", p_status: "planned", p_note: "soon" } });
  });
});

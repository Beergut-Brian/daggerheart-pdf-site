import { describe, expect, it } from "vitest";
import { marlowe } from "../../app/lib/builder/character";
import { KEY, deleteCharacter, saveCharacter, hooks, type Store } from "../../app/lib/builder/storage";
import { conflictCopy, offerable, planMerge, readMeta, standing, toRow, updateMeta, type Remote, type SyncMeta } from "../../app/lib/builder/sync";
import type { Character } from "../../app/lib/builder/types";

const ME = "u-me", OTHER = "u-other";
const T = (n: number) => new Date(Date.UTC(2026, 11, 1, 12, n)).toISOString();
const ch = (id: string, updated: string, name = id): Character => ({ ...marlowe(), id, name, updated });
const remote = (c: Character, deleted = false, client_updated = c.updated): Remote => ({ id: c.id, client_updated, deleted, character: c });
const run = (local: Character[], rem: Remote[], meta: Partial<SyncMeta> = {}) => {
  let n = 0;
  return planMerge({ local: Object.fromEntries(local.map((c) => [c.id, c])), remote: rem, meta: { links: {}, deletes: {}, ...meta }, userId: ME, newId: () => `new-${++n}` });
};

describe("merge: newer wins", () => {
  it("an account character missing here is pulled (a fresh browser)", () => {
    const p = run([], [remote(ch("a", T(1)))]);
    expect(p.pull.map((x) => x.character.id)).toEqual(["a"]);
    expect(p.push).toEqual([]);
  });
  it("only the account changed since the last sync: it replaces the browser copy", () => {
    const p = run([ch("a", T(1))], [remote(ch("a", T(5), "newer"))], { links: { a: { user: ME, at: T(1) } } });
    expect(p.pull.map((x) => x.character.name)).toEqual(["newer"]);
    expect(p.copies).toEqual([]);
  });
  it("only this browser changed: it is sent", () => {
    const p = run([ch("a", T(5))], [remote(ch("a", T(1)))], { links: { a: { user: ME, at: T(1) } } });
    expect(p.push).toEqual(["a"]); expect(p.pull).toEqual([]);
  });
  it("nothing changed: nothing happens", () => {
    const p = run([ch("a", T(1))], [remote(ch("a", T(1)))], { links: { a: { user: ME, at: T(1) } } });
    expect(p).toMatchObject({ pull: [], push: [], copies: [], removeLocal: [] });
  });
  it("times written with a different format compare as the same instant", () => {
    const c = ch("a", "2026-12-01T12:01:00.000Z");
    const p = run([c], [remote(c, false, "2026-12-01T12:01:00+00:00")], { links: { a: { user: ME, at: c.updated } } });
    expect(p).toMatchObject({ pull: [], push: [] });
  });
});

describe("merge: both changed keeps both", () => {
  const links = { a: { user: ME, at: T(1) } };
  it("browser newer: the account's older version becomes a dated copy, the browser version is sent", () => {
    const p = run([ch("a", T(9), "Mine")], [remote(ch("a", T(5), "Theirs"))], { links });
    expect(p.push).toEqual(["a"]);
    expect(p.copies).toHaveLength(1);
    expect(p.copies[0]).toMatchObject({ id: "new-1", name: "Theirs (copy from 2026-12-01)" });
    expect(p.pull).toEqual([]);
  });
  it("account newer: the browser's older version becomes the copy, the account version replaces it", () => {
    const p = run([ch("a", T(5), "Mine")], [remote(ch("a", T(9), "Theirs"))], { links });
    expect(p.pull.map((x) => x.character.name)).toEqual(["Theirs"]);
    expect(p.copies[0]).toMatchObject({ id: "new-1", name: "Mine (copy from 2026-12-01)" });
    expect(p.push).toEqual([]);
  });
  it("no record of a last sync and different copies: both kept, nothing lost", () => {
    const p = run([ch("a", T(5), "Mine")], [remote(ch("a", T(9), "Theirs"))]);
    expect(p.copies).toHaveLength(1); expect(p.pull).toHaveLength(1);
  });
  it("a copy name stays within 90 characters and an unnamed one is called so", () => {
    expect(conflictCopy(ch("a", T(1), "x".repeat(200)), "n").name.length).toBeLessThanOrEqual(90);
    expect(conflictCopy(ch("a", T(1), ""), "n").name).toBe("Unnamed character (copy from 2026-12-01)");
  });
});

describe("merge: characters of other accounts and browser-only ones", () => {
  it("a browser-only character is never sent by the merge (the button does that)", () => {
    const p = run([ch("a", T(1))], []);
    expect(p).toMatchObject({ push: [], copies: [], pull: [], deleteRemote: [] });
  });
  it("a character linked to another account is left alone, even when the account has a row with that id", () => {
    const p = run([ch("a", T(1))], [remote(ch("a", T(9)))], { links: { a: { user: OTHER, at: T(1) } } });
    expect(p).toMatchObject({ push: [], pull: [], copies: [], removeLocal: [], unlink: [] });
  });
  it("standing and offerable: only unlinked characters are offered", () => {
    const links = { a: { user: ME, at: T(1) }, b: { user: OTHER, at: T(1) } };
    expect(standing("a", ME, links)).toBe("synced"); expect(standing("b", ME, links)).toBe("other-account"); expect(standing("c", ME, links)).toBe("browser-only");
    expect(offerable([ch("a", T(1)), ch("b", T(1)), ch("c", T(1))], ME, links).map((c) => c.id)).toEqual(["c"]);
  });
  it("a link to a row the account no longer has is dropped, so the character is offered again; a first upload still pending is sent", () => {
    const p = run([ch("a", T(1)), ch("p", T(1))], [], { links: { a: { user: ME, at: T(1) }, p: { user: ME, at: "" } } });
    expect(p.unlink).toEqual(["a"]); expect(p.push).toEqual(["p"]);
  });
});

describe("merge: deletes", () => {
  it("deleted in the account and untouched here: removed here", () => {
    const p = run([ch("a", T(1))], [remote(ch("a", T(1)), true)], { links: { a: { user: ME, at: T(1) } } });
    expect(p.removeLocal).toEqual(["a"]);
  });
  it("deleted in the account but edited here since: kept and sent back", () => {
    const p = run([ch("a", T(5))], [remote(ch("a", T(1)), true)], { links: { a: { user: ME, at: T(1) } } });
    expect(p.push).toEqual(["a"]); expect(p.removeLocal).toEqual([]);
  });
  it("a delete made here that the account has not heard of is sent, not undone by the pull", () => {
    const p = run([], [remote(ch("a", T(1)))], { deletes: { a: ME } });
    expect(p.deleteRemote).toEqual(["a"]); expect(p.pull).toEqual([]);
  });
  it("a delete waiting for another account is not ours to send", () => {
    const p = run([], [remote(ch("a", T(1)))], { deletes: { a: OTHER } });
    expect(p.deleteRemote).toEqual([]);
  });
});

describe("rows and storage", () => {
  it("the row carries the same id, the signed-in user, the character and its updated time", () => {
    const c = ch("a", T(3), "n".repeat(120));
    const r = toRow(c, ME);
    expect(r).toMatchObject({ id: "a", user_id: ME, schema: 1, client_updated: T(3), deleted_at: null, data: c });
    expect(r.name).toHaveLength(90);
  });
  const mem = (): Store & { m: Map<string, string> } => { const m = new Map<string, string>(); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }; };
  it("deleting a linked character records the delete for its account; an unlinked one records nothing", () => {
    const s = mem(); saveCharacter(ch("a", T(1)), s); saveCharacter(ch("b", T(1)), s);
    updateMeta((m) => { m.links.a = { user: ME, at: T(1) }; }, s);
    deleteCharacter("a", s); deleteCharacter("b", s);
    expect(readMeta(s)).toEqual({ links: {}, deletes: { a: ME } });
    expect(Object.keys(JSON.parse(s.m.get(KEY)!))).toEqual([]);
  });
  it("the saved hook says whether the character is new to this browser", () => {
    const s = mem(); const seen: boolean[] = [];
    hooks.saved = (_c, isNew) => seen.push(isNew);
    try { saveCharacter(ch("a", T(1)), s); saveCharacter(ch("a", T(2)), s); } finally { hooks.saved = null; }
    expect(seen).toEqual([true, false]);
  });
  it("a damaged sync record reads as empty", () => {
    const s = mem(); s.setItem("dhb:sync:v1", "{nope"); expect(readMeta(s)).toEqual({ links: {}, deletes: {} });
  });
});

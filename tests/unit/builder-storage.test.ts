import { describe, expect, it } from "vitest";
import { KEY, deleteCharacter, duplicateCharacter, exportText, importText, listCharacters, loadCharacter, readAll, saveCharacter, type Store } from "../../app/lib/builder/storage";
import { marlowe } from "../../app/lib/builder/character";
import { bookPageHref, citeOf } from "../../app/lib/builder/cite";

const mem = (): Store & { m: Map<string, string> } => { const m = new Map<string, string>(); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }; };

describe("storage", () => {
  it("round trip", () => { const s = mem(), c = marlowe(); expect(saveCharacter(c, s)).toBe(true); expect(loadCharacter(c.id, s)?.name).toBe("Marlowe Fairwind"); expect(listCharacters(s)).toHaveLength(1); });
  it("duplicate and delete", () => { const s = mem(), c = marlowe(); saveCharacter(c, s); const d = duplicateCharacter(c.id, s)!; expect(d.id).not.toBe(c.id); expect(listCharacters(s)).toHaveLength(2); deleteCharacter(c.id, s); expect(listCharacters(s)).toHaveLength(1); });
  it("a corrupt blob reads as empty with a flag and is never overwritten", () => { const s = mem(); s.setItem(KEY, "{nope"); expect(readAll(s).corrupt).toBe(true); expect(saveCharacter(marlowe(), s)).toBe(false); expect(s.getItem(KEY)).toBe("{nope"); });
  it("a blocked or full store reports false", () => { const s: Store = { getItem: () => null, setItem: () => { throw new Error("quota"); }, removeItem: () => {} }; expect(saveCharacter(marlowe(), s)).toBe(false); expect(saveCharacter(marlowe(), null)).toBe(false); });
  it("a refused save is kept for this page session so the builder still works, and a later save clears it", () => {
    const blocked: Store = { getItem: () => null, setItem: () => { throw new Error("quota"); }, removeItem: () => {} };
    const c = marlowe();
    expect(saveCharacter(c, blocked)).toBe(false);
    expect(loadCharacter(c.id, blocked)?.name).toBe("Marlowe Fairwind");
    const s = mem(); expect(saveCharacter(c, s)).toBe(true); deleteCharacter(c.id, s); expect(loadCharacter(c.id, s)).toBeNull();
  });
  it("export then import", () => { const r = importText(exportText(marlowe())); expect(r.ok && r.character.name).toBe("Marlowe Fairwind"); });
  it("import refuses unknown ids, bad JSON, wrong schema, unflagged homebrew", () => {
    expect(importText(exportText({ ...marlowe(), classId: "pirate" }))).toMatchObject({ ok: false, error: expect.stringContaining("pirate") });
    expect(importText("nope")).toMatchObject({ ok: false }); expect(importText('{"schema":2}')).toMatchObject({ ok: false });
    expect(importText(JSON.stringify({ ...marlowe(), customEntries: [{ id: "a", kind: "note", text: "x" }] }))).toMatchObject({ ok: false });
  });
});
describe("cite", () => {
  it("links the reader at the pdf page (printed + 1)", () => {
    expect(bookPageHref("core-rulebook", 37)).toBe("/resources/core-rulebook?p=37");
    expect(citeOf({ book: "core", page: 36, pdf: 37 })).toMatchObject({ label: "Core p.36", href: "/resources/core-rulebook?p=37" });
    expect(citeOf({ book: "hope-and-fear", page: 14, pdf: 15 })).toMatchObject({ label: "H&F p.14", href: "/resources/hope-and-fear?p=15" });
  });
});

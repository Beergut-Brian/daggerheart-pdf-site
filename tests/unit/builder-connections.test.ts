import { describe, expect, it } from "vitest";
import { marlowe } from "../../app/lib/builder/character";
import { connectionsSummary, groupConnections } from "../../app/lib/builder/connections";
import { getQuestions } from "../../app/lib/builder/data";
import * as R from "../../app/lib/builder/rules";
import { packCharacter, unpackCharacter } from "../../app/lib/builder/share";
import { exportText, importText, KEY, readAll } from "../../app/lib/builder/storage";
import { validate } from "../../app/lib/builder/validate";
import type { Character, ConnectionEntry } from "../../app/lib/builder/types";

const book = getQuestions("sorcerer")!.connections; // Marlowe is a Sorcerer
// a character as saved before: three { q, a } rows
const oldRows = (rows: { q: string; a: string }[]) => ({ ...marlowe(), connections: rows });
const entry = (character: string, question: string, answer = ""): ConnectionEntry => ({ character, question, answer });

describe("connections: entries, not a fixed three", () => {
  it("old { q, a } rows load as entries with no character name; rows with neither an own question nor an answer are skipped", () => {
    const old = oldRows([{ q: book[0], a: "" }, { q: book[1], a: "He covered for me at the market." }, { q: "Who owes you a favour?", a: "" }]);
    const expected = [entry("", book[1], "He covered for me at the market."), entry("", "Who owes you a favour?", "")];
    // 1. a saved character
    const store = new Map<string, string>([[KEY, JSON.stringify({ [old.id]: old })]]);
    expect(readAll({ getItem: (k) => store.get(k) ?? null, setItem: () => {}, removeItem: () => {} }).characters[old.id].connections).toEqual(expected);
    // 2. an exported file
    const f = importText(JSON.stringify(old)); expect(f.ok && f.character.connections).toEqual(expected);
  });
  it("an old share link loads the same way", async () => {
    const old = oldRows([{ q: book[2], a: "Quietly." }, { q: book[0], a: "" }]);
    const l = await unpackCharacter(await packCharacter(old as unknown as Character));
    expect(l.ok && l.character.connections).toEqual([entry("", book[2], "Quietly.")]);
  });
  it("three untouched book rows become no connections at all", () => {
    const f = importText(JSON.stringify(oldRows(book.map((q) => ({ q, a: "" })))));
    expect(f.ok && f.character.connections).toEqual([]);
  });
  it("new exports and share links carry character, question and answer", async () => {
    const c = { ...marlowe(), connections: [entry("Tris", book[0], "Tea."), entry("Tris", "Second?", "Yes."), entry("Ona", "Why?")] };
    const f = importText(exportText(c)); expect(f.ok && f.character.connections).toEqual(c.connections);
    const l = await unpackCharacter(await packCharacter(c)); expect(l.ok && l.character.connections).toEqual(c.connections);
  });
  it("refuses entries of the wrong kind and more than the ceiling", () => {
    expect(importText(JSON.stringify({ ...marlowe(), connections: [5] }))).toMatchObject({ ok: false });
    const lenient = importText(JSON.stringify({ ...marlowe(), connections: [{ character: 1, question: "q", answer: "a" }] })); // a field of the wrong kind becomes empty text
    expect(lenient.ok && lenient.character.connections).toEqual([entry("", "q", "a")]);
    const many = Array.from({ length: R.MAX_CONNECTIONS + 1 }, (_, i) => entry(`P${i}`, "q", "a"));
    expect(importText(JSON.stringify({ ...marlowe(), connections: many }))).toMatchObject({ ok: false });
    expect(importText(JSON.stringify({ ...marlowe(), connections: many.slice(0, R.MAX_CONNECTIONS) })).ok).toBe(true);
    expect(validate({ ...marlowe(), connections: many }).some((i) => i.id === "V-CONN")).toBe(true);
    expect(validate({ ...marlowe(), connections: many.slice(0, R.MAX_CONNECTIONS) }).some((i) => i.id === "V-CONN")).toBe(false);
  });
  it("groups by character name (case-blind), unnamed last; empty entries say nothing", () => {
    const g = groupConnections([entry("", "u1", "a"), entry("Ona", "q1", "a"), entry("Tris", "q2"), entry("ona", "q3", "b"), entry("  ", "u2"), entry("Tris", "", "")]);
    expect(g.map((x) => [x.name, x.entries.map((e) => e.question)])).toEqual([["Ona", ["q1", "q3"]], ["Tris", ["q2"]], ["Unnamed", ["u1", "u2"]]]);
    expect(g.at(-1)!.unnamed).toBe(true);
  });
  it("summary: 'N connections with M characters', or null (left for the table)", () => {
    expect(connectionsSummary([])).toBeNull(); expect(connectionsSummary([entry("", "", "")])).toBeNull();
    expect(connectionsSummary([entry("A", "q"), entry("a", "q2"), entry("B", "q3")])).toBe("3 connections with 2 characters");
    expect(connectionsSummary([entry("A", "q")])).toBe("1 connection with 1 character");
    expect(connectionsSummary([entry("", "q")])).toBe("1 connection");
  });
  it("limits are named constants", () => { expect([R.MAX_CONN_CHARACTER, R.MAX_QUESTION, R.MAX_ANSWER, R.MAX_CONNECTIONS]).toEqual([90, 240, 900, 24]); });
  it("share link length at the ceiling (recorded in the handoff)", async () => {
    let seed = 11; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
    const words = Array.from({ length: 400 }, () => Array.from({ length: 3 + Math.floor(rnd() * 7) }, () => "abcdefghijklmnopqrstuvwxyz"[Math.floor(rnd() * 26)]).join(""));
    const prose = (n: number) => { let t = ""; while (t.length < n) t += words[Math.floor(rnd() * words.length)] + " "; return t.slice(0, n).trimEnd().padEnd(n, "x"); };
    const mk = (n: number, f: (len: number) => string) => ({ ...marlowe(), connections: Array.from({ length: n }, () => entry(f(R.MAX_CONN_CHARACTER), f(R.MAX_QUESTION), f(R.MAX_ANSWER))) });
    const len = async (c: Character) => `https://example.com/builder/sheet#s=${await packCharacter(c)}`.length;
    const out = { six_full: await len(mk(6, prose)), ceiling_full_prose: await len(mk(R.MAX_CONNECTIONS, prose)), ceiling_short: await len(mk(R.MAX_CONNECTIONS, (n) => prose(Math.round(n / 6)))) };
    console.log("CONN_LINK " + JSON.stringify(out));
    expect(out.ceiling_full_prose).toBeGreaterThan(out.six_full);
  });
});

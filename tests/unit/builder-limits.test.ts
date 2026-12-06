import { describe, expect, it } from "vitest";
import * as R from "../../app/lib/builder/rules";
import { marlowe } from "../../app/lib/builder/character";
import { packCharacter, unpackCharacter } from "../../app/lib/builder/share";
import { exportText, importText } from "../../app/lib/builder/storage";
import { homebrewIssues, validate } from "../../app/lib/builder/validate";
import type { Character } from "../../app/lib/builder/types";

const fill = (n: number, w = "word") => (w + " ").repeat(Math.ceil(n / (w.length + 1))).slice(0, n);

describe("free-text limits live in rules.ts", () => {
  it("has the numbers Kaden asked for", () => {
    expect([R.MAX_NAME, R.MAX_PRONOUNS, R.MAX_DESCRIPTION, R.MAX_ANSWER, R.MAX_EXPERIENCE_DESCRIPTION, R.MAX_EXPERIENCE_TEXT, R.MAX_HOMEBREW_TEXT, R.MAX_SAYING, R.MAX_LABEL, R.MAX_SHORT, R.MAX_QUESTION, R.MAX_REPORT_NOTE])
      .toEqual([90, 45, 900, 900, 300, 60, 120, 120, 90, 60, 240, 500]);
  });
  it("validation reads the constants: an Experience at the limit passes, one over fails; homebrew likewise", () => {
    const ok = (t: string) => validate({ ...marlowe(), experiences: [{ name: t }, { name: "b" }] }).some((i) => i.id === "V-EXP");
    expect(ok(fill(R.MAX_EXPERIENCE_TEXT))).toBe(false); expect(ok(fill(R.MAX_EXPERIENCE_TEXT + 1))).toBe(true);
    const hb = (n: number) => homebrewIssues([{ id: "n", kind: "note", text: fill(n), homebrew: true }]).length;
    expect(hb(R.MAX_HOMEBREW_TEXT)).toBe(0); expect(hb(R.MAX_HOMEBREW_TEXT + 1)).toBe(1);
    expect(validate({ ...marlowe(), experiences: [{ name: fill(R.MAX_EXPERIENCE_TEXT + 1) }, { name: "b" }] }).find((i) => i.id === "V-EXP")?.message).toContain(String(R.MAX_EXPERIENCE_TEXT));
    expect(homebrewIssues([{ id: "n", kind: "note", text: fill(R.MAX_HOMEBREW_TEXT + 1), homebrew: true }])[0].message).toContain(String(R.MAX_HOMEBREW_TEXT));
  });
});

/** A character with every free-text field at its limit. */
export const fullCharacter = (): Character => ({
  ...marlowe(), name: fill(R.MAX_NAME, "Wolfgang"), pronouns: fill(R.MAX_PRONOUNS, "they/them"), description: fill(R.MAX_DESCRIPTION, "description"),
  featureChoices: { element: fill(R.MAX_SHORT, "water"), "patron-name": fill(R.MAX_LABEL, "Patron"), "companion-name": fill(R.MAX_LABEL, "Rex"), "companion-kind": fill(R.MAX_LABEL, "wolf"), "orderborne-sayings": [fill(R.MAX_SAYING, "saying"), fill(R.MAX_SAYING, "value"), fill(R.MAX_SAYING, "creed")] },
  ancestry: { kind: "mixed", label: fill(R.MAX_LABEL, "Mixed"), first: "elf", second: "orc", extra: "x" }, communityId: "orderborne",
  gold: fill(R.MAX_SHORT, "gold"), spellFocus: fill(R.MAX_LABEL, "tome"),
  experiences: [{ name: fill(R.MAX_EXPERIENCE_TEXT, "Royal"), description: fill(R.MAX_EXPERIENCE_DESCRIPTION, "meaning") }, { name: fill(R.MAX_EXPERIENCE_TEXT, "Mage"), description: fill(R.MAX_EXPERIENCE_DESCRIPTION, "story") }],
  background: [0, 1, 2].map((i) => ({ q: fill(R.MAX_QUESTION, `Question ${i}`), a: fill(R.MAX_ANSWER, "answer") })),
  connections: [0, 1, 2].map((i) => ({ character: fill(R.MAX_CONN_CHARACTER, `Friend${i}`), question: fill(R.MAX_QUESTION, `Link ${i}`), answer: fill(R.MAX_ANSWER, "reply") })),
  customEntries: [0, 1, 2].map((i) => ({ id: `n${i}`, kind: "note" as const, text: fill(R.MAX_HOMEBREW_TEXT, `note${i}`), homebrew: true as const })),
});

describe("old characters still load; a character at the new limits round-trips", () => {
  it("a character made under the old limits (shorter text) imports and unpacks unchanged", async () => {
    const old = { ...marlowe(), name: "Wolfgang-Maximilian-Wolfgang-Maximilian-Wolfgang-Max".slice(0, 60), pronouns: "they/them/theirs", description: fill(300), background: [{ q: fill(160), a: fill(400) }], experiences: [{ name: fill(40) }, { name: "b" }] } as Character;
    const f = importText(exportText(old)); expect(f.ok && f.character).toEqual(old);
    const l = await unpackCharacter(await packCharacter(old)); expect(l.ok && l.character).toEqual(old);
  });
  it("a character at every new limit round-trips through export/import and a share link", async () => {
    const c = fullCharacter();
    expect(validate(c).some((i) => i.id === "V-EXP" || i.id.startsWith("V-HB"))).toBe(false);
    const f = importText(exportText(c)); expect(f.ok && f.character).toEqual(c);
    const packed = await packCharacter(c);
    const l = await unpackCharacter(packed); expect(l.ok && l.character).toEqual(c);
  });
  it("share link length at the limits (recorded in the handoff)", async () => {
    const url = `https://example.com/builder/sheet#s=${await packCharacter(fullCharacter())}`;
    // the same character with varied, hard-to-compress text: seeded random words, and seeded random letters (the worst case)
    let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
    const words = Array.from({ length: 400 }, () => Array.from({ length: 3 + Math.floor(rnd() * 7) }, () => "abcdefghijklmnopqrstuvwxyz"[Math.floor(rnd() * 26)]).join(""));
    const prose = (n: number) => { let t = ""; while (t.length < n) t += words[Math.floor(rnd() * words.length)] + " "; return t.slice(0, n).trimEnd().padEnd(n, "x"); };
    const letters = (n: number) => Array.from({ length: n }, () => "abcdefghijklmnopqrstuvwxyz"[Math.floor(rnd() * 26)]).join("");
    const vary = (f: (n: number) => string): Character => { const c = fullCharacter(); return { ...c, name: f(R.MAX_NAME), description: f(R.MAX_DESCRIPTION), background: c.background.map(() => ({ q: f(R.MAX_QUESTION), a: f(R.MAX_ANSWER) })), connections: c.connections.map(() => ({ character: f(R.MAX_CONN_CHARACTER), question: f(R.MAX_QUESTION), answer: f(R.MAX_ANSWER) })), customEntries: c.customEntries.map((e) => ({ ...e, text: f(R.MAX_HOMEBREW_TEXT) })) }; };
    const len = async (c: Character) => `https://example.com/builder/sheet#s=${await packCharacter(c)}`.length;
    const quarter = (n: number) => prose(Math.round(n / 4));
    const lens = { marlowe: await len(marlowe()), proseAtAQuarterOfTheLimits: await len(vary(quarter)), repetitive: url.length, prose: await len(vary(prose)), randomLetters: await len(vary(letters)) };
    console.log("SHARE_LINK_LENGTH " + JSON.stringify(lens));
    expect(lens.repetitive).toBeGreaterThan(0);
  });
});

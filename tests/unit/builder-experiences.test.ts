import { describe, expect, it } from "vitest";
import { marlowe } from "../../app/lib/builder/character";
import { derive } from "../../app/lib/builder/derive";
import { MAX_EXPERIENCE_DESCRIPTION } from "../../app/lib/builder/rules";
import { packCharacter, unpackCharacter } from "../../app/lib/builder/share";
import { exportText, importText, KEY, readAll } from "../../app/lib/builder/storage";
import { validate } from "../../app/lib/builder/validate";

// A character as saved before Experiences had a description: each one is a single `text`.
const oldShape = () => ({ ...marlowe(), experiences: [{ text: "Royal Mage" }, { text: "Not On My Watch" }] });

describe("Experiences: name and optional description", () => {
  it("a saved character with the old single text loads with that text as the name and no description", () => {
    const old = oldShape();
    const store = new Map<string, string>([[KEY, JSON.stringify({ [old.id]: old })]]);
    const r = readAll({ getItem: (k) => store.get(k) ?? null, setItem: () => {}, removeItem: () => {} });
    expect(r.characters[old.id].experiences).toEqual([{ name: "Royal Mage" }, { name: "Not On My Watch" }]);
  });
  it("an exported file and a share link with the old shape load the same way", async () => {
    const f = importText(JSON.stringify(oldShape()));
    expect(f.ok && f.character.experiences).toEqual([{ name: "Royal Mage" }, { name: "Not On My Watch" }]);
    const l = await unpackCharacter(await packCharacter(oldShape() as never));
    expect(l.ok && l.character.experiences).toEqual([{ name: "Royal Mage" }, { name: "Not On My Watch" }]);
  });
  it("new exports and share links carry both name and description", async () => {
    const c = { ...marlowe(), experiences: [{ name: "Royal Mage", description: "Trained at court." }, { name: "Not On My Watch" }] as [{ name: string; description?: string }, { name: string }] };
    const f = importText(exportText(c)); expect(f.ok && f.character.experiences).toEqual(c.experiences);
    expect(JSON.parse(exportText(c)).experiences[0]).toEqual({ name: "Royal Mage", description: "Trained at court." });
    const l = await unpackCharacter(await packCharacter(c)); expect(l.ok && l.character.experiences).toEqual(c.experiences);
  });
  it("refuses an Experience of the wrong kind", () => {
    expect(importText(JSON.stringify({ ...marlowe(), experiences: [{ name: 1 }, { name: "b" }] }))).toMatchObject({ ok: false });
    const lenient = importText(JSON.stringify({ ...marlowe(), experiences: [{ name: "a", description: 5 }, { name: "b" }] })); // a description of the wrong kind is dropped, the name stays
    expect(lenient.ok && lenient.character.experiences).toEqual([{ name: "a" }, { name: "b" }]);
  });
  it("validation checks the name only; the description is optional and capped", () => {
    const v = (e: unknown) => validate({ ...marlowe(), experiences: e as never }).some((i) => i.id === "V-EXP");
    expect(v([{ name: "a", description: "" }, { name: "b" }])).toBe(false);
    expect(v([{ name: "a", description: "x" }, { name: "b", description: "y" }])).toBe(false);
    expect(v([{ name: "", description: "only a description" }, { name: "b" }])).toBe(true);
    expect(v([{ name: "a", description: "x".repeat(MAX_EXPERIENCE_DESCRIPTION) }, { name: "b" }])).toBe(false);
    expect(v([{ name: "a", description: "x".repeat(MAX_EXPERIENCE_DESCRIPTION + 1) }, { name: "b" }])).toBe(true);
  });
  it("derive carries the description and the +2 stays", () => {
    const d = derive({ ...marlowe(), experiences: [{ name: "A", description: " meaning " }, { name: "B" }] });
    expect(d.experiences).toEqual([{ name: "A", description: "meaning", bonus: 2 }, { name: "B", description: "", bonus: 2 }]);
  });
});

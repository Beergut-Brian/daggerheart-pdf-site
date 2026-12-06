import { describe, expect, it } from "vitest";
import { marlowe, newCharacter } from "../../app/lib/builder/character";
import { choicesLeft, firstIncompleteStep, validate } from "../../app/lib/builder/validate";

describe("where Edit goes and how many choices are left", () => {
  it("a complete character has none left and Edit starts at the first step", () => {
    const i = validate(marlowe()); expect(firstIncompleteStep(i)).toBeNull(); expect(choicesLeft(i)).toBe(0);
  });
  it("an empty character goes to step 1; a character with only traits and Experiences missing goes to Traits", () => {
    expect(firstIncompleteStep(validate(newCharacter()))).toBe("class");
    const c = { ...marlowe(), traits: { agility: null, strength: null, finesse: null, instinct: null, presence: null, knowledge: null }, experiences: [{ name: "" }, { name: "" }] as [{ name: string }, { name: string }] };
    expect(firstIncompleteStep(validate(c))).toBe("traits");
    expect(choicesLeft(validate(c))).toBe(2);
  });
  it("warnings and notes are not choices left", () => {
    const c = { ...marlowe(), armorId: null }; // 'no armor chosen' is only a warning
    expect(choicesLeft(validate(c))).toBe(0); expect(firstIncompleteStep(validate(c))).toBeNull();
  });
});

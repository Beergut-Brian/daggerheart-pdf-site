import { DATA_VERSION } from "./data";
import { STARTING_GOLD } from "./rules";
import type { Character, Trait } from "./types";

export const emptyTraits = (): Record<Trait, number | null> => ({ agility: null, strength: null, finesse: null, instinct: null, presence: null, knowledge: null });

export function newId(): string {
  const c = globalThis.crypto;
  return c?.randomUUID ? c.randomUUID() : `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function newCharacter(now = new Date().toISOString(), id = newId()): Character {
  return {
    schema: 1, id, created: now, updated: now, name: "", pronouns: "", description: "", level: 1,
    classId: null, subclassId: null, featureChoices: {}, ancestry: null, communityId: null, adjectives: [], transformationId: null,
    traits: emptyTraits(), primaryId: null, secondaryId: null, armorId: null, potion: null, classItem: null,
    spellFocus: "", gold: STARTING_GOLD, experiences: [{ text: "" }, { text: "" }], domainCardIds: [],
    background: [], connections: [], customEntries: [], dataVersion: DATA_VERSION,
  };
}

/** The book's example character (Core p.22-23). Domain cards and class item are sample picks: the book does not show them. */
export function marlowe(now = new Date().toISOString(), id = newId()): Character {
  return {
    ...newCharacter(now, id), name: "Marlowe Fairwind", pronouns: "she/her",
    classId: "sorcerer", subclassId: "primal-origin", ancestry: { kind: "single", id: "elf" }, communityId: "loreborne",
    traits: { agility: 0, strength: -1, finesse: 1, instinct: 2, presence: 1, knowledge: 0 },
    primaryId: "dualstaff", armorId: "leather-armor", potion: "stamina", classItem: 0,
    experiences: [{ text: "Royal Mage" }, { text: "Not On My Watch" }], domainCardIds: ["rune-ward", "rain-of-blades"],
  };
}

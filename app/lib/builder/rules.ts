/** Rule constants the data files do not carry. Each cites its page. Readings are marked: they are ours where the book is silent. */
import { core, hf } from "./cite";
import type { Src, Trait } from "./types";

export interface Reading { id: string; title: string; text: string; src: Src }

export const TRAITS: Trait[] = ["agility", "strength", "finesse", "instinct", "presence", "knowledge"];
export const TRAIT_VERBS: Record<Trait, string> = {
  agility: "Sprint, Leap, Maneuver", strength: "Lift, Smash, Grapple", finesse: "Control, Hide, Tinker",
  instinct: "Perceive, Sense, Navigate", presence: "Charm, Perform, Deceive", knowledge: "Recall, Analyze, Comprehend",
};
export const GOLD_UNITS = "10 handfuls make a bag, 10 bags make a chest" as const;
export const GOLD_SRC = core(104);
/** Free-text limits (characters), all in one place. Raised by about half after Kaden's feedback (Dec 5); older saves, links and files with shorter text still load. */
export const MAX_NAME = 90;
export const MAX_PRONOUNS = 45;
export const MAX_DESCRIPTION = 900;
export const MAX_ANSWER = 900; // background answers and connections
export const MAX_QUESTION = 240; // your own background or connection question
export const MAX_EXPERIENCE_TEXT = 60;
export const MAX_EXPERIENCE_DESCRIPTION = 300;
export const MAX_HOMEBREW_TEXT = 120; // homebrew notes and items
export const MAX_SAYING = 120; // Orderborne sayings
export const MAX_LABEL = 90; // patron, companion, heritage name, spell focus
export const MAX_SHORT = 60; // element, gold, own sphere of influence
export const MAX_REPORT_NOTE = 500;
export const MAX_CONN_CHARACTER = 90; // the character you ask
/** The most connection entries: a ceiling that only protects the share link (see the L1C handoff for its measured length). */
export const MAX_CONNECTIONS = 24;

/** Warrior's Combat Training: ignores burden when equipping weapons; physical damage gains the level (Core p.48). */
export const COMBAT_TRAINING = { classId: "warrior", featureId: "combat-training", src: core(48) } as const;
/** Mage Robes, Enchanted: the Spellcast trait is added to damage thresholds (H&F p.52). */
export const ENCHANTED = { armorId: "mage-robes", src: hf(52) } as const;

/** The Valor card Bare Bones (Core p.341): with no armor, base Armor Score = 3 + Strength and base thresholds 9 / 19 at Tier 1. */
/** Set on featureChoices when taking the card off clears Bare Bones armor, so the equipment step can say so. */
export const BARE_BONES_NOTICE = "bare-bones-notice";
export const BARE_BONES = { cardId: "bare-bones", armorId: "bare-bones", domain: "valor", baseScore: 3, thresholds: { major: 9, severe: 19 }, src: core(341) } as const;

/** DHB13 a: Stalwart's three permanent threshold bonuses add together (+1, +3, +6). */
export const STALWART_CUMULATIVE = true;
/** DHB14 a: mixed ancestry is the first feature of one ancestry plus the second feature of another. */
export const MIXED_SLOTS = { first: 1, second: 2 } as const;
/** DHB15 a: the Ranger companion starts with 3 Stress slots and can reach 6. */
export const COMPANION = { stressStart: 3, stressMax: 6, src: core(40) } as const;
/** DHB16 a (v2): multiclass grants the class feature, one foundation card and one domain, nothing else. */
export const MULTICLASS = { grants: ["classFeature", "foundationCard", "domain"], src: core(111) } as const;
/** DHB17 a: the book prints no gold number; the field is blank and free. */
export const STARTING_GOLD: string = "";
/** DHB18 a: an armor or card "+N to damage thresholds" applies to Major and Severe both. */
export const THRESHOLD_BONUS_APPLIES_TO = ["thrMajor", "thrSevere"] as const;

export const READINGS: Reading[] = [
  { id: "DHB13", title: "Stalwart thresholds add up", text: "Our reading: Stalwart's three permanent threshold bonuses are cumulative (+1, then +3 in total, then +6). Level 1 uses only the first.", src: core(36) },
  { id: "DHB14", title: "Mixed ancestry slots", text: "Our reading: take the first feature of one ancestry and the second feature of the other.", src: core(71) },
  { id: "DHB15", title: "Companion Stress", text: "Our reading: a Ranger companion starts with 3 Stress slots and can reach 6.", src: core(40) },
  { id: "DHB16", title: "Multiclass grants", text: "Our reading (level-up, later): a multiclass gives the class feature, one foundation card and one domain only.", src: core(111) },
  { id: "DHB17", title: "Starting gold", text: "Our reading: the book gives no number for the handful of gold, so the field is free.", src: core(104) },
  { id: "DHB18", title: "Threshold bonuses", text: "Our reading: \"+N to damage thresholds\" applies to Major and Severe both.", src: core(114) },
  { id: "BB1", title: "Bare Bones thresholds", text: "Our reading: the card's 9 / 19 are base thresholds at Tier 1, so your level is added on top the way it is for armor (10 / 20 at level 1). Armor Score is 3 plus your Strength.", src: core(341) },
];

/** Sorcerer, Elemental Origin: the element chosen at creation (Core p.46). */
export const ELEMENTS = ["air", "earth", "fire", "lightning", "water"] as const;
export const ELEMENT_SRC = core(46);

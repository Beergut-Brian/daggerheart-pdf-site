/** Validation. Pure. Each rule has an id, a message and a page. Hard rules are errors, soft ones are warnings. */
import { ancestryFeatures, derive } from "./derive";
import { getTransformation, getArmor, getCard, getClass, getCommunity, getAncestry, getSubclass, getWeapon } from "./data";
import { BARE_BONES, COMBAT_TRAINING, MAX_CONNECTIONS, ELEMENTS, ELEMENT_SRC, MAX_EXPERIENCE_DESCRIPTION, MAX_EXPERIENCE_TEXT, MAX_HOMEBREW_TEXT, TRAITS } from "./rules";
import { core, hf } from "./cite";
import type { Character, CustomEntry, Derived, Issue, Src } from "./types";
import rules from "../../data/daggerheart/rules.json";

export const STEPS = ["class", "heritage", "traits", "numbers", "equipment", "background", "experiences", "cards", "connections"] as const;
export type StepId = (typeof STEPS)[number];

const issue = (id: string, level: Issue["level"], step: StepId, message: string, src?: Src): Issue => ({ id, level, step, message, src });
const sortedDesc = (a: number[]) => [...a].sort((x, y) => y - x).join(",");
const HB_BAD = /https?:|www\.|<|>|\]\(|[*_`~]{2}|^#/i;

/** DHB14 a: slot 1 = first feature of A, slot 2 = second feature of B, A and B different. */
export function mixedPairError(first: string, second: string): string | null {
  if (!getAncestry(first) || !getAncestry(second)) return "Pick two ancestries.";
  if (first === second) return "Pick two different ancestries: the first feature from one, the second from the other.";
  return null;
}

export function validate(c: Character): Issue[] {
  const out: Issue[] = [];
  const cls = getClass(c.classId), sub = getSubclass(c.subclassId), d = derive(c);

  // V-CLASS
  if (!cls) out.push(issue("V-CLASS", "error", "class", "Choose a class.", core(13)));
  else if (!sub || sub.classId !== cls.id) out.push(issue("V-CLASS", "error", "class", `Choose one of ${cls.name}'s two subclasses.`, core(13)));

  // V-ANC / V-COMM
  const a = c.ancestry;
  if (!a) out.push(issue("V-ANC", "error", "heritage", "Choose an ancestry, or mix two.", core(16)));
  else if (a.kind === "single" && !getAncestry(a.id)) out.push(issue("V-ANC", "error", "heritage", "Choose an ancestry, or mix two.", core(16)));
  else if (a.kind === "mixed") {
    const e = mixedPairError(a.first, a.second);
    if (e) out.push(issue("V-ANC", "error", "heritage", e, core(71)));
  }
  if (!getCommunity(c.communityId)) out.push(issue("V-COMM", "error", "heritage", "Choose a community.", core(16)));

  // V-TRANS: optional, one only, never counted against the domain card limit (H&F p.34)
  if (c.transformationId) {
    if (!getTransformation(c.transformationId)) out.push(issue("V-TRANS", "error", "heritage", "That transformation is not in the book data.", hf(34)));
    else out.push(issue("V-TRANS-GM", "warn", "heritage", "A transformation needs your GM's permission. Check with them before you keep it.", hf(34)));
  }

  // V-TRAITS
  const vals = TRAITS.map((t) => c.traits[t]);
  if (vals.some((v) => v === null) ? true : sortedDesc(vals as number[]) !== sortedDesc(rules.traitModifiers.values))
    out.push(issue("V-TRAITS", "error", "traits", "Use each value once: +2, +1, +1, 0, 0, −1.", core(17)));

  // V-WEAP / V-MAGIC
  const p = getWeapon(c.primaryId), s = getWeapon(c.secondaryId);
  const warrior = cls?.id === COMBAT_TRAINING.classId;
  const free = !!cls?.grantedWeapon; // Brawler: Brawler's Strike needs no weapon
  if (c.primaryId && (!p || p.tier !== 1 || p.slot === "secondary")) out.push(issue("V-WEAP", "error", "equipment", "Pick a Tier 1 primary weapon.", core(18)));
  else if (c.secondaryId && (!s || s.tier !== 1 || s.slot !== "secondary")) out.push(issue("V-WEAP", "error", "equipment", "Pick a Tier 1 secondary weapon.", core(18)));
  else if (s && !p) out.push(issue("V-WEAP", "error", "equipment", "A secondary weapon needs a primary weapon.", core(18)));
  else if (s && p && p.burden === 2 && !warrior) out.push(issue("V-WEAP", "error", "equipment", "Both hands are in use: a two-handed primary leaves no room for a secondary.", core(18)));
  else if (s && s.burden === 2 && !warrior) out.push(issue("V-WEAP", "error", "equipment", "A secondary weapon must be one-handed.", core(18)));
  else if (!p && !free) out.push(issue("V-WEAP", "error", "equipment", "Pick a primary weapon: one two-handed, or one one-handed plus an optional secondary.", core(18)));
  for (const w of [p, s]) if (w && (w.category === "magic" || w.trait === "spellcast") && !d.spellcastTrait)
    out.push(issue("V-MAGIC", "error", "equipment", `${w.name} is a magic weapon and your subclass has no Spellcast trait.`, core(113)));

  // V-ARMOR
  const hasBB = c.domainCardIds.includes(BARE_BONES.cardId);
  if (c.armorId === BARE_BONES.armorId) {
    // V-BAREBONES: the "armor" is the Valor card, so it needs the card
    if (!hasBB) out.push(issue("V-BAREBONES", "error", "equipment", "Bare Bones needs the Bare Bones card. Take it on the domain cards step, or pick other armor.", BARE_BONES.src));
  } else if (!c.armorId) { if (!hasBB) out.push(issue("V-ARMOR", "warn", "equipment", "No armor chosen. The book says to pick one.", core(18))); }
  else {
    const ar = getArmor(c.armorId); if (!ar || ar.tier !== 1) out.push(issue("V-ARMOR", "error", "equipment", "Pick one Tier 1 armor.", core(18)));
    else if (hasBB) out.push(issue("V-BAREBONES-INFO", "info", "equipment", "You hold the Bare Bones card but wear armor, so the card does nothing. It only applies when you wear no armor.", BARE_BONES.src));
  }

  // V-ITEMS
  if (c.potion !== "health" && c.potion !== "stamina") out.push(issue("V-ITEMS", "error", "equipment", "Pick a Minor Health Potion or a Minor Stamina Potion.", core(19)));
  if (c.classItem !== 0 && c.classItem !== 1) out.push(issue("V-ITEMS", "error", "equipment", "Pick one of your class's two items.", core(19)));

  // V-EXP
  const ex = c.experiences.map((e) => e.name.trim());
  if (ex.some((t) => !t)) out.push(issue("V-EXP", "error", "experiences", "Write both Experiences.", core(20)));
  else if (ex.some((t) => t.length > MAX_EXPERIENCE_TEXT)) out.push(issue("V-EXP", "error", "experiences", `Keep each Experience to ${MAX_EXPERIENCE_TEXT} characters.`, core(20)));
  else if (c.experiences.some((e) => (e.description ?? "").length > MAX_EXPERIENCE_DESCRIPTION)) out.push(issue("V-EXP", "error", "experiences", `Keep each Experience description to ${MAX_EXPERIENCE_DESCRIPTION} characters.`, core(20)));
  else if (ex[0].toLowerCase() === ex[1].toLowerCase()) out.push(issue("V-EXP", "error", "experiences", "The two Experiences must be different.", core(20)));
  if (ancestryFeatures(c).some((f) => f.id === "purposeful-design") && !["0", "1"].includes(String(c.featureChoices["clank-experience"])))
    out.push(issue("V-EXP", "error", "experiences", "Clank: pick which Experience gets the extra +1.", core(53)));

  // V-CARDS
  if (cls) {
    const ids = c.domainCardIds, want = d.domainCardCount;
    const bad = ids.find((id) => { const k = getCard(id); return !k || k.level !== 1 || !cls.domains.includes(k.domain); });
    if (bad) out.push(issue("V-CARDS", "error", "cards", "Cards must be level 1 and from your class's two domains.", core(21)));
    else if (new Set(ids).size !== ids.length) out.push(issue("V-CARDS", "error", "cards", "Pick each card once.", core(21)));
    else if (ids.length !== want) out.push(issue("V-CARDS", "error", "cards", `Pick ${want} level 1 domain cards (you have ${ids.length}).`, core(21)));
  }

  // V-CONN: no fixed count, a ceiling only protects the share link
  if (c.connections.length > MAX_CONNECTIONS) out.push(issue("V-CONN", "error", "connections", `Keep to ${MAX_CONNECTIONS} connections.`));

  // V-CHOICES
  const fc = c.featureChoices, str = (k: string) => (typeof fc[k] === "string" ? (fc[k] as string).trim() : "");
  if (sub?.id === "elemental-origin" && !(ELEMENTS as readonly string[]).includes(str("element"))) out.push(issue("V-CHOICES", "error", "class", "Elemental Origin: choose air, earth, fire, lightning or water.", ELEMENT_SRC));
  if (cls?.id === "warlock") {
    if (!str("patron-name")) out.push(issue("V-CHOICES", "error", "class", "Warlock: name your patron.", hf(14)));
    if (!str("patron-sphere")) out.push(issue("V-CHOICES", "error", "class", "Warlock: choose your patron's sphere of influence, or write your own.", hf(14)));
  }
  if (sub?.stanceChoice) {
    const st = Array.isArray(fc.stances) ? fc.stances : [];
    const ok = st.length === sub.stanceChoice.count && new Set(st).size === st.length && st.every((id) => sub.stances?.some((x) => x.id === id && x.tier === sub.stanceChoice!.tier));
    if (!ok) out.push(issue("V-CHOICES", "error", "class", `Martial Artist: choose ${sub.stanceChoice.count} Tier 1 stances.`, sub.src));
  }
  if (cls?.grantedWeapon && !p && !s && !str("brawler-trait")) out.push(issue("V-CHOICES", "error", "equipment", "Brawler's Strike: choose its trait.", cls.classFeatures[0].src));
  if (ancestryFeatures(c).some((f) => f.id === "elemental-breath") && !str("drakona-element")) out.push(issue("V-CHOICES", "error", "heritage", "Drakona: choose an element for your breath.", core(54)));
  if (getCommunity(c.communityId)?.id === "orderborne") {
    const say = Array.isArray(fc["orderborne-sayings"]) ? (fc["orderborne-sayings"] as string[]).filter((x) => x.trim()) : [];
    if (say.length < 3) out.push(issue("V-CHOICES", "warn", "heritage", "Orderborne: write three sayings or values (you can add them later).", core(75)));
  }

  // V-CAPS
  const cap = rules.caps;
  if (d.raw.hp > cap.hp.value) out.push(issue("V-CAPS", "warn", "numbers", `Hit Points are capped at ${cap.hp.value}.`, cap.hp.src as Src));
  if (d.raw.stress > cap.stress.value) out.push(issue("V-CAPS", "warn", "numbers", `Stress is capped at ${cap.stress.value}.`, cap.stress.src as Src));
  if (d.raw.armorScore > cap.armorScore.value) out.push(issue("V-CAPS", "warn", "numbers", `Armor Score is capped at ${cap.armorScore.value}.`, cap.armorScore.src as Src));

  out.push(...homebrewIssues(c.customEntries));
  return out;
}

/** V-HB-1 (text too long, links or markup) and V-HB-2 (entry without the flag). Neither blocks a book step. */
export function homebrewIssues(entries: CustomEntry[]): Issue[] {
  const out: Issue[] = [];
  for (const e of entries) {
    if ((e as { homebrew?: unknown }).homebrew !== true) out.push(issue("V-HB-2", "error", "background", "A custom entry without the Homebrew flag was refused."));
    if (e.text.length > MAX_HOMEBREW_TEXT || HB_BAD.test(e.text)) out.push(issue("V-HB-1", "error", "background", `Homebrew text is plain text, at most ${MAX_HOMEBREW_TEXT} characters, with no links or markup.`));
  }
  return out;
}

/** The first step (in step order) that still has an error, or null when the character is complete. */
export function firstIncompleteStep(issues: Issue[]): StepId | null {
  const steps = issues.filter((i) => i.level === "error").map((i) => STEPS.indexOf(i.step as StepId)).filter((n) => n >= 0);
  return steps.length ? STEPS[Math.min(...steps)] : null;
}
export const choicesLeft = (issues: Issue[]) => issues.filter((i) => i.level === "error").length;

export const errorsFor = (issues: Issue[], step: StepId) => issues.filter((i) => i.step === step && i.level === "error");
export const warningsFor = (issues: Issue[], step: StepId) => issues.filter((i) => i.step === step && i.level === "warn");
export const isComplete = (issues: Issue[]) => !issues.some((i) => i.level === "error");
export type { Derived };

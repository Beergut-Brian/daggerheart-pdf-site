/** Derived numbers. Pure: character + rules data in, numbers and "why?" rows out. Nothing is stored. */
import { getArmor, getClass, getSubclass, getWeapon, getAncestry } from "./data";
import { BARE_BONES, COMBAT_TRAINING, ENCHANTED, STALWART_CUMULATIVE, TRAITS } from "./rules";
import { core } from "./cite";
import type { Character, Derived, Effect, Feature, Src, Trait, WeaponView, WhyRow } from "./types";
import rules from "../../data/daggerheart/rules.json";

type Tier = "foundation" | "specialization" | "mastery";
export interface DeriveOptions { /** which subclass cards count; level 1 is foundation only */ subclassTiers?: Tier[] }

const CAPS = { hp: rules.caps.hp.value, stress: rules.caps.stress.value, armorScore: rules.caps.armorScore.value };
const SRC = { evasion: core(18), hp: core(18), stress: core(18), hope: core(18), level: core(18), armor: core(114), prof: core(18) };

/** Ancestry features that count for a character: both of a single ancestry, or slot 1 of A and slot 2 of B (DHB14 a). */
export function ancestryFeatures(c: Character): Feature[] {
  const a = c.ancestry;
  if (!a) return [];
  if (a.kind === "single") return getAncestry(a.id)?.features ?? [];
  const f = getAncestry(a.first)?.features[0], s = getAncestry(a.second)?.features[1];
  return [f, s].filter((x): x is Feature => !!x);
}

const sign = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);

export function derive(c: Character, opts: DeriveOptions = {}): Derived {
  const level = c.level, prof = rules.startingProficiency.value;
  const cls = getClass(c.classId), sub = getSubclass(c.subclassId);
  const primary = getWeapon(c.primaryId), secondary = getWeapon(c.secondaryId), armor = getArmor(c.armorId);
  const tiers = opts.subclassTiers ?? ["foundation"];

  // every number-changing effect with where it came from
  const sources: { label: string; src: Src; effects: Effect[] }[] = [];
  const add = (label: string, src: Src, effects?: Effect[]) => { if (effects?.length) sources.push({ label, src, effects }); };
  if (sub) for (const t of tiers) for (const f of sub[t] ?? []) add(`${f.name} (${sub.name})`, f.src, f.effects);
  for (const f of ancestryFeatures(c)) add(`${f.name} (ancestry)`, f.src, f.effects);
  for (const w of [primary, secondary]) if (w) add(w.name, w.src, w.effects);
  if (armor) add(armor.name, armor.src, armor.effects);
  // DHB13 a (STALWART_CUMULATIVE): the bonuses on the Stalwart cards are summed, so unlocking more tiers adds each card's bonus
  if (!STALWART_CUMULATIVE) throw new Error("only the cumulative reading is implemented");

  const val = (e: Effect) => (e.value === "proficiency" ? prof : e.value);
  const sum = (stat: string) => sources.flatMap((s) => s.effects.filter((e) => e.stat === stat).map((e) => ({ s, n: val(e) })));
  const rowsFor = (stat: string): WhyRow[] => sum(stat).map(({ s, n }) => ({ label: s.label, value: sign(n), src: s.src }));
  const total = (stat: string) => sum(stat).reduce((a, x) => a + x.n, 0);

  // traits
  const spellcast = sub?.spellcastTrait ?? null;
  const traits = {} as Derived["traits"];
  for (const t of TRAITS) { const b = c.traits[t]; traits[t] = { base: b, effective: b === null ? null : b + total(t) }; }

  // Evasion
  const evWhy: WhyRow[] = [];
  let evasion = 0;
  if (cls) { evasion = cls.evasion; evWhy.push({ label: `${cls.name}, starting Evasion`, value: String(cls.evasion), src: cls.src }); }
  evWhy.push(...rowsFor("evasion")); evasion += total("evasion");
  const noWeapons = !primary && !secondary;
  if (cls?.grantedWeapon && noWeapons) { evasion += cls.grantedWeapon.evasionBonus; evWhy.push({ label: `${cls.grantedWeapon.name} is your active weapon`, value: sign(cls.grantedWeapon.evasionBonus), src: cls.classFeatures[0].src }); }

  // HP and Stress
  let hp = 0; const hpWhy: WhyRow[] = [];
  if (cls) { hp = cls.hp; hpWhy.push({ label: `${cls.name}, starting Hit Points`, value: String(cls.hp), src: cls.src }); }
  hpWhy.push(...rowsFor("hp")); hp += total("hp");
  const rawHp = hp;
  if (hp > CAPS.hp) { hpWhy.push({ label: "Maximum", value: `cap ${CAPS.hp}`, src: rules.caps.hp.src as Src }); hp = CAPS.hp; }
  let stress = rules.startingStress.value; const stWhy: WhyRow[] = [{ label: "Every class starts with 6 Stress", value: String(stress), src: rules.startingStress.src as Src }];
  stWhy.push(...rowsFor("stress")); stress += total("stress");
  const rawStress = stress;
  if (stress > CAPS.stress) { stWhy.push({ label: "Maximum", value: `cap ${CAPS.stress}`, src: rules.caps.stress.src as Src }); stress = CAPS.stress; }

  // Armor Score and thresholds (DHB18 a: threshold bonuses hit Major and Severe both)
  const asWhy: WhyRow[] = [], thWhy: WhyRow[] = [];
  let armorScore = 0, major = level, severe = 2 * level, bareBones = false;
  if (armor) {
    armorScore = armor.baseScore; major = armor.baseThresholds.major + level; severe = armor.baseThresholds.severe + level;
    asWhy.push({ label: `${armor.name}, base Armor Score`, value: String(armor.baseScore), src: armor.src });
    thWhy.push({ label: `${armor.name}, base thresholds`, value: `${armor.baseThresholds.major} / ${armor.baseThresholds.severe}`, src: armor.src });
    thWhy.push({ label: "Your level, added to both", value: sign(level), src: SRC.level });
  } else if (c.domainCardIds.includes(BARE_BONES.cardId)) {
    bareBones = true;
    const str = traits.strength.effective ?? 0;
    armorScore = BARE_BONES.baseScore + str; major = BARE_BONES.thresholds.major + level; severe = BARE_BONES.thresholds.severe + level;
    asWhy.push({ label: "Bare Bones, base Armor Score", value: String(BARE_BONES.baseScore), src: BARE_BONES.src });
    asWhy.push({ label: "Your Strength", value: sign(str), src: BARE_BONES.src });
    thWhy.push({ label: "Bare Bones, base thresholds", value: `${BARE_BONES.thresholds.major} / ${BARE_BONES.thresholds.severe}`, src: BARE_BONES.src });
    thWhy.push({ label: "Your level, added to both", value: sign(level), src: SRC.level });
  } else {
    asWhy.push({ label: "No armor: Armor Score 0", value: "0", src: SRC.armor });
    thWhy.push({ label: "No armor: Major = level, Severe = 2 × level", value: `${major} / ${severe}`, src: SRC.armor });
  }
  armorScore += total("armorScore"); asWhy.push(...rowsFor("armorScore"));
  const rawArmor = armorScore;
  if (armorScore > CAPS.armorScore) { asWhy.push({ label: "Maximum", value: `cap ${CAPS.armorScore}`, src: rules.caps.armorScore.src as Src }); armorScore = CAPS.armorScore; }
  const bonusMajor = total("thrMajor"), bonusSevere = total("thrSevere");
  major += bonusMajor; severe += bonusSevere;
  for (const r of [...rowsFor("thrMajor")]) thWhy.push({ ...r, label: `${r.label}, Major` });
  for (const r of rowsFor("thrSevere")) thWhy.push({ ...r, label: `${r.label}, Severe` });
  if (armor?.id === ENCHANTED.armorId) {
    const t = spellcast ? (traits[spellcast].effective ?? 0) : 0;
    major += t; severe += t;
    thWhy.push({ label: spellcast ? `Enchanted: Spellcast trait (${spellcast})` : "Enchanted: no Spellcast trait", value: sign(t), src: ENCHANTED.src });
  }

  // weapons
  const weapons: WeaponView[] = [];
  const physBonus = cls?.id === COMBAT_TRAINING.classId ? level : 0;
  const view = (w: NonNullable<typeof primary>): WeaponView => {
    const d = w.damage; const flat = d.mod + (d.type === "phy" ? physBonus : 0);
    const type = d.type === "mag" ? "magic" : "physical";
    const tr: Trait | null = w.trait === "spellcast" ? spellcast : (w.trait as Trait);
    return { rec: w, name: w.name, trait: tr, traitNote: w.trait === "spellcast" && !spellcast ? "needs a Spellcast trait" : undefined,
      damage: `${prof}${d.dice}${flat ? sign(flat) : ""} ${type}`, range: w.range, hands: w.burden, src: w.src };
  };
  if (primary) weapons.push(view(primary));
  if (secondary) weapons.push(view(secondary));
  if (cls?.grantedWeapon && noWeapons) {
    const g = cls.grantedWeapon, ch = c.featureChoices["brawler-trait"];
    const [a, b] = g.damage.split(" ")[0].split("+");
    weapons.push({ rec: null, name: g.name, trait: typeof ch === "string" ? (ch as Trait) : null, traitNote: typeof ch === "string" ? undefined : "trait of your choice",
      damage: `${prof}${a}+${prof}${b} physical`, range: g.range, hands: 0, src: cls.classFeatures[0].src });
  }

  // Experiences: +2 each; Clank adds +1 to the one the player picks
  const clank = ancestryFeatures(c).some((f) => f.id === "purposeful-design");
  const pick = c.featureChoices["clank-experience"];
  const experiences = c.experiences.map((e, i) => ({ name: e.name, description: (e.description ?? "").trim(), bonus: rules.startingExperiences.modifier + (clank && pick === String(i) ? 1 : 0) }));

  const domainCardCount = rules.startingDomainCards.count + total("domainCards");
  return {
    proficiency: prof, level, traits, evasion, hp, stress, hope: rules.startingHope.value, hopeMax: rules.startingHope.max,
    raw: { hp: rawHp, stress: rawStress, armorScore: rawArmor }, armorScore, thrMajor: major, thrSevere: severe, hasArmor: !!armor || bareBones, bareBones, spellcastTrait: spellcast, weapons, domainCardCount, tideTokenMax: c.communityId === "seaborne" ? level : 0, experiences,
    why: {
      evasion: evWhy, hp: hpWhy, stress: stWhy,
      hope: [{ label: "You start with 2 Hope, up to 6", value: "2", src: rules.startingHope.src as Src }],
      armorScore: asWhy, thresholds: thWhy,
    },
  };
}

/** Types for the builder. Rules data comes from app/data/daggerheart; nothing here invents a rule. */
export type BookId = "core" | "hope-and-fear";
export type Trait = "agility" | "strength" | "finesse" | "instinct" | "presence" | "knowledge";
export interface Src { book: BookId; page?: number; pdf: number; card?: string }
export interface Effect { stat: string; op: "add"; value: number | "proficiency"; when?: string; choice?: string }
export interface Feature { id: string; name: string; summary: string; position?: number; cost?: { hope: number }; effects?: Effect[]; src: Src }
export interface ClassRec {
  id: string; name: string; book: BookId; src: Src; domains: [string, string]; evasion: number; hp: number;
  classItems: [string, string]; hopeFeature: Feature; classFeatures: Feature[]; subclassIds: [string, string];
  grantedWeapon?: { name: string; trait: string; range: string; damage: string; evasionBonus: number; when: string };
  comboDie?: string; patron?: { startingFavor: number; patronDie: string; spheres: string[] };
}
export interface Stance { id: string; name: string; tier: number; summary: string; src: Src }
export interface SubclassRec {
  id: string; classId: string; name: string; book?: BookId; spellcastTrait: Trait | null; src: Src;
  foundation: Feature[]; specialization: Feature[]; mastery: Feature[];
  stanceChoice?: { tier: number; count: number }; stances?: Stance[];
}
export interface AncestryRec { id: string; name: string; book: BookId; src: Src; blurb: string; features: [Feature, Feature] }
export interface CommunityRec { id: string; name: string; book: BookId; src: Src; blurb: string; feature: Feature }
export interface DomainCardRec { id: string; name: string; domain: string; level: number; type: string; recall: number; book: BookId; src: Src; summary: string }
export interface WeaponRec {
  id: string; name: string; book: BookId; src: Src; tier: number; slot: "primary" | "secondary" | "wheelchair";
  category: "physical" | "magic"; trait: string; range: string; damage: { dice: string; mod: number; type: string };
  burden: 1 | 2; feature: { name: string; summary: string } | null; effects: Effect[];
}
export interface ArmorRec {
  id: string; name: string; book: BookId; src: Src; tier: number; baseThresholds: { major: number; severe: number };
  baseScore: number; feature: { name: string; summary: string } | null; effects: Effect[];
}
export interface TransformationRec {
  id: string; name: string; book: BookId; src: Src; blurb: string; needsGmPermission: true; questionCount: number;
  features: { id: string; name: string; summary: string; src: Src }[];
}
/** A source in the official class guide PDF (no book page link). */
export interface GuideSrc { guide: "Class guide"; pdf: number }
export interface SuggestedWeapon { weaponId: string; name: string; trait: string; range: string; damage: { dice: string; mod: number; type: string } }
export interface SuggestedTraitsRec {
  classId: string; traits: Record<Trait, number>; primaryWeapon: SuggestedWeapon; secondaryWeapon: SuggestedWeapon | null;
  armor: { armorId: string; name: string; baseThresholds: { major: number; severe: number }; baseScore: number }; src: GuideSrc;
}
export interface CommunityAdjectivesRec { communityId: string; book: BookId; src: Src; adjectives: string[] }
export interface QuestionRec { classId: string; book: BookId; src: Src; background: string[]; connections: string[] }

export type AncestryChoice =
  | { kind: "single"; id: string }
  | { kind: "mixed"; label: string; first: string; second: string; extra?: string };

export interface CustomEntry { id: string; kind: "experience" | "item" | "note"; text: string; homebrew: true }

/** An Experience: a name (worth +2) and an optional description of what it means for the character. Older saves held one `text`. */
export interface Experience { name: string; description?: string }

/** A connection: the character you ask, your question, and their answer (plain text). */
export interface ConnectionEntry { character: string; question: string; answer: string }

export interface Character {
  schema: 1; id: string; created: string; updated: string;
  name: string; pronouns: string; description: string; level: 1;
  classId: string | null; subclassId: string | null;
  featureChoices: Record<string, string | string[]>;
  ancestry: AncestryChoice | null; communityId: string | null; adjectives: string[];
  /** Optional H&F transformation; needs GM permission, outside the domain card limit. Absent in older saves. */
  transformationId?: string | null;
  traits: Record<Trait, number | null>;
  primaryId: string | null; secondaryId: string | null; armorId: string | null;
  potion: "health" | "stamina" | null; classItem: 0 | 1 | null; spellFocus: string; gold: string;
  experiences: [Experience, Experience];
  domainCardIds: string[];
  background: { q: string; a: string }[];
  /** One entry per question asked of another character at the table. Older saves held three { q, a } rows. */
  connections: ConnectionEntry[];
  customEntries: CustomEntry[];
  dataVersion: string;
}

export interface Cite { label: string; href: string; aria: string; title: string }
export interface WhyRow { label: string; value: string; src?: Src }
export interface WeaponView { rec: WeaponRec | null; name: string; trait: Trait | null; traitNote?: string; damage: string; range: string; hands: number; src: Src }
export interface Derived {
  proficiency: number; level: number;
  traits: Record<Trait, { base: number | null; effective: number | null }>;
  evasion: number; hp: number; stress: number; hope: number; hopeMax: number;
  raw: { hp: number; stress: number; armorScore: number };
  armorScore: number; thrMajor: number; thrSevere: number; hasArmor: boolean;
  /** True when the Bare Bones card sets the armor numbers (card held, no armor worn). */
  bareBones: boolean;
  spellcastTrait: Trait | null;
  weapons: WeaponView[]; domainCardCount: number;
  /** Seaborne "Know the Tide": most tokens the community card holds (= level); 0 for other communities. */
  tideTokenMax: number;
  experiences: { name: string; description: string; bonus: number }[];
  why: Record<"evasion" | "hp" | "stress" | "hope" | "armorScore" | "thresholds", WhyRow[]>;
}
export interface Issue { id: string; level: "error" | "warn" | "info"; step: string; message: string; src?: Src }

import classesJson from "../../data/daggerheart/classes.json";
import subclassesJson from "../../data/daggerheart/subclasses.json";
import ancestriesJson from "../../data/daggerheart/ancestries.json";
import communitiesJson from "../../data/daggerheart/communities.json";
import cardsJson from "../../data/daggerheart/domain-cards.json";
import weaponsJson from "../../data/daggerheart/weapons.json";
import armorJson from "../../data/daggerheart/armor.json";
import questionsJson from "../../data/daggerheart/questions.json";
import versionJson from "../../data/daggerheart/version.json";
import type { AncestryRec, ArmorRec, ClassRec, CommunityRec, DomainCardRec, QuestionRec, SubclassRec, WeaponRec } from "./types";

export const CLASSES = classesJson as unknown as ClassRec[];
export const SUBCLASSES = subclassesJson as unknown as SubclassRec[];
export const ANCESTRIES = ancestriesJson as unknown as AncestryRec[];
export const COMMUNITIES = communitiesJson as unknown as CommunityRec[];
export const CARDS = cardsJson as unknown as DomainCardRec[];
export const WEAPONS = weaponsJson as unknown as WeaponRec[];
export const ARMORS = armorJson as unknown as ArmorRec[];
export const QUESTIONS = questionsJson as unknown as QuestionRec[];
export const DATA_VERSION: string = versionJson.dataVersion;

const by = <T extends { id: string }>(l: T[]) => new Map(l.map((x) => [x.id, x]));
const classMap = by(CLASSES), subMap = by(SUBCLASSES), ancMap = by(ANCESTRIES), comMap = by(COMMUNITIES), cardMap = by(CARDS), wpnMap = by(WEAPONS), armMap = by(ARMORS);

export const getClass = (id: string | null | undefined) => (id ? classMap.get(id) : undefined);
export const getSubclass = (id: string | null | undefined) => (id ? subMap.get(id) : undefined);
export const getAncestry = (id: string | null | undefined) => (id ? ancMap.get(id) : undefined);
export const getCommunity = (id: string | null | undefined) => (id ? comMap.get(id) : undefined);
export const getCard = (id: string | null | undefined) => (id ? cardMap.get(id) : undefined);
export const getWeapon = (id: string | null | undefined) => (id ? wpnMap.get(id) : undefined);
export const getArmor = (id: string | null | undefined) => (id ? armMap.get(id) : undefined);
export const getQuestions = (classId: string | null | undefined) => QUESTIONS.find((q) => q.classId === classId);
export const subclassesOf = (classId: string) => SUBCLASSES.filter((s) => s.classId === classId);
/** Tier 1 gear (the data holds Tier 1 only at level 1). */
export const tier1Weapons = () => WEAPONS.filter((w) => w.tier === 1);
export const tier1Armors = () => ARMORS.filter((a) => a.tier === 1);

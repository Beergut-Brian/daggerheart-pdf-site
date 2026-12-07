/** Browser storage. Key dhb:characters:v1 holds a map of id to Character; dhb:last the last one opened. Nothing leaves the browser. */
import { getQuestions, getTransformation, getAncestry, getArmor, getCard, getClass, getCommunity, getSubclass, getWeapon } from "./data";
import { BARE_BONES, MAX_CONNECTIONS } from "./rules";
import { newCharacter, newId } from "./character";
import type { Character } from "./types";
import { readMeta, updateMeta } from "./sync";

export const KEY = "dhb:characters:v1";
export const LAST = "dhb:last";
export type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const browserStore = (): Store | null => { try { return typeof localStorage === "undefined" ? null : localStorage; } catch { return null; } };

/** Older characters held each Experience as one `text`: it becomes the name, with no description. Runs for saves, share links and imported files. */
function withExperiences(r: Record<string, unknown>): Record<string, unknown> {
  if (!Array.isArray(r.experiences)) return r;
  const exps = r.experiences.map((e) => {
    if (!e || typeof e !== "object") return e;
    const x = e as Record<string, unknown>;
    if (typeof x.name === "string") return typeof x.description === "string" && x.description ? { name: x.name, description: x.description } : { name: x.name };
    if (typeof x.text === "string") return { name: x.text };
    return e;
  });
  return { ...r, experiences: exps };
}

/** Older characters held three { q, a } connection rows. Each becomes an entry with no character name; a row with neither a question of the player's own nor an answer is skipped. */
function withConnections(r: Record<string, unknown>): Record<string, unknown> {
  if (!Array.isArray(r.connections)) return r;
  const book = getQuestions(typeof r.classId === "string" ? r.classId : null)?.connections ?? [];
  const out: unknown[] = [];
  for (const e of r.connections) {
    if (!e || typeof e !== "object") { out.push(e); continue; }
    const x = e as Record<string, unknown>;
    if (typeof x.question === "string" || typeof x.answer === "string" || typeof x.character === "string") { out.push({ character: typeof x.character === "string" ? x.character : "", question: typeof x.question === "string" ? x.question : "", answer: typeof x.answer === "string" ? x.answer : "" }); continue; } // already the new shape
    const q = typeof x.q === "string" ? x.q : "", a = typeof x.a === "string" ? x.a : "";
    if (!a.trim() && (!q.trim() || book.includes(q))) continue;
    out.push({ character: "", question: q, answer: a });
  }
  return { ...r, connections: out };
}

/** Old schemas are upgraded here. Only schema 1 exists. */
export function upgrade(raw: unknown): Character | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (r.schema !== 1 || typeof r.id !== "string") return null;
  return withConnections(withExperiences(r)) as unknown as Character;
}

/** Ids a character refers to that the rules data does not know. Used by import. */
export function unknownIds(c: Character): string[] {
  const bad: string[] = [];
  const chk = (kind: string, id: string | null, ok: unknown) => { if (id && !ok) bad.push(`${kind} "${id}"`); };
  chk("class", c.classId, getClass(c.classId)); chk("subclass", c.subclassId, getSubclass(c.subclassId));
  chk("community", c.communityId, getCommunity(c.communityId)); chk("transformation", c.transformationId ?? null, getTransformation(c.transformationId));
  if (c.ancestry?.kind === "single") chk("ancestry", c.ancestry.id, getAncestry(c.ancestry.id));
  if (c.ancestry?.kind === "mixed") { chk("ancestry", c.ancestry.first, getAncestry(c.ancestry.first)); chk("ancestry", c.ancestry.second, getAncestry(c.ancestry.second)); }
  chk("weapon", c.primaryId, getWeapon(c.primaryId)); chk("weapon", c.secondaryId, getWeapon(c.secondaryId)); chk("armor", c.armorId === BARE_BONES.armorId ? null : c.armorId, getArmor(c.armorId));
  for (const id of c.domainCardIds) chk("domain card", id, getCard(id));
  return bad;
}

export function readAll(store: Store | null = browserStore()): { characters: Record<string, Character>; corrupt: boolean } {
  if (!store) return { characters: {}, corrupt: false };
  let blob: string | null = null;
  try { blob = store.getItem(KEY); } catch { return { characters: {}, corrupt: false }; }
  if (!blob) return { characters: {}, corrupt: false };
  try {
    const map = JSON.parse(blob) as Record<string, unknown>;
    if (!map || typeof map !== "object" || Array.isArray(map)) throw new Error("not a map");
    const characters: Record<string, Character> = {};
    for (const [id, v] of Object.entries(map)) { const c = upgrade(v); if (c) characters[id] = c; }
    return { characters, corrupt: false };
  } catch { return { characters: {}, corrupt: true }; }
}

/** Returns false when the browser refuses (full, blocked): the UI shows the banner. */
export function writeAll(characters: Record<string, Character>, store: Store | null = browserStore()): boolean {
  if (!store) return false;
  try { store.setItem(KEY, JSON.stringify(characters)); return true; } catch { return false; }
}

/** Characters the browser refused to store, kept for this page session so the builder still works (the UI shows the banner). */
const unsaved = new Map<string, Character>();

/** Told after every save and delete in this browser (set by the sync runner when someone is signed in). `isNew`: the character was not in this browser before. */
export const hooks: { saved: ((c: Character, isNew: boolean) => void) | null; deleted: ((id: string) => void) | null } = { saved: null, deleted: null };

export function saveCharacter(c: Character, store: Store | null = browserStore()): boolean {
  const { characters, corrupt } = readAll(store);
  if (corrupt) { unsaved.set(c.id, c); return false; } // never overwrite a blob we could not read
  const isNew = !characters[c.id];
  characters[c.id] = { ...c, updated: new Date().toISOString(), dataVersion: c.dataVersion };
  const ok = writeAll(characters, store);
  if (ok) unsaved.delete(c.id); else unsaved.set(c.id, c);
  if (ok) try { store?.setItem(LAST, c.id); } catch { /* ignore */ }
  if (ok) hooks.saved?.(characters[c.id], isNew);
  return ok;
}
export const loadCharacter = (id: string, store: Store | null = browserStore()) => readAll(store).characters[id] ?? unsaved.get(id) ?? null;
export const isStored = (id: string, store: Store | null = browserStore()) => !!readAll(store).characters[id];
export const listCharacters = (store: Store | null = browserStore()) => Object.values(readAll(store).characters).sort((a, b) => b.updated.localeCompare(a.updated));
export function deleteCharacter(id: string, store: Store | null = browserStore()): boolean {
  unsaved.delete(id); const { characters } = readAll(store); delete characters[id];
  const ok = writeAll(characters, store);
  // a character an account holds is deleted there too: now when signed in, otherwise when that account next signs in on this browser
  if (ok) { const link = readMeta(store).links[id]; if (link) updateMeta((m) => { m.deletes[id] = link.user; delete m.links[id]; }, store); hooks.deleted?.(id); }
  return ok;
}
export function duplicateCharacter(id: string, store: Store | null = browserStore()): Character | null {
  const c = loadCharacter(id, store); if (!c) return null;
  const copy: Character = { ...JSON.parse(JSON.stringify(c)), id: newId(), name: c.name ? `${c.name} (copy)` : "", created: new Date().toISOString() };
  return saveCharacter(copy, store) ? copy : null;
}

/** Export: the Character as a .dhchar.json text. */
export const exportText = (c: Character): string => JSON.stringify(c, null, 2);

/** An imported file is untrusted: fill gaps from a blank character and refuse parts of the wrong kind. */
function shapeOf(raw: Character): Character | null {
  const base = newCharacter();
  const obj = (v: unknown) => !!v && typeof v === "object" && !Array.isArray(v);
  const strs = (v: unknown) => Array.isArray(v) && v.every((x) => typeof x === "string");
  const qa = (v: unknown) => Array.isArray(v) && v.every((x) => obj(x) && typeof (x as { q: unknown }).q === "string" && typeof (x as { a: unknown }).a === "string");
  const conn = (v: unknown) => Array.isArray(v) && v.every((x) => obj(x) && ["character", "question", "answer"].every((k) => typeof (x as Record<string, unknown>)[k] === "string"));
  const c = { ...base, ...raw } as Character;
  const str = ["name", "pronouns", "description", "spellFocus", "gold", "created", "updated", "dataVersion"] as const;
  if (str.some((k) => typeof c[k] !== "string")) return null;
  if (!obj(c.featureChoices) || !Object.values(c.featureChoices).every((v) => typeof v === "string" || strs(v))) return null;
  if (!obj(c.traits) || Object.keys(base.traits).some((k) => { const v = (c.traits as Record<string, unknown>)[k]; return v !== null && typeof v !== "number"; })) return null;
  if (c.transformationId !== undefined && c.transformationId !== null && typeof c.transformationId !== "string") return null;
  if (c.connections.length > MAX_CONNECTIONS) return null;
  if (!strs(c.adjectives) || !strs(c.domainCardIds) || !qa(c.background) || !conn(c.connections)) return null;
  if (!Array.isArray(c.experiences) || c.experiences.length !== 2 || c.experiences.some((e) => !obj(e) || typeof e.name !== "string" || (e.description !== undefined && typeof e.description !== "string"))) return null;
  if (!Array.isArray(c.customEntries) || c.customEntries.some((e) => !obj(e) || typeof e.text !== "string")) return null;
  if (c.ancestry !== null && !(obj(c.ancestry) && ["single", "mixed"].includes((c.ancestry as { kind: string }).kind))) return null;
  return { ...c, level: 1 };
}

/** Import: parse, check schema and ids, refuse unknown ids and unflagged homebrew entries. */
export function importText(text: string): { ok: true; character: Character } | { ok: false; error: string } {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { ok: false, error: "That file is not valid JSON." }; }
  const up = upgrade(raw);
  if (!up) return { ok: false, error: "That file is not a Daggerheart builder character (schema 1)." };
  const c = shapeOf(up);
  if (!c) return { ok: false, error: "That file is missing parts of a character, or they are the wrong kind." };
  const bad = unknownIds(c);
  if (bad.length) return { ok: false, error: `This file refers to things this builder does not know: ${bad.join(", ")}.` };
  if (c.customEntries.some((e) => (e as { homebrew?: unknown }).homebrew !== true)) return { ok: false, error: "A custom entry is missing its Homebrew flag, so the file was refused." };
  return { ok: true, character: c };
}

/** Browser storage. Key dhb:characters:v1 holds a map of id to Character; dhb:last the last one opened. Nothing leaves the browser. */
import { getAncestry, getArmor, getCard, getClass, getCommunity, getSubclass, getWeapon } from "./data";
import { newId } from "./character";
import type { Character } from "./types";

export const KEY = "dhb:characters:v1";
export const LAST = "dhb:last";
export type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const browserStore = (): Store | null => { try { return typeof localStorage === "undefined" ? null : localStorage; } catch { return null; } };

/** Old schemas are upgraded here. Only schema 1 exists. */
export function upgrade(raw: unknown): Character | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (r.schema !== 1 || typeof r.id !== "string") return null;
  return raw as Character;
}

/** Ids a character refers to that the rules data does not know. Used by import. */
export function unknownIds(c: Character): string[] {
  const bad: string[] = [];
  const chk = (kind: string, id: string | null, ok: unknown) => { if (id && !ok) bad.push(`${kind} "${id}"`); };
  chk("class", c.classId, getClass(c.classId)); chk("subclass", c.subclassId, getSubclass(c.subclassId));
  chk("community", c.communityId, getCommunity(c.communityId));
  if (c.ancestry?.kind === "single") chk("ancestry", c.ancestry.id, getAncestry(c.ancestry.id));
  if (c.ancestry?.kind === "mixed") { chk("ancestry", c.ancestry.first, getAncestry(c.ancestry.first)); chk("ancestry", c.ancestry.second, getAncestry(c.ancestry.second)); }
  chk("weapon", c.primaryId, getWeapon(c.primaryId)); chk("weapon", c.secondaryId, getWeapon(c.secondaryId)); chk("armor", c.armorId, getArmor(c.armorId));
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

export function saveCharacter(c: Character, store: Store | null = browserStore()): boolean {
  const { characters, corrupt } = readAll(store);
  if (corrupt) return false; // never overwrite a blob we could not read
  characters[c.id] = { ...c, updated: new Date().toISOString(), dataVersion: c.dataVersion };
  const ok = writeAll(characters, store);
  if (ok) try { store?.setItem(LAST, c.id); } catch { /* ignore */ }
  return ok;
}
export const loadCharacter = (id: string, store: Store | null = browserStore()) => readAll(store).characters[id] ?? null;
export const listCharacters = (store: Store | null = browserStore()) => Object.values(readAll(store).characters).sort((a, b) => b.updated.localeCompare(a.updated));
export function deleteCharacter(id: string, store: Store | null = browserStore()): boolean {
  const { characters } = readAll(store); delete characters[id]; return writeAll(characters, store);
}
export function duplicateCharacter(id: string, store: Store | null = browserStore()): Character | null {
  const c = loadCharacter(id, store); if (!c) return null;
  const copy: Character = { ...JSON.parse(JSON.stringify(c)), id: newId(), name: c.name ? `${c.name} (copy)` : "", created: new Date().toISOString() };
  return saveCharacter(copy, store) ? copy : null;
}

/** Export: the Character as a .dhchar.json text. */
export const exportText = (c: Character): string => JSON.stringify(c, null, 2);

/** Import: parse, check schema and ids, refuse unknown ids and unflagged homebrew entries. */
export function importText(text: string): { ok: true; character: Character } | { ok: false; error: string } {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { ok: false, error: "That file is not valid JSON." }; }
  const c = upgrade(raw);
  if (!c) return { ok: false, error: "That file is not a Daggerheart builder character (schema 1)." };
  const bad = unknownIds(c);
  if (bad.length) return { ok: false, error: `This file refers to things this builder does not know: ${bad.join(", ")}.` };
  if ((c.customEntries ?? []).some((e) => (e as { homebrew?: unknown }).homebrew !== true)) return { ok: false, error: "A custom entry is missing its Homebrew flag, so the file was refused." };
  return { ok: true, character: { ...c, customEntries: c.customEntries ?? [] } };
}

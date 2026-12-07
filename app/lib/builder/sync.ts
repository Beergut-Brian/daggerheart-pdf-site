/**
 * Character sync, the logic with no React and no network: what to do when the account list and this browser's list meet.
 * The account is the source of truth and the browser is a cache. Which characters were last synced with which account is
 * kept apart from the characters, under dhb:sync:v1, so a Character never changes shape.
 */
import type { Character } from "./types";

type Store = Pick<Storage, "getItem" | "setItem">;
export const SYNC_KEY = "dhb:sync:v1";

/** `user` is the account the browser copy was last synced with; `at` is the character's `updated` at that moment. */
export type Link = { user: string; at: string };
export type SyncMeta = { links: Record<string, Link>; deletes: Record<string, string> };
/** The part of a public.characters row the merge looks at (data is already upgraded to a Character). */
export type Remote = { id: string; client_updated: string; deleted: boolean; character: Character };

const browserStore = (): Store | null => { try { return typeof localStorage === "undefined" ? null : localStorage; } catch { return null; } };

export function readMeta(store: Store | null = browserStore()): SyncMeta {
  const empty: SyncMeta = { links: {}, deletes: {} };
  try {
    const raw = store?.getItem(SYNC_KEY); if (!raw) return empty;
    const m = JSON.parse(raw) as Partial<SyncMeta>;
    const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
    const links: Record<string, Link> = {}, deletes: Record<string, string> = {};
    for (const [id, l] of Object.entries(obj(m.links))) { const x = obj(l); if (typeof x.user === "string" && typeof x.at === "string") links[id] = { user: x.user, at: x.at }; }
    for (const [id, u] of Object.entries(obj(m.deletes))) if (typeof u === "string") deletes[id] = u;
    return { links, deletes };
  } catch { return empty; }
}
export function writeMeta(meta: SyncMeta, store: Store | null = browserStore()): boolean {
  try { store?.setItem(SYNC_KEY, JSON.stringify(meta)); return !!store; } catch { return false; }
}
export function updateMeta(f: (m: SyncMeta) => void, store: Store | null = browserStore()): void {
  const m = readMeta(store); f(m); writeMeta(m, store);
}

const ms = (t: string) => { const n = Date.parse(t); return Number.isNaN(n) ? 0 : n; };
const same = (a: string, b: string) => ms(a) === ms(b);
const newer = (a: string, b: string) => ms(a) > ms(b);

/** Where a browser character stands for one signed-in account. Another account's characters are never offered to this one. */
export type Standing = "synced" | "browser-only" | "other-account";
export function standing(id: string, userId: string, links: Record<string, Link>): Standing {
  const l = links[id];
  return !l ? "browser-only" : l.user === userId ? "synced" : "other-account";
}
/** The characters the "Save to my account" button would save: on this browser, linked to no account. */
export const offerable = (local: Character[], userId: string, links: Record<string, Link>) => local.filter((c) => standing(c.id, userId, links) === "browser-only");

const day = (t: string) => new Date(ms(t) || Date.now()).toISOString().slice(0, 10);
/** The older side of a conflict, kept as a character of its own. `id` is a fresh id. */
export const conflictCopy = (c: Character, id: string): Character => ({ ...c, id, name: `${c.name.trim() || "Unnamed character"} (copy from ${day(c.updated)})`.slice(0, 90) });

export type Plan = {
  /** Account version to write into this browser, replacing the browser copy (or adding one). `base` is the `snapshot` the browser copy had when planned (null: none). */
  pull: { character: Character; base: string | null }[];
  /** Browser copies to remove: the account says deleted and the browser copy never changed since. */
  removeLocal: string[];
  /** Browser copies to send to the account (same id). */
  push: string[];
  /** Older side of a conflict: a new character (new id) to add to this browser and send to the account. */
  copies: Character[];
  /** Deletions made on this browser that the account has not heard of yet. */
  deleteRemote: string[];
  /** Browser copies identical to the account's: only the link is recorded. */
  relink: string[];
  /** Pending deletions that need nothing more (the account has no such live row). */
  dropDeletes: string[];
  /** Browser copies whose link to this account is dropped (the account no longer has them): they become "This browser only". */
  unlink: string[];
};

/**
 * The merge on load. `local` is this browser's characters, `remote` the account's rows. Never touches browser characters that
 * are not linked to this account (those wait for the button) nor ones linked to another account.
 */
export function planMerge(a: { local: Record<string, Character>; remote: Remote[]; meta: SyncMeta; userId: string; newId: () => string }): Plan {
  const { local, meta, userId } = a;
  const plan: Plan = { pull: [], removeLocal: [], push: [], copies: [], deleteRemote: [], relink: [], dropDeletes: [], unlink: [] };
  const remoteIds = new Set(a.remote.map((r) => r.id));

  for (const r of a.remote) {
    const mine = local[r.id];
    const link = meta.links[r.id];
    const base = link && link.user === userId ? link.at : null;
    const pendingDelete = meta.deletes[r.id] === userId;
    if (pendingDelete) { (r.deleted ? plan.dropDeletes : plan.deleteRemote).push(r.id); continue; }
    if (r.deleted) {
      if (!mine) continue;
      if (base === null) continue; // never synced from here: it waits for the button like any other browser-only character
      if (newer(mine.updated, base)) plan.push.push(r.id); // edited here after the last sync: it comes back
      else plan.removeLocal.push(r.id); // deleted on another device and untouched here
      continue;
    }
    if (!mine) { plan.pull.push({ character: r.character, base: null }); continue; } // a fresh browser, or a new character from another device
    if (link && link.user !== userId) continue; // belongs to another account on this browser: left alone
    if (base === null) {
      // The same id is in both and nothing records a last sync, so the two cannot be told apart by change: equal copies are linked, different ones kept both.
      if (same(mine.updated, r.client_updated)) plan.relink.push(r.id);
      else if (newer(mine.updated, r.client_updated)) { plan.copies.push(conflictCopy(r.character, a.newId())); plan.push.push(r.id); }
      else { plan.copies.push(conflictCopy(mine, a.newId())); plan.pull.push({ character: r.character, base: mine.updated }); }
      continue;
    }
    const localChanged = newer(mine.updated, base), remoteChanged = newer(r.client_updated, base);
    if (!localChanged && !remoteChanged) continue;
    if (localChanged && !remoteChanged) plan.push.push(r.id);
    else if (!localChanged) plan.pull.push({ character: r.character, base: mine.updated });
    else if (same(mine.updated, r.client_updated)) plan.relink.push(r.id);
    else if (newer(mine.updated, r.client_updated)) { plan.copies.push(conflictCopy(r.character, a.newId())); plan.push.push(r.id); }
    else { plan.copies.push(conflictCopy(mine, a.newId())); plan.pull.push({ character: r.character, base: mine.updated }); }
  }

  for (const [id, who] of Object.entries(meta.deletes)) if (who === userId && !remoteIds.has(id)) plan.dropDeletes.push(id);
  // at "" marks a character made while signed in whose first upload has not happened yet: it is sent; any other link to a row the account no longer has is dropped
  for (const [id, l] of Object.entries(meta.links)) if (l.user === userId && local[id] && !remoteIds.has(id)) (l.at === "" ? plan.push : plan.unlink).push(id);
  return plan;
}

/** The Supabase row for a character. `user_id` is the signed-in user; RLS pins it to them. */
export function toRow(c: Character, userId: string) {
  return {
    id: c.id, user_id: userId, schema: c.schema, data_version: String(c.dataVersion).slice(0, 20), name: c.name.slice(0, 90),
    class_id: c.classId ? c.classId.slice(0, 40) : null, data: c, client_updated: c.updated, deleted_at: null as string | null,
  };
}

"use client";
/**
 * Character sync in the browser: the part of sync.ts that talks to Supabase. Signed out it does nothing at all.
 * Saves reach localStorage first (storage.ts); this module then sends them to public.characters about 2 s after the last change.
 */
import { useSyncExternalStore } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { browserClient } from "../supabase/client";
import { newId } from "./character";
import { hooks, loadCharacter, readAll, upgrade, writeAll } from "./storage";
import { offerable, planMerge, readMeta, standing, toRow, updateMeta, type Remote } from "./sync";
import type { Character } from "./types";

export const PUSH_DELAY_MS = 2000;

export type SyncState = {
  /** The signed-in account, or null (signed out, or accounts are off). */
  userId: string | null;
  /** The account list has been merged with this browser's list. */
  ready: boolean;
  /** The account could not be reached on load. */
  offline: boolean;
  /** "Save to my account" is running. */
  busy: boolean;
  /** Characters whose last upload failed: they stay in this browser and show "Try again". */
  failed: ReadonlySet<string>;
  /** Changes whenever sync changed this browser's characters, so screens re-read them. */
  version: number;
  /** A line for the player after the button ran. */
  note: string | null;
};
const FIRST: SyncState = { userId: null, ready: false, offline: false, busy: false, failed: new Set(), version: 0, note: null };
let state: SyncState = FIRST;
const listeners = new Set<() => void>();
const set = (f: Partial<SyncState>) => { state = { ...state, ...f }; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => void listeners.delete(l); };
export const useSync = (): SyncState => useSyncExternalStore(subscribe, () => state, () => FIRST);

let client: SupabaseClient | null = null;
let started = false;
let loaded: Promise<void> = Promise.resolve();
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const chain = new Map<string, Promise<unknown>>();
const bump = () => set({ version: state.version + 1 });
const markFailed = (id: string, bad: boolean) => { const f = new Set(state.failed); if (bad) f.add(id); else f.delete(id); set({ failed: f }); };

/** Runs one id's network calls one after another, so an older upload cannot land after a newer one. */
function serial<T>(id: string, f: () => Promise<T>): Promise<T> {
  const next = (chain.get(id) ?? Promise.resolve()).then(f, f);
  chain.set(id, next);
  return next;
}

type Fail = { code?: string };
/** The account refuses an id that belongs to someone else (row-level security or a key clash). */
const idTaken = (e: Fail | null) => !!e && (e.code === "42501" || e.code === "23505");

async function upsert(c: Character, userId: string): Promise<Fail | null> {
  try { const { error } = await client!.from("characters").upsert(toRow(c, userId), { onConflict: "id" }); return error; } catch { return {}; } // a thrown error is a network failure
}

/** Sends one browser character to the account and records the link. Only characters already linked to this account go through here. */
function pushNow(id: string): Promise<boolean> {
  const userId = state.userId;
  return serial(id, async () => {
    if (!client || !userId || state.userId !== userId) return false;
    const c = loadCharacter(id); if (!c) return true;
    const err = await upsert(c, userId);
    if (state.userId !== userId) return false;
    if (err) { markFailed(id, true); return false; }
    updateMeta((m) => { m.links[id] = { user: userId, at: c.updated }; });
    markFailed(id, false);
    return true;
  });
}

function schedule(id: string) {
  clearTimeout(timers.get(id));
  timers.set(id, setTimeout(() => { timers.delete(id); void loaded.then(() => pushNow(id)); }, PUSH_DELAY_MS));
}

async function softDelete(id: string, userId: string): Promise<void> {
  if (!client || state.userId !== userId) return;
  clearTimeout(timers.get(id)); timers.delete(id);
  await serial(id, async () => {
    try {
      const { error } = await client!.from("characters").update({ deleted_at: new Date().toISOString() }).eq("id", id).eq("user_id", userId);
      if (!error) updateMeta((m) => { if (m.deletes[id] === userId) delete m.deletes[id]; });
    } catch { /* stays recorded; tried again on the next load */ }
  });
}

/** Account list in, merged with this browser's list. Never uploads a browser-only character. */
async function mergeOnLoad(userId: string): Promise<void> {
  if (!client) return;
  let rows: unknown[] | null = null;
  try {
    const { data, error } = await client.from("characters").select("id, client_updated, deleted_at, data");
    if (!error && Array.isArray(data)) rows = data;
  } catch { /* offline */ }
  if (state.userId !== userId) return;
  if (!rows) { set({ ready: true, offline: true }); return; }
  const remote: Remote[] = [];
  for (const r of rows as { id: string; client_updated: string; deleted_at: string | null; data: unknown }[]) {
    const ch = upgrade(r.data);
    if (ch && ch.id === r.id) remote.push({ id: r.id, client_updated: r.client_updated, deleted: !!r.deleted_at, character: ch });
  }
  const local = readAll();
  if (local.corrupt) { set({ ready: true }); return; } // a blob we could not read is never overwritten
  const meta = readMeta();
  const plan = planMerge({ local: local.characters, remote, meta, userId, newId });

  const chars = { ...local.characters };
  const links = { ...meta.links }, deletes = { ...meta.deletes };
  for (const p of plan.pull) {
    const now = chars[p.character.id];
    if ((p.base === null ? now : now?.updated !== p.base)) continue; // changed in this browser while we were asking: left for the next load
    chars[p.character.id] = p.character; links[p.character.id] = { user: userId, at: p.character.updated };
  }
  for (const id of plan.removeLocal) { delete chars[id]; delete links[id]; }
  for (const id of plan.relink) if (chars[id]) links[id] = { user: userId, at: chars[id].updated };
  for (const id of plan.unlink) delete links[id];
  for (const id of plan.dropDeletes) delete deletes[id];
  for (const c of plan.copies) { chars[c.id] = c; links[c.id] = { user: userId, at: "" }; }
  if (writeAll(chars)) { updateMeta((m) => { m.links = links; m.deletes = deletes; }); bump(); }
  set({ ready: true, offline: false });

  for (const id of plan.deleteRemote) void softDelete(id, userId);
  for (const id of [...plan.push, ...plan.copies.map((c) => c.id)]) void pushNow(id);
}

function setUser(userId: string | null) {
  if (userId === state.userId) return;
  timers.forEach((t) => clearTimeout(t)); timers.clear();
  state = { ...FIRST, version: state.version + 1, userId };
  listeners.forEach((l) => l());
  if (userId) loaded = mergeOnLoad(userId).catch(() => set({ ready: true, offline: true }));
  else loaded = Promise.resolve();
}

/** Starts watching the sign-in (once per page load). Accounts off or signed out: nothing is ever sent. */
export function startSync() {
  if (started) return;
  started = true;
  client = browserClient();
  if (!client) return;
  hooks.saved = (c, isNew) => {
    const userId = state.userId; if (!userId) return;
    const st = standing(c.id, userId, readMeta().links);
    if (isNew && st === "browser-only") updateMeta((m) => { m.links[c.id] = { user: userId, at: "" }; }); // made while signed in: it goes to the account
    else if (st !== "synced") return;
    schedule(c.id);
  };
  hooks.deleted = (id) => {
    const userId = state.userId; if (!userId) return;
    clearTimeout(timers.get(id)); timers.delete(id);
    if (readMeta().deletes[id] === userId) void softDelete(id, userId);
  };
  void client.auth.getSession().then(({ data }) => setUser(data.session?.user.id ?? null));
  client.auth.onAuthStateChange((event, session) => {
    if (event === "INITIAL_SESSION") return;
    setTimeout(() => setUser(session?.user.id ?? null), 0); // never await Supabase inside this callback
  });
}

/** The button: sends browser-only characters (all, or the ones named) to the account. One that fails stays in this browser. */
export async function saveToAccount(only?: string[]): Promise<void> {
  const userId = state.userId;
  if (!client || !userId || state.busy) return;
  set({ busy: true, note: null });
  const all = readAll().characters;
  const todo = offerable(Object.values(all), userId, readMeta().links).filter((c) => !only || only.includes(c.id));
  let saved = 0;
  for (const original of todo) {
    let c = original, err = await upsert(c, userId);
    if (idTaken(err)) {
      // the id belongs to another account: this character gets a new one, here and in the account
      const id = c.id;
      c = { ...c, id: newId() };
      const cur = readAll().characters; delete cur[id]; cur[c.id] = c; writeAll(cur);
      updateMeta((m) => { delete m.links[id]; });
      markFailed(id, false);
      err = await upsert(c, userId);
    }
    if (err) { markFailed(c.id, true); continue; }
    updateMeta((m) => { m.links[c.id] = { user: userId, at: c.updated }; });
    markFailed(c.id, false);
    saved++;
  }
  const failedNow = todo.length - saved;
  set({ busy: false, note: failedNow ? `${failedNow} could not be saved. ${failedNow === 1 ? "It is" : "They are"} still in this browser: try again.` : `Saved ${saved} ${saved === 1 ? "character" : "characters"} to your account.` });
  bump();
}

/** "Try again" on one row: a browser-only character goes through the button's path, a linked one is simply sent again. */
export async function retry(id: string): Promise<void> {
  const userId = state.userId; if (!userId) return;
  if (standing(id, userId, readMeta().links) === "browser-only") await saveToAccount([id]);
  else { await pushNow(id); bump(); }
}

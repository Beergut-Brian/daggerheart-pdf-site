/** Connections grouped by the character you ask, in the order the names first appear; entries without a name come last, as "Unnamed". */
import type { ConnectionEntry } from "./types";

export interface ConnectionGroup { name: string; unnamed: boolean; entries: ConnectionEntry[] }

export function groupConnections(list: ConnectionEntry[]): ConnectionGroup[] {
  const groups: ConnectionGroup[] = [], by = new Map<string, ConnectionGroup>();
  let unnamed: ConnectionGroup | null = null;
  for (const e of list) {
    if (!e.question.trim() && !e.answer.trim()) continue; // an empty entry says nothing
    const name = e.character.trim();
    if (!name) { unnamed ??= { name: "Unnamed", unnamed: true, entries: [] }; unnamed.entries.push(e); continue; }
    const key = name.toLowerCase();
    let g = by.get(key);
    if (!g) { g = { name, unnamed: false, entries: [] }; by.set(key, g); groups.push(g); }
    g.entries.push(e);
  }
  return unnamed ? [...groups, unnamed] : groups;
}

/** "3 connections with 2 characters", or null when there is nothing written. */
export function connectionsSummary(list: ConnectionEntry[]): string | null {
  const used = list.filter((e) => e.question.trim() || e.answer.trim());
  if (!used.length) return null;
  const people = new Set(used.map((e) => e.character.trim().toLowerCase()).filter(Boolean)).size;
  const n = `${used.length} ${used.length === 1 ? "connection" : "connections"}`;
  return people ? `${n} with ${people} ${people === 1 ? "character" : "characters"}` : n;
}

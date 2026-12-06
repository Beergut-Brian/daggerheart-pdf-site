import { friendly, type Db } from "../feedback/api";
import type { Result } from "../feedback/types";
import { SECTION_KINDS, makeSlug, type ChangeEntry, type ChangeSection, type ShippedIdea } from "./parse";

export type Kind = (typeof SECTION_KINDS)[number];
export type EntryStatus = "draft" | "published";
/** An entry as the editor sees it: the public shape plus its state. */
export type AdminEntry = ChangeEntry & { status: EntryStatus; published_at: string | null; updated_at: string; ideas: ShippedIdea[] };

export const LIMITS = { title: 140, version: 40, summary: 600, item: 400, items: 60 } as const;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

type Row = { slug: string; entry_date: string; title: string; version: string | null; summary: string; status?: string; published_at?: string | null; updated_at?: string; sections?: ChangeSection[] | null; ideas?: ShippedIdea[] | null };

/** Rows from list_changelog into entries (the optional fields of the public type are filled). */
export function toEntries(rows: unknown): ChangeEntry[] {
  return toAdminEntries(rows);
}
export function toAdminEntries(rows: unknown): AdminEntry[] {
  if (!Array.isArray(rows)) return [];
  return (rows as Row[]).map((r) => ({
    slug: r.slug, date: r.entry_date, title: r.title, ...(r.version ? { version: r.version } : {}), summary: r.summary,
    sections: (r.sections ?? []).map((s) => ({ kind: s.kind, items: s.items.map((i) => ({ text: i.text, ideas: i.ideas ?? [] })) })),
    status: r.status === "draft" ? "draft" : "published", published_at: r.published_at ?? null, updated_at: r.updated_at ?? "",
    ideas: (r.ideas ?? []).map((i) => ({ id: i.id, title: i.title, ...(i.hidden ? { hidden: true } : {}) })),
  }));
}

export async function listAdminEntries(db: Db): Promise<Result<AdminEntry[]>> {
  const { data, error } = await db.rpc("list_changelog", { p_include_drafts: true });
  return error ? { ok: false, message: friendly(error) } : { ok: true, value: toAdminEntries(data) };
}

async function call(db: Db, fn: string, args: Record<string, unknown>): Promise<Result> {
  const { error } = await db.rpc(fn, args);
  return error ? { ok: false, message: adminFriendly(error) } : { ok: true };
}

/** Plain words for what the changelog functions can refuse. */
export function adminFriendly(e: { message: string; code?: string }): string {
  if (/already exists/i.test(e.message)) return "An entry with this address already exists. Change the date or the title.";
  if (/no such (changelog )?entry/i.test(e.message)) return "That entry no longer exists.";
  if (/too many items/i.test(e.message)) return `An entry can have at most ${LIMITS.items} items.`;
  if (e.code === "23514" || /violates check|too long|value too long/i.test(e.message)) return "Something is empty or too long. Check the limits and try again.";
  return friendly(e);
}

/** What the form holds: items per group, in order. */
export type Draft = { date: string; title: string; version: string; summary: string; items: Record<Kind, string[]> };

export function checkDraft(d: Draft): string | null {
  if (!DATE.test(d.date)) return "Pick a date.";
  if (!d.title.trim()) return "Give the entry a title.";
  if (d.title.trim().length > LIMITS.title) return `The title can be at most ${LIMITS.title} characters.`;
  if (d.version.trim().length > LIMITS.version) return `The version label can be at most ${LIMITS.version} characters.`;
  if (!d.summary.trim()) return "Write a short summary.";
  if (d.summary.trim().length > LIMITS.summary) return `The summary can be at most ${LIMITS.summary} characters.`;
  let n = 0;
  for (const k of SECTION_KINDS) for (const t of d.items[k]) {
    if (!t.trim()) return `A ${k} item is empty. Fill it in or remove it.`;
    if (t.trim().length > LIMITS.item) return `An item can be at most ${LIMITS.item} characters.`;
    n++;
  }
  if (n === 0) return "Add at least one item.";
  if (n > LIMITS.items) return `An entry can have at most ${LIMITS.items} items.`;
  return null;
}

export { makeSlug };

export const toSections = (d: Draft) => SECTION_KINDS.map((kind) => ({ kind, items: d.items[kind].map((t) => t.trim()) })).filter((s) => s.items.length);

export const draftOf = (e: ChangeEntry): Draft => ({
  date: e.date, title: e.title, version: e.version ?? "", summary: e.summary,
  items: { New: [], Improved: [], Fixed: [], ...Object.fromEntries(e.sections.map((s) => [s.kind, s.items.map((i) => i.text)])) },
});

export const entryOf = (slug: string, d: Draft, ideas: ShippedIdea[]): ChangeEntry => ({
  slug, date: d.date, title: d.title.trim(), ...(d.version.trim() ? { version: d.version.trim() } : {}), summary: d.summary.trim(),
  sections: SECTION_KINDS.map((kind) => ({ kind, items: d.items[kind].filter((t) => t.trim()).map((t) => ({ text: t.trim(), ideas: [] })) })).filter((s) => s.items.length), ideas,
});

export const saveEntry = (db: Db, slug: string, isNew: boolean, d: Draft, status: EntryStatus) =>
  call(db, "gm_save_changelog", { p_slug: slug, p_new: isNew, p_date: d.date, p_title: d.title.trim(), p_version: d.version.trim() || null, p_summary: d.summary.trim(), p_status: status, p_sections: toSections(d) });
export const setPublished = (db: Db, slug: string, published: boolean) => call(db, "gm_publish_changelog", { p_slug: slug, p_published: published });
export const deleteEntry = (db: Db, slug: string) => call(db, "gm_delete_changelog", { p_slug: slug });
export const linkIdea = (db: Db, idea: string, slug: string) => call(db, "gm_link_changelog", { p_idea: idea, p_slug: slug });

export type Counts = { new_since: number; new_total: number; drafts: number; hidden: number };
export async function getCounts(db: Db, since: string | null): Promise<Result<Counts>> {
  const { data, error } = await db.rpc("gm_admin_counts", { p_since: since });
  if (error) return { ok: false, message: friendly(error) };
  const r = (data?.[0] ?? {}) as Partial<Record<keyof Counts, unknown>>;
  return { ok: true, value: { new_since: Number(r.new_since) || 0, new_total: Number(r.new_total) || 0, drafts: Number(r.drafts) || 0, hidden: Number(r.hidden) || 0 } };
}

/** Tells the server to refresh /changelog and the idea pages after a change. Failure is harmless: the page refreshes on its own within minutes. */
export async function revalidateSite(): Promise<void> {
  try { await fetch("/api/admin/revalidate", { method: "POST" }); } catch { /* ignore */ }
}

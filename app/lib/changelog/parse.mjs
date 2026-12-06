/** Release notes are Markdown files with a small front matter. No React, no file access: the caller passes the text in.
 *  Plain .mjs so the build script (scripts/build-changelog.mjs) and the app share one parser; types are in parse.d.ts. */

export const SECTION_KINDS = ["New", "Improved", "Fixed"];
const SLUG = /^\d{4}-\d{2}-\d{2}(-[a-z0-9]+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const DATE_RE = DATE;
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

/** An item may end with {idea: <id>[, <id>]}: the board ideas it shipped. */
export function parseItem(line) {
  const m = /\s*\{ideas?:\s*([^}]*)\}\s*$/i.exec(line);
  if (!m) return { text: line.trim(), ideas: [] };
  return { text: line.slice(0, m.index).trim(), ideas: (m[1].match(UUID) ?? []).map((s) => s.toLowerCase()) };
}

export function parseEntry(slug, raw) {
  if (!SLUG.test(slug)) throw new Error(`changelog file name "${slug}" must look like 2026-12-06-short-name`);
  const fm = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(raw);
  if (!fm) throw new Error(`${slug}: missing front matter`);
  const meta = {};
  for (const line of fm[1].split(/\r?\n/)) {
    const m = /^([a-z]+):\s*(.*)$/.exec(line);
    if (m) meta[m[1]] = m[2].trim().replace(/^(["'])(.*)\1$/, "$2");
  }
  if (!DATE.test(meta.date ?? "")) throw new Error(`${slug}: date must be YYYY-MM-DD`);
  if (!slug.startsWith(meta.date)) throw new Error(`${slug}: file name must start with its date`);
  if (!meta.title) throw new Error(`${slug}: title is required`);
  if (!meta.summary) throw new Error(`${slug}: summary is required`);

  const sections = [];
  let cur = null;
  for (const line of fm[2].split(/\r?\n/)) {
    const h = /^##\s+(.+?)\s*$/.exec(line);
    if (h) {
      const kind = SECTION_KINDS.find((k) => k.toLowerCase() === h[1].toLowerCase());
      if (!kind) throw new Error(`${slug}: section "${h[1]}" must be New, Improved or Fixed`);
      cur = { kind, items: [] };
      sections.push(cur);
      continue;
    }
    const li = /^[-*]\s+(.+)$/.exec(line);
    if (li && cur) cur.items.push(parseItem(li[1]));
  }
  sections.sort((a, b) => SECTION_KINDS.indexOf(a.kind) - SECTION_KINDS.indexOf(b.kind));
  return { slug, date: meta.date, title: meta.title, ...(meta.version ? { version: meta.version } : {}), summary: meta.summary, sections: sections.filter((s) => s.items.length) };
}

/** Newest first; same-day entries by file name, later name first. */
export function sortEntries(list) {
  return [...list].sort((a, b) => (a.date === b.date ? b.slug.localeCompare(a.slug) : b.date.localeCompare(a.date)));
}

/** "6 December 2026", from the YYYY-MM-DD in the file, with no time zone shift. */
export function formatEntryDate(date) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** 2026-12-06 + "A new look!" -> 2026-12-06-a-new-look. The address of an entry; it never changes after the first save.
 *  `taken` are the addresses in use: a clash gets -2, -3 ... */
export function makeSlug(date, title, taken = []) {
  const words = String(title).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
  let tail = "";
  for (const w of words) { if ((tail + "-" + w).length > 60) break; tail += "-" + w; }
  const base = `${date}${tail}`;
  let slug = base;
  for (let n = 2; taken.includes(slug); n++) slug = `${base}-${n}`;
  return slug;
}

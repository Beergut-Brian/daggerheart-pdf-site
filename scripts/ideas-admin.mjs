// Moderation for the ideas board, for RobBot. Uses the service key from the environment; the key is never printed.
//
//   SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SECRET_KEY=sb_secret_... node scripts/ideas-admin.mjs <command>
//
//   list [status]                    ideas (default: New, oldest first), with votes and comments
//   status <id> <status> [note...]   set New | Planned | Next | In progress | Shipped | Not planned (or new, planned, next, in_progress, shipped, not_planned); the note shows in the history
//   hide <id> | unhide <id>          hide or show an idea
//   hide-comment <id> | show-comment <id>
//   link <id> <changelog-slug>       link a changelog entry (e.g. 2026-12-06-a-new-look-for-the-builder); "-" clears it
//
//   changelog list                   every entry, drafts included: slug, state, date, title
//   changelog add <file.json>        add a DRAFT from a JSON file (see below); prints its slug. Publish is a separate step
//   changelog publish <slug> | unpublish <slug>
//   changelog link <idea-id> <slug>  link an idea to an entry (the entry must exist); "-" clears it
//
//   The JSON file: {"date": "2026-12-07", "title": "...", "version": "Builder 1.2" (optional), "summary": "...",
//     "sections": [{"kind": "New", "items": ["...", "..."]}, {"kind": "Fixed", "items": ["..."]}], "slug": "..." (optional)}
//   Without a slug, one is made from the date and title. A published change shows on /changelog within five minutes
//   (the page refreshes itself; the GM's admin refreshes it at once).
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { DATE_RE, SECTION_KINDS, makeSlug } from "../app/lib/changelog/parse.mjs";

export const STATUS = { new: "new", planned: "planned", next: "next", "in progress": "in_progress", in_progress: "in_progress", "in-progress": "in_progress", shipped: "shipped", "not planned": "not_planned", not_planned: "not_planned", "not-planned": "not_planned" };
const LABEL = { new: "New", planned: "Planned", next: "Next", in_progress: "In progress", shipped: "Shipped", not_planned: "Not planned" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^\d{4}-\d{2}-\d{2}(-[a-z0-9]+)*$/;

/** Reads the JSON of a new entry and checks it against the same limits as the table. Throws a plain sentence. */
export function parseEntryFile(text) {
  let j;
  try { j = JSON.parse(text); } catch { throw new Error("the file is not valid JSON"); }
  const str = (v) => (typeof v === "string" ? v.trim() : "");
  if (!DATE_RE.test(str(j.date))) throw new Error("date must be YYYY-MM-DD");
  if (!str(j.title) || str(j.title).length > 140) throw new Error("title is required (140 characters at most)");
  if (!str(j.summary) || str(j.summary).length > 600) throw new Error("summary is required (600 characters at most)");
  if (j.version != null && str(j.version).length > 40) throw new Error("version can be 40 characters at most");
  if (!Array.isArray(j.sections)) throw new Error('sections must be a list like [{"kind": "New", "items": ["..."]}]');
  const sections = [];
  let n = 0;
  for (const kind of SECTION_KINDS) {
    const items = j.sections.filter((s) => s?.kind === kind).flatMap((s) => (Array.isArray(s.items) ? s.items : [])).map((i) => str(typeof i === "object" && i ? i.text : i));
    if (items.some((t) => !t || t.length > 400)) throw new Error(`every ${kind} item needs text (400 characters at most)`);
    n += items.length;
    if (items.length) sections.push({ kind, items });
  }
  const unknown = j.sections.find((s) => !SECTION_KINDS.includes(s?.kind));
  if (unknown) throw new Error("each section kind must be New, Improved or Fixed");
  if (n === 0) throw new Error("add at least one item");
  if (n > 60) throw new Error("an entry can have at most 60 items");
  return { date: str(j.date), title: str(j.title), version: str(j.version) || null, summary: str(j.summary), slug: str(j.slug) || null, sections };
}

export const parseStatus = (s) => STATUS[String(s ?? "").trim().toLowerCase()] ?? null;

/** Runs one command against a Supabase client. `out` receives lines; returns an exit code. */
export async function run(argv, db, out = console.log) {
  const [cmd, ...rest] = argv;
  const bad = (m) => { out(`Error: ${m}`); return 1; };
  const fail = (e) => bad(e.message);
  const needId = () => (UUID.test(rest[0] ?? "") ? null : "give the idea or comment id (the full id from `list`)");

  if (cmd === "list") {
    const status = parseStatus(rest[0] ?? "new");
    if (!status) return bad("unknown status");
    const { data: ideas, error } = await db.from("ideas").select("id, title, status, hidden, created_at, changelog_slug").eq("status", status).order("created_at", { ascending: true }).limit(200);
    if (error) return fail(error);
    if (!ideas.length) { out(`No ${LABEL[status]} ideas.`); return 0; }
    const ids = ideas.map((i) => i.id);
    const [v, c] = await Promise.all([db.from("idea_votes").select("idea_id").in("idea_id", ids), db.from("idea_comments").select("idea_id").in("idea_id", ids)]);
    if (v.error) return fail(v.error);
    if (c.error) return fail(c.error);
    const count = (rows, id) => rows.filter((r) => r.idea_id === id).length;
    out(`${ideas.length} ${LABEL[status]} idea${ideas.length === 1 ? "" : "s"}:`);
    for (const i of ideas) out(`${i.id}  ${i.created_at.slice(0, 10)}  ${count(v.data, i.id)} votes  ${count(c.data, i.id)} comments${i.hidden ? "  HIDDEN" : ""}\n    ${i.title}`);
    return 0;
  }

  if (cmd === "status") {
    const idErr = needId(); if (idErr) return bad(idErr);
    const status = parseStatus(rest[1] === "in" && rest[2] === "progress" ? "in progress" : rest[1] === "not" && rest[2] === "planned" ? "not planned" : rest[1]);
    if (!status) return bad("status must be New, Planned, Next, In progress, Shipped or Not planned");
    const skip = rest[1] === "in" || rest[1] === "not" ? 3 : 2;
    const note = rest.slice(skip).join(" ").trim().slice(0, 300) || null;
    const now = new Date().toISOString();
    const u = await db.from("ideas").update({ status, status_changed_at: now, updated_at: now }).eq("id", rest[0]).select("id");
    if (u.error) return fail(u.error);
    if (!u.data.length) return bad("no such idea");
    const e = await db.from("idea_status_events").insert({ idea_id: rest[0], status, note });
    if (e.error) return fail(e.error);
    out(`Set ${rest[0]} to ${LABEL[status]}${note ? ` (note: ${note})` : ""}.`);
    return 0;
  }

  if (cmd === "hide" || cmd === "unhide") {
    const idErr = needId(); if (idErr) return bad(idErr);
    const u = await db.from("ideas").update({ hidden: cmd === "hide", updated_at: new Date().toISOString() }).eq("id", rest[0]).select("id");
    if (u.error) return fail(u.error);
    if (!u.data.length) return bad("no such idea");
    out(`${cmd === "hide" ? "Hid" : "Showed"} ${rest[0]}.`);
    return 0;
  }

  if (cmd === "hide-comment" || cmd === "show-comment") {
    const idErr = needId(); if (idErr) return bad(idErr);
    const u = await db.from("idea_comments").update({ hidden: cmd === "hide-comment" }).eq("id", rest[0]).select("id");
    if (u.error) return fail(u.error);
    if (!u.data.length) return bad("no such comment");
    out(`${cmd === "hide-comment" ? "Hid" : "Showed"} comment ${rest[0]}.`);
    return 0;
  }

  if (cmd === "link") {
    const idErr = needId(); if (idErr) return bad(idErr);
    const slug = rest[1] === "-" ? null : rest[1];
    if (slug !== null && !SLUG.test(slug ?? "")) return bad("the changelog entry looks like 2026-12-06-short-name (its file name in content/changelog)");
    const u = await db.from("ideas").update({ changelog_slug: slug, updated_at: new Date().toISOString() }).eq("id", rest[0]).select("id");
    if (u.error) return fail(u.error);
    if (!u.data.length) return bad("no such idea");
    out(slug ? `Linked ${rest[0]} to ${slug}.` : `Cleared the link on ${rest[0]}.`);
    return 0;
  }

  if (cmd === "changelog") {
    const [sub, ...args] = rest;
    if (sub === "list") {
      const { data, error } = await db.from("changelog_entries").select("slug, status, entry_date, title").order("entry_date", { ascending: false }).order("slug", { ascending: false });
      if (error) return fail(error);
      if (!data.length) { out("No changelog entries."); return 0; }
      for (const e of data) out(`${e.slug}  ${e.status === "published" ? "published" : "DRAFT    "}  ${e.entry_date}  ${e.title}`);
      return 0;
    }
    if (sub === "add") {
      let entry;
      try { entry = parseEntryFile(readFileSync(args[0] ?? "", "utf8")); } catch (e) { return bad(e.message); }
      const taken = await db.from("changelog_entries").select("slug");
      if (taken.error) return fail(taken.error);
      const slug = entry.slug ?? makeSlug(entry.date, entry.title, taken.data.map((r) => r.slug));
      if (!SLUG.test(slug) || slug.length > 100) return bad("the slug must look like 2026-12-06-short-name");
      const ins = await db.from("changelog_entries").insert({ slug, entry_date: entry.date, title: entry.title, version: entry.version, summary: entry.summary, status: "draft" });
      if (ins.error) return fail(ins.error);
      const rows = entry.sections.flatMap((s) => s.items.map((text, position) => ({ entry_slug: slug, kind: s.kind, position, text })));
      const items = await db.from("changelog_items").insert(rows);
      if (items.error) { await db.from("changelog_entries").delete().eq("slug", slug); return fail(items.error); }
      out(`Added draft ${slug} (${rows.length} items). Publish it with: changelog publish ${slug}`);
      return 0;
    }
    if (sub === "publish" || sub === "unpublish") {
      if (!SLUG.test(args[0] ?? "")) return bad("give the entry slug (see `changelog list`)");
      const now = new Date().toISOString();
      const cur = await db.from("changelog_entries").select("published_at").eq("slug", args[0]).maybeSingle();
      if (cur.error) return fail(cur.error);
      if (!cur.data) return bad("no such entry");
      const patch = sub === "publish" ? { status: "published", published_at: cur.data.published_at ?? now, updated_at: now } : { status: "draft", updated_at: now };
      const u = await db.from("changelog_entries").update(patch).eq("slug", args[0]).select("slug");
      if (u.error) return fail(u.error);
      out(sub === "publish" ? `Published ${args[0]}. It shows on /changelog within five minutes.` : `${args[0]} is a draft again.`);
      return 0;
    }
    if (sub === "link") {
      if (!UUID.test(args[0] ?? "")) return bad("give the idea id (the full id from `list`)");
      const slug = args[1] === "-" ? null : args[1];
      if (slug !== null && !SLUG.test(slug ?? "")) return bad("give the entry slug (see `changelog list`), or - to clear");
      if (slug) {
        const e = await db.from("changelog_entries").select("slug").eq("slug", slug).maybeSingle();
        if (e.error) return fail(e.error);
        if (!e.data) return bad("no such entry");
      }
      const u = await db.from("ideas").update({ changelog_slug: slug, updated_at: new Date().toISOString() }).eq("id", args[0]).select("id");
      if (u.error) return fail(u.error);
      if (!u.data.length) return bad("no such idea");
      out(slug ? `Linked ${args[0]} to ${slug}.` : `Cleared the link on ${args[0]}.`);
      return 0;
    }
    return bad("changelog list | add <file.json> | publish <slug> | unpublish <slug> | link <idea-id> <slug|->");
  }

  out("Usage: node scripts/ideas-admin.mjs list [status] | status <id> <status> [note] | hide <id> | unhide <id> | hide-comment <id> | show-comment <id> | link <id> <slug|->\n       node scripts/ideas-admin.mjs changelog list | add <file.json> | publish <slug> | unpublish <slug> | link <idea-id> <slug|->");
  return cmd ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  const argv = process.argv.slice(2);
  if (!argv.length) { await run([], null); process.exit(0); }
  if (!url || !key) { console.error("Set SUPABASE_URL and SUPABASE_SECRET_KEY in the environment."); process.exit(2); }
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  process.exit(await run(argv, db));
}

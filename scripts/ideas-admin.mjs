// Moderation for the ideas board, for RobBot. Uses the service key from the environment; the key is never printed.
//
//   SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SECRET_KEY=sb_secret_... node scripts/ideas-admin.mjs <command>
//
//   list [status]                    ideas (default: New, oldest first), with votes and comments
//   status <id> <status> [note...]   set New | Planned | In progress | Shipped | Not planned (or new, planned, in_progress, shipped, not_planned); the note shows in the history
//   hide <id> | unhide <id>          hide or show an idea
//   hide-comment <id> | show-comment <id>
//   link <id> <changelog-slug>       link a changelog entry (e.g. 2026-12-06-a-new-look-for-the-builder); "-" clears it
import { createClient } from "@supabase/supabase-js";
import { pathToFileURL } from "node:url";

export const STATUS = { new: "new", planned: "planned", "in progress": "in_progress", in_progress: "in_progress", "in-progress": "in_progress", shipped: "shipped", "not planned": "not_planned", not_planned: "not_planned", "not-planned": "not_planned" };
const LABEL = { new: "New", planned: "Planned", in_progress: "In progress", shipped: "Shipped", not_planned: "Not planned" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^\d{4}-\d{2}-\d{2}(-[a-z0-9]+)*$/;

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
    if (!status) return bad("status must be New, Planned, In progress, Shipped or Not planned");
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

  out("Usage: node scripts/ideas-admin.mjs list [status] | status <id> <status> [note] | hide <id> | unhide <id> | hide-comment <id> | show-comment <id> | link <id> <slug|->");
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

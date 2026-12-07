// RLS and grants check for the accounts base and the feedback board. RobBot runs this against the REAL project AFTER applying
// 0001_builder_accounts.sql, 0002_storage.sql, 0003_feedback.sql, 0004_feedback_policy_fix.sql, 0005_admin.sql and 0006_next_status.sql. It is never run from CI or from a build run.
//
//   SUPABASE_URL=https://<ref>.supabase.co \
//   SUPABASE_PUBLISHABLE_KEY=sb_publishable_... \
//   SUPABASE_SECRET_KEY=sb_secret_...            (only to create and delete the throwaway users, and to make one of them a GM)
//   node supabase/tests/rls.mjs
//
// It creates four users (A, B, a GM and a cap-test player; rls-a-<stamp>@example.invalid, ...; the GM is promoted with the secret key), signs them in with a password (admin-created users
// only; this does not need the email provider's password sign-in to be advertised anywhere), exercises every table,
// function and the storage bucket as anon, A and B, then deletes them all (rows and portraits cascade/are removed).
// Exit code 0 = every check passed. No key is printed.
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";

const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: pub, SUPABASE_SECRET_KEY: sec } = process.env;
if (!url || !pub || !sec) { console.error("Set SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY."); process.exit(2); }

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, sec, opts);
const anon = createClient(url, pub, opts);
const stamp = Date.now();
const password = `Rls-${randomUUID()}`;
let pass = 0, fail = 0;
const check = (name, ok, extra = "") => { (ok ? pass++ : fail++); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : extra ? `  (${extra})` : ""}`); };
const denied = (r) => !!r.error && (r.error.code === "42501" || /permission denied|row-level security|violates/i.test(r.error.message));
const rowsOf = (r) => (r.error ? null : r.data ?? []);
const slug = () => Array.from({ length: 10 }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(Math.random() * 36)]).join("");

async function makeUser(tag) {
  const email = `rls-${tag}-${stamp}@example.invalid`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw new Error(`create ${tag}: ${error.message}`);
  const client = createClient(url, pub, opts);
  const s = await client.auth.signInWithPassword({ email, password });
  if (s.error) throw new Error(`sign in ${tag}: ${s.error.message} (is the Email provider's password sign-in enabled for this check?)`);
  return { id: data.user.id, client };
}
const char = (id, userId, extra = {}) => ({ id, user_id: userId, schema: 2, data_version: "1.3.0", name: "Test", class_id: "bard", data: { schema: 2, name: "Test" }, client_updated: new Date().toISOString(), ...extra });
const png = new Blob([new Uint8Array([82, 73, 70, 70, 4, 0, 0, 0, 87, 69, 66, 80])], { type: "image/webp" });

const users = [];
try {
  const A = await makeUser("a"); users.push(A);
  const B = await makeUser("b"); users.push(B);

  // --- profiles
  const pa = await A.client.from("profiles").select("*");
  check("trigger made A's profile, role player", rowsOf(pa)?.length === 1 && pa.data[0].id === A.id && pa.data[0].role === "player");
  check("A sees only their own profile", (rowsOf(await A.client.from("profiles").select("id")) ?? []).every((r) => r.id === A.id));
  check("A can set display_name", !(await A.client.from("profiles").update({ display_name: "Ada" }).eq("id", A.id)).error);
  check("A cannot make themselves gm", denied(await A.client.from("profiles").update({ role: "gm" }).eq("id", A.id)));
  check("A cannot edit B's profile (no row changes)", ((await A.client.from("profiles").update({ display_name: "x" }).eq("id", B.id).select()).data ?? []).length === 0);
  check("nobody inserts a profile by hand", denied(await A.client.from("profiles").insert({ id: randomUUID() })));

  // --- characters
  const ca = randomUUID(), cb = randomUUID();
  check("A inserts own character", !(await A.client.from("characters").insert(char(ca, A.id))).error);
  check("B inserts own character", !(await B.client.from("characters").insert(char(cb, B.id))).error);
  check("A cannot insert a character as B", denied(await A.client.from("characters").insert(char(randomUUID(), B.id))));
  check("A sees only own characters", (rowsOf(await A.client.from("characters").select("id")) ?? []).map((r) => r.id).join() === ca);
  check("A cannot select B's character by id", ((await A.client.from("characters").select("id").eq("id", cb)).data ?? []).length === 0);
  check("A cannot update B's character", ((await A.client.from("characters").update({ name: "hax" }).eq("id", cb).select()).data ?? []).length === 0);
  check("A cannot delete B's character", ((await A.client.from("characters").delete().eq("id", cb).select()).data ?? []).length === 0);
  check("A cannot reassign own character to B", denied(await A.client.from("characters").update({ user_id: B.id }).eq("id", ca)));
  check("A cannot take over B's id by upsert", !!(await A.client.from("characters").upsert(char(cb, A.id))).error);
  check("A can upsert own character (update path)", !(await A.client.from("characters").upsert(char(ca, A.id, { name: "Renamed" }))).error);
  const upd = await A.client.from("characters").select("name,updated_at,created_at").eq("id", ca).single();
  check("updated_at moved by trigger", !upd.error && upd.data.updated_at >= upd.data.created_at && upd.data.name === "Renamed");
  check("data over 256 KB is refused", !!(await A.client.from("characters").insert(char(randomUUID(), A.id, { data: { blob: "x".repeat(270000) } }))).error);
  check("non-object data is refused", !!(await A.client.from("characters").insert(char(randomUUID(), A.id, { data: [1] }))).error);
  check("portrait_path must sit under user/character", !!(await A.client.from("characters").insert(char(randomUUID(), A.id, { portrait_path: `${B.id}/x/abcdefghij.webp` }))).error);
  check("soft delete works (deleted_at)", !(await A.client.from("characters").update({ deleted_at: new Date().toISOString() }).eq("id", ca)).error);
  await A.client.from("characters").update({ deleted_at: null }).eq("id", ca);

  // --- shares and the one anon door
  const sl = slug();
  check("A creates a share for own character", !(await A.client.from("shares").insert({ slug: sl, character_id: ca })).error);
  check("A cannot create a share for B's character", denied(await A.client.from("shares").insert({ slug: slug(), character_id: cb })));
  check("one live share per character", !!(await A.client.from("shares").insert({ slug: slug(), character_id: ca })).error);
  check("A cannot repoint a share (only revoked_at is updatable)", denied(await A.client.from("shares").update({ character_id: cb }).eq("slug", sl)));
  check("B cannot see or revoke A's share", ((await B.client.from("shares").select("slug")).data ?? []).length === 0 && ((await B.client.from("shares").update({ revoked_at: new Date().toISOString() }).eq("slug", sl).select()).data ?? []).length === 0);
  const via = await anon.rpc("get_shared_character", { p_slug: sl });
  check("anon reads a live share through the function", !via.error && via.data.length === 1 && via.data[0].data?.name === "Test");
  check("a wrong slug returns nothing", (await anon.rpc("get_shared_character", { p_slug: slug() })).data?.length === 0);
  check("function returns only data, portrait_path, updated_at", Object.keys(via.data?.[0] ?? {}).sort().join() === "data,portrait_path,updated_at");
  check("A revokes the link", !(await A.client.from("shares").update({ revoked_at: new Date().toISOString() }).eq("slug", sl)).error);
  check("revoked link returns nothing", (await anon.rpc("get_shared_character", { p_slug: sl })).data?.length === 0);

  // --- anon on tables
  for (const t of ["profiles", "characters", "shares"]) {
    check(`anon cannot select ${t}`, denied(await anon.from(t).select("*")));
    check(`anon cannot insert into ${t}`, denied(await anon.from(t).insert({})));
    check(`anon cannot update ${t}`, denied(await anon.from(t).update({ created_at: new Date().toISOString() }).neq("created_at", "1970-01-01")));
    check(`anon cannot delete from ${t}`, denied(await anon.from(t).delete().neq("created_at", "1970-01-01")));
  }
  check("signed-in players cannot call the private schema", !!(await A.client.schema("private").from("keepalive").select("*")).error);
  check("trigger functions are not callable through the API", !!(await A.client.rpc("new_profile")).error && !!(await A.client.rpc("touch_updated_at")).error);

  // --- storage
  const pathA = `${A.id}/${ca}/abcdefghij.webp`;
  check("A uploads into their own folder", !(await A.client.storage.from("portraits").upload(pathA, png, { contentType: "image/webp" })).error);
  check("A cannot upload into B's folder", !!(await A.client.storage.from("portraits").upload(`${B.id}/${cb}/abcdefghij.webp`, png, { contentType: "image/webp" })).error);
  check("A cannot upload a non-WebP type", !!(await A.client.storage.from("portraits").upload(`${A.id}/${ca}/x.png`, new Blob(["x"], { type: "image/png" }), { contentType: "image/png" })).error);
  check("A cannot upload over 1.5 MB", !!(await A.client.storage.from("portraits").upload(`${A.id}/${ca}/big00000.webp`, new Blob([new Uint8Array(1572864 + 1024)], { type: "image/webp" }), { contentType: "image/webp" })).error);
  check("A cannot upload at the wrong depth", !!(await A.client.storage.from("portraits").upload(`${A.id}/loose.webp`, png, { contentType: "image/webp" })).error);
  const pub1 = await fetch(anon.storage.from("portraits").getPublicUrl(pathA).data.publicUrl);
  check("anyone loads a portrait by its URL", pub1.status === 200, `status ${pub1.status}`);
  check("anon cannot list the bucket", ((await anon.storage.from("portraits").list(A.id)).data ?? []).length === 0);
  check("B cannot list A's folder", ((await B.client.storage.from("portraits").list(A.id)).data ?? []).length === 0);
  check("B cannot delete A's portrait", ((await B.client.storage.from("portraits").remove([pathA])).data ?? []).length === 0);
  check("A deletes their portrait", ((await A.client.storage.from("portraits").remove([pathA])).data ?? []).length === 1);

  // --- feedback board (0003_feedback.sql)
  const G = await makeUser("g"); users.push(G);
  check("service key can make a GM", !(await admin.from("profiles").update({ role: "gm", display_name: "Gamemaster" }).eq("id", G.id)).error);
  await A.client.from("profiles").update({ display_name: "Ada" }).eq("id", A.id);
  const ins = (c, extra = {}) => c.from("ideas").insert({ title: "Dark mode for the sheet", body: "Please.", ...extra }).select("id").single();

  const nameless = await B.client.from("ideas").insert({ title: "No name yet", body: "x" });
  check("posting needs a display name first", !!nameless.error);
  await B.client.from("profiles").update({ display_name: "Bea" }).eq("id", B.id);

  const ia = await ins(A.client);
  check("A posts an idea", !ia.error && !!ia.data?.id);
  const ideaA = ia.data?.id;
  check("A cannot post as someone else", !!(await A.client.from("ideas").insert({ title: "x", body: "x", user_id: B.id })).error);
  check("A cannot post with status shipped", !!(await A.client.from("ideas").insert({ title: "x", body: "x", status: "shipped" })).error);
  check("A cannot post already hidden", !!(await A.client.from("ideas").insert({ title: "x", body: "x", hidden: true })).error);
  check("title over 120 is refused", !!(await ins(A.client, { title: "t".repeat(121) })).error);
  check("body over 4000 is refused", !!(await ins(A.client, { body: "b".repeat(4001) })).error);
  check("empty title is refused", !!(await ins(A.client, { title: "   " })).error);
  const ev0 = await anon.rpc("list_idea_events", { p_idea: ideaA });
  check("a new idea starts its history with New", ev0.data?.length === 1 && ev0.data[0].status === "new");

  check("A edits own text while New", !(await A.client.from("ideas").update({ body: "Please, soon." }).eq("id", ideaA)).error);
  check("A cannot set own status", denied(await A.client.from("ideas").update({ status: "shipped" }).eq("id", ideaA)));
  check("A cannot hide own idea", denied(await A.client.from("ideas").update({ hidden: true }).eq("id", ideaA)));
  check("A cannot set own changelog link", denied(await A.client.from("ideas").update({ changelog_slug: "2026-12-06-x" }).eq("id", ideaA)));
  check("B cannot edit A's idea (no row changes)", ((await B.client.from("ideas").update({ title: "hax" }).eq("id", ideaA).select()).data ?? []).length === 0);
  check("nobody deletes an idea through the API", denied(await A.client.from("ideas").delete().eq("id", ideaA)));

  // anon: no table reads, functions only
  for (const t of ["ideas", "idea_votes", "idea_comments", "idea_status_events"]) {
    check(`anon cannot select ${t}`, denied(await anon.from(t).select("*")));
    check(`anon cannot insert into ${t}`, denied(await anon.from(t).insert({})));
    check(`anon cannot update ${t}`, denied(await anon.from(t).update({ created_at: new Date().toISOString() }).neq("created_at", "1970-01-01")));
    check(`anon cannot delete from ${t}`, denied(await anon.from(t).delete().neq("created_at", "1970-01-01")));
    check(`signed-in players cannot read ${t} beyond their own`, !(await B.client.from(t).select("*")).data?.some?.((r) => r.user_id === A.id));
  }
  check("players cannot read the status events table", denied(await B.client.from("idea_status_events").select("*")) || ((await B.client.from("idea_status_events").select("*")).data ?? []).length === 0);
  const listed = await anon.rpc("list_ideas", {});
  const row = listed.data?.find((r) => r.id === ideaA);
  check("anon lists visible ideas with a display name", !!row && row.author_name === "Ada" && row.vote_count === 0 && row.i_voted === false && row.mine === false);
  check("list_ideas returns no email or user id", !!row && !("user_id" in row) && !JSON.stringify(row).includes("@") && !JSON.stringify(row).includes(A.id));
  check("signed-in A sees mine = true", (await A.client.rpc("list_ideas", {})).data?.find((r) => r.id === ideaA)?.mine === true);
  check("anon reads one idea", (await anon.rpc("get_idea", { p_id: ideaA })).data?.[0]?.title === "Dark mode for the sheet");
  check("search finds it", (await anon.rpc("list_ideas", { p_search: "dark mode" })).data?.some((r) => r.id === ideaA));
  check("search with wildcards matches literally", (await anon.rpc("list_ideas", { p_search: "100%_" })).data?.length === 0);
  check("status filter keeps it out of Shipped", !(await anon.rpc("list_ideas", { p_statuses: ["shipped"] })).data?.some((r) => r.id === ideaA));

  // votes. (This is the check that caught the 0003 policy bug fixed in 0004: B votes and comments on A's idea, which B cannot select.)
  check("B votes", !(await B.client.from("idea_votes").insert({ idea_id: ideaA })).error);
  check("a second vote by B is refused", !!(await B.client.from("idea_votes").insert({ idea_id: ideaA })).error);
  check("B cannot vote as A", !!(await B.client.from("idea_votes").insert({ idea_id: ideaA, user_id: A.id })).error);
  check("anon cannot vote", denied(await anon.from("idea_votes").insert({ idea_id: ideaA })));
  const vc = (await anon.rpc("get_idea", { p_id: ideaA })).data?.[0];
  check("vote count is 1 and B's i_voted shows", Number(vc?.vote_count) === 1 && (await B.client.rpc("get_idea", { p_id: ideaA })).data?.[0]?.i_voted === true);
  check("A cannot remove B's vote", ((await A.client.from("idea_votes").delete().eq("idea_id", ideaA).eq("user_id", B.id).select()).data ?? []).length === 0);
  check("B removes own vote", ((await B.client.from("idea_votes").delete().eq("idea_id", ideaA).select()).data ?? []).length === 1);
  await B.client.from("idea_votes").insert({ idea_id: ideaA });

  // comments
  const cm = await B.client.from("idea_comments").insert({ idea_id: ideaA, body: "+1 from Bea" }).select("id").single();
  check("B comments", !cm.error);
  const commentB = cm.data?.id;
  check("anon cannot comment", denied(await anon.from("idea_comments").insert({ idea_id: ideaA, body: "x" })));
  check("B cannot comment as A", !!(await B.client.from("idea_comments").insert({ idea_id: ideaA, body: "x", user_id: A.id })).error);
  check("comment over 2000 is refused", !!(await B.client.from("idea_comments").insert({ idea_id: ideaA, body: "c".repeat(2001) })).error);
  check("B cannot post a comment already hidden", !!(await B.client.from("idea_comments").insert({ idea_id: ideaA, body: "x", hidden: true })).error);
  const cl = await anon.rpc("list_idea_comments", { p_idea: ideaA });
  check("anon reads comments with display names only", cl.data?.length === 1 && cl.data[0].author_name === "Bea" && !("user_id" in cl.data[0]));
  check("comment count shows on the list", Number((await anon.rpc("get_idea", { p_id: ideaA })).data?.[0]?.comment_count) === 1);
  check("A cannot delete B's comment", ((await A.client.from("idea_comments").delete().eq("id", commentB).select()).data ?? []).length === 0);
  check("A cannot edit B's comment", denied(await A.client.from("idea_comments").update({ body: "hax" }).eq("id", commentB)));

  // GM powers
  for (const [name, call] of [
    ["status", (c) => c.rpc("gm_set_status", { p_idea: ideaA, p_status: "planned", p_note: "x" })],
    ["hide idea", (c) => c.rpc("gm_set_idea_hidden", { p_idea: ideaA, p_hidden: true })],
    ["hide comment", (c) => c.rpc("gm_set_comment_hidden", { p_comment: commentB, p_hidden: true })],
    ["changelog link", (c) => c.rpc("gm_link_changelog", { p_idea: ideaA, p_slug: "2026-12-06-x" })],
  ]) {
    check(`a player cannot ${name}`, !!(await call(A.client)).error);
    check(`anon cannot ${name}`, !!(await call(anon)).error);
  }
  check("still New after the refused tries", (await anon.rpc("get_idea", { p_id: ideaA })).data?.[0]?.status === "new");
  check("GM sets Planned with a note", !(await G.client.rpc("gm_set_status", { p_idea: ideaA, p_status: "planned", p_note: "Next up" })).error);
  check("a player cannot set Next", !!(await A.client.rpc("gm_set_status", { p_idea: ideaA, p_status: "next" })).error);
  check("anon cannot set Next", !!(await anon.rpc("gm_set_status", { p_idea: ideaA, p_status: "next" })).error);
  check("GM sets Next with a note", !(await G.client.rpc("gm_set_status", { p_idea: ideaA, p_status: "next", p_note: "Up next" })).error);
  check("Next shows for anon", (await anon.rpc("get_idea", { p_id: ideaA })).data?.[0]?.status === "next");
  check("the Next filter lists it", ((await anon.rpc("list_ideas", { p_search: null, p_statuses: ["next"], p_sort: "votes", p_limit: 50, p_offset: 0, p_include_hidden: false })).data ?? []).some((r) => r.id === ideaA));
  check("a player cannot write status next straight to the table", ((await A.client.from("ideas").update({ status: "next" }).eq("id", ideaA).select()).data ?? []).length === 0);
  check("an unknown status is refused", !!(await G.client.rpc("gm_set_status", { p_idea: ideaA, p_status: "done" })).error);
  const ev1 = (await anon.rpc("list_idea_events", { p_idea: ideaA })).data ?? [];
  check("history has New then Planned with the note", ev1.map((e) => e.status).join() === "new,planned,next" && ev1[1].note === "Next up");
  check("A can no longer edit text once Planned", ((await A.client.from("ideas").update({ body: "late edit" }).eq("id", ideaA).select()).data ?? []).length === 0);
  check("GM links a changelog entry", !(await G.client.rpc("gm_link_changelog", { p_idea: ideaA, p_slug: "2026-12-06-a-new-look-for-the-builder" })).error);
  check("a bad changelog slug is refused", !!(await G.client.rpc("gm_link_changelog", { p_idea: ideaA, p_slug: "../x" })).error);
  check("the link shows for anon", (await anon.rpc("get_idea", { p_id: ideaA })).data?.[0]?.changelog_slug === "2026-12-06-a-new-look-for-the-builder");

  check("GM hides the comment", !(await G.client.rpc("gm_set_comment_hidden", { p_comment: commentB, p_hidden: true })).error);
  check("anon no longer sees the hidden comment, count drops", (await anon.rpc("list_idea_comments", { p_idea: ideaA })).data?.length === 0 && Number((await anon.rpc("get_idea", { p_id: ideaA })).data?.[0]?.comment_count) === 0);
  check("GM still sees the hidden comment", (await G.client.rpc("list_idea_comments", { p_idea: ideaA })).data?.[0]?.hidden === true);
  check("GM unhides it", !(await G.client.rpc("gm_set_comment_hidden", { p_comment: commentB, p_hidden: false })).error);

  check("GM hides the idea", !(await G.client.rpc("gm_set_idea_hidden", { p_idea: ideaA, p_hidden: true })).error);
  check("anon no longer lists or reads the hidden idea", !(await anon.rpc("list_ideas", {})).data?.some((r) => r.id === ideaA) && (await anon.rpc("get_idea", { p_id: ideaA })).data?.length === 0);
  check("anon cannot read its comments or history", (await anon.rpc("list_idea_comments", { p_idea: ideaA })).data?.length === 0 && (await anon.rpc("list_idea_events", { p_idea: ideaA })).data?.length === 0);
  check("anon cannot ask for hidden ones", !(await anon.rpc("list_ideas", { p_include_hidden: true })).data?.some((r) => r.id === ideaA));
  check("a player cannot ask for hidden ones", !(await B.client.rpc("list_ideas", { p_include_hidden: true })).data?.some((r) => r.id === ideaA));
  check("GM lists hidden on request", (await G.client.rpc("list_ideas", { p_include_hidden: true })).data?.some((r) => r.id === ideaA && r.hidden));
  check("nobody can vote or comment on a hidden idea", !!(await B.client.from("idea_comments").insert({ idea_id: ideaA, body: "x" })).error && !!(await G.client.from("idea_votes").insert({ idea_id: ideaA })).error);
  check("GM unhides the idea", !(await G.client.rpc("gm_set_idea_hidden", { p_idea: ideaA, p_hidden: false })).error);

  // --- changelog and admin (0005_admin.sql)
  const E = `2099-01-01-rls-${stamp}`;
  const sections = [{ kind: "Fixed", items: ["Fix one"] }, { kind: "New", items: ["First", "Second", "Third"] }];
  const save = (c, extra = {}) => c.rpc("gm_save_changelog", { p_slug: E, p_new: true, p_date: "2099-01-01", p_title: "RLS test entry", p_version: "T 1", p_summary: "Summary.", p_status: "draft", p_sections: sections, ...extra });
  const seeded = await anon.rpc("list_changelog", {});
  check("anon reads the published changelog through the function", !seeded.error && (seeded.data ?? []).length >= 7 && (seeded.data ?? []).every((r) => r.status === "published"));
  check("the seven seeded entries are there, newest first", (seeded.data ?? []).some((r) => r.slug === "2026-12-06-a-new-look-for-the-builder") && (seeded.data ?? []).some((r) => r.slug === "2026-11-15-the-books-go-live") && (seeded.data ?? [])[0].entry_date >= (seeded.data ?? []).at(-1).entry_date);
  const first = seeded.data?.find((r) => r.slug === "2026-12-06-a-new-look-for-the-builder");
  check("entries carry their items grouped New, Improved, Fixed", Array.isArray(first?.sections) && first.sections[0]?.kind === "New" && first.sections[0].items[0]?.text.length > 0);
  for (const t of ["changelog_entries", "changelog_items"]) {
    check(`anon cannot select ${t}`, denied(await anon.from(t).select("*")));
    check(`anon cannot insert into ${t}`, denied(await anon.from(t).insert({})));
    // one real column per table: an unknown column fails for the wrong reason (PGRST204), not permission
    const upd = t === "changelog_entries" ? [{ title: "x" }, "slug"] : [{ text: "x" }, "kind"];
    check(`anon cannot update ${t}`, denied(await anon.from(t).update(upd[0]).neq(upd[1], "")));
    check(`anon cannot delete from ${t}`, denied(await anon.from(t).delete().neq("kind", "")) || denied(await anon.from(t).delete().neq("slug", "")));
    check(`a player cannot select ${t}`, denied(await A.client.from(t).select("*")));
    check(`a player cannot insert into ${t}`, denied(await A.client.from(t).insert({})));
    check(`a player cannot update ${t}`, denied(await A.client.from(t).update(upd[0]).neq(upd[1], "")));
    check(`a player cannot delete from ${t}`, denied(await A.client.from(t).delete().neq("kind", "")) || denied(await A.client.from(t).delete().neq("slug", "")));
  }
  for (const [name, call] of [
    ["save a changelog entry", (c) => save(c)],
    ["publish an entry", (c) => c.rpc("gm_publish_changelog", { p_slug: "2026-12-06-a-new-look-for-the-builder", p_published: false })],
    ["delete an entry", (c) => c.rpc("gm_delete_changelog", { p_slug: "2026-12-06-a-new-look-for-the-builder" })],
    ["read the admin counts", (c) => c.rpc("gm_admin_counts", {})],
  ]) {
    check(`a player cannot ${name}`, !!(await call(A.client)).error);
    check(`anon cannot ${name}`, !!(await call(anon)).error);
  }
  check("the seeded entry survived the refused tries", (await anon.rpc("list_changelog", {})).data?.some((r) => r.slug === "2026-12-06-a-new-look-for-the-builder"));
  check("nothing was created by the refused tries", !(await admin.from("changelog_entries").select("slug").eq("slug", E)).data?.length);

  check("GM saves a new draft entry", !(await save(G.client)).error);
  check("saving the same address as new again is refused", !!(await save(G.client)).error);
  check("anon does not see the draft", !(await anon.rpc("list_changelog", {})).data?.some((r) => r.slug === E));
  check("anon asking for drafts still does not see it", !(await anon.rpc("list_changelog", { p_include_drafts: true })).data?.some((r) => r.slug === E));
  check("a player asking for drafts does not see it", !(await A.client.rpc("list_changelog", { p_include_drafts: true })).data?.some((r) => r.slug === E));
  const gmView = (await G.client.rpc("list_changelog", { p_include_drafts: true })).data?.find((r) => r.slug === E);
  check("the GM sees the draft with items in order, New before Fixed", gmView?.status === "draft" && gmView.sections.map((x) => x.kind).join() === "New,Fixed" && gmView.sections[0].items.map((i) => i.text).join() === "First,Second,Third");
  check("the GM does not see drafts unless asking", !(await G.client.rpc("list_changelog", {})).data?.some((r) => r.slug === E));
  check("a bad status is refused", !!(await save(G.client, { p_slug: `${E}-x`, p_status: "live" })).error);
  check("a bad address is refused", !!(await save(G.client, { p_slug: "../x" })).error);
  check("an item over 400 characters is refused", !!(await save(G.client, { p_slug: `${E}-y`, p_sections: [{ kind: "New", items: ["x".repeat(401)] }] })).error);
  check("an empty item is refused", !!(await save(G.client, { p_slug: `${E}-z`, p_sections: [{ kind: "New", items: ["  "] }] })).error);
  check("an unknown group is refused", !!(await save(G.client, { p_slug: `${E}-w`, p_sections: [{ kind: "Misc", items: ["x"] }] })).error);
  check("an empty title is refused", !!(await save(G.client, { p_slug: `${E}-t`, p_title: "  " })).error);
  check("a refused save leaves no half entry behind", !(await admin.from("changelog_entries").select("slug").like("slug", `${E}-%`)).data?.length);

  check("GM replaces the items and reorders them", !(await G.client.rpc("gm_save_changelog", { p_slug: E, p_new: false, p_date: "2099-01-02", p_title: "RLS test entry v2", p_version: null, p_summary: "Summary 2.", p_status: "draft", p_sections: [{ kind: "New", items: ["Third", "First"] }, { kind: "Improved", items: ["Better"] }] })).error);
  const edited = (await G.client.rpc("list_changelog", { p_include_drafts: true })).data?.find((r) => r.slug === E);
  check("the edit shows: new title, date, order, no old items", edited?.title === "RLS test entry v2" && edited.entry_date === "2099-01-02" && edited.version === null && edited.sections.map((x) => `${x.kind}:${x.items.map((i) => i.text).join("|")}`).join() === "New:Third|First,Improved:Better");
  check("editing an entry that does not exist is refused", !!(await G.client.rpc("gm_save_changelog", { p_slug: `${E}-none`, p_new: false, p_date: "2099-01-01", p_title: "x", p_version: null, p_summary: "x", p_status: "draft", p_sections: [] })).error);

  check("GM links an idea to the draft", !(await G.client.rpc("gm_link_changelog", { p_idea: ideaA, p_slug: E })).error);
  check("linking to an entry that does not exist is refused", !!(await G.client.rpc("gm_link_changelog", { p_idea: ideaA, p_slug: `${E}-nope` })).error);
  check("the link is on the idea and the GM sees it on the entry", (await anon.rpc("get_idea", { p_id: ideaA })).data?.[0]?.changelog_slug === E && (await G.client.rpc("list_changelog", { p_include_drafts: true })).data?.find((r) => r.slug === E)?.ideas?.some((i) => i.id === ideaA));
  check("GM publishes the entry", !(await G.client.rpc("gm_publish_changelog", { p_slug: E, p_published: true })).error);
  const live = (await anon.rpc("list_changelog", {})).data?.find((r) => r.slug === E);
  check("anon now sees it, with the idea it shipped", live?.status === "published" && live.published_at && live.ideas?.some((i) => i.id === ideaA && i.title === "Dark mode for the sheet"));
  check("anon sees no hidden flag leak for visible ideas, and no user ids or emails", !!live && !JSON.stringify(live).includes(A.id) && !JSON.stringify(live).includes("@"));
  await G.client.rpc("gm_set_idea_hidden", { p_idea: ideaA, p_hidden: true });
  check("a hidden idea drops out of the public entry but the GM still sees it", !(await anon.rpc("list_changelog", {})).data?.find((r) => r.slug === E)?.ideas?.some((i) => i.id === ideaA) && (await G.client.rpc("list_changelog", { p_include_drafts: true })).data?.find((r) => r.slug === E)?.ideas?.some((i) => i.id === ideaA && i.hidden));
  await G.client.rpc("gm_set_idea_hidden", { p_idea: ideaA, p_hidden: false });
  check("GM unpublishes: gone for anon again", !(await G.client.rpc("gm_publish_changelog", { p_slug: E, p_published: false })).error && !(await anon.rpc("list_changelog", {})).data?.some((r) => r.slug === E));
  const counts = await G.client.rpc("gm_admin_counts", { p_since: new Date(Date.now() - 3600_000).toISOString() });
  check("the GM reads the admin counts", !counts.error && counts.data?.length === 1 && ["new_since", "new_total", "drafts", "hidden"].every((k) => Number(counts.data[0][k]) >= 0) && Number(counts.data[0].drafts) >= 1);
  check("GM deletes the entry; its items go and the idea's link is cleared", !(await G.client.rpc("gm_delete_changelog", { p_slug: E })).error && !(await admin.from("changelog_items").select("entry_slug").eq("entry_slug", E)).data?.length && (await anon.rpc("get_idea", { p_id: ideaA })).data?.[0]?.changelog_slug === null);
  check("deleting an entry that is gone is refused", !!(await G.client.rpc("gm_delete_changelog", { p_slug: E })).error);

  // B deletes own comment
  check("B deletes own comment", ((await B.client.from("idea_comments").delete().eq("id", commentB).select()).data ?? []).length === 1);

  // daily caps (fresh user so the other checks are unaffected)
  const C = await makeUser("c"); users.push(C);
  await C.client.from("profiles").update({ display_name: "Cy" }).eq("id", C.id);
  let made = 0, capHit = null;
  for (let i = 0; i < 11; i++) { const r = await ins(C.client, { title: `cap ${i}` }); if (r.error) { capHit = i; break; } made++; }
  check("the 11th idea in a day is refused (cap 10)", made === 10 && capHit === 10);
  const cid = (await C.client.from("ideas").select("id").limit(1)).data?.[0]?.id;
  let cmade = 0, ccap = null;
  for (let i = 0; i < 51; i++) { const r = await C.client.from("idea_comments").insert({ idea_id: cid, body: `c${i}` }); if (r.error) { ccap = i; break; } cmade++; }
  check("the 51st comment in a day is refused (cap 50)", cmade === 50 && ccap === 50);

  // the private door stays shut
  check("players cannot call is_gm or the trigger functions", !!(await A.client.rpc("is_gm")).error && !!(await A.client.rpc("limit_feedback")).error && !!(await A.client.rpc("require_display_name")).error);
  check("players cannot reach the private schema", !!(await A.client.schema("private").from("keepalive").select("*")).error);
} catch (e) {
  fail++; console.log(`FAIL  setup or run stopped: ${e.message}`);
} finally {
  await admin.from("changelog_entries").delete().like("slug", `2099-01-0%-rls-${stamp}%`);   // the test entries, if a check stopped early
  for (const u of users) {
    await admin.storage.from("portraits").remove([`${u.id}/`]).catch(() => {});
    const d = await admin.auth.admin.deleteUser(u.id);
    if (d.error) console.log(`WARN  could not delete test user ${u.id}: ${d.error.message}`);
  }
  if (users.length) {
    const left = await admin.from("characters").select("id", { count: "exact", head: true }).in("user_id", users.map((u) => u.id));
    check("deleting the users cascaded their characters", left.count === 0);
    const ideasLeft = await admin.from("ideas").select("id", { count: "exact", head: true }).in("user_id", users.map((u) => u.id));
    check("deleting the users cascaded their ideas", ideasLeft.count === 0);
  }
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}

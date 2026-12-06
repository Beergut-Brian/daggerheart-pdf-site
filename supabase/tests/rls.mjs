// RLS and grants check for the accounts base. RobBot runs this against the REAL project AFTER applying
// 0001_builder_accounts.sql and 0002_storage.sql. It is never run from CI or from a build run.
//
//   SUPABASE_URL=https://<ref>.supabase.co \
//   SUPABASE_PUBLISHABLE_KEY=sb_publishable_... \
//   SUPABASE_SECRET_KEY=sb_secret_...            (only to create and delete the two throwaway users)
//   node supabase/tests/rls.mjs
//
// It creates two users (rls-a-<stamp>@example.invalid, rls-b-...), signs them in with a password (admin-created users
// only; this does not need the email provider's password sign-in to be advertised anywhere), exercises every table,
// function and the storage bucket as anon, A and B, then deletes both users (rows and portraits cascade/are removed).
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
} catch (e) {
  fail++; console.log(`FAIL  setup or run stopped: ${e.message}`);
} finally {
  for (const u of users) {
    await admin.storage.from("portraits").remove([`${u.id}/`]).catch(() => {});
    const d = await admin.auth.admin.deleteUser(u.id);
    if (d.error) console.log(`WARN  could not delete test user ${u.id}: ${d.error.message}`);
  }
  if (users.length) {
    const left = await admin.from("characters").select("id", { count: "exact", head: true }).in("user_id", users.map((u) => u.id));
    check("deleting the users cascaded their characters", left.count === 0);
  }
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}

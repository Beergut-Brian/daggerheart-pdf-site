/**
 * Warms every route the mock specs use, once, after both servers are up. The first request to a route pays for its
 * first render (and for the changelog's database read); without this one test per run hit the 60 s timeout.
 */
const BASE = "http://localhost:3101";
const ROUTES = [
  "/", "/resources", "/builder", "/builder/edit", "/builder/sheet", "/signin", "/signin?next=/builder", "/changelog", "/ideas", "/ideas/roadmap",
  "/ideas/aaaaaaaa-0000-4000-8000-000000000001", "/account/settings",
  "/admin", "/admin/changelog", "/admin/changelog/new", "/admin/ideas", "/auth/signout",
];

export default async function globalSetup() {
  for (const path of ROUTES) {
    try { await fetch(BASE + path, { redirect: "manual", signal: AbortSignal.timeout(50_000) }); } catch { /* a route that is not there yet is not a setup failure */ }
  }
}

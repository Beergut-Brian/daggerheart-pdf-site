import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const app = walk("app").filter((f) => /\.(tsx?|css)$/.test(f));
const SECRET = /SUPABASE_SECRET_KEY|CRON_SECRET|sb_secret|service_role/;

describe("secrets stay on the server", () => {
  it("no file under app/ or the proxy names a secret key (S1 uses none; later runs read them in route handlers only)", () => {
    expect(app.filter((f) => SECRET.test(readFileSync(f, "utf8")))).toEqual([]);
    expect(SECRET.test(readFileSync("proxy.ts", "utf8"))).toBe(false);
  });
  it("no client component or shared lib reads a non-public env name", () => {
    const risky = app.filter((f) => /"use client"/.test(readFileSync(f, "utf8")) || f.includes(join("lib", "supabase", "env")) || f.includes(join("lib", "supabase", "client")));
    for (const f of risky) {
      const names = [...readFileSync(f, "utf8").matchAll(/process\.env\.([A-Z0-9_]+)/g)].map((m) => m[1]);
      expect(names.filter((n) => !n.startsWith("NEXT_PUBLIC_")), f).toEqual([]);
    }
  });
  it("the proxy is scoped to the builder, auth, builder API and the GM admin", async () => {
    const { config } = await import("../../proxy");
    expect(config.matcher).toEqual(["/builder/:path*", "/auth/:path*", "/api/builder/:path*", "/admin/:path*", "/api/admin/:path*"]);
  });
});

describe("migrations", () => {
  const sql = (readFileSync("supabase/migrations/0001_builder_accounts.sql", "utf8") + readFileSync("supabase/migrations/0002_storage.sql", "utf8")).replace(/[ \t]+/g, " ");
  it("every table has RLS on and an explicit grant", () => {
    const tables = [...sql.matchAll(/create table ((?:public|private)\.\w+)/g)].map((m) => m[1]);
    expect(tables).toEqual(["public.profiles", "public.characters", "public.shares", "private.keepalive"]);
    for (const t of tables) {
      expect(sql, t).toContain(`alter table ${t} enable row level security`);
      expect(new RegExp(`grant [^;]*on ${t.replace(".", "\\.")} to`).test(sql), `${t} grant`).toBe(true);
    }
  });
  it("anon gets no table grant, and every function has its execute rights spelled out", () => {
    expect(/grant [^;]*\bon (public|private)\.\w+ to [^;]*\banon\b/.test(sql)).toBe(false);
    const fns = [...sql.matchAll(/create function ((?:public|private)\.\w+\([^)]*\))/g)].map((m) => m[1]);
    expect(fns.length).toBe(4);
    for (const f of fns) expect(sql, f).toContain(`revoke all on function ${f.replace(/\(.*\)/, (a) => a.replace(/\w+ (\w+)/, "$1"))} from public`);
  });
  it("the bucket is 1.5 MB of WebP and public-read", () => {
    expect(sql).toContain("'portraits', 'portraits', true, 1572864, array['image/webp']");
  });
});

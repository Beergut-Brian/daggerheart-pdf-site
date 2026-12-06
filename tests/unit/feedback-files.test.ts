import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { safeNext } from "../../app/lib/auth/signin";
import { builderAccountsOn } from "../../app/lib/supabase/env";
import { vi } from "vitest";

const sql = readFileSync("supabase/migrations/0003_feedback.sql", "utf8");
const TABLES = ["public.ideas", "public.idea_votes", "public.idea_comments", "public.idea_status_events"];

describe("0003_feedback.sql", () => {
  it("every table has RLS on, an explicit revoke and an explicit grant", () => {
    for (const t of TABLES) {
      expect(sql, t).toContain(`alter table ${t} `);
      expect(sql, t).toMatch(new RegExp(`enable row level security`));
      expect(sql, t).toMatch(new RegExp(`revoke all on [^;]*${t.replace(".", "\\.")}[^;]* from public, anon, authenticated`));
      expect(sql, t).toMatch(new RegExp(`grant [^;]*on [^;]*${t.replace(".", "\\.")}[^;]* to`));
    }
    expect((sql.match(/enable row level security/g) ?? []).length).toBe(TABLES.length);
  });
  it("anon gets no table grant and no policy", () => {
    expect(/grant [^;]*\bon (public|private)\.\w+ to [^;]*\banon\b/.test(sql)).toBe(false);
    expect(/create policy[^;]*to [^;]*\banon\b/.test(sql)).toBe(false);
  });
  it("players cannot write status, hidden or the changelog link", () => {
    expect(sql).toContain("grant insert (title, body) on public.ideas to authenticated");
    expect(sql).toContain("grant update (title, body) on public.ideas to authenticated");
    expect(sql).toContain("grant insert (idea_id, body) on public.idea_comments to authenticated");
    expect(/grant update[^;]*(status|hidden|changelog_slug)[^;]*to authenticated/.test(sql)).toBe(false);
  });
  it("every function has a fixed search_path and its execute rights spelled out", () => {
    const fns = [...sql.matchAll(/create function ((?:public|private)\.\w+)\(/g)].map((m) => m[1]);
    expect(fns.length).toBe(12);
    expect((sql.match(/set search_path = ''/g) ?? []).length).toBe(fns.length);
    for (const f of fns) expect(sql, f).toMatch(new RegExp(`revoke all on function ${f.replace(".", "\\.")}\\(`));
    for (const f of fns.filter((x) => x.startsWith("public."))) expect(sql, f).toMatch(new RegExp(`grant execute on function ${f.replace(".", "\\.")}\\(`));
  });
  it("only the read functions are open to anon; GM functions check private.is_gm()", () => {
    const toAnon = [...sql.matchAll(/grant execute on function public\.(\w+)\([^)]*\) to [^;]*\banon\b/g)].map((m) => m[1]).sort();
    expect(toAnon).toEqual(["get_idea", "list_idea_comments", "list_idea_events", "list_ideas"]);
    for (const f of ["gm_set_status", "gm_set_idea_hidden", "gm_set_comment_hidden", "gm_link_changelog"]) {
      const body = sql.slice(sql.indexOf(`create function public.${f}`)).split("end $$;")[0];
      expect(body, f).toContain("private.is_gm()");
    }
  });
  it("read functions return no user id column and no email", () => {
    const reads = sql.slice(sql.indexOf("-- reading"), sql.indexOf("-- GM powers"));
    expect(reads).not.toMatch(/returns table \([^)]*user_id/);
    expect(reads).not.toMatch(/email/i);
  });
  it("has the caps and the display-name rule", () => {
    expect(sql).toContain("n >= 10");
    expect(sql).toContain("n >= 50");
    expect(sql).toContain("set a display name first");
  });
});

describe("0004_feedback_policy_fix.sql", () => {
  const fix = readFileSync("supabase/migrations/0004_feedback_policy_fix.sql", "utf8");
  it("vote and comment insert policies go through idea_is_open, not a subquery on ideas", () => {
    expect(fix).toContain("create function public.idea_is_open(p_idea uuid) returns boolean");
    expect(fix).toContain("security definer set search_path = ''");
    expect(fix).toContain("revoke all on function public.idea_is_open(uuid) from public, anon, authenticated");
    expect(fix).toContain("grant execute on function public.idea_is_open(uuid) to authenticated, service_role");
    for (const t of ["votes_insert", "comments_insert"]) {
      const pol = fix.slice(fix.indexOf(`create policy ${t}`)).split(";")[0];
      expect(pol, t).toContain("public.idea_is_open(idea_id)");
      expect(pol, t).not.toMatch(/from public\.ideas/);
    }
  });
});

describe("site-wide sign-in and the builder entry", () => {
  it("return paths stay on the site", () => {
    expect(safeNext("/ideas/abc?x=1", "/")).toBe("/ideas/abc?x=1");
    expect(safeNext("https://evil.test", "/")).toBe("/");
    expect(safeNext("//evil.test", "/")).toBe("/");
    expect(safeNext(undefined, "/")).toBe("/");
  });
  it("the builder's own account entry is off unless NEXT_PUBLIC_BUILDER_ACCOUNTS is 1", () => {
    vi.stubEnv("NEXT_PUBLIC_BUILDER_ACCOUNTS", "");
    expect(builderAccountsOn()).toBe(false);
    vi.stubEnv("NEXT_PUBLIC_BUILDER_ACCOUNTS", "true");
    expect(builderAccountsOn()).toBe(false);
    vi.stubEnv("NEXT_PUBLIC_BUILDER_ACCOUNTS", "1");
    expect(builderAccountsOn()).toBe(true);
    vi.unstubAllEnvs();
  });
});

function walk(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out); else if (/\.(tsx?|css)$/.test(f)) out.push(p);
  }
  return out;
}
describe("no secret in client code", () => {
  it("nothing under app/ reads a secret key name or the service role", () => {
    for (const f of walk("app")) {
      const t = readFileSync(f, "utf8");
      expect(t, f).not.toMatch(/SUPABASE_SECRET_KEY|SERVICE_ROLE|service_role|CRON_SECRET/);
    }
  });
});

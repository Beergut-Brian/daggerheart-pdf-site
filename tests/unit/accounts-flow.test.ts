import { describe, expect, it, vi } from "vitest";
import { supabaseSettings, turnstileSiteKey } from "../../app/lib/supabase/env";
import { proxy } from "../../proxy";
import { NextRequest } from "next/server";

describe("env switches", () => {
  it("accounts are off with no URL or key, and Turnstile is off with no site key", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", ""); vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", ""); vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "");
    expect(supabaseSettings()).toBeNull();
    expect(turnstileSiteKey()).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co"); vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_x"); vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "0x4");
    expect(supabaseSettings()).toEqual({ url: "https://x.supabase.co", key: "sb_publishable_x" });
    expect(turnstileSiteKey()).toBe("0x4");
    vi.unstubAllEnvs();
  });
});

describe("proxy", () => {
  it("passes signed-out visitors straight through, with no Supabase call", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:1"); vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "k");
    const spy = vi.spyOn(globalThis, "fetch");
    const r = await proxy(new NextRequest("https://site.test/builder"));
    expect(r.status).toBe(200);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore(); vi.unstubAllEnvs();
  });
  it("does nothing when accounts are off, even with a stray cookie", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", ""); vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
    const r = await proxy(new NextRequest("https://site.test/builder", { headers: { cookie: "sb-x-auth-token=1" } }));
    expect(r.status).toBe(200);
    vi.unstubAllEnvs();
  });
  it("still serves the page when Supabase is unreachable", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:1"); vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "k");
    const r = await proxy(new NextRequest("https://site.test/builder", { headers: { cookie: "sb-x-auth-token=garbage" } }));
    expect(r.status).toBe(200);
    vi.unstubAllEnvs();
  });
});

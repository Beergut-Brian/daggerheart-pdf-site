import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { confirm } from "../../app/auth/confirm/handler";

const req = (qs: string) => new NextRequest(`https://site.test/auth/confirm${qs}`);
const client = (error: { message: string } | null = null) => ({ verifyOtp: vi.fn().mockResolvedValue({ error }) });
const where = (r: Response) => new URL(r.headers.get("location")!);

describe("/auth/confirm", () => {
  it("verifies the token and sends the player to next", async () => {
    const c = client();
    const r = await confirm(req("?token_hash=abc&type=email&next=/builder/edit%3Fc%3D1"), c);
    expect(c.verifyOtp).toHaveBeenCalledWith({ token_hash: "abc", type: "email" });
    expect(r.status).toBe(307);
    expect(where(r).pathname + where(r).search).toBe("/builder/edit?c=1");
  });
  it("defaults to the builder and accepts signup and magiclink types", async () => {
    for (const type of ["signup", "magiclink"]) {
      const c = client();
      expect(where(await confirm(req(`?token_hash=abc&type=${type}`), c)).pathname).toBe("/builder");
      expect(c.verifyOtp).toHaveBeenCalledWith({ token_hash: "abc", type });
    }
  });
  it("never redirects off the site", async () => {
    const r = await confirm(req("?token_hash=abc&type=email&next=https://evil.test/x"), client());
    expect(where(r).origin).toBe("https://site.test");
    expect(where(r).pathname).toBe("/builder");
  });
  it("sends a used or expired link back to sign-in with a reason", async () => {
    const r = await confirm(req("?token_hash=abc&type=email"), client({ message: "expired" }));
    expect(where(r).pathname).toBe("/builder/signin");
    expect(where(r).searchParams.get("error")).toBe("expired");
  });
  it("rejects missing, unknown-type and recovery tokens without calling Supabase", async () => {
    const c = client();
    for (const qs of ["", "?token_hash=abc", "?type=email", "?token_hash=abc&type=recovery", "?token_hash=abc&type=invite"]) {
      expect(where(await confirm(req(qs), c)).searchParams.get("error")).toBe("link");
    }
    expect(c.verifyOtp).not.toHaveBeenCalled();
  });
  it("says accounts are off when Supabase isn't configured", async () => {
    expect(where(await confirm(req("?token_hash=abc&type=email"), null)).searchParams.get("error")).toBe("off");
  });
});

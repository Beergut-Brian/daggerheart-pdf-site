import { describe, expect, it, vi } from "vitest";
import { checkCode, cleanCode, cooldownLeft, friendlyError, normalizeEmail, requestCode, safeNext, validEmail, type AuthApi } from "../../app/lib/auth/signin";

const mock = (over: Partial<{ otp: unknown; verify: unknown }> = {}) => {
  const signInWithOtp = vi.fn().mockResolvedValue(over.otp ?? { error: null });
  const verifyOtp = vi.fn().mockResolvedValue(over.verify ?? { error: null });
  return { api: { signInWithOtp, verifyOtp } as unknown as AuthApi, signInWithOtp, verifyOtp };
};

describe("sign-in code", () => {
  it("asks for a code with shouldCreateUser (anyone can sign up) and a normalised email", async () => {
    const m = mock();
    expect(await requestCode(m.api, "  Kaden@Example.COM ")).toEqual({ ok: true });
    expect(m.signInWithOtp).toHaveBeenCalledWith({ email: "kaden@example.com", options: { shouldCreateUser: true } });
  });
  it("passes the Turnstile token when there is one, and leaves it out when there isn't", async () => {
    const on = mock(); await requestCode(on.api, "a@b.co", "tok");
    expect(on.signInWithOtp.mock.calls[0][0].options).toEqual({ shouldCreateUser: true, captchaToken: "tok" });
    const off = mock(); await requestCode(off.api, "a@b.co", null);
    expect(off.signInWithOtp.mock.calls[0][0].options).toEqual({ shouldCreateUser: true });
  });
  it("does not call Supabase for a bad email", async () => {
    const m = mock();
    expect(await requestCode(m.api, "nope")).toMatchObject({ ok: false });
    expect(m.signInWithOtp).not.toHaveBeenCalled();
  });
  it("turns a rate-limit error into plain words", async () => {
    const m = mock({ otp: { error: { message: "email rate limit exceeded", code: "over_email_send_rate_limit", status: 429 } } });
    const r = await requestCode(m.api, "a@b.co");
    expect(r).toMatchObject({ ok: false, message: expect.stringContaining("Too many codes") });
  });
  it("verifies a 6-digit code as type email, tolerating spaces from a paste", async () => {
    const m = mock();
    expect(await checkCode(m.api, "A@B.co", "123 456")).toEqual({ ok: true });
    expect(m.verifyOtp).toHaveBeenCalledWith({ email: "a@b.co", token: "123456", type: "email" });
  });
  it("refuses a short code without calling Supabase, and explains a wrong or expired one", async () => {
    const m = mock({ verify: { error: { message: "Token has expired or is invalid", code: "otp_expired" } } });
    expect(await checkCode(m.api, "a@b.co", "12345")).toMatchObject({ ok: false });
    expect(m.verifyOtp).not.toHaveBeenCalled();
    expect(await checkCode(m.api, "a@b.co", "123456")).toMatchObject({ ok: false, message: expect.stringContaining("ask for a new one") });
  });
});

describe("sign-in helpers", () => {
  it("cleans and validates", () => {
    expect(cleanCode("12a3-4567890")).toBe("123456");
    expect(normalizeEmail(" X@Y.Z ")).toBe("x@y.z");
    expect(validEmail("a@b.co")).toBe(true);
    for (const bad of ["", "a", "a@b", "a b@c.de", "@b.co"]) expect(validEmail(bad)).toBe(false);
  });
  it("counts the cooldown down to zero", () => {
    expect(cooldownLeft(null, 1000)).toBe(0);
    expect(cooldownLeft(1000, 1000)).toBe(30);
    expect(cooldownLeft(1000, 1000 + 29_001)).toBe(1);
    expect(cooldownLeft(1000, 1000 + 30_000)).toBe(0);
  });
  it("only follows paths on this site", () => {
    expect(safeNext("/builder/edit?c=1")).toBe("/builder/edit?c=1");
    for (const bad of ["https://evil.test", "//evil.test", "/\\evil.test", "evil", "", null, undefined, "/a\nb"]) expect(safeNext(bad as string)).toBe("/builder");
  });
  it("friendlyError never echoes a raw server message", () => {
    expect(friendlyError({ message: "boom: db host 10.0.0.1" })).not.toContain("10.0.0.1");
  });
});

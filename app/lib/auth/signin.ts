/** Sign-in logic with no React and no network of its own: the Supabase client is passed in, so tests can hand in a mock. */

/** The part of the Supabase auth client that sign-in uses. */
export type AuthApi = {
  signInWithOtp(a: { email: string; options?: { shouldCreateUser?: boolean; captchaToken?: string } }): Promise<{ error: { message: string; code?: string; status?: number } | null }>;
  verifyOtp(a: { email: string; token: string; type: "email" }): Promise<{ error: { message: string; code?: string; status?: number } | null }>;
};

/** Seconds a player waits before asking for another code. The project also limits email sends per hour. */
export const RESEND_SECONDS = 30;
export const CODE_LENGTH = 6;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const normalizeEmail = (s: string) => s.trim().toLowerCase();
export const validEmail = (s: string) => s.length <= 254 && EMAIL.test(normalizeEmail(s));

/** Keeps only the digits of what the player typed or pasted ("123 456" works). */
export const cleanCode = (s: string) => s.replace(/\D/g, "").slice(0, CODE_LENGTH);

/** Where to go after sign-in: a path on this site, never another origin. Anything odd goes to the builder. */
export function safeNext(next: string | null | undefined, fallback = "/builder"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\") || /[\u0000-\u001f]/.test(next)) return fallback;
  return next;
}

/** Whole seconds left of the cooldown, 0 when the player may send again. */
export function cooldownLeft(lastSentAt: number | null, now: number, seconds = RESEND_SECONDS): number {
  if (lastSentAt == null) return 0;
  return Math.max(0, Math.ceil((lastSentAt + seconds * 1000 - now) / 1000));
}

/** Plain words for the errors a player can actually fix. */
export function friendlyError(e: { message: string; code?: string; status?: number }): string {
  const code = e.code ?? "";
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit" || e.status === 429) return "Too many codes were asked for just now. Wait a few minutes and try again.";
  if (code === "otp_expired" || /expired|invalid/i.test(e.message)) return "That code didn't work. It may have expired: ask for a new one.";
  if (code === "captcha_failed" || /captcha/i.test(e.message)) return "The check didn't pass. Try it again.";
  if (code === "email_address_invalid" || /invalid.*email|email.*invalid/i.test(e.message)) return "That email address doesn't look right.";
  return "Something went wrong. Your characters in this browser are safe. Try again in a moment.";
}

export type Outcome = { ok: true } | { ok: false; message: string };

/** Sends the 6-digit code. A new email gets an account on its first code. */
export async function requestCode(auth: AuthApi, rawEmail: string, captchaToken?: string | null): Promise<Outcome> {
  const email = normalizeEmail(rawEmail);
  if (!validEmail(email)) return { ok: false, message: "That email address doesn't look right." };
  const { error } = await auth.signInWithOtp({ email, options: { shouldCreateUser: true, ...(captchaToken ? { captchaToken } : {}) } });
  return error ? { ok: false, message: friendlyError(error) } : { ok: true };
}

/** Checks the code the player typed. */
export async function checkCode(auth: AuthApi, rawEmail: string, rawCode: string): Promise<Outcome> {
  const token = cleanCode(rawCode);
  if (token.length !== CODE_LENGTH) return { ok: false, message: `Type the ${CODE_LENGTH} digits from the email.` };
  const { error } = await auth.verifyOtp({ email: normalizeEmail(rawEmail), token, type: "email" });
  return error ? { ok: false, message: friendlyError(error) } : { ok: true };
}

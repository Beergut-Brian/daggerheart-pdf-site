/**
 * Public Supabase settings. Only NEXT_PUBLIC_ names are read here, so this file is safe in client bundles.
 * Each name is written out in full: Next inlines `process.env.NEXT_PUBLIC_X` only when it is spelled like that.
 * When the URL or key is missing, accounts are simply off and the builder works signed out, as before.
 */
export function supabaseSettings(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return url && key ? { url, key } : null;
}

/** Cloudflare Turnstile site key. Present = the sign-in page asks for the challenge; absent = it doesn't. */
export function turnstileSiteKey(): string | null {
  return process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || null;
}

/** The builder's own account entry (crumb row) stays hidden until character sync ships. Off unless set to "1". */
export function builderAccountsOn(): boolean {
  return process.env.NEXT_PUBLIC_BUILDER_ACCOUNTS === "1";
}

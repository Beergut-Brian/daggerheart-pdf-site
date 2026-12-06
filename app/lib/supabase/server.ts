import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { supabaseSettings } from "./env";

/** The server client for route handlers and server components: the player's session, read from cookies. Null when accounts are off. */
export async function serverClient(): Promise<SupabaseClient | null> {
  const s = supabaseSettings();
  if (!s) return null;
  const jar = await cookies();
  return createServerClient(s.url, s.key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        try { for (const { name, value, options } of list) jar.set(name, value, options); }
        catch { /* called from a server component: the proxy refreshes the cookie instead */ }
      },
    },
  });
}

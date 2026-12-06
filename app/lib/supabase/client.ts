"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseSettings } from "./env";

let shared: SupabaseClient | null = null;

/** The browser client (publishable key; RLS applies). Null when accounts are not switched on. */
export function browserClient(): SupabaseClient | null {
  const s = supabaseSettings();
  if (!s) return null;
  return (shared ??= createBrowserClient(s.url, s.key));
}

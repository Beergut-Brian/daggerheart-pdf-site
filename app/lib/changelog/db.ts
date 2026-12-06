import seed from "../../data/changelog.json";
import { supabaseSettings } from "../supabase/env";
import type { ChangeEntry } from "./parse";
import { toEntries } from "./admin";

/** Cache tag and page revalidation window. Publishing revalidates at once (/api/admin/revalidate); this is the safety net. */
export const CHANGELOG_TAG = "changelog";
const SECONDS = 300;

const SEED = seed as ChangeEntry[];

/**
 * Published release notes, newest first, read on the server through list_changelog (signed-out access, published rows only).
 * With accounts off, or when the database cannot be reached or the function is not there yet, the notes built from
 * content/changelog (app/data/changelog.json) are shown, so the page never goes blank.
 */
export async function getChangelog(): Promise<ChangeEntry[]> {
  const s = supabaseSettings();
  if (!s) return SEED;
  try {
    const res = await fetch(`${s.url}/rest/v1/rpc/list_changelog`, {
      method: "POST",
      headers: { apikey: s.key, "content-type": "application/json" },
      body: "{}",
      next: { revalidate: SECONDS, tags: [CHANGELOG_TAG] },
    });
    if (!res.ok) return SEED;
    return toEntries(await res.json());
  } catch {
    return SEED;
  }
}

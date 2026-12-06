import { serverClient } from "../supabase/server";

/** True when the request comes from a signed-in player whose profile has role = 'gm'. The database enforces the same rule
 *  on every GM function (private.is_gm()); this keeps the pages and the revalidate route shut for everyone else. */
export async function isGm(): Promise<boolean> {
  const db = await serverClient();
  if (!db) return false;
  try {
    const { data: u } = await db.auth.getUser();
    if (!u.user) return false;
    const { data } = await db.from("profiles").select("role").eq("id", u.user.id).maybeSingle();
    return data?.role === "gm";
  } catch {
    return false;
  }
}

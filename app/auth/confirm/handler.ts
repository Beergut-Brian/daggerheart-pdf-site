import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "../../lib/auth/signin";

type Verifier = { verifyOtp(a: { token_hash: string; type: "email" | "signup" | "magiclink" }): Promise<{ error: { message: string } | null }> };
const TYPES = ["email", "signup", "magiclink"] as const;

/**
 * The backup link in the sign-in email. It trades the one-time token for a session (server-side, so it works in a
 * browser other than the one that asked for the code) and sends the player on. A bad or used link goes back to the
 * sign-in page with a reason.
 */
export async function confirm(request: NextRequest, client: Verifier | null): Promise<NextResponse> {
  const q = request.nextUrl.searchParams;
  const next = safeNext(q.get("next"));
  const back = (reason: string) => NextResponse.redirect(new URL(`/builder/signin?${new URLSearchParams({ error: reason, next })}`, request.url));
  const tokenHash = q.get("token_hash");
  const type = TYPES.find((t) => t === q.get("type"));
  if (!client) return back("off");
  if (!tokenHash || !type) return back("link");
  const { error } = await client.verifyOtp({ token_hash: tokenHash, type });
  if (error) return back("expired");
  return NextResponse.redirect(new URL(next, request.url));
}

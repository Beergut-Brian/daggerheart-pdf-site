import { NextResponse, type NextRequest } from "next/server";
import { serverClient } from "../../lib/supabase/server";

export const dynamic = "force-dynamic";

/** Sign out without JavaScript: a POST form. Characters saved in this browser stay where they are. */
export async function POST(request: NextRequest) {
  const client = await serverClient();
  if (client) await client.auth.signOut();
  return NextResponse.redirect(new URL("/builder", request.url), 303);
}

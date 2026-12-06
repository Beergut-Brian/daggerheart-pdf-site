import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Keeps a signed-in player's auth cookie fresh. It runs only on the builder, the auth routes, the builder API and the admin (GM)
 * (see `config`), and does nothing for visitors without a Supabase cookie, so signed-out pages are untouched.
 * Any failure falls through to the page: accounts being down must never break the builder.
 */
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || !request.cookies.getAll().some((c) => c.name.startsWith("sb-"))) return NextResponse.next({ request });

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list, headers) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
        for (const [k, v] of Object.entries(headers ?? {})) response.headers.set(k, v);
      },
    },
  });
  try { await supabase.auth.getClaims(); } catch { /* keep the page working */ }
  return response;
}

export const config = { matcher: ["/builder/:path*", "/auth/:path*", "/api/builder/:path*", "/admin/:path*", "/api/admin/:path*"] };

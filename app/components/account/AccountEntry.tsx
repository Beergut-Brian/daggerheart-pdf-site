"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { browserClient } from "../../lib/supabase/client";
import { builderAccountsOn } from "../../lib/supabase/env";

/**
 * The account entry in the builder's crumb row: "Sign in", or the email with "Sign out".
 * Draws nothing when accounts are off or NEXT_PUBLIC_BUILDER_ACCOUNTS is not "1" (until character sync ships), so the signed-out builder looks exactly as it did.
 */
export default function AccountEntry() {
  const path = usePathname();
  const [state, setState] = useState<{ email: string | null } | null>(null);

  useEffect(() => {
    const client = builderAccountsOn() ? browserClient() : null;
    if (!client) return;
    let live = true;
    client.auth.getSession().then(({ data }) => { if (live) setState({ email: data.session?.user.email ?? null }); });
    const { data: sub } = client.auth.onAuthStateChange((_e, session) => { if (live) setState({ email: session?.user.email ?? null }); });
    return () => { live = false; sub.subscription.unsubscribe(); };
  }, []);

  if (!state) return null;
  if (!state.email) {
    return <Link className="acct-entry" href={`/signin?next=${encodeURIComponent(path || "/builder")}`}>Sign in</Link>;
  }
  return (
    <span className="acct-entry">
      <span className="acct-who" title={state.email}>{state.email}</span>
      <button type="button" className="acct-out" onClick={() => { void browserClient()?.auth.signOut(); }}>Sign out</button>
    </span>
  );
}

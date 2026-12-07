"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { browserClient } from "../lib/supabase/client";
import { useAccount } from "../lib/feedback/account";
import { signInHref } from "./feedback/shared";

const Person = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><circle cx="12" cy="8.5" r="3.6" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M4.8 20c.6-3.6 3.4-5.6 7.2-5.6s6.6 2 7.2 5.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
);

/** The account circle beside the pill. It always opens a dropdown: Sign in when signed out (or still loading), otherwise the account menu. */
export default function NavAccount() {
  const path = usePathname() || "/";
  const { account } = useAccount();
  const [email, setEmail] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const signedIn = account.state === "in";

  useEffect(() => {
    const client = signedIn ? browserClient() : null;
    if (!client) return;
    let live = true;
    client.auth.getSession().then(({ data }) => { if (live) setEmail(data.session?.user.email ?? null); });
    return () => { live = false; };
  }, [signedIn]);

  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  if (account.state === "off") return null;
  const close = () => setOpen(false);
  const name = account.state === "in" ? account.name : null;
  const initial = (name || email || "?").trim().charAt(0).toUpperCase();
  // Items are only in the page while the menu is open, so the email is never in the page text otherwise.
  return (
    <div
      className="nav-account"
      ref={root}
      onKeyDown={(e) => { if (e.key === "Escape" && open) { setOpen(false); btn.current?.focus(); } }}
      onBlur={(e) => { if (!root.current?.contains(e.relatedTarget as Node | null)) setOpen(false); }}
    >
      <button ref={btn} type="button" className={`nav-circle${signedIn ? " nav-initial" : ""}`} aria-label={signedIn ? (name ? `Account: ${name}` : "Account") : "Account menu"} aria-haspopup="true" aria-expanded={open} aria-controls="nav-account-menu" onClick={() => setOpen((o) => !o)}>
        {signedIn ? initial : <Person />}
      </button>
      <div id="nav-account-menu" className="nav-dropdown nav-account-menu" hidden={!open}>
        {!open ? null : account.state === "in" ? (
          <>
            {name ? <p className="nav-who">{name}</p> : email ? <p className="nav-who nav-email">{email}</p> : <p className="nav-who">Signed in</p>}
            {account.gm ? <Link href="/admin" onClick={close}>Admin dashboard</Link> : null}
            <Link href="/builder" onClick={close}>My characters</Link>
            <Link href="/account/settings" onClick={close}>Settings</Link>
            <form action="/auth/signout" method="post"><button type="submit">Sign out</button></form>
          </>
        ) : (
          <Link href={signInHref(path)} onClick={close}>Sign in</Link>
        )}
      </div>
    </div>
  );
}

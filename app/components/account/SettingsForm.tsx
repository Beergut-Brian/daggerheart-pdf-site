"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { saveDisplayName } from "../../lib/feedback/api";
import { useAccount } from "../../lib/feedback/account";
import { browserClient } from "../../lib/supabase/client";
import { signInHref } from "../feedback/shared";

/** Signed-in only: change the display name (same rules and function as the ideas board), see the email, sign out. */
export default function SettingsForm() {
  const router = useRouter();
  const { db, account, reload } = useAccount();
  const [typed, setTyped] = useState<string | null>(null); // null until the player types: the box shows the saved name
  const [email, setEmail] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const userId = account.state === "in" ? account.userId : null;
  const current = account.state === "in" ? account.name ?? "" : "";

  useEffect(() => { if (account.state === "out") router.replace(signInHref("/account/settings")); }, [account.state, router]);
  const name = typed ?? current;
  useEffect(() => {
    const client = userId ? browserClient() : null;
    if (!client) return;
    let live = true;
    client.auth.getSession().then(({ data }) => { if (live) setEmail(data.session?.user.email ?? null); });
    return () => { live = false; };
  }, [userId]);

  if (db === null || account.state === "off") return <p className="fb-muted" role="status">Accounts are not switched on here yet.</p>;
  if (account.state !== "in" || !db || !userId) return <p className="fb-muted" role="status">{account.state === "out" ? "Taking you to sign in…" : "Loading…"}</p>;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setMsg(null);
    const r = await saveDisplayName(db, userId, name);
    setBusy(false);
    if (!r.ok) { setMsg({ ok: false, text: r.message }); return; }
    setMsg({ ok: true, text: "Display name saved." });
    reload();
  };

  return (
    <section className="fb-card fb-submit" aria-labelledby="set-h">
      <h2 id="set-h">Your account</h2>
      <form onSubmit={save} noValidate>
        <label className="fb-field" htmlFor="set-name">
          <span className="fb-k">Display name</span>
          <input id="set-name" className="fb-input" value={name} maxLength={60} autoComplete="nickname" onChange={(e) => setTyped(e.target.value)} aria-describedby="set-name-h" />
          <span className="fb-hint" id="set-name-h">Shown with your requests, votes and comments. Not your email: everyone can see it.</span>
        </label>
        {msg ? <p className={msg.ok ? "fb-ok" : "fb-msg"} role={msg.ok ? "status" : "alert"}>{msg.text}</p> : null}
        <p className="fb-row"><button className="fb-btn fb-btn--primary" type="submit" disabled={busy}>{busy ? "Saving…" : "Save name"}</button></p>
      </form>
      <p className="fb-field fb-set-block"><span className="fb-k">Email</span><span id="set-email" className="fb-readonly">{email ?? "…"}</span></p>
      <form className="fb-set-block" action="/auth/signout" method="post"><button className="fb-btn" type="submit">Sign out</button></form>
    </section>
  );
}

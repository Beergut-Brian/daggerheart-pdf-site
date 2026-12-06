"use client";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { checkCode, cleanCode, CODE_LENGTH, cooldownLeft, requestCode, safeNext, validEmail } from "../../lib/auth/signin";
import { browserClient } from "../../lib/supabase/client";
import { turnstileSiteKey } from "../../lib/supabase/env";
import Turnstile, { type TurnstileHandle } from "./Turnstile";

const SENT_KEY = "dhb:code-sent:v1";
const LINK_ERRORS: Record<string, string> = {
  expired: "That sign-in link was already used or has expired. Ask for a new code.",
  link: "That sign-in link is not complete. Ask for a new code.",
  off: "Accounts are not switched on here yet.",
};

const noSubscribe = () => () => {};
function lastSent(): number | null { try { const n = Number(sessionStorage.getItem(SENT_KEY)); return n > 0 ? n : null; } catch { return null; } }

/** One page for everyone: a new email gets an account with its first code. */
export default function SignInForm({ next, reason }: { next: string; reason?: string }) {
  const router = useRouter();
  const target = safeNext(next, "/");
  const siteKey = turnstileSiteKey();
  // undefined on the server and during hydration, then the real client (or null when accounts are off)
  const client = useSyncExternalStore(noSubscribe, browserClient, () => undefined);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [stage, setStage] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(reason ? (LINK_ERRORS[reason] ?? null) : null);
  const [token, setToken] = useState<string | null>(null);
  const [checkFailed, setCheckFailed] = useState(false);
  const [left, setLeft] = useState(0);
  const [who, setWho] = useState<string | null | undefined>(undefined);
  const ts = useRef<TurnstileHandle>(null);

  useEffect(() => {
    if (!client) return;
    let live = true;
    client.auth.getSession().then(({ data }) => { if (live) setWho(data.session?.user.email ?? null); });
    return () => { live = false; };
  }, [client]);

  useEffect(() => {
    const tick = () => setLeft(cooldownLeft(lastSent(), Date.now()));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);

  if (client === undefined) return <p className="hsg-txt" role="status">Loading…</p>;
  if (client === null) return <p className="hsg-txt" role="status">Accounts are not switched on here yet. The builder still works in this browser, signed out.</p>;
  if (who === undefined) return <p className="hsg-txt" role="status">Loading…</p>;
  if (who) {
    return (
      <div className="acct-box">
        <p className="hsg-txt" role="status">You are signed in as <b>{who}</b>.</p>
        <p className="acct-row">
          <Link className="bbtn hsg-btn hsg-btn--hope" href={target}>Continue</Link>
          <button type="button" className="bbtn hsg-btn hsg-btn--quiet" onClick={async () => { await client.auth.signOut(); setWho(null); router.refresh(); }}>Sign out</button>
        </p>
      </div>
    );
  }

  const challenge = siteKey ? { need: true, ready: !!token } : { need: false, ready: true };
  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    if (!client || busy || left > 0 || !validEmail(email) || !challenge.ready) return;
    setBusy(true); setMsg(null);
    const r = await requestCode(client.auth, email, token);
    setBusy(false);
    ts.current?.reset();
    if (!r.ok) { setMsg(r.message); return; }
    try { sessionStorage.setItem(SENT_KEY, String(Date.now())); } catch { /* the cooldown just won't survive a reload */ }
    setLeft(cooldownLeft(lastSent(), Date.now()));
    setCode(""); setStage("code");
  }
  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (!client || busy) return;
    setBusy(true); setMsg(null);
    const r = await checkCode(client.auth, email, code);
    if (!r.ok) { setBusy(false); setMsg(r.message); return; }
    router.replace(target);
    router.refresh();
  }

  return (
    <div className="acct-box">
      {msg ? <p className="acct-msg" role="alert">{msg}</p> : null}
      {stage === "email" ? (
        <form onSubmit={send} noValidate>
          <label className="fld" htmlFor="acct-email"><span className="feat-k">Email</span>
            <input id="acct-email" className="inp" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={email} maxLength={254} onChange={(e) => setEmail(e.target.value)} aria-describedby="acct-email-h" />
            <span className="sh-note" id="acct-email-h">We email you a 6-digit code. New here? The first code makes your account.</span></label>
          {siteKey ? <Turnstile siteKey={siteKey} onToken={setToken} onError={() => { setCheckFailed(true); setMsg("The check could not load. Reload the page and try again."); }} handle={ts} /> : null}
          <p className="acct-row">
            <button type="submit" className="bbtn hsg-btn hsg-btn--hope" disabled={busy || left > 0 || !validEmail(email) || !challenge.ready || checkFailed}>{left > 0 ? `Send code (${left}s)` : busy ? "Sending…" : "Send code"}</button>
          </p>
        </form>
      ) : (
        <form onSubmit={verify} noValidate>
          <p className="hsg-txt" role="status">We sent a code to <b>{email.trim().toLowerCase()}</b>. It works for 15 minutes.</p>
          <label className="fld" htmlFor="acct-code"><span className="feat-k">6-digit code</span>
            <input id="acct-code" className="inp acct-code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" value={code} maxLength={CODE_LENGTH + 1} autoFocus onChange={(e) => setCode(cleanCode(e.target.value))} /></label>
          <p className="acct-row">
            <button type="submit" className="bbtn hsg-btn hsg-btn--hope" disabled={busy || cleanCode(code).length !== CODE_LENGTH}>{busy ? "Checking…" : "Sign in"}</button>
            <button type="button" className="bbtn hsg-btn hsg-btn--quiet" onClick={() => { setStage("email"); setMsg(null); }} disabled={busy}>{left > 0 ? `New code in ${left}s` : "Send a new code"}</button>
          </p>
        </form>
      )}
      <p className="sh-note">Signing in is optional: you can read everything without it. The builder keeps your characters in this browser, as before.</p>
    </div>
  );
}

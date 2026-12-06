"use client";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { checkName, saveDisplayName, type Db } from "../../lib/feedback/api";
import type { Account } from "../../lib/feedback/account";
import { browserClient } from "../../lib/supabase/client";
import { STATUS_LABEL, type Status } from "../../lib/feedback/types";

const noSubscribe = () => () => {};
const here = () => window.location.pathname + window.location.search;

/** Where the player is now, to come back to after signing in. */
export function useReturnPath(): string {
  return useSyncExternalStore(noSubscribe, here, () => "/ideas");
}

export const signInHref = (next: string) => `/signin?next=${encodeURIComponent(next)}`;

export const formatDay = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`fb-status fb-status--${status}`}>{STATUS_LABEL[status]}</span>;
}

/** The line signed-out visitors see wherever posting, voting or commenting would be. */
export function SignInPrompt({ className = "" }: { className?: string }) {
  const next = useReturnPath();
  return <p className={`fb-signin ${className}`.trim()}><Link className="fb-link" href={signInHref(next)}>Sign in to request, vote or comment</Link></p>;
}

/** Who you are on the board: your display name (never your email), a way to change it, and Sign out. */
export function AccountBar({ account, db, reload }: { account: Account; db: Db; reload: () => void }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  if (account.state !== "in") return null;
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await saveDisplayName(db, account.userId, name);
    if (!r.ok) { setMsg(r.message); return; }
    setEditing(false); setMsg(null); reload();
  };
  return (
    <div className="fb-who">
      {editing ? (
        <form className="fb-inline" onSubmit={save}>
          <label className="sr-only" htmlFor="fb-name-edit">Display name</label>
          <input id="fb-name-edit" className="fb-input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} autoComplete="nickname" />
          <button className="fb-btn" type="submit">Save name</button>
          <button className="fb-btn fb-btn--quiet" type="button" onClick={() => { setEditing(false); setMsg(null); }}>Cancel</button>
        </form>
      ) : (
        <p>
          {account.name ? <>Posting as <b>{account.name}</b>{account.gm ? <span className="fb-gm"> · GM</span> : null}</> : <>Signed in. You will choose a display name with your first post.</>}
          {" "}<button className="fb-link fb-linkbtn" type="button" onClick={() => { setName(account.name ?? ""); setEditing(true); }}>{account.name ? "Change name" : "Set name now"}</button>
          {" · "}<button className="fb-link fb-linkbtn" type="button" onClick={async () => { await browserClient()?.auth.signOut(); reload(); }}>Sign out</button>
        </p>
      )}
      {msg ? <p className="fb-msg" role="alert">{msg}</p> : null}
    </div>
  );
}

/** Asks for a display name before a first post. The parent saves it through ensureName. */
export function NameField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="fb-field" htmlFor="fb-name">
      <span className="fb-k">Display name</span>
      <input id="fb-name" className="fb-input" value={value} maxLength={60} autoComplete="nickname" onChange={(e) => onChange(e.target.value)} aria-describedby="fb-name-h" />
      <span className="fb-hint" id="fb-name-h">Shown with your posts. Not your email: everyone can see it.</span>
    </label>
  );
}

/** Saves the typed name when the profile has none yet. Returns an error message, or null when the player may go on. */
export async function ensureName(db: Db, account: Account, typed: string, reload: () => void): Promise<string | null> {
  if (account.state !== "in" || account.name) return null;
  const bad = checkName(typed);
  if (bad) return bad;
  const r = await saveDisplayName(db, account.userId, typed);
  if (!r.ok) return r.message;
  reload();
  return null;
}

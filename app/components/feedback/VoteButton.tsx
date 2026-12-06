"use client";
import Link from "next/link";
import { useState } from "react";
import { setVote, type Db } from "../../lib/feedback/api";
import type { Account } from "../../lib/feedback/account";
import { signInHref, useReturnPath } from "./shared";

const Arrow = () => <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path d="M8 3l5 6H3z" fill="currentColor" /></svg>;

/** The upvote: a toggle for signed-in players, a link to sign in for everyone else. Counts update at once and roll back on an error. */
export default function VoteButton({ id, title, count, voted, account, db, onChange }: {
  id: string; title: string; count: number; voted: boolean; account: Account; db: Db | null;
  onChange: (next: { count: number; voted: boolean }) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const next = useReturnPath();
  if (account.state !== "in" || !db) {
    return (
      <span className="fb-vote">
        <Link className="fb-votebtn" href={signInHref(next)} aria-label={`Sign in to vote for ${title}. ${count} ${count === 1 ? "vote" : "votes"}`}><Arrow /><span className="fb-count">{count}</span></Link>
      </span>
    );
  }
  const toggle = async () => {
    if (busy) return;
    setBusy(true); setErr(null);
    const was = { count, voted };
    onChange({ count: count + (voted ? -1 : 1), voted: !voted });
    const r = await setVote(db, id, account.userId, !voted);
    setBusy(false);
    if (!r.ok) { onChange(was); setErr(r.message); }
  };
  return (
    <span className="fb-vote">
      <button type="button" className={`fb-votebtn${voted ? " is-on" : ""}`} aria-pressed={voted} aria-label={`Vote for ${title}. ${count} ${count === 1 ? "vote" : "votes"}`} onClick={toggle}><Arrow /><span className="fb-count">{count}</span></button>
      {err ? <span className="fb-msg" role="alert">{err}</span> : null}
    </span>
  );
}

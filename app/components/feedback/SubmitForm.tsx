"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { checkIdea, submitIdea, type Db } from "../../lib/feedback/api";
import type { Account } from "../../lib/feedback/account";
import { LIMITS } from "../../lib/feedback/types";
import { ensureName, NameField, SignInPrompt } from "./shared";

export default function SubmitForm({ account, db, reload }: { account: Account; db: Db | null; reload: () => void }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  if (account.state === "loading") return <section className="fb-card fb-submit" aria-label="Request a feature"><p className="fb-muted" role="status">Loading…</p></section>;
  if (account.state !== "in" || !db) {
    return <section className="fb-card fb-submit" aria-labelledby="fb-submit-h"><h2 id="fb-submit-h">Request a feature</h2><SignInPrompt /></section>;
  }
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const bad = checkIdea(title, body);
    if (bad) { setMsg(bad); return; }
    setBusy(true); setMsg(null);
    const nameBad = await ensureName(db, account, name, reload);
    if (nameBad) { setBusy(false); setMsg(nameBad); return; }
    const r = await submitIdea(db, title, body);
    setBusy(false);
    if (!r.ok) { setMsg(r.message); return; }
    router.push(`/ideas/${r.value}`);
  };
  return (
    <section className="fb-card fb-submit" aria-labelledby="fb-submit-h">
      <h2 id="fb-submit-h">Request a feature</h2>
      <form onSubmit={submit} noValidate>
        {account.name ? null : <NameField value={name} onChange={setName} />}
        <label className="fb-field" htmlFor="fb-title">
          <span className="fb-k">Title</span>
          <input id="fb-title" className="fb-input" value={title} maxLength={LIMITS.title} onChange={(e) => setTitle(e.target.value)} aria-describedby="fb-title-h" />
          <span className="fb-hint" id="fb-title-h">{title.length} of {LIMITS.title}</span>
        </label>
        <label className="fb-field" htmlFor="fb-body">
          <span className="fb-k">What would you like, and why?</span>
          <textarea id="fb-body" className="fb-input fb-area" rows={6} value={body} maxLength={LIMITS.body} onChange={(e) => setBody(e.target.value)} aria-describedby="fb-body-h" />
          <span className="fb-hint" id="fb-body-h">{body.length.toLocaleString("en-US")} of {LIMITS.body.toLocaleString("en-US")}</span>
        </label>
        {msg ? <p className="fb-msg" role="alert">{msg}</p> : null}
        <p className="fb-row"><button className="fb-btn fb-btn--primary" type="submit" disabled={busy}>{busy ? "Sending…" : "Send request"}</button></p>
        <p className="fb-hint">It shows on the board right away. Please keep it about the site or the character builder.</p>
      </form>
    </section>
  );
}

"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { addComment, deleteComment, editIdea, getIdea, gm, listComments, listEvents, checkIdea, type Db } from "../../lib/feedback/api";
import { useAccount, type Account } from "../../lib/feedback/account";
import { LIMITS, STATUSES, STATUS_LABEL, isStatus, type Comment, type IdeaDetail, type StatusEvent } from "../../lib/feedback/types";
import VoteButton from "./VoteButton";
import { AccountBar, ensureName, formatDay, NameField, SignInPrompt, StatusBadge } from "./shared";

export type ChangelogChoice = { slug: string; title: string; date: string };

export default function IdeaView({ id, changelog }: { id: string; changelog: ChangelogChoice[] }) {
  const { db, account, reload } = useAccount();
  const [idea, setIdea] = useState<IdeaDetail | null | undefined>(undefined);
  const [comments, setComments] = useState<Comment[]>([]);
  const [events, setEvents] = useState<StatusEvent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  const refresh = useCallback(async () => {
    if (!db) return;
    const [i, c, e] = await Promise.all([getIdea(db, id), listComments(db, id), listEvents(db, id)]);
    if (!i.ok) { setError(i.message); setIdea(null); return; }
    setError(null); setIdea(i.value);
    if (c.ok) setComments(c.value);
    if (e.ok) setEvents(e.value);
  }, [db, id]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the idea once the client is ready
  useEffect(() => { void refresh(); }, [refresh, account.state]);

  if (db === null) return <p className="fb-muted" role="status">The ideas board is not switched on here yet.</p>;
  if (idea === undefined) return <p className="fb-muted" role="status">Loading…</p>;
  if (idea === null) {
    return (
      <div className="fb-card">
        {error ? <p className="fb-msg" role="alert">{error}</p> : null}
        <h1 className="fb-h1">We can&rsquo;t find that request</h1>
        <p>It may have been removed. <Link className="fb-link" href="/ideas">Back to all requests</Link></p>
      </div>
    );
  }
  const isGm = account.state === "in" && account.gm;
  const shippedLink = idea.status === "shipped" && idea.changelog_slug ? changelog.find((c) => c.slug === idea.changelog_slug) ?? { slug: idea.changelog_slug, title: "Release notes", date: "" } : null;

  return (
    <>
      <p className="fb-back"><Link className="fb-link" href="/ideas">&larr; All requests</Link> <span aria-hidden="true">·</span> <Link className="fb-link" href="/ideas/roadmap">Roadmap</Link></p>
      {db ? <AccountBar account={account} db={db} reload={reload} /> : null}
      <article className="fb-card fb-detail" aria-labelledby="fb-idea-h">
        {idea.hidden ? <p className="fb-flagbar">Hidden from everyone but the GM.</p> : null}
        <div className="fb-detail-top">
          <VoteButton id={idea.id} title={idea.title} count={idea.vote_count} voted={idea.i_voted} account={account} db={db ?? null} onChange={(n) => setIdea({ ...idea, vote_count: n.count, i_voted: n.voted })} />
          <div>
            <h1 id="fb-idea-h" className="fb-h1">{idea.title}</h1>
            <p className="fb-meta"><StatusBadge status={idea.status} /><span>by {idea.author_name}</span><span>{formatDay(idea.created_at)}</span></p>
          </div>
        </div>
        {editing && db ? (
          <EditForm db={db} idea={idea} onDone={(changed) => { setEditing(false); if (changed) void refresh(); }} />
        ) : (
          <>
            <p className="fb-body">{idea.body}</p>
            {idea.mine && idea.status === "new" && !idea.hidden ? <p><button className="fb-btn fb-btn--quiet" type="button" onClick={() => setEditing(true)}>Edit your request</button></p> : null}
          </>
        )}
        {shippedLink ? (
          <p className="fb-shipped">Shipped. <Link className="fb-link" href={`/changelog#${shippedLink.slug}`}>See it in the changelog{shippedLink.date ? `: ${shippedLink.title}` : ""}</Link></p>
        ) : null}
      </article>

      <section className="fb-card" aria-labelledby="fb-hist-h">
        <h2 id="fb-hist-h">Status history</h2>
        <ol className="fb-hist">
          {events.map((e, i) => (
            <li key={i}><StatusBadge status={e.status} /> <span className="fb-hint">{formatDay(e.created_at)}</span>{e.note ? <p className="fb-note">{e.note}</p> : null}</li>
          ))}
        </ol>
      </section>

      {isGm && db ? <GmTools db={db} idea={idea} changelog={changelog} onDone={refresh} /> : null}

      <section id="comments" className="fb-card" aria-labelledby="fb-com-h">
        <h2 id="fb-com-h">Comments <span className="fb-colcount">{idea.comment_count}</span></h2>
        {comments.length === 0 ? <p className="fb-muted">No comments yet.</p> : (
          <ul className="fb-comments">
            {comments.map((c) => <CommentItem key={c.id} c={c} db={db ?? null} gm={isGm} onDone={refresh} />)}
          </ul>
        )}
        {account.state === "in" && db && !idea.hidden ? <CommentForm db={db} ideaId={idea.id} account={account} reload={reload} onDone={refresh} />
          : account.state === "in" ? null : account.state === "loading" ? null : <SignInPrompt />}
      </section>
    </>
  );
}

function EditForm({ db, idea, onDone }: { db: Db; idea: IdeaDetail; onDone: (changed: boolean) => void }) {
  const [title, setTitle] = useState(idea.title);
  const [body, setBody] = useState(idea.body);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad = checkIdea(title, body);
    if (bad) { setMsg(bad); return; }
    setBusy(true);
    const r = await editIdea(db, idea.id, title, body);
    setBusy(false);
    if (!r.ok) { setMsg(r.message); return; }
    onDone(true);
  };
  return (
    <form onSubmit={save} noValidate>
      <label className="fb-field" htmlFor="fb-edit-title"><span className="fb-k">Title</span>
        <input id="fb-edit-title" className="fb-input" value={title} maxLength={LIMITS.title} onChange={(e) => setTitle(e.target.value)} /></label>
      <label className="fb-field" htmlFor="fb-edit-body"><span className="fb-k">Description</span>
        <textarea id="fb-edit-body" className="fb-input fb-area" rows={6} value={body} maxLength={LIMITS.body} onChange={(e) => setBody(e.target.value)} /></label>
      {msg ? <p className="fb-msg" role="alert">{msg}</p> : null}
      <p className="fb-row"><button className="fb-btn fb-btn--primary" type="submit" disabled={busy}>Save changes</button><button className="fb-btn fb-btn--quiet" type="button" onClick={() => onDone(false)}>Cancel</button></p>
    </form>
  );
}

function CommentItem({ c, db, gm: isGm, onDone }: { c: Comment; db: Db | null; gm: boolean; onDone: () => void }) {
  const [msg, setMsg] = useState<string | null>(null);
  const run = async (fn: () => Promise<{ ok: boolean; message?: string }>) => {
    const r = await fn();
    if (!r.ok) setMsg(r.message ?? "Something went wrong."); else { setMsg(null); onDone(); }
  };
  return (
    <li className={`fb-comment${c.hidden ? " is-hidden" : ""}`}>
      <p className="fb-meta"><b>{c.author_name}</b><span>{formatDay(c.created_at)}</span>{c.hidden ? <span className="fb-flag">Hidden</span> : null}</p>
      <p className="fb-body">{c.body}</p>
      <p className="fb-row">
        {db && c.mine ? <button className="fb-btn fb-btn--quiet" type="button" aria-label={`Delete your comment from ${formatDay(c.created_at)}`} onClick={() => run(() => deleteComment(db, c.id))}>Delete</button> : null}
        {db && isGm ? <button className="fb-btn fb-btn--quiet" type="button" aria-label={`${c.hidden ? "Show" : "Hide"} the comment by ${c.author_name}`} onClick={() => run(() => gm(db, "gm_set_comment_hidden", { p_comment: c.id, p_hidden: !c.hidden }))}>{c.hidden ? "Show comment" : "Hide comment"}</button> : null}
      </p>
      {msg ? <p className="fb-msg" role="alert">{msg}</p> : null}
    </li>
  );
}

function CommentForm({ db, ideaId, account, reload, onDone }: { db: Db; ideaId: string; account: Account; reload: () => void; onDone: () => void }) {
  const [body, setBody] = useState("");
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setMsg(null);
    const nameBad = await ensureName(db, account, name, reload);
    if (nameBad) { setBusy(false); setMsg(nameBad); return; }
    const r = await addComment(db, ideaId, body);
    setBusy(false);
    if (!r.ok) { setMsg(r.message); return; }
    setBody(""); onDone();
  };
  return (
    <form onSubmit={send} noValidate className="fb-commentform">
      {account.state === "in" && !account.name ? <NameField value={name} onChange={setName} /> : null}
      <label className="fb-field" htmlFor="fb-comment"><span className="fb-k">Add a comment</span>
        <textarea id="fb-comment" className="fb-input fb-area" rows={3} value={body} maxLength={LIMITS.comment} onChange={(e) => setBody(e.target.value)} /></label>
      {msg ? <p className="fb-msg" role="alert">{msg}</p> : null}
      <p className="fb-row"><button className="fb-btn fb-btn--primary" type="submit" disabled={busy}>{busy ? "Sending…" : "Post comment"}</button></p>
    </form>
  );
}

function GmTools({ db, idea, changelog, onDone }: { db: Db; idea: IdeaDetail; changelog: ChangelogChoice[]; onDone: () => void }) {
  const [status, setStatus] = useState(idea.status);
  const [note, setNote] = useState("");
  const [slug, setSlug] = useState(idea.changelog_slug ?? "");
  const [msg, setMsg] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const run = async (what: string, fn: () => Promise<{ ok: boolean; message?: string }>) => {
    const r = await fn();
    if (!r.ok) { setMsg(r.message ?? "Something went wrong."); setOk(null); return; }
    setMsg(null); setOk(what); onDone();
  };
  const known = slug && !changelog.some((c) => c.slug === slug);
  return (
    <section className="fb-card fb-gmtools" aria-labelledby="fb-gm-h">
      <h2 id="fb-gm-h">GM tools</h2>
      <form onSubmit={(e) => { e.preventDefault(); void run("Status saved.", () => gm(db, "gm_set_status", { p_idea: idea.id, p_status: status, p_note: note || null }).then((r) => { if (r.ok) setNote(""); return r; })); }}>
        <div className="fb-tools">
          <label className="fb-field" htmlFor="gm-status"><span className="fb-k">Status</span>
            <select id="gm-status" className="fb-input" value={status} onChange={(e) => { if (isStatus(e.target.value)) setStatus(e.target.value); }}>
              {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></label>
          <label className="fb-field fb-grow" htmlFor="gm-note"><span className="fb-k">Note (shown in the history)</span>
            <input id="gm-note" className="fb-input" value={note} maxLength={LIMITS.note} onChange={(e) => setNote(e.target.value)} /></label>
        </div>
        <p className="fb-row"><button className="fb-btn fb-btn--primary" type="submit">Save status</button></p>
      </form>
      <form onSubmit={(e) => { e.preventDefault(); void run(slug ? "Changelog entry linked." : "Link removed.", () => gm(db, "gm_link_changelog", { p_idea: idea.id, p_slug: slug })); }}>
        <label className="fb-field" htmlFor="gm-slug"><span className="fb-k">Changelog entry</span>
          <select id="gm-slug" className="fb-input" value={slug} onChange={(e) => setSlug(e.target.value)}>
            <option value="">None</option>
            {known ? <option value={slug}>{slug}</option> : null}
            {changelog.map((c) => <option key={c.slug} value={c.slug}>{c.date} · {c.title}</option>)}</select></label>
        <p className="fb-row"><button className="fb-btn" type="submit">Save link</button></p>
      </form>
      <p className="fb-row">
        <button className="fb-btn" type="button" onClick={() => run(idea.hidden ? "Request is visible again." : "Request hidden.", () => gm(db, "gm_set_idea_hidden", { p_idea: idea.id, p_hidden: !idea.hidden }))}>{idea.hidden ? "Show this request" : "Hide this request"}</button>
      </p>
      {ok ? <p className="fb-ok" role="status">{ok}</p> : null}
      {msg ? <p className="fb-msg" role="alert">{msg}</p> : null}
    </section>
  );
}

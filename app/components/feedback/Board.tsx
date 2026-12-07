"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { listIdeas } from "../../lib/feedback/api";
import { useAccount } from "../../lib/feedback/account";
import type { IdeaRow, Sort } from "../../lib/feedback/types";
import SubmitForm from "./SubmitForm";
import VoteButton from "./VoteButton";
import { AccountBar, SignInPrompt } from "./shared";

const PAGE = 30;
const NEW_DAYS = 7;
const isFresh = (iso: string) => Date.now() - Date.parse(iso) < NEW_DAYS * 86400000;

export function IdeaCard({ idea, account, db, onChange }: { idea: IdeaRow; account: ReturnType<typeof useAccount>["account"]; db: ReturnType<typeof useAccount>["db"]; onChange: (n: { count: number; voted: boolean }) => void }) {
  return (
    <li className={`fb-idea${idea.hidden ? " is-hidden" : ""}`}>
      <VoteButton id={idea.id} title={idea.title} count={idea.vote_count} voted={idea.i_voted} account={account} db={db ?? null} onChange={onChange} />
      <div className="fb-idea-main">
        <h3><Link href={`/ideas/${idea.id}`}>{idea.title}</Link></h3>
        <p className="fb-excerpt">{idea.excerpt}</p>
        <p className="fb-meta">
          {isFresh(idea.created_at) ? <span className="fb-newtag">New</span> : null}
          {idea.hidden ? <span className="fb-flag">Hidden</span> : null}
          <span>by {idea.author_name}</span>
          <Link className="fb-comlink" href={`/ideas/${idea.id}#comments`}>{idea.comment_count} {idea.comment_count === 1 ? "comment" : "comments"}</Link>
        </p>
      </div>
    </li>
  );
}

export default function Board() {
  const { db, account, reload } = useAccount();
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [sort, setSort] = useState<Sort>("votes");
  const [formOpen, setFormOpen] = useState(false);
  const [parked, setParked] = useState<{ rows: IdeaRow[]; total: number } | null>(null);
  const [parkedOpen, setParkedOpen] = useState(false);
  const [showHidden, setShowHidden] = useState(false);
  const [rows, setRows] = useState<IdeaRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => { const t = setTimeout(() => setTerm(q), 250); return () => clearTimeout(t); }, [q]);

  const gm = account.state === "in" && account.gm;
  useEffect(() => {
    if (!db) return;
    let live = true;
    listIdeas(db, { search: term, sort, statuses: ["new"], limit: PAGE, includeHidden: gm && showHidden }).then((r) => {
      if (!live) return;
      if (!r.ok) { setError(r.message); setRows((p) => p ?? []); return; }
      setError(null); setRows(r.value.rows); setTotal(r.value.total);
    });
    return () => { live = false; };
  }, [db, term, sort, showHidden, gm]);

  useEffect(() => {
    if (!db) return;
    let live = true;
    listIdeas(db, { statuses: ["not_planned"], sort: "updated", limit: PAGE, includeHidden: gm && showHidden }).then((r) => { if (live && r.ok) setParked(r.value); });
    return () => { live = false; };
  }, [db, showHidden, gm]);

  const showMore = async () => {
    if (!db || !rows) return;
    setLoadingMore(true);
    const r = await listIdeas(db, { search: term, sort, statuses: ["new"], limit: PAGE, offset: rows.length, includeHidden: gm && showHidden });
    setLoadingMore(false);
    if (!r.ok) { setError(r.message); return; }
    setRows((p) => [...(p ?? []), ...r.value.rows.filter((n) => !(p ?? []).some((o) => o.id === n.id))]);
  };

  if (db === null) return <p className="fb-muted" role="status">The ideas board is not switched on here yet.</p>;
  const patch = (id: string, n: { count: number; voted: boolean }) => setRows((rs) => rs?.map((r) => (r.id === id ? { ...r, vote_count: n.count, i_voted: n.voted } : r)) ?? rs);

  return (
    <>
      {db ? <AccountBar account={account} db={db} reload={reload} /> : null}
      <p className="fb-row fb-request">
        <button className="fb-btn fb-btn--primary" type="button" aria-expanded={formOpen} aria-controls="fb-submit-box" onClick={() => setFormOpen((o) => !o)}>Request a feature</button>
        {account.state === "in" ? null : <SignInPrompt />}
      </p>
      <div id="fb-submit-box" hidden={!formOpen}>{formOpen ? <SubmitForm account={account} db={db ?? null} reload={reload} /> : null}</div>
      <section aria-labelledby="fb-list-h">
        <h2 id="fb-list-h" className="sr-only">Requests</h2>
        <div className="fb-tools" role="search">
          <label className="fb-field fb-grow" htmlFor="fb-search"><span className="fb-k">Search</span>
            <input id="fb-search" className="fb-input" type="search" value={q} maxLength={100} onChange={(e) => setQ(e.target.value)} placeholder="Search requests" autoComplete="off" /></label>
          <label className="fb-field" htmlFor="fb-sort"><span className="fb-k">Sort</span>
            <select id="fb-sort" className="fb-input" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="votes">Most votes</option><option value="newest">Newest</option></select></label>
        </div>
        {gm ? <label className="fb-check"><input type="checkbox" checked={showHidden} onChange={(e) => setShowHidden(e.target.checked)} /> Show hidden requests</label> : null}
        {error ? <p className="fb-msg" role="alert">{error}</p> : null}
        {rows === null ? <p className="fb-muted" role="status">Loading…</p> : rows.length === 0 ? (
          <p className="fb-muted" role="status">{term ? "No requests match. Try a different search." : "No open requests right now. Be the first."}</p>
        ) : (
          <>
            <p className="fb-muted" role="status">{total} {total === 1 ? "request" : "requests"}</p>
            <ul className="fb-ideas" aria-label="Requests">
              {rows.map((r) => <IdeaCard key={r.id} idea={r} account={account} db={db} onChange={(n) => patch(r.id, n)} />)}
            </ul>
            {rows.length < total ? <p className="fb-row"><button className="fb-btn" type="button" disabled={loadingMore} onClick={showMore}>{loadingMore ? "Loading…" : "Show more"}</button></p> : null}
          </>
        )}
        {parked && parked.total > 0 ? (
          <div className="fb-parked">
            <button className="fb-link fb-linkbtn" type="button" aria-expanded={parkedOpen} aria-controls="fb-parked-list" onClick={() => setParkedOpen((o) => !o)}>Not planned ({parked.total})</button>
            <div id="fb-parked-list" hidden={!parkedOpen}>
              <p className="fb-hint">Requests we have decided not to build. Open one to read why.</p>
              <ul className="fb-parked-list" aria-label="Not planned">
                {parked.rows.map((r) => <li key={r.id}><Link className="fb-link" href={`/ideas/${r.id}`}>{r.title}</Link> <span className="fb-muted">by {r.author_name}</span></li>)}
              </ul>
            </div>
          </div>
        ) : null}
      </section>
    </>
  );
}

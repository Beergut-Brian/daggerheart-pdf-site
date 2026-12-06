"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getCounts, type Counts } from "../../lib/changelog/admin";
import { useGmDb } from "./shared";

const SEEN = "hsg-admin-last-visit";

export default function AdminHome() {
  const { db, notice } = useGmDb();
  const [counts, setCounts] = useState<Counts | null>(null);
  const [first, setFirst] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!db) return;
    let live = true;
    let since: string | null = null;
    try { since = localStorage.getItem(SEEN); } catch { /* private mode: treat as a first visit */ }
    getCounts(db, since).then((r) => {
      if (!live) return;
      if (!r.ok) { setError(r.message); return; }
      setCounts(r.value); setFirst(!since);
      try { localStorage.setItem(SEEN, new Date().toISOString()); } catch { /* ignore */ }
    });
    return () => { live = false; };
  }, [db]);

  if (notice) return notice;
  return (
    <>
      <header className="fb-head">
        <span className="tag">GM admin</span>
        <h1 className="display"><span className="dim">Run the</span>{" "}<span className="bright">site</span></h1>
        <p className="fb-lede">Write the changelog and move requests across the board. Only you can see this.</p>
      </header>
      {error ? <p className="fb-msg" role="alert">{error}</p> : null}
      <div className="ad-tiles">
        <section className="fb-card ad-tile" aria-labelledby="ad-t-cl">
          <h2 id="ad-t-cl">Changelog</h2>
          <p className="ad-big" data-testid="count-drafts">{counts ? counts.drafts : "–"}</p>
          <p className="fb-muted">{counts ? (counts.drafts === 1 ? "draft waiting to be published" : "drafts waiting to be published") : "Loading…"}</p>
          <p className="fb-row"><Link className="fb-btn fb-btn--primary ad-linkbtn" href="/admin/changelog">Open the changelog</Link><Link className="fb-btn ad-linkbtn" href="/admin/changelog/new">New entry</Link></p>
        </section>
        <section className="fb-card ad-tile" aria-labelledby="ad-t-id">
          <h2 id="ad-t-id">Ideas board</h2>
          <p className="ad-big" data-testid="count-new">{counts ? counts.new_since : "–"}</p>
          <p className="fb-muted">{counts ? `${counts.new_since === 1 ? "new idea" : "new ideas"} ${first ? "so far" : "since your last visit"}` : "Loading…"}{counts ? <> · {counts.new_total} in New · {counts.hidden} hidden</> : null}</p>
          <p className="fb-row"><Link className="fb-btn fb-btn--primary ad-linkbtn" href="/admin/ideas">Open the board</Link></p>
        </section>
      </div>
    </>
  );
}

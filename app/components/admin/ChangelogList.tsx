"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { deleteEntry, listAdminEntries, revalidateSite, setPublished, type AdminEntry } from "../../lib/changelog/admin";
import { formatEntryDate } from "../../lib/changelog/parse";
import { ConfirmDelete, useGmDb } from "./shared";

export default function ChangelogList() {
  const { db, notice } = useGmDb();
  const [entries, setEntries] = useState<AdminEntry[] | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [del, setDel] = useState<AdminEntry | null>(null);

  const load = useCallback(async () => {
    if (!db) return;
    const r = await listAdminEntries(db);
    if (r.ok) setEntries(r.value); else setMsg(r.message);
  }, [db]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the list once the GM's client is ready
  useEffect(() => { void load(); }, [load]);

  if (notice) return notice;
  const toggle = async (e: AdminEntry) => {
    if (!db) return;
    const r = await setPublished(db, e.slug, e.status !== "published");
    if (!r.ok) { setMsg(r.message); setOk(null); return; }
    setMsg(null); setOk(e.status === "published" ? `“${e.title}” is now a draft.` : `“${e.title}” is published.`);
    await revalidateSite(); await load();
  };
  const remove = async () => {
    if (!db || !del) return;
    const r = await deleteEntry(db, del.slug);
    if (!r.ok) { setMsg(r.message); setOk(null); setDel(null); return; }
    setMsg(null); setOk(`“${del.title}” was deleted.`); setDel(null);
    await revalidateSite(); await load();
  };

  return (
    <>
      <header className="fb-head">
        <span className="tag">Changelog</span>
        <h1 className="display"><span className="dim">Release</span>{" "}<span className="bright">notes</span></h1>
        <p className="fb-lede">Drafts are only visible here. Published entries appear on <Link className="fb-link" href="/changelog">/changelog</Link>.</p>
        <Link className="fb-btn fb-btn--primary ad-linkbtn" href="/admin/changelog/new">New entry</Link>
      </header>
      {ok ? <p className="fb-ok" role="status">{ok}</p> : null}
      {msg ? <p className="fb-msg" role="alert">{msg}</p> : null}
      {!entries ? <p className="fb-muted" role="status">Loading…</p> : entries.length === 0 ? <p className="fb-muted">No entries yet.</p> : (
        <ul className="ad-list" aria-label="Changelog entries">
          {entries.map((e) => (
            <li key={e.slug} className="fb-card ad-entry" data-slug={e.slug}>
              <div className="ad-entry-main">
                <p className="fb-meta">
                  <span className={`ad-state ad-state--${e.status}`}>{e.status === "published" ? "Published" : "Draft"}</span>
                  <time dateTime={e.date}>{formatEntryDate(e.date)}</time>
                  {e.version ? <span>{e.version}</span> : null}
                  <span>{e.sections.reduce((n, s) => n + s.items.length, 0)} items</span>
                  {e.ideas.length ? <span>{e.ideas.length} {e.ideas.length === 1 ? "idea" : "ideas"} linked</span> : null}
                </p>
                <h2><Link className="fb-link" href={`/admin/changelog/${e.slug}`}>{e.title}</Link></h2>
              </div>
              <div className="ad-actions">
                <Link className="fb-btn ad-linkbtn" href={`/admin/changelog/${e.slug}`} aria-label={`Edit ${e.title}`}>Edit</Link>
                <button className="fb-btn" type="button" onClick={() => toggle(e)} aria-label={`${e.status === "published" ? "Unpublish" : "Publish"} ${e.title}`}>{e.status === "published" ? "Unpublish" : "Publish"}</button>
                <button className="fb-btn fb-btn--quiet" type="button" onClick={() => setDel(e)} aria-label={`Delete ${e.title}`}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {del ? <ConfirmDelete title="Delete this entry?" what={`“${del.title}” will be removed${del.status === "published" ? " from the changelog" : ""}. Ideas linked to it lose the link. This cannot be undone.`} onYes={remove} onNo={() => setDel(null)} /> : null}
    </>
  );
}

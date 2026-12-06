"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { linkIdea, listAdminEntries, makeSlug, revalidateSite, saveEntry, type AdminEntry } from "../../lib/changelog/admin";
import { gm, listIdeas } from "../../lib/feedback/api";
import { LIMITS, STATUSES, STATUS_LABEL, isStatus, type IdeaRow, type Status } from "../../lib/feedback/types";
import { formatDay } from "../feedback/shared";
import { Modal, useGmDb } from "./shared";

const today = () => new Date().toISOString().slice(0, 10);
type ReactNodeOrNull = React.ReactNode;
type Pending = { idea: IdeaRow; to: Status };
type LinkMode = "keep" | "entry" | "draft" | "none";

export default function IdeasAdmin() {
  const { db, notice } = useGmDb();
  const [ideas, setIdeas] = useState<IdeaRow[] | null>(null);
  const [entries, setEntries] = useState<AdminEntry[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [ok, setOk] = useState<ReactNodeOrNull>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const dragRef = useRef<string | null>(null); // read by the drop handlers, which can run before the re-render
  const [overCol, setOverCol] = useState<Status | null>(null);

  const load = useCallback(async () => {
    if (!db) return;
    const all: IdeaRow[] = [];
    for (let offset = 0; offset < 1000; offset += 100) {
      const r = await listIdeas(db, { includeHidden: true, sort: "updated", limit: 100, offset });
      if (!r.ok) { setMsg(r.message); return; }
      all.push(...r.value.rows);
      if (all.length >= r.value.total || r.value.rows.length < 100) break;
    }
    setIdeas(all);
    const e = await listAdminEntries(db);
    if (e.ok) setEntries(e.value);
  }, [db]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the board once the GM's client is ready
  useEffect(() => { void load(); }, [load]);

  if (notice) return notice;
  if (!ideas) return msg ? <p className="fb-msg" role="alert">{msg}</p> : <p className="fb-muted" role="status">Loading…</p>;

  const request = (idea: IdeaRow, to: Status) => { if (to !== idea.status) { setMsg(null); setOk(null); setPending({ idea, to }); } };
  const toggleHidden = async (idea: IdeaRow) => {
    if (!db) return;
    const r = await gm(db, "gm_set_idea_hidden", { p_idea: idea.id, p_hidden: !idea.hidden });
    if (!r.ok) { setMsg(r.message); return; }
    setMsg(null); setOk(idea.hidden ? `“${idea.title}” is visible again.` : `“${idea.title}” is hidden from everyone but you.`);
    await load();
  };
  const moved = async (text: ReactNodeOrNull) => { setPending(null); setMsg(null); setOk(text); await load(); };

  return (
    <>
      <header className="fb-head">
        <span className="tag">Ideas board</span>
        <h1 className="display"><span className="dim">Move requests</span>{" "}<span className="bright">across</span></h1>
        <p className="fb-lede">Drag a card to another column, or use the menu on the card. Hidden ideas show here only.</p>
      </header>
      {ok ? <p className="fb-ok" role="status">{ok}</p> : null}
      {msg ? <p className="fb-msg" role="alert">{msg}</p> : null}
      <div className="ad-board">
        {STATUSES.map((s) => {
          const cards = ideas.filter((i) => i.status === s);
          return (
            <section key={s} className={`ad-col${overCol === s ? " is-over" : ""}`} aria-labelledby={`ad-col-${s}`} data-status={s}
              onDragOver={(e) => { if (dragRef.current) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; setOverCol(s); } }}
              onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverCol((c) => (c === s ? null : c)); }}
              onDrop={(e) => { e.preventDefault(); const idea = ideas.find((i) => i.id === (dragRef.current ?? e.dataTransfer.getData("text/plain"))); setOverCol(null); setDragId(null); dragRef.current = null; if (idea) request(idea, s); }}>
              <h2 id={`ad-col-${s}`}>{STATUS_LABEL[s]} <span className="fb-colcount" aria-label={`${cards.length} ideas`}>{cards.length}</span></h2>
              {cards.length === 0 ? <p className="fb-hint ad-empty">Nothing here. Drop a card.</p> : null}
              <ul className="ad-cards" aria-label={STATUS_LABEL[s]}>
                {cards.map((i) => (
                  <li key={i.id} className={`ad-card${i.hidden ? " is-hidden" : ""}${dragId === i.id ? " is-dragging" : ""}`} data-idea={i.id} draggable
                    onDragStart={(e) => { dragRef.current = i.id; setDragId(i.id); e.dataTransfer.setData("text/plain", i.id); e.dataTransfer.effectAllowed = "move"; }}
                    onDragEnd={() => { dragRef.current = null; setDragId(null); setOverCol(null); }}>
                    <h3><Link className="fb-link" href={`/ideas/${i.id}`}>{i.title}</Link></h3>
                    <p className="fb-meta">
                      <span>{i.vote_count} {i.vote_count === 1 ? "vote" : "votes"}</span>
                      <span>{i.comment_count} {i.comment_count === 1 ? "comment" : "comments"}</span>
                      <span>{formatDay(i.created_at)}</span>
                      {i.hidden ? <span className="fb-flag">Hidden</span> : null}
                      {i.changelog_slug ? <Link className="fb-link" href={`/admin/changelog/${i.changelog_slug}`}>In the changelog</Link> : null}
                    </p>
                    <div className="ad-card-tools">
                      <label className="sr-only" htmlFor={`ad-mv-${i.id}`}>Move “{i.title}” to</label>
                      <select id={`ad-mv-${i.id}`} className="fb-input ad-mv" value={i.status} onChange={(e) => { if (isStatus(e.target.value)) request(i, e.target.value); }}>
                        {STATUSES.map((o) => <option key={o} value={o}>{o === i.status ? `Status: ${STATUS_LABEL[o]}` : `Move to ${STATUS_LABEL[o]}`}</option>)}
                      </select>
                      <button type="button" className="fb-btn fb-btn--quiet" aria-label={`${i.hidden ? "Unhide" : "Hide"} ${i.title}`} onClick={() => toggleHidden(i)}>{i.hidden ? "Unhide" : "Hide"}</button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      {pending && db ? <MoveDialog key={pending.idea.id + pending.to} db={db} pending={pending} entries={entries} onClose={() => setPending(null)} onDone={moved} onError={(m) => { setPending(null); setMsg(m); }} /> : null}
    </>
  );
}



function MoveDialog({ db, pending, entries, onClose, onDone, onError }: { db: NonNullable<ReturnType<typeof useGmDb>["db"]>; pending: Pending; entries: AdminEntry[]; onClose: () => void; onDone: (t: ReactNodeOrNull) => void; onError: (m: string) => void }) {
  const { idea, to } = pending;
  const [note, setNote] = useState("");
  const [mode, setMode] = useState<LinkMode>(idea.changelog_slug ? "keep" : "none");
  const [slug, setSlug] = useState(entries.find((e) => e.status === "draft")?.slug ?? entries[0]?.slug ?? "");
  const [busy, setBusy] = useState(false);

  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const r = await gm(db, "gm_set_status", { p_idea: idea.id, p_status: to, p_note: note.trim() || null });
    if (!r.ok) { setBusy(false); onError(r.message); return; }
    let text: ReactNodeOrNull = `“${idea.title}” moved to ${STATUS_LABEL[to]}.`;
    if (to === "shipped" && mode === "entry" && slug) {
      const l = await linkIdea(db, idea.id, slug);
      if (!l.ok) { setBusy(false); onError(`Moved, but the changelog link failed: ${l.message}`); return; }
      await revalidateSite();
      text = `“${idea.title}” moved to Shipped and linked to the changelog.`;
    }
    if (to === "shipped" && mode === "draft") {
      const draftSlug = makeSlug(today(), idea.title, entries.map((x) => x.slug));
      const items = { New: [idea.title.slice(0, 400)], Improved: [], Fixed: [] };
      const s = await saveEntry(db, draftSlug, true, { date: today(), title: idea.title.slice(0, 140), version: "", summary: (idea.excerpt || idea.title).slice(0, 600), items }, "draft");
      const l = s.ok ? await linkIdea(db, idea.id, draftSlug) : s;
      if (!l.ok) { setBusy(false); onError(`Moved, but the draft entry failed: ${l.message}`); return; }
      await revalidateSite();
      text = <>“{idea.title}” moved to Shipped. A draft entry was created: <Link className="fb-link" href={`/admin/changelog/${draftSlug}`}>edit the draft</Link>.</>;
    }
    onDone(text);
  };

  return (
    <Modal title={`Move to ${STATUS_LABEL[to]}`} onClose={onClose}>
      <form onSubmit={go}>
        <p className="ad-what">“{idea.title}”: {STATUS_LABEL[idea.status]} → {STATUS_LABEL[to]}</p>
        <label className="fb-field" htmlFor="ad-note"><span className="fb-k">Note (optional, shown in the idea&rsquo;s history)</span>
          <input id="ad-note" className="fb-input" value={note} maxLength={LIMITS.note} onChange={(e) => setNote(e.target.value)} autoFocus /></label>
        {to === "shipped" ? (
          <fieldset className="ad-group ad-linkmode">
            <legend className="fb-k">Changelog</legend>
            {idea.changelog_slug ? <label className="fb-check"><input type="radio" name="mode" checked={mode === "keep"} onChange={() => setMode("keep")} /> Keep the link to <code>{idea.changelog_slug}</code></label> : null}
            <label className="fb-check"><input type="radio" name="mode" checked={mode === "entry"} disabled={entries.length === 0} onChange={() => setMode("entry")} /> Link an existing entry</label>
            {mode === "entry" ? (
              <>
                <label className="sr-only" htmlFor="ad-entry">Changelog entry</label>
                <select id="ad-entry" className="fb-input" value={slug} onChange={(e) => setSlug(e.target.value)}>
                  {entries.map((x) => <option key={x.slug} value={x.slug}>{x.date} · {x.title}{x.status === "draft" ? " (draft)" : ""}</option>)}
                </select>
              </>
            ) : null}
            <label className="fb-check"><input type="radio" name="mode" checked={mode === "draft"} onChange={() => setMode("draft")} /> Create a draft entry from this idea</label>
            <label className="fb-check"><input type="radio" name="mode" checked={mode === "none"} onChange={() => setMode("none")} /> Do not link now</label>
          </fieldset>
        ) : null}
        <p className="fb-row">
          <button className="fb-btn fb-btn--primary" type="submit" disabled={busy}>{busy ? "Moving…" : "Move"}</button>
          <button className="fb-btn fb-btn--quiet" type="button" onClick={onClose}>Cancel</button>
        </p>
      </form>
    </Modal>
  );
}

"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { checkDraft, deleteEntry, entryOf, linkIdea, listAdminEntries, makeSlug, revalidateSite, saveEntry, LIMITS, type AdminEntry, type Draft, type EntryStatus, type Kind } from "../../lib/changelog/admin";
import { SECTION_KINDS, type ShippedIdea } from "../../lib/changelog/parse";
import { listIdeas } from "../../lib/feedback/api";
import type { IdeaRow } from "../../lib/feedback/types";
import EntryView from "../changelog/EntryView";
import { ConfirmDelete, useGmDb } from "./shared";

type Item = { id: number; text: string };
type Items = Record<Kind, Item[]>;
const today = () => new Date().toISOString().slice(0, 10);
let nextId = 1;
const mk = (text = ""): Item => ({ id: nextId++, text });
const emptyItems = (): Items => ({ New: [], Improved: [], Fixed: [] });

const FIRST_SAVE: Record<string, string> = { draft: "Draft saved.", published: "Published. It is live on the changelog." };

export default function ChangelogEditor({ slug, justSaved }: { slug: string | null; justSaved?: string }) {
  const { db, notice } = useGmDb();
  const router = useRouter();
  const [loaded, setLoaded] = useState(slug === null);
  const [missing, setMissing] = useState(false);
  const [taken, setTaken] = useState<string[]>([]);
  const [saved, setSaved] = useState<AdminEntry | null>(null); // what the database has
  const [date, setDate] = useState(today());
  const [title, setTitle] = useState("");
  const [version, setVersion] = useState("");
  const [summary, setSummary] = useState("");
  const [items, setItems] = useState<Items>(emptyItems);
  const [ideas, setIdeas] = useState<ShippedIdea[]>([]);
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [msg, setMsg] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(justSaved ? FIRST_SAVE[justSaved] ?? null : null);
  const [busy, setBusy] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const focusId = useRef<number | null>(null);

  const load = useCallback(async () => {
    if (!db) return;
    const r = await listAdminEntries(db);
    if (!r.ok) { setMsg(r.message); setLoaded(true); return; }
    setTaken(r.value.map((e) => e.slug));
    if (slug) {
      const e = r.value.find((x) => x.slug === slug);
      if (!e) { setMissing(true); setLoaded(true); return; }
      setSaved(e); setDate(e.date); setTitle(e.title); setVersion(e.version ?? ""); setSummary(e.summary); setIdeas(e.ideas);
      const next = emptyItems();
      for (const s of e.sections) next[s.kind] = s.items.map((i) => mk(i.text));
      setItems(next);
    }
    setLoaded(true);
  }, [db, slug]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the entry once the GM's client is ready
  useEffect(() => { void load(); }, [load]);

  // a new item's field takes focus
  useEffect(() => {
    if (focusId.current === null) return;
    document.getElementById(`ad-item-${focusId.current}`)?.focus();
    focusId.current = null;
  });

  if (notice) return notice;
  if (!loaded) return <p className="fb-muted" role="status">Loading…</p>;
  if (missing) return <div className="fb-card"><h1 className="fb-h1">We can&rsquo;t find that entry</h1><p><Link className="fb-link" href="/admin/changelog">Back to the changelog list</Link></p></div>;

  const draft: Draft = { date, title, version, summary, items: { New: items.New.map((i) => i.text), Improved: items.Improved.map((i) => i.text), Fixed: items.Fixed.map((i) => i.text) } };
  const address = saved?.slug ?? makeSlug(date, title || "untitled", taken);
  const status: EntryStatus = saved?.status ?? "draft";

  const addItem = (k: Kind) => { const it = mk(); focusId.current = it.id; setItems({ ...items, [k]: [...items[k], it] }); };
  const setText = (k: Kind, id: number, text: string) => setItems({ ...items, [k]: items[k].map((i) => (i.id === id ? { ...i, text } : i)) });
  const remove = (k: Kind, id: number) => setItems({ ...items, [k]: items[k].filter((i) => i.id !== id) });
  const move = (k: Kind, id: number, by: -1 | 1) => {
    const list = [...items[k]], at = list.findIndex((i) => i.id === id), to = at + by;
    if (to < 0 || to >= list.length) return;
    [list[at], list[to]] = [list[to], list[at]];
    setItems({ ...items, [k]: list }); focusId.current = null;
    requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(`[data-move="${id}-${by}"]`)?.focus());
  };
  const changeKind = (from: Kind, id: number, to: Kind) => {
    if (from === to) return;
    const it = items[from].find((i) => i.id === id);
    if (!it) return;
    setItems({ ...items, [from]: items[from].filter((i) => i.id !== id), [to]: [...items[to], it] });
    requestAnimationFrame(() => document.getElementById(`ad-kind-${id}`)?.focus());
  };

  /** Saves the entry, then the idea links that changed, then refreshes the public pages. */
  const save = async (next: EntryStatus, done: string) => {
    if (!db || busy) return;
    const bad = checkDraft(draft);
    if (bad) { setMsg(bad); setOk(null); return; }
    setBusy(true); setMsg(null); setOk(null);
    const isNew = !saved;
    const r = await saveEntry(db, address, isNew, draft, next);
    if (!r.ok) { setBusy(false); setMsg(r.message); return; }
    const before = new Set((saved?.ideas ?? []).map((i) => i.id)), now = new Set(ideas.map((i) => i.id));
    const changes = [...ideas.filter((i) => !before.has(i.id)).map((i) => linkIdea(db, i.id, address)), ...[...before].filter((id) => !now.has(id)).map((id) => linkIdea(db, id, ""))];
    const results = await Promise.all(changes);
    const failed = results.find((x) => !x.ok);
    await revalidateSite();
    setBusy(false);
    if (failed && !failed.ok) { setMsg(`Saved, but an idea link failed: ${failed.message}`); }
    else setOk(done);
    if (isNew) { router.replace(`/admin/changelog/${address}?saved=${next}`); return; }  // the new address remounts the page, so the message travels in the link
    await load();
  };

  const unpublish = () => save("draft", "Unpublished. It is a draft again.");
  const destroy = async () => {
    if (!db || !saved) return;
    setBusy(true);
    const r = await deleteEntry(db, saved.slug);
    if (!r.ok) { setBusy(false); setConfirmDel(false); setMsg(r.message); return; }
    await revalidateSite();
    router.replace("/admin/changelog");
  };

  const preview = entryOf(address, draft, ideas);

  return (
    <>
      <p className="fb-back"><Link className="fb-link" href="/admin/changelog">&larr; All entries</Link></p>
      <header className="ad-edit-head">
        <h1 className="fb-h1">{saved ? "Edit entry" : "New entry"}</h1>
        <p className="fb-meta"><span className={`ad-state ad-state--${status}`}>{status === "published" ? "Published" : "Draft"}</span><span>Address: <code>#{address}</code></span>{saved ? null : <span>(fixed after the first save)</span>}</p>
        <div className="ad-tabs" role="group" aria-label="View">
          <button type="button" className="fb-btn" aria-pressed={view === "edit"} onClick={() => setView("edit")}>Edit</button>
          <button type="button" className="fb-btn" aria-pressed={view === "preview"} onClick={() => setView("preview")}>Preview</button>
        </div>
      </header>
      {ok ? <p className="fb-ok" role="status">{ok}</p> : null}
      {msg ? <p className="fb-msg" role="alert">{msg}</p> : null}

      <div hidden={view !== "edit"}>
        <form className="fb-card ad-form" onSubmit={(e) => { e.preventDefault(); void save(status, status === "published" ? "Changes saved and live." : "Draft saved."); }} noValidate>
          <div className="ad-grid">
            <label className="fb-field" htmlFor="ad-date"><span className="fb-k">Date</span>
              <input id="ad-date" className="fb-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
            <label className="fb-field" htmlFor="ad-version"><span className="fb-k">Version label (optional)</span>
              <input id="ad-version" className="fb-input" value={version} maxLength={LIMITS.version} onChange={(e) => setVersion(e.target.value)} placeholder="Builder 1.2" /></label>
          </div>
          <label className="fb-field" htmlFor="ad-title"><span className="fb-k">Title</span>
            <input id="ad-title" className="fb-input" value={title} maxLength={LIMITS.title} onChange={(e) => setTitle(e.target.value)} /></label>
          <label className="fb-field" htmlFor="ad-summary"><span className="fb-k">Summary</span>
            <textarea id="ad-summary" className="fb-input fb-area" rows={3} value={summary} maxLength={LIMITS.summary} onChange={(e) => setSummary(e.target.value)} /></label>

          {SECTION_KINDS.map((k) => (
            <fieldset key={k} className="ad-group">
              <legend className={`cl-kind cl-kind--${k.toLowerCase()}`}>{k}</legend>
              {items[k].length === 0 ? <p className="fb-hint">Nothing under {k} yet.</p> : (
                <ol className="ad-items">
                  {items[k].map((it, n) => (
                    <li key={it.id} className="ad-item">
                      <label className="sr-only" htmlFor={`ad-item-${it.id}`}>{k} item {n + 1}</label>
                      <textarea id={`ad-item-${it.id}`} className="fb-input fb-area ad-item-text" rows={2} value={it.text} maxLength={LIMITS.item} onChange={(e) => setText(k, it.id, e.target.value)} />
                      <div className="ad-item-tools">
                        <button type="button" className="fb-btn" data-move={`${it.id}--1`} disabled={n === 0} aria-label={`Move ${k} item ${n + 1} up`} onClick={() => move(k, it.id, -1)}>↑</button>
                        <button type="button" className="fb-btn" data-move={`${it.id}-1`} disabled={n === items[k].length - 1} aria-label={`Move ${k} item ${n + 1} down`} onClick={() => move(k, it.id, 1)}>↓</button>
                        <label className="sr-only" htmlFor={`ad-kind-${it.id}`}>Group for {k} item {n + 1}</label>
                        <select id={`ad-kind-${it.id}`} className="fb-input ad-kind" value={k} onChange={(e) => changeKind(k, it.id, e.target.value as Kind)}>
                          {SECTION_KINDS.map((o) => <option key={o} value={o}>{o}</option>)}
                        </select>
                        <button type="button" className="fb-btn fb-btn--quiet" aria-label={`Remove ${k} item ${n + 1}`} onClick={() => remove(k, it.id)}>Remove</button>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
              <p className="fb-row"><button type="button" className="fb-btn" onClick={() => addItem(k)}>Add to {k}</button></p>
            </fieldset>
          ))}

          <IdeaLinks db={db!} linked={ideas} onChange={setIdeas} />

          <p className="fb-row ad-save">
            {status === "published" ? (
              <>
                <button className="fb-btn fb-btn--primary" type="submit" disabled={busy}>Save changes</button>
                <button className="fb-btn" type="button" disabled={busy} onClick={unpublish}>Unpublish</button>
              </>
            ) : (
              <>
                <button className="fb-btn" type="submit" disabled={busy}>Save draft</button>
                <button className="fb-btn fb-btn--primary" type="button" disabled={busy} onClick={() => save("published", "Published. It is live on the changelog.")}>Publish</button>
              </>
            )}
            <button className="fb-btn fb-btn--quiet" type="button" onClick={() => setView("preview")}>Preview</button>
            {saved ? <button className="fb-btn fb-btn--quiet ad-danger-q" type="button" disabled={busy} onClick={() => setConfirmDel(true)}>Delete</button> : null}
          </p>
        </form>
      </div>

      <div hidden={view !== "preview"}>
        <section className="fb-card" aria-labelledby="ad-prev-h">
          <h2 id="ad-prev-h">Preview</h2>
          <p className="fb-hint">As it will look on the changelog{status === "draft" ? " once published" : ""}.</p>
          <ol className="cl-list ad-preview" aria-label="Preview">
            <EntryView e={preview} />
          </ol>
          <p className="fb-row"><button className="fb-btn" type="button" onClick={() => setView("edit")}>Back to editing</button></p>
        </section>
      </div>
      {confirmDel && saved ? <ConfirmDelete title="Delete this entry?" what={`“${saved.title}” will be removed${saved.status === "published" ? " from the changelog" : ""}. Ideas linked to it lose the link. This cannot be undone.`} busy={busy} onYes={destroy} onNo={() => setConfirmDel(false)} /> : null}
    </>
  );
}

/** Ideas this entry shipped: search the board by title and add; remove to unlink. The links are saved with the entry. */
function IdeaLinks({ db, linked, onChange }: { db: NonNullable<ReturnType<typeof useGmDb>["db"]>; linked: ShippedIdea[]; onChange: (l: ShippedIdea[]) => void }) {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<IdeaRow[]>([]);
  const [searched, setSearched] = useState(false);
  const stamp = useRef(0);
  const search = async (text: string) => {
    setQ(text);
    const mine = ++stamp.current;
    if (!text.trim()) { setRows([]); setSearched(false); return; }
    const r = await listIdeas(db, { search: text, limit: 8, includeHidden: true, sort: "updated" });
    if (mine !== stamp.current) return;
    setRows(r.ok ? r.value.rows : []); setSearched(true);
  };
  const free = rows.filter((r) => !linked.some((l) => l.id === r.id));
  return (
    <fieldset className="ad-group">
      <legend className="cl-kind">Ideas shipped in this entry</legend>
      {linked.length === 0 ? <p className="fb-hint">No ideas linked yet.</p> : (
        <ul className="ad-linked">
          {linked.map((l) => (
            <li key={l.id}><Link className="fb-link" href={`/ideas/${l.id}`}>{l.title}</Link>{l.hidden ? <span className="fb-flag"> (hidden)</span> : null}
              <button type="button" className="fb-btn fb-btn--quiet" aria-label={`Unlink ${l.title}`} onClick={() => onChange(linked.filter((x) => x.id !== l.id))}>Unlink</button></li>
          ))}
        </ul>
      )}
      <label className="fb-field" htmlFor="ad-idea-search"><span className="fb-k">Find an idea by title</span>
        <input id="ad-idea-search" className="fb-input" type="search" value={q} onChange={(e) => void search(e.target.value)} autoComplete="off" /></label>
      {searched && free.length === 0 ? <p className="fb-hint">No other ideas match.</p> : null}
      {free.length ? (
        <ul className="ad-linked" aria-label="Matching ideas">
          {free.map((r) => (
            <li key={r.id}><span>{r.title}</span>{r.changelog_slug ? <span className="fb-hint"> (linked to {r.changelog_slug})</span> : null}
              <button type="button" className="fb-btn" aria-label={`Link ${r.title}`} onClick={() => { onChange([...linked, { id: r.id, title: r.title, ...(r.hidden ? { hidden: true } : {}) }]); setQ(""); setRows([]); setSearched(false); }}>Link</button></li>
          ))}
        </ul>
      ) : null}
    </fieldset>
  );
}

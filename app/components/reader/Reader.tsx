"use client";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { pdfUrl, type Book } from "../../books";
import { chapterFor, highlightRects, prepare, search, snippet, type LineBox, type OutlineItem, type Prepared, type Rect, type SearchResult } from "../../lib/search";
import PageSlot from "./PageSlot";
import PageThumb from "./PageThumb";
import { openDocument, readOutline, RenderQueue } from "./pdf";
import { anchorAt, layoutPages, viewFor, yFor, type Layout } from "./virtual";

const SUGGEST = ["Hope", "Fear", "Stress", "Evasion"];
/** most pages that may hold a canvas at once, however far the reader is zoomed out */
const MAX_LIVE = 8;
/** pages this far (in viewports) above and below the view are drawn ahead of the scroll */
const AHEAD = 0.75;
const NO_RECTS: Rect[] = [];
const LETTER = 792 / 612;

function useDesktop(): boolean | null {
  return useSyncExternalStore(
    (cb) => { const m = window.matchMedia("(min-width: 900px)"); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
    () => window.matchMedia("(min-width: 900px)").matches,
    () => null,
  );
}

type Load = { state: "opening" } | { state: "loading"; pct: number } | { state: "ready" } | { state: "failed" };
type Sheet = null | "pages" | "chapters" | "search";

function Icon({ id }: { id: string }) {
  const d: Record<string, React.ReactNode> = {
    back: <path d="M19 12H5M11 6l-6 6 6 6" />, x: <path d="M6 6l12 12M18 6L6 18" />, minus: <path d="M6 12h12" />, plus: <path d="M6 12h12M12 6v12" />,
    fit: <path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4" />, search: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>,
    pages: <><rect x="4" y="4" width="6.5" height="7" rx="1" /><rect x="13.5" y="4" width="6.5" height="7" rx="1" /><rect x="4" y="13" width="6.5" height="7" rx="1" /><rect x="13.5" y="13" width="6.5" height="7" rx="1" /></>,
    up: <path d="M6 15l6-6 6 6" />, down: <path d="M6 9l6 6 6-6" />, prev: <path d="M15 6l-6 6 6 6" />, next: <path d="M9 6l6 6-6 6" />,
  };
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">{d[id]}</svg>;
}

export default function Reader({ book, staticOutline }: { book: Book; staticOutline: OutlineItem[] | null }) {
  const desktop = useDesktop();
  const [load, setLoad] = useState<Load>({ state: "opening" });
  const [slow, setSlow] = useState(false);
  const [retry, setRetry] = useState(0);
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [outline, setOutline] = useState<OutlineItem[]>(staticOutline ?? []);
  const urlParam = (k: string) => (typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get(k));
  const [page, setPageRaw] = useState(() => { const p = parseInt(urlParam("p") ?? "", 10); return p >= 1 && p <= book.pages ? p : 1; });
  const [zoom, setZoom] = useState(1);
  const [draft, setDraft] = useState<string | null>(null);
  const [pageErr, setPageErr] = useState<{ page: number; msg: string } | null>(null);
  const [query, setQuery] = useState(() => urlParam("q") ?? "");
  const [closedFor, setClosedFor] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [railTab, setRailTab] = useState<"pages" | "chapters">("pages");
  const [focusAt, setFocusAt] = useState<{ q: string; i: number }>({ q: "", i: 0 });
  const [index, setIndex] = useState<Prepared | null>(null);
  const [indexState, setIndexState] = useState<"idle" | "loading" | "failed">("idle");
  const [lines, setLines] = useState<Record<string, LineBox[]> | null>(null);
  const [matchIdx, setMatchIdx] = useState(0);
  const [aspects, setAspects] = useState<Record<number, number>>({});
  const [defAspect, setDefAspect] = useState(LETTER);
  const [gap, setGap] = useState(16);
  const [live, setLive] = useState<number[]>([]);
  const [markTick, setMarkTick] = useState(0);

  const queue = useMemo(() => new RenderQueue(2), []);
  const stage = useRef<HTMLElement | null>(null);
  const pagesEl = useRef<HTMLDivElement>(null);
  const layoutRef = useRef<Layout>(layoutPages([], 0));
  const geo = useRef({ padTop: 0 });
  const pageRef = useRef(page);
  /** the spot the view is pinned to: a page and how far down it. Layout changes (zoom, resize, page sizes) restore it. */
  const anchor = useRef({ page, frac: 0 });
  /** true from a jump until the reader scrolls by hand, so the jump target stays the current page */
  const pinned = useRef(true);
  const selfScrollUntil = useRef(0);
  const pendingMark = useRef(typeof window !== "undefined" && !!new URLSearchParams(window.location.search).get("q"));
  const searchInput = useRef<HTMLInputElement>(null);
  const t0 = useRef(0);
  const fetching = useRef(false);
  const firstPaint = useRef(false);
  const [avail, setAvail] = useState(360);
  const total = book.pages;

  /** which pages hold a canvas, and which one the bar shows, for the current scroll position */
  const recompute = useCallback(() => {
    const el = stage.current;
    if (!el) return;
    const l = layoutRef.current;
    const y = el.scrollTop - ((pagesEl.current?.offsetTop ?? 0) - geo.current.padTop);
    // a scroll we did not ask for (scrollbar, wheel, touch, script) ends the pin
    if (pinned.current && Date.now() > selfScrollUntil.current) {
      const want = yFor(l, anchor.current.page, anchor.current.frac) + (pagesEl.current?.offsetTop ?? 0) - geo.current.padTop;
      if (Math.abs(el.scrollTop - Math.min(Math.max(0, want), el.scrollHeight - el.clientHeight)) > 2) pinned.current = false;
    }
    const v = viewFor(l, y, el.clientHeight, el.clientHeight * AHEAD, MAX_LIVE);
    setLive((cur) => (cur.length === v.active.length && cur.every((n, i) => n === v.active[i]) ? cur : v.active));
    if (!pinned.current) {
      anchor.current = anchorAt(l, y);
      if (v.current !== pageRef.current) { pageRef.current = v.current; setPageRaw(v.current); setMatchIdx(0); }
    }
  }, []);

  const applyAnchor = useCallback(() => {
    const el = stage.current;
    if (!el) return;
    el.scrollTop = Math.max(0, yFor(layoutRef.current, anchor.current.page, anchor.current.frac) + (pagesEl.current?.offsetTop ?? 0) - geo.current.padTop);
    recompute();
  }, [recompute]);

  /** scroll to a page; it becomes the current page at once and stays so until the reader scrolls */
  const setPage = useCallback((n: number) => {
    const t = Math.min(Math.max(1, Math.round(n)), total);
    anchor.current = { page: t, frac: 0 };
    pinned.current = true;
    pageRef.current = t;
    setPageRaw(t); setMatchIdx(0);
    applyAnchor();
  }, [total, applyAnchor]);
  const release = useCallback(() => { pinned.current = false; pendingMark.current = false; }, []);
  const pageText = draft ?? String(page);
  const pageError = pageErr && pageErr.page === page ? pageErr.msg : "";

  // ---- open the PDF ----
  useEffect(() => {
    let dead = false;
    t0.current = performance.now();
    firstPaint.current = false;
    const slowTimer = setTimeout(() => setSlow(true), 8000);
    let task: Awaited<ReturnType<typeof openDocument>> | null = null;
    (async () => {
      try {
        task = await openDocument(pdfUrl(book), (pct) => { if (!dead) setLoad((l) => (l.state === "ready" ? l : { state: "loading", pct })); });
        const d = await task.promise;
        if (dead) return;
        setDoc(d); setLoad({ state: "ready" });
        d.getPage(1).then((p1) => { const v = p1.getViewport({ scale: 1 }); if (!dead) setDefAspect(v.height / v.width); }).catch(() => {});
        if (!staticOutline) readOutline(d).then((o) => { if (!dead) setOutline(o); });
      } catch { if (!dead) setLoad({ state: "failed" }); }
    })();
    return () => { dead = true; clearTimeout(slowTimer); queue.clear(); queue.pause(); task?.destroy(); };
  }, [book, staticOutline, retry, queue]);

  // ---- state to the URL (?p=19&q=hope); read back by the initialisers above ----
  useEffect(() => {
    const t = setTimeout(() => { // scrolling changes the page often; browsers limit how fast history may be rewritten
      const sp = new URLSearchParams();
      if (page > 1) sp.set("p", String(page));
      if (query.trim()) sp.set("q", query.trim());
      const s = sp.toString();
      window.history.replaceState(null, "", s ? `?${s}` : window.location.pathname);
    }, 250);
    return () => clearTimeout(t);
  }, [page, query]);

  // ---- measure the stage ----
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const measure = () => {
      const cs = getComputedStyle(el);
      setAvail(el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
      geo.current.padTop = parseFloat(cs.paddingTop) || 0;
      const g = pagesEl.current ? parseFloat(getComputedStyle(pagesEl.current).rowGap) : NaN;
      if (g >= 0) setGap(g);
      if (pinned.current) applyAnchor(); else recompute(); // a deep link or jump waits for these numbers
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [desktop, load.state, recompute, applyAnchor]);

  // ---- the stack of pages: every page has its real height from the start; only pages near the view hold a canvas ----
  const fitWidth = Math.max(160, Math.min(avail, desktop ? 900 : 760));
  const pageWidth = Math.round(fitWidth * zoom);
  const layout = useMemo(
    () => layoutPages(Array.from({ length: total }, (_, i) => Math.round(pageWidth * (aspects[i + 1] ?? defAspect))), gap),
    [total, pageWidth, aspects, defAspect, gap],
  );
  // any change of layout (zoom, window size, a page turning out taller than guessed) keeps the same spot in view
  const mounted = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const prev = layoutRef.current;
    layoutRef.current = layout;
    const same = prev.total === layout.total && prev.heights.length === layout.heights.length && prev.heights.every((h, i) => h === layout.heights[i]);
    if (same && mounted.current === stage.current) return; // nothing moved: leave a flinging scroll alone
    mounted.current = stage.current;
    applyAnchor();
  }, [layout, desktop, applyAnchor]);
  useEffect(() => { pageRef.current = page; }, [page]);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    let raf = 0;
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; recompute(); }); };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => { el.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, [desktop, recompute]);

  const onAspect = useCallback((n: number, a: number) => {
    setAspects((cur) => (cur[n] !== undefined && Math.abs(cur[n] - a) < 0.002 ? cur : { ...cur, [n]: a }));
  }, []);
  const onPainted = useCallback((n: number) => {
    if (!firstPaint.current) {
      firstPaint.current = true;
      const ms = Math.round(performance.now() - t0.current);
      (window as unknown as { __firstPageMs?: number }).__firstPageMs = ms;
      document.body.dataset.firstPageMs = String(ms);
      queue.resume();
    }
    if (n === pageRef.current) document.body.dataset.pageReady = String(n);
  }, [queue]);
  useEffect(() => {
    if (document.querySelector(`[data-slot="${page}"][data-painted="true"]`)) document.body.dataset.pageReady = String(page);
  }, [page, live]);

  // ---- search: lazy index, instant ranking ----
  const wantIndex = query.trim().length >= 2;
  useEffect(() => {
    if (!wantIndex || index || indexState !== "idle" || fetching.current) return;
    fetching.current = true;
    fetch(`/search/${book.searchIndex}`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((j) => setIndex(prepare(j)))
      .catch(() => setIndexState("failed"))
      .finally(() => { fetching.current = false; });
  }, [wantIndex, index, indexState, book.searchIndex]);
  const [debounced, setDebounced] = useState(query);
  useEffect(() => { const t = setTimeout(() => setDebounced(query), 60); return () => clearTimeout(t); }, [query]);
  const result: SearchResult | null = useMemo(() => {
    if (!index) return null;
    return search(index, debounced);
  }, [index, debounced]);
  const focus = focusAt.q === debounced ? focusAt.i : 0;
  const [moreAt, setMoreAt] = useState<{ q: string; n: number }>({ q: "", n: 0 });
  const shown = 40 + (moreAt.q === debounced ? moreAt.n : 0); // render 40 rows, then 40 more on demand (keeps typing snappy)
  const setFocus = (f: number | ((n: number) => number)) => setFocusAt((cur) => ({ q: debounced, i: typeof f === "function" ? f(cur.q === debounced ? cur.i : 0) : f }));

  // ---- highlight boxes: drawn on every page near the view, the focused match only on the current page ----
  const wantBoxes = !!result && result.total > 0 && !lines;
  useEffect(() => {
    if (!wantBoxes) return;
    let dead = false;
    fetch(`/search/${book.searchIndex.replace(/\.json$/, "")}.boxes.json`).then((r) => r.json()).then((j) => { if (!dead) setLines(j.p); }).catch(() => {});
    return () => { dead = true; };
  }, [wantBoxes, book.searchIndex]);
  const liveRects = useMemo(() => {
    const m = new Map<number, Rect[]>();
    if (result && lines) for (const n of live.includes(page) ? live : [...live, page]) if (lines[String(n)]) m.set(n, highlightRects(lines[String(n)], result.tokens));
    return m;
  }, [result, lines, live, page]);
  const rectsOf = (n: number): Rect[] => liveRects.get(n) ?? NO_RECTS;
  const rects = rectsOf(page);
  const onPageHit = result?.hits.some((h) => h.page === page) ?? false;
  const wantMark = () => { pendingMark.current = true; setMarkTick((t) => t + 1); };
  useEffect(() => {
    if (!pendingMark.current) return;
    const el = document.querySelector('[data-active="true"]');
    if (!el) return;
    pendingMark.current = false;
    selfScrollUntil.current = Date.now() + 1200; // the smooth scroll to the match is ours
    el.scrollIntoView({ block: "center", inline: "nearest", behavior: "smooth" });
  }, [markTick, rects, matchIdx, live]);

  const jump = (n: number) => { setPage(n); setSheet(null); };
  const openHit = (i: number) => { const h = result?.hits[i]; if (h) { setFocus(i); jump(h.page); wantMark(); } };
  const clearSearch = () => { setQuery(""); searchInput.current?.focus(); };
  const commitPage = () => {
    const n = parseInt(pageText, 10);
    setDraft(null);
    if (!n || n < 1 || n > total) { setPageErr({ page, msg: `No page ${pageText || "—"}. This book has ${total}.` }); return; }
    setPage(n);
  };

  // ---- keyboard ----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const typing = el.tagName === "INPUT" || el.tagName === "TEXTAREA";
      if (el === searchInput.current) {
        if (e.key === "ArrowDown" && result?.hits.length) { e.preventDefault(); setFocus((f) => Math.min(f + 1, Math.min(shown, result.hits.length) - 1)); }
        else if (e.key === "ArrowUp" && result?.hits.length) { e.preventDefault(); setFocus((f) => Math.max(f - 1, 0)); }
        else if (e.key === "Enter" && result?.hits.length) { e.preventDefault(); openHit(focus); }
        else if (e.key === "Escape") { clearSearch(); }
        return;
      }
      if (typing) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") { e.preventDefault(); setPage(page + 1); }
      else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); setPage(page - 1); }
      else if (e.key === "Home") setPage(1);
      else if (e.key === "End") setPage(total);
      else if (e.key === "/") { e.preventDefault(); if (desktop) searchInput.current?.focus(); else setSheet("search"); }
      else if (e.key === "Escape") setSheet(null);
      else if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === " ") release(); // the browser scrolls the page
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // ---- phone: the page scrolls like any page; a double tap zooms ----
  const touch = useRef<{ x: number; y: number } | null>(null);
  const lastTap = useRef(0);
  const onTouchStart = (e: React.PointerEvent) => { touch.current = { x: e.clientX, y: e.clientY }; };
  const onTouchEnd = (e: React.PointerEvent) => {
    const s = touch.current; touch.current = null;
    if (!s || desktop) return;
    if (Math.abs(e.clientX - s.x) < 10 && Math.abs(e.clientY - s.y) < 10) { const now = Date.now(); if (now - lastTap.current < 300) setZoom((z) => (z === 1 ? 2.2 : 1)); lastTap.current = now; }
  };
  const byHand = { onWheel: release, onTouchStart: release };

  const noun = book.title.includes("Rulebook") ? "the rulebook" : "this book";
  const placeholder = `Search ${noun} — try "Hope"`;
  const showResults = wantIndex && closedFor !== query;
  const chapterOf = (p: number) => chapterFor(outline, p);

  // ---------- pieces ----------
  const searchField = (
    <div className="field">
      <Icon id="search" />
      <input ref={searchInput} type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label={`Search ${book.title}`} placeholder={placeholder} autoComplete="off" spellCheck={false} />
      {query && <button className="ib sm" aria-label="Clear search" onClick={clearSearch}><Icon id="x" /></button>}
    </div>
  );

  const resultsBody = (
    <>
      {!wantIndex ? (
        <p className="count">Type two letters or more to search.</p>
      ) : indexState === "failed" ? (
        <p className="count">Search hit a snag. <button className="linkbtn" onClick={() => { setIndexState("idle"); }}>Try again</button></p>
      ) : !index ? (
        <p className="count" role="status">Reading the book…</p>
      ) : result && result.total === 0 ? (
        <div className="empty" role="status">
          <p>Nothing for “{debounced}”. Check the spelling, or try a shorter word.</p>
          <p className="muted">Try: {SUGGEST.map((s) => <button key={s} className="chip" onClick={() => setQuery(s)}>{s}</button>)}</p>
        </div>
      ) : result ? (
        <>
          <p className="count" role="status">
            {result.total > result.hits.length ? `${result.total}+ results for “${debounced}”. Add a word to narrow it.` : `${result.total} result${result.total === 1 ? "" : "s"} for “${debounced}”`}
          </p>
          <div className="hits" role="listbox" aria-label="Search results">
            {result.hits.slice(0, shown).map((h, i) => (
              <button key={h.page} role="option" aria-selected={i === focus} className={`hit${i === focus ? " focus" : ""}`} onClick={() => openHit(i)} aria-label={`Page ${h.page}, ${chapterOf(h.page)}`}>
                <PageThumb doc={doc} queue={queue} page={h.page} width={44} />
                <span>
                  <span className="sn">{snippet(index, h, result.tokens).map((s, k) => (s.mark ? <mark key={k}>{s.text}</mark> : <span key={k}>{s.text}</span>))}</span>
                  <span className="mt">{chapterOf(h.page) || "—"} · <b>p. {h.page}</b></span>
                </span>
              </button>
            ))}
            {result.hits.length > shown && <button className="more" onClick={() => setMoreAt({ q: debounced, n: (moreAt.q === debounced ? moreAt.n : 0) + 40 })}>Show more results</button>}
          </div>
        </>
      ) : null}
    </>
  );
  // keep the focused result in view when moving with the arrow keys
  useEffect(() => { document.querySelector(".hit.focus")?.scrollIntoView({ block: "nearest" }); }, [focus, result]);

  const thumbGrid = (w: number) => (
    <div className={`thumbs${desktop ? "" : " three"}`}>
      {Array.from({ length: total }, (_, i) => i + 1).map((n) => (
        <button key={n} className={`th${n === page ? " cur" : ""}`} onClick={() => jump(n)} aria-label={`Page ${n}`} aria-current={n === page ? "page" : undefined}>
          <PageThumb doc={doc} queue={queue} page={n} width={w} /><span className="tn">{n}</span>
        </button>
      ))}
    </div>
  );
  useEffect(() => { document.querySelector(".th.cur")?.scrollIntoView({ block: "nearest" }); }, [page, railTab, sheet, desktop]);

  const curCh = outline.reduce((acc, c, i) => (c.page <= page ? i : acc), -1);
  const chapterList = (
    <div className="chapters">
      {outline.length === 0 && <p className="count">No chapter list for this book.</p>}
      {outline.map((c, ci) => {
        const active = ci === curCh;
        const curSec = active ? (c.items ?? []).reduce((acc, s, i) => (s.page <= page ? i : acc), -1) : -1;
        return (
          <div key={c.title + c.page} className="chgroup">
            <button className={`ch top${active ? " cur" : ""}`} onClick={() => jump(c.page)} aria-current={active ? "location" : undefined}><span>{c.title}</span><span className="muted">{c.page}</span></button>
            {c.items?.map((s, si) => (
              <button key={s.title + s.page} className={`ch sub${si === curSec ? " cur" : ""}`} onClick={() => jump(s.page)}><span>{s.title}</span><span className="muted">{s.page}</span></button>
            ))}
          </div>
        );
      })}
    </div>
  );

  const pageView = (
    <div className="pages" ref={pagesEl} style={{ width: pageWidth }}>
      {layout.heights.map((h, i) => {
        const n = i + 1, on = live.includes(n);
        return <PageSlot key={n} doc={doc} n={n} total={total} width={pageWidth} height={h} live={on} rects={on ? rectsOf(n) : NO_RECTS}
          activeMark={n === page ? matchIdx : -1} onAspect={onAspect} onPainted={onPainted} />;
      })}
    </div>
  );
  const matchNav = onPageHit && rects.length > 0 && (
    <div className="onpage">
      <button className="ib" aria-label="Previous match" onClick={() => { setMatchIdx((i) => (i - 1 + rects.length) % rects.length); wantMark(); }}><Icon id="up" /></button>
      <span>{matchIdx + 1} of {rects.length} on this page</span>
      <button className="ib" aria-label="Next match" onClick={() => { setMatchIdx((i) => (i + 1) % rects.length); wantMark(); }}><Icon id="down" /></button>
    </div>
  );

  // ---------- states ----------
  if (desktop === null) return <div className="vstate" role="status">Opening the book…</div>;
  if (load.state === "failed") return (
    <div className="vstate"><p>The book didn’t open. Check your signal.</p><button className="btn" onClick={() => { setLoad({ state: "opening" }); setSlow(false); setRetry((n) => n + 1); }}>Try again</button><Link className="back" href="/resources">Daggerheart Resources</Link></div>
  );
  const status = load.state === "ready" ? null : (
    <div className="vstate overlay" role="status">
      <p>{load.state === "loading" ? `Loading pages · ${load.pct}%` : "Opening the book…"}</p>
      {slow && <p className="muted">Big book, slow signal. Page 1 is on its way.</p>}
    </div>
  );

  if (desktop) {
    return (
      <div className="vdesk viewer">
        <header className="vbar">
          <Link className="hsg" href="/" aria-label="High Sodium Gaming home"><img src="/brand/shaker.png" alt="High Sodium Gaming" width={26} height={24} /></Link>
          <Link className="vback" href="/resources"><Icon id="back" />Daggerheart Resources</Link>
          <span className="sep" aria-hidden="true" />
          <span className="vtitle">{book.title}</span>
          <span className="grow" />
          <label className="pgnum">Page <input value={pageText} inputMode="numeric" aria-label="Go to page" size={3} aria-invalid={!!pageError}
            onChange={(e) => setDraft(e.target.value)} onBlur={commitPage} onKeyDown={(e) => { if (e.key === "Enter") { commitPage(); (e.target as HTMLInputElement).blur(); } }} /> of {total}</label>
          <span className="divider" aria-hidden="true" />
          <div className="zoom" role="group" aria-label="Zoom">
            <button className="ib" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.6, +(z / 1.25).toFixed(3)))}><Icon id="minus" /></button>
            <button className="ib" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(3, +(z * 1.25).toFixed(3)))}><Icon id="plus" /></button>
            <button className="ib" aria-label="Fit width" onClick={() => setZoom(1)}><Icon id="fit" /></button>
          </div>
          {searchField}
        </header>
        <div className={`vbody${showResults ? "" : " noresults"}`}>
          <aside className="rail" aria-label="Pages and chapters">
            <div className="tabs" role="tablist">
              <button role="tab" aria-selected={railTab === "pages"} className={railTab === "pages" ? "on" : ""} onClick={() => setRailTab("pages")}>Pages</button>
              <button role="tab" aria-selected={railTab === "chapters"} className={railTab === "chapters" ? "on" : ""} onClick={() => setRailTab("chapters")}>Chapters</button>
            </div>
            <div className="railbody">{railTab === "pages" ? thumbGrid(110) : chapterList}</div>
          </aside>
          <div className="stagewrap">
            <main className="stage" id="main" ref={stage} tabIndex={-1} {...byHand} onPointerDown={release}>{pageView}</main>
            {pageError && <p className="perr" role="alert">{pageError}</p>}
            {matchNav}
            {status}
          </div>
          {showResults && (
            <aside className="results" aria-label="Search results">
              <div className="rhead"><b>{result && result.total ? "Results" : "Search"}</b><button className="ib sm" aria-label="Close results" onClick={() => setClosedFor(query)}><Icon id="x" /></button></div>
              {resultsBody}
              <div className="kbd">↑ ↓ to move · Enter to open</div>
            </aside>
          )}
        </div>
      </div>
    );
  }

  // phone
  return (
    <div className="vphone viewer">
      <div className="vbar pbar"><Link className="ib" href="/resources" aria-label="Daggerheart Resources"><Icon id="back" /></Link><span className="vtitle">{book.title}</span><Link className="hsg" href="/" aria-label="High Sodium Gaming home"><img src="/brand/shaker.png" alt="High Sodium Gaming" width={26} height={24} /></Link></div>
      <div className="stagewrap">
        <main className="stage pstage" id="main" ref={stage} {...byHand} onPointerDown={(e) => { release(); onTouchStart(e); }} onPointerUp={onTouchEnd}>{pageView}</main>
        {pageError && <p className="perr" role="alert">{pageError}</p>}
        {matchNav}
        {status}
      </div>
      <nav className="dock" aria-label="Reader">
        <button className="dpill" onClick={() => setSheet("pages")}><Icon id="pages" />Pages</button>
        <span className="dpager">
          <button className="ib" aria-label="Previous page" onClick={() => setPage(page - 1)}><Icon id="prev" /></button>
          <button className="dnum" onClick={() => setSheet("pages")} aria-label={`Page ${page} of ${total}. Open pages`}>{page} / {total}</button>
          <button className="ib" aria-label="Next page" onClick={() => setPage(page + 1)}><Icon id="next" /></button>
        </span>
        <button className="dpill" onClick={() => { setSheet("search"); setTimeout(() => searchInput.current?.focus(), 50); }}><Icon id="search" />Search</button>
      </nav>
      {sheet && <div className="scrim" aria-hidden="true" onClick={() => setSheet(null)} />}
      {sheet && (
        <div className={`sheet${sheet === "search" ? " tall" : ""}`} role="dialog" aria-label="Pages, chapters and search">
          <div className="grab" aria-hidden="true" />
          <div className="sheethead">
            <div className="tabs" role="tablist">
              {(["pages", "chapters", "search"] as const).map((t) => <button key={t} role="tab" aria-selected={sheet === t} className={sheet === t ? "on" : ""} onClick={() => setSheet(t)}>{t === "pages" ? "Pages" : t === "chapters" ? "Chapters" : "Search"}</button>)}
            </div>
            <button className="ib close" aria-label="Close" onClick={() => setSheet(null)}><Icon id="x" /></button>
          </div>
          {sheet === "search" && <div className="sfield">{searchField}</div>}
          <div className="sheetbody">{sheet === "pages" ? thumbGrid(110) : sheet === "chapters" ? chapterList : resultsBody}</div>
        </div>
      )}
    </div>
  );
}

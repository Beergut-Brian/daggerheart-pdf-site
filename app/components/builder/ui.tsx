"use client";
import type { KeyboardEvent, MouseEvent, ReactNode } from "react";
import { citeOf } from "../../lib/builder/cite";
import { READINGS } from "../../lib/builder/rules";
import type { Issue, Src } from "../../lib/builder/types";

export const Ext = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>
);
export const Chevron = ({ up }: { up?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={up ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} /></svg>
);

/** Cite chip: "Core p.36" links the reader at the pdf page, in a new tab. */
export function Cite({ src }: { src: Src }) {
  const c = citeOf(src);
  return <a className={`cite${src.book === "hope-and-fear" ? " cite--hf" : ""}`} href={c.href} target="_blank" rel="noopener" aria-label={c.aria} data-cite={c.href}>{c.label}<Ext /></a>;
}

export const BookTag = ({ book }: { book?: string }) => (book === "hope-and-fear" ? <span className="book-tag">H&amp;F</span> : null);

export function Feat({ k, children }: { k: string; children: ReactNode }) {
  return <div className="feat"><span className="feat-k">{k}</span>{children}</div>;
}
export function FeatRow({ name, text, src }: { name?: string; text: string; src?: Src }) {
  return <div className="feat-row"><p>{name ? <><b>{name}.</b> </> : null}{text}</p>{src ? <Cite src={src} /> : null}</div>;
}

/** A rule reading of ours, with the book's page. */
export function Reading({ id }: { id: string }) {
  const r = READINGS.find((x) => x.id === id)!;
  return <div className="feat"><span className="feat-k">Our reading</span><FeatRow text={r.text.replace(/^Our reading:?\s*/, "")} src={r.src} /></div>;
}

export function Errors({ issues, id }: { issues: Issue[]; id?: string }) {
  if (!issues.length) return null;
  return (
    <div id={id} role="alert">
      {issues.map((i) => (
        <div className="err" key={i.id + i.message}><p><b>{i.level === "warn" ? "Heads up. " : ""}{i.message}</b></p>{i.src ? <Cite src={i.src} /> : null}</div>
      ))}
    </div>
  );
}

/** One option card in a radio group. The card is the radio; its cite chip is a link inside it. */
export function Opt(p: {
  id: string; name: string; book?: string; facts: ReactNode; src: Src; checked: boolean; tab: boolean; wide?: boolean;
  blocked?: string; onPick: () => void; children?: ReactNode;
}) {
  const pick = (e: MouseEvent) => { if ((e.target as HTMLElement).closest("a,input,select,textarea,button")) return; if (!p.blocked) p.onPick(); };
  const key = (e: KeyboardEvent<HTMLLIElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!p.blocked) p.onPick(); }
    if (["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft"].includes(e.key)) {
      e.preventDefault();
      const all = Array.from(e.currentTarget.closest("[role=radiogroup]")?.querySelectorAll<HTMLElement>(":scope [role=radio][data-opt]") ?? []);
      const i = all.indexOf(e.currentTarget), step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1;
      all[(i + step + all.length) % all.length]?.focus();
    }
  };
  const err = p.blocked ? `e-${p.id}` : undefined;
  return (
    <li className={`opt${p.wide && p.checked ? " opt--wide" : ""}${p.blocked ? " opt--blocked" : ""}`} role="radio" data-opt={p.id} aria-checked={p.checked}
      aria-disabled={p.blocked ? true : undefined} tabIndex={p.tab ? 0 : -1} aria-labelledby={`o-${p.id}`} aria-describedby={err} onClick={pick} onKeyDown={key}>
      <div className="opt-head">
        <span className="radio" aria-hidden="true" />
        <div>
          <h3 className="opt-name" id={`o-${p.id}`}>{p.name}{p.book === "hope-and-fear" ? <> <BookTag book={p.book} /></> : null}</h3>
          <p className="opt-facts">{p.facts}</p>
        </div>
        <div className="opt-side"><Cite src={p.src} /></div>
      </div>
      {p.blocked ? <div className="opt-body"><div className="err" id={err}><p><b>{p.blocked}</b></p></div></div> : null}
      {p.checked && p.children ? <div className="opt-body">{p.children}</div> : null}
    </li>
  );
}

/** tabIndex for roving focus: the checked option, or the first when none is checked. */
export const tabFor = (ids: string[], checked: string | null | undefined) => (id: string) => (checked && ids.includes(checked) ? id === checked : id === ids[0]);

export function Group({ label, children, grid }: { label: string; children: ReactNode; grid?: boolean }) {
  return <ul className={`opts${grid ? " opts--grid" : ""}`} role="radiogroup" aria-label={label}>{children}</ul>;
}

/** One option card in a checkbox group (domain cards). Space or click toggles. */
export function Check(p: { id: string; name: string; facts: ReactNode; src: Src; book?: string; checked: boolean; blocked?: string; onToggle: () => void; children?: ReactNode }) {
  const toggle = () => { if (!p.blocked || p.checked) p.onToggle(); };
  const err = p.blocked && !p.checked ? `e-${p.id}` : undefined;
  return (
    <li className={`opt${p.blocked && !p.checked ? " opt--blocked" : ""}`} role="checkbox" data-opt={p.id} aria-checked={p.checked} aria-disabled={p.blocked && !p.checked ? true : undefined}
      tabIndex={0} aria-labelledby={`o-${p.id}`} aria-describedby={err}
      onClick={(e) => { if (!(e.target as HTMLElement).closest("a")) toggle(); }}
      onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === " " || e.key === "Enter")) { e.preventDefault(); toggle(); } }}>
      <div className="opt-head">
        <span className="radio check" aria-hidden="true" />
        <div><h3 className="opt-name" id={`o-${p.id}`}>{p.name}{p.book === "hope-and-fear" ? <> <BookTag book={p.book} /></> : null}</h3><p className="opt-facts">{p.facts}</p></div>
        <div className="opt-side"><Cite src={p.src} /></div>
      </div>
      {err ? <div className="opt-body"><div className="err" id={err}><p><b>{p.blocked}</b></p></div></div> : null}
      {p.children ? <div className="opt-body">{p.children}</div> : null}
    </li>
  );
}

/** Arrow keys move focus between the radios of the nearest radio group (roving tabindex). */
export function arrowFocus(e: KeyboardEvent<HTMLElement>) {
  if (e.target !== e.currentTarget || !["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft"].includes(e.key)) return;
  e.preventDefault();
  const all = Array.from(e.currentTarget.closest("[role=radiogroup]")?.querySelectorAll<HTMLElement>("[role=radio]") ?? []);
  const i = all.indexOf(e.currentTarget), step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1;
  all[(i + step + all.length) % all.length]?.focus();
}

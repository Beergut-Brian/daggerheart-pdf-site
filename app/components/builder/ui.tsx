"use client";
import { useState } from "react";
import type { KeyboardEvent, MouseEvent, ReactNode } from "react";
import { citeOf } from "../../lib/builder/cite";
import { READINGS } from "../../lib/builder/rules";
import type { GuideSrc, Issue, Src } from "../../lib/builder/types";
import { Sv } from "./BuilderRoot";

export const Ext = () => <Sv id="i-ext" />;
export const Chevron = ({ up }: { up?: boolean }) => <Sv id="i-chev" className={up ? "hsg-flip" : undefined} />;

/** Cite chip: at rest a small book icon; on hover or keyboard focus it opens over the text to "Core p.36". Links the reader at the pdf page, in a new tab. Hope & Fear chips are lilac with a dot. */
export function Cite({ src, ink }: { src: Src; ink?: boolean }) {
  const c = citeOf(src), hf = src.book === "hope-and-fear";
  return (
    <a className={`cite hsg-cite${hf ? " hsg-cite--hf" : ""}${ink ? " hsg-cite--ink" : ""}`} href={c.href} target="_blank" rel="noopener" aria-label={c.aria} title={c.title} data-cite={c.href}>
      <span className="hsg-cite__pill"><Sv id="i-book" />{hf ? <i className="hsg-cite__mark" aria-hidden="true" /> : null}<span className="hsg-cite__t">{c.label}</span></span>
    </a>
  );
}

/** "Class guide p.2": the official class guide PDF has no reader page here, so the chip is a label, not a link. */
export const GuideCite = ({ src }: { src: GuideSrc }) => (
  <span className="cite hsg-cite hsg-cite--guide" data-cite-guide={src.pdf} title={`${src.guide} page ${src.pdf}`}><span className="hsg-cite__pill"><Sv id="i-book" /><span className="hsg-cite__t">{src.guide} p.{src.pdf}</span></span></span>
);

export const BookTag = ({ book }: { book?: string }) => (book === "hope-and-fear" ? <span className="book-tag hsg-lbl hsg-lbl--fear">H&amp;F</span> : null);
export const Flag = () => <span className="hsg-flag" aria-hidden="true"><Sv id="i-check" /> Chosen</span>;
export const Brew = ({ label = "Homebrew", hidden }: { label?: string; hidden?: boolean }) => <span className="tag-hb hsg-brew" aria-hidden={hidden ? true : undefined}><Sv id="i-quill" /> {label}</span>;

/** One labelled block inside an open card. "Hope feature" gets the sun and the gold box. */
export function Feat({ k, children }: { k: string; children: ReactNode }) {
  const hope = k === "Hope feature";
  return (
    <div className="feat hsg-feat"><span className={`feat-k hsg-lbl${hope ? " hsg-lbl--hope" : ""}`}>{hope ? <Sv id="i-sun" /> : null}{k}</span>
      {hope ? <div className="hsg-hopebox">{children}</div> : children}</div>
  );
}
export function FeatRow({ name, text, src }: { name?: string; text: string; src?: Src }) {
  return <div className="feat-row"><p>{name ? <><b>{name}.</b> </> : null}{text}</p>{src ? <Cite src={src} /> : null}</div>;
}

/** A rule reading of ours, with the book's page. */
export function Reading({ id }: { id: string }) {
  const r = READINGS.find((x) => x.id === id)!;
  return <div className="feat hsg-feat"><span className="feat-k hsg-lbl">Our reading</span><FeatRow text={r.text.replace(/^Our reading:?\s*/, "")} src={r.src} /></div>;
}

/** The Fear-toned reason callout: icon, bold lead, optional cite. */
export function Reason({ children, src, id }: { children: ReactNode; src?: Src; id?: string }) {
  return <div className="err hsg-reason" id={id}><Sv id="i-block" /><div><p>{children}</p></div>{src ? <Cite src={src} /> : null}</div>;
}

export function Errors({ issues, id }: { issues: Issue[]; id?: string }) {
  if (!issues.length) return null;
  return (
    <div id={id} role="alert">
      {issues.map((i) => (
        <Reason key={i.id + i.message} src={i.src}><b>{i.level === "warn" ? "Heads up. " : i.level === "info" ? "Note. " : ""}{i.message}</b></Reason>
      ))}
    </div>
  );
}

/** Class and weapon sigils come from the design's set; classes without their own borrow the nearest. */
export const SIGILS: Record<string, string> = {
  bard: "bard", druid: "druid", guardian: "guardian", ranger: "ranger", rogue: "rogue", seraph: "seraph", sorcerer: "sorcerer",
  warrior: "shield", wizard: "staff", warlock: "star", assassin: "rogue", brawler: "guardian", witch: "druid",
};
export const Dom = ({ d, sm = true }: { d: string; sm?: boolean }) => <span className={`hsg-dom${sm ? " hsg-dom--sm" : ""} hsg-dom--${d}`}>{d.charAt(0).toUpperCase() + d.slice(1)}</span>;

/** One option card in a radio group. The card is the radio; its cite chip is a link beside it. A chosen card shows its details, and can hide them. */
export function Opt(p: {
  id: string; name: string; book?: string; facts: ReactNode; src?: Src; checked: boolean; tab: boolean; wide?: boolean; sigil?: string; domains?: string[];
  blocked?: ReactNode; onPick: () => void; children?: ReactNode;
}) {
  const [shut, setShut] = useState(false);
  const choose = () => { if (!p.blocked) { setShut(false); p.onPick(); } };
  const pick = (e: MouseEvent) => { if ((e.target as HTMLElement).closest("a,input,select,textarea,button")) return; choose(); };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === " " || e.key === "Enter") { e.preventDefault(); choose(); }
    else arrowFocus(e);
  };
  const err = p.blocked ? `e-${p.id}` : undefined;
  const open = p.checked && !!p.children;
  return (
    <li className={`opt hsg-opt${p.wide ? " hsg-opt--wide" : ""}${p.checked ? " hsg-is-chosen" : ""}${open && shut ? " hsg-is-collapsed" : ""}${p.blocked ? " hsg-opt--blocked" : ""}`}
      role="none" data-opt={p.id} data-checked={p.checked} onClick={pick}>
      <div className="hsg-opt__card hsg-cut">
        <div className="opt-head hsg-opt__head">
          <div className={`opt-main hsg-opt__pick${p.sigil ? "" : " hsg-opt__pick--plain"}`} role="radio" aria-checked={p.checked} aria-disabled={p.blocked ? true : undefined} tabIndex={p.tab ? 0 : -1}
            aria-labelledby={`o-${p.id}`} aria-describedby={err} onKeyDown={key}>
            <span className={`hsg-radio${p.checked ? " hsg-on" : ""}${p.blocked ? " hsg-off" : ""}`} aria-hidden="true" />
            {p.sigil ? <Sv id={`sg-${p.sigil}`} className="hsg-sigil" /> : null}
            <div>
              <h3 className="opt-name hsg-opt__name" id={`o-${p.id}`}>{p.name}{p.book === "hope-and-fear" ? <> <BookTag book={p.book} /></> : null}{p.checked ? <Flag /> : null}</h3>
              <p className="opt-facts hsg-opt__meta">
                {p.blocked ? <span className="hsg-nope"><Sv id="i-block" /> Not allowed right now</span> : null}
                <span>{p.facts}</span>{p.domains ? p.domains.map((d) => <Dom key={d} d={d} />) : null}
              </p>
            </div>
          </div>
          {p.src ? <Cite src={p.src} /> : null}
        </div>
        {p.blocked ? <Reason id={err}><b>{p.blocked}</b></Reason> : null}
        {open ? <div className="opt-body hsg-opt__body" id={`body-${p.id}`}><hr className="hsg-rule" /><div className="hsg-opt__stack">{p.children}</div></div> : null}
        {open ? <button className="hsg-opt__toggle" type="button" aria-expanded={!shut} aria-controls={`body-${p.id}`} onClick={() => setShut(!shut)}><span>{shut ? "Show details" : "Hide details"}</span><Sv id="i-chev" /></button> : null}
      </div>
    </li>
  );
}

/** A smaller choice inside a card or on its own (subclass, element, ancestry kind): the radio is the left part, the cite chip its sibling. */
export function Sub(p: { id?: string; name: ReactNode; meta?: ReactNode; src?: Src; checked: boolean; tab: boolean; onPick: () => void; testId?: string; labelId?: string }) {
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === " " || e.key === "Enter") { e.preventDefault(); p.onPick(); } else arrowFocus(e);
  };
  return (
    <li className={`bsub hsg-sub hsg-cut${p.checked ? " hsg-is-chosen" : ""}`} role="none" data-sub={p.testId} data-checked={p.checked}
      onClick={(e) => { if (!(e.target as HTMLElement).closest("a")) p.onPick(); }}>
      <div className="hsg-sub__in">
        <div className="bsub-main hsg-sub__pick" role="radio" aria-checked={p.checked} tabIndex={p.tab ? 0 : -1} aria-labelledby={p.labelId} onKeyDown={key}>
          <span className={`hsg-radio${p.checked ? " hsg-on" : ""}`} aria-hidden="true" />
          <div><b className="hsg-sub__name" id={p.labelId}>{p.name}{p.checked ? <Flag /> : null}</b>{p.meta ? <span className="s hsg-sub__meta">{p.meta}</span> : null}</div>
        </div>
        {p.src ? <Cite src={p.src} /> : null}
      </div>
    </li>
  );
}

/** A titled list of Sub rows. */
export function SubGroup({ title, label, children }: { title: string; label: string; children: ReactNode }) {
  return <div className="subq hsg-subs" role="radiogroup" aria-label={label}>{title ? <h3>{title}</h3> : null}<ul role="none">{children}</ul></div>;
}

/** tabIndex for roving focus: the checked option, or the first when none is checked. */
export const tabFor = (ids: string[], checked: string | null | undefined) => (id: string) => (checked && ids.includes(checked) ? id === checked : id === ids[0]);

export function Group({ label, children, grid }: { label: string; children: ReactNode; grid?: boolean }) {
  return <ul className={`opts hsg-opts${grid ? " hsg-opts--grid" : ""}`} role="radiogroup" aria-label={label}>{children}</ul>;
}

/** One option card in a checkbox group (domain cards). Space or click toggles. The checkbox is the card's head; its cite chip sits beside it, not inside it. */
export function Check(p: { id: string; name: string; facts: ReactNode; src: Src; book?: string; checked: boolean; blocked?: boolean; domain?: string; onToggle: () => void; children?: ReactNode }) {
  const off = !!p.blocked && !p.checked;
  const toggle = () => { if (!off) p.onToggle(); };
  return (
    <li className={`opt hsg-opt${p.checked ? " hsg-is-chosen" : ""}${off ? " hsg-opt--blocked" : ""}`} role="none" data-opt={p.id} data-checked={p.checked}
      onClick={(e) => { if (!(e.target as HTMLElement).closest("a,button")) toggle(); }}>
      <div className="hsg-opt__card hsg-cut">
        <div className="opt-head hsg-opt__head">
          <div className="opt-main hsg-opt__pick hsg-opt__pick--plain" role="checkbox" aria-checked={p.checked} aria-disabled={off ? true : undefined} tabIndex={0} aria-labelledby={`o-${p.id}`}
            onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === " " || e.key === "Enter")) { e.preventDefault(); toggle(); } }}>
            <span className={`hsg-radio hsg-check${p.checked ? " hsg-on" : ""}${off ? " hsg-off" : ""}`} aria-hidden="true" />
            <div>
              <h3 className="opt-name hsg-opt__name" id={`o-${p.id}`}>{p.name}{p.book === "hope-and-fear" ? <> <BookTag book={p.book} /></> : null}{p.checked ? <Flag /> : null}</h3>
              <p className="opt-facts hsg-opt__meta"><span>{p.facts}</span>{p.domain ? <Dom d={p.domain} /> : null}</p>
            </div>
          </div>
          <Cite src={p.src} />
        </div>
        {p.children ? <div className="opt-body hsg-opt__body hsg-opt__body--always"><div className="hsg-opt__stack">{p.children}</div></div> : null}
      </div>
    </li>
  );
}

/** Arrow keys move focus between the radios of the nearest radio group (roving tabindex). */
export function arrowFocus(e: KeyboardEvent<HTMLElement>) {
  if (e.target !== e.currentTarget || !["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft"].includes(e.key)) return;
  e.preventDefault();
  const group = e.currentTarget.closest("[role=radiogroup]");
  const all = Array.from(group?.querySelectorAll<HTMLElement>("[role=radio]") ?? []).filter((r) => r.closest("[role=radiogroup]") === group);
  const i = all.indexOf(e.currentTarget), step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1;
  all[(i + step + all.length) % all.length]?.focus();
}

/** The step heading block: eyebrow, h1 (focused on arrival) and a line of help with its cite chip. */
export function Intro({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <div className="hsg-intro">
      <div className="hsg-eyebrow"><Sv id="duo" /><span className="hsg-lbl hsg-lbl--hope">{eyebrow}</span></div>
      <h1 className="hsg-h1" id="step-h" tabIndex={-1}>{title}</h1>
      {children ? <p>{children}</p> : null}
    </div>
  );
}
export const GroupLabel = ({ children }: { children: ReactNode }) => <p className="hsg-lbl hsg-group-lbl">{children}</p>;

/** A card that is not a choice: a trait, a stat, a saved character, a review row, a homebrew note. Same frame and type as the option cards. */
export function Row({ name, meta, aside, h = "h3", brew, children, testId }: { name: ReactNode; meta?: ReactNode; aside?: ReactNode; h?: "h2" | "h3"; brew?: boolean; children?: ReactNode; testId?: string }) {
  const H = h;
  return (
    <li className={`opt hsg-opt hsg-opt--static${brew ? " hsg-opt--brew" : ""}`} data-testid={testId}>
      <div className="hsg-opt__card hsg-cut">
        <div className="opt-head hsg-opt__head hsg-opt__head--row">
          <div className="hsg-opt__txt"><H className="opt-name hsg-opt__name">{name}</H>{meta ? <p className="opt-facts hsg-opt__meta">{meta}</p> : null}</div>
          {aside ? <div className="opt-side hsg-opt__aside">{aside}</div> : null}
        </div>
        {children}
      </div>
    </li>
  );
}

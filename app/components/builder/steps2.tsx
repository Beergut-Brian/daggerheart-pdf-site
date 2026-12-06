"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ancestryFeatures } from "../../lib/builder/derive";
import { CARDS, getTransformation, getAncestry, getArmor, getCard, getClass, getCommunity, getQuestions, getSubclass, getWeapon } from "../../lib/builder/data";
import { core } from "../../lib/builder/cite";
import { connectionsSummary } from "../../lib/builder/connections";
import { BARE_BONES, BARE_BONES_NOTICE, MAX_ANSWER, MAX_CONN_CHARACTER, MAX_CONNECTIONS, MAX_DESCRIPTION, MAX_EXPERIENCE_DESCRIPTION, MAX_EXPERIENCE_TEXT, MAX_HOMEBREW_TEXT, MAX_NAME, MAX_PRONOUNS, MAX_QUESTION, READINGS } from "../../lib/builder/rules";
import { homebrewIssues, isComplete, type StepId } from "../../lib/builder/validate";
import type { ConnectionEntry, Character, Issue } from "../../lib/builder/types";
import { Brew, Check, Cite, Errors, FeatRow, GroupLabel, Intro, Reading, Reason, Row, Sub, SubGroup } from "./ui";
import { STEP_TITLES, type StepProps } from "./steps";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function Field({ label, value, onChange, hint, max, id, area }: { label: string; value: string; onChange: (v: string) => void; hint?: string; max?: number; id: string; area?: boolean }) {
  return (
    <label className="fld" htmlFor={id}><span className="feat-k">{label}</span>
      {area ? <textarea id={id} className="inp ta" rows={3} value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} aria-describedby={hint ? `${id}-h` : undefined} />
        : <input id={id} className="inp" type="text" value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} aria-describedby={hint ? `${id}-h` : undefined} />}
      {hint ? <span className="sh-note" id={`${id}-h`}>{hint}</span> : null}</label>
  );
}

/** Free-text homebrew notes. They are marked Homebrew and change no numbers (DHB7 b). */
function HomebrewNotes({ c, set }: Pick<StepProps, "c" | "set">) {
  const [hb, setHb] = useState("");
  const notes = c.customEntries.filter((e) => e.kind === "note");
  const bad = hb ? homebrewIssues([{ id: "x", kind: "note", text: hb, homebrew: true }]) : [];
  return (
    <>
      <GroupLabel>Homebrew notes (optional)</GroupLabel>
      <div className="hsg-formcard hsg-formcard--brew">
        <p className="sh-note">Not from the book. Changes no numbers. Plain text, up to {MAX_HOMEBREW_TEXT} characters a note. Shown on the sheet as (Homebrew).</p>
        <Field id="hb-note" label="Note" value={hb} onChange={setHb} />
        <Errors issues={bad} />
        <button type="button" className="bbtn hsg-btn hsg-btn--ghost" disabled={!hb.trim() || bad.length > 0}
          onClick={() => { set((x) => ({ ...x, customEntries: [...x.customEntries, { id: `hb${Date.now().toString(36)}${x.customEntries.length}`, kind: "note", text: hb.trim(), homebrew: true }] })); setHb(""); }}>Add homebrew note</button>
        {notes.length ? (
          <ul className="opts hsg-opts">{notes.map((e) => (
            <Row key={e.id} brew name={e.text} meta="Note · Not from the book. Changes no numbers."
              aside={<><Brew /><button type="button" className="linkish" onClick={() => set((x) => ({ ...x, customEntries: x.customEntries.filter((y) => y.id !== e.id) }))}>Remove<span className="sr-only"> note {e.text}</span></button></>} />))}</ul>
        ) : null}
      </div>
    </>
  );
}

/** Class questions with a free-text answer each. A player can swap a question for their own. */
function QaList({ c, set }: { c: Character; set: StepProps["set"] }) {
  const kind = "background" as const;
  const qs = getQuestions(c.classId);
  const book = qs?.[kind] ?? [];
  const row = (x: Character, i: number) => x[kind][i] ?? { q: book[i], a: "" };
  const [own, setOwn] = useState<number[]>(() => c[kind].flatMap((r, i) => (book[i] !== undefined && r.q !== book[i] ? [i] : [])));
  const patch = (i: number, p: Partial<{ q: string; a: string }>) => set((x) => ({ ...x, [kind]: book.map((_, j) => (j === i ? { ...row(x, j), ...p } : row(x, j))) }));
  if (!qs) return <p className="sh-note">Pick a class first (step 1) and its questions appear here.</p>;
  return (
    <ul className="opts hsg-opts">
      {book.map((q, i) => {
        const r = row(c, i), mine = own.includes(i);
        return (
          <li key={i} className="hsg-formcard hsg-cut"><div className="hsg-opt__stack">
            {mine ? <Field id={`${kind}-q${i}`} label={`Your own question ${i + 1}`} value={r.q} max={MAX_QUESTION} onChange={(v) => patch(i, { q: v })} />
              : <p className="ftext" id={`${kind}-ql${i}`}>{q}</p>}
            <Field id={`${kind}-a${i}`} label={mine ? "Your answer" : `Your answer to question ${i + 1}`} area value={r.a} max={MAX_ANSWER} onChange={(v) => patch(i, { a: v })} />
            <button type="button" className="linkish" onClick={() => { if (mine) { patch(i, { q }); setOwn(own.filter((n) => n !== i)); } else setOwn([...own, i]); }}>
              {mine ? `Use the book's question ${i + 1}` : `Write my own question ${i + 1}`}</button>
          </div></li>
        );
      })}
    </ul>
  );
}

/* ---------------- Step 6: Background ---------------- */
export function StepBackground({ c, set }: StepProps) {
  const q = getQuestions(c.classId);
  return (
    <>
      <Intro eyebrow="Who you are" title="Background">Say who your character is. Everything here is optional, and you can come back to it. <Cite src={core(19)} /></Intro>
      <Field id="name" label="Name" value={c.name} max={MAX_NAME} onChange={(v) => set((x) => ({ ...x, name: v }))} />
      <Field id="pronouns" label="Pronouns" value={c.pronouns} max={MAX_PRONOUNS} onChange={(v) => set((x) => ({ ...x, pronouns: v }))} />
      <Field id="description" label="Description" area value={c.description} max={MAX_DESCRIPTION} onChange={(v) => set((x) => ({ ...x, description: v }))} />
      <GroupLabel>Background questions {q ? <Cite src={q.src} /> : null}</GroupLabel>
      <p className="sh-note">Your class suggests these. Answer in a few words, or swap a question for your own.</p>
      <QaList c={c} set={set} />
    </>
  );
}

/* ---------------- Step 7: Experiences ---------------- */
export function StepExperiences({ c, set, d, issues }: StepProps) {
  const clank = ancestryFeatures(c).some((f) => f.id === "purposeful-design");
  const pick = c.featureChoices["clank-experience"];
  const setExp = (i: number, patch: Partial<Character["experiences"][0]>) => set((x) => { const e: Character["experiences"] = [{ ...x.experiences[0] }, { ...x.experiences[1] }]; e[i] = { ...e[i], ...patch }; return { ...x, experiences: e }; });
  const pickClank = (i: string) => set((x) => ({ ...x, featureChoices: { ...x.featureChoices, "clank-experience": i } }));
  const errs = issues.filter((i) => i.step === "experiences");
  return (
    <>
      <Intro eyebrow="What you have lived" title="Experiences">Write two Experiences, each worth +2. An Experience is something specific from your past, a phrase or a trade, not a spell or an ability. <Cite src={core(20)} /></Intro>
      {[0, 1].map((i) => {
        const bonus = `${d.experiences[i].bonus >= 0 ? "+" : ""}${d.experiences[i].bonus}`;
        return (
          <div key={i} className="hsg-formcard hsg-cut" data-testid={`experience-${i}`}>
            <h2 className="hsg-lbl hsg-lbl--hope">Experience {i + 1}</h2>
            <label className="fld" htmlFor={`exp-${i}`}><span className="feat-k">Name ({bonus})</span>
              <input id={`exp-${i}`} className="inp" type="text" aria-label={`Experience ${i + 1} name (${bonus})`} value={c.experiences[i].name} maxLength={MAX_EXPERIENCE_TEXT} onChange={(e) => setExp(i, { name: e.target.value })} aria-describedby={`exp-${i}-h`} />
              <span className="sh-note" id={`exp-${i}-h`}>Up to {MAX_EXPERIENCE_TEXT} characters.</span></label>
            <label className="fld" htmlFor={`exp-${i}-desc`}><span className="feat-k">Description (optional)</span>
              <textarea id={`exp-${i}-desc`} className="inp ta" rows={3} aria-label={`Description of Experience ${i + 1} (optional)`} value={c.experiences[i].description ?? ""} maxLength={MAX_EXPERIENCE_DESCRIPTION} onChange={(e) => setExp(i, { description: e.target.value })} aria-describedby={`exp-${i}-desc-h`} />
              <span className="sh-note" id={`exp-${i}-desc-h`}>What this Experience means for your character. Up to {MAX_EXPERIENCE_DESCRIPTION} characters.</span></label>
          </div>
        );
      })}
      {clank ? (
        <SubGroup title="Clank: which Experience gets the extra +1?" label="Clank: which Experience gets the extra +1">
            {[0, 1].map((i) => (
              <Sub key={i} name={`Experience ${i + 1}${c.experiences[i].name ? `: ${c.experiences[i].name}` : ""}`} checked={pick === String(i)} tab src={core(53)} onPick={() => pickClank(String(i))} />))}
        </SubGroup>
      ) : null}
      <Errors issues={errs.length ? errs.slice(0, 1) : []} />
    </>
  );
}

/* ---------------- Step 8: Domain cards ---------------- */
export function StepCards({ c, set, d }: StepProps) {
  const cls = getClass(c.classId);
  const want = d.domainCardCount;
  if (!cls) return (<><Intro eyebrow="Your loadout" title="Domain cards">Pick a class first (step 1); its two domains offer your cards.</Intro></>);
  // Taking the Bare Bones card off while Bare Bones armor is chosen sets armor to none; the equipment step says so
  const toggle = (id: string) => set((x) => {
    const had = x.domainCardIds.includes(id);
    const next = { ...x, domainCardIds: had ? x.domainCardIds.filter((y) => y !== id) : [...x.domainCardIds, id] };
    if (had && id === BARE_BONES.cardId && x.armorId === BARE_BONES.armorId) return { ...next, armorId: null, featureChoices: { ...x.featureChoices, [BARE_BONES_NOTICE]: "removed" } };
    return next;
  });
  return (
    <>
      <Intro eyebrow="Your loadout" title="Domain cards">Pick {want} level 1 cards from your class&rsquo;s two domains, in any split. {want === 3 ? "School of Knowledge gets one extra card. " : ""}You have {c.domainCardIds.length} of {want}. <Cite src={core(21)} /></Intro>
      {c.domainCardIds.includes(BARE_BONES.cardId) && getArmor(c.armorId) ? <p className="sh-note" data-testid="bb-info">You hold the Bare Bones card but wear armor, so the card does nothing. It only applies when you wear no armor.</p> : null}
      {c.domainCardIds.length >= want ? <p className="sh-note" role="status">You have all {want} cards. Untick one to pick a different card.</p> : null}
      {cls.domains.map((dom) => {
        const list = CARDS.filter((k) => k.domain === dom && k.level === 1);
        return (
          <div key={dom}>
            <GroupLabel>{cap(dom)}</GroupLabel>
            <ul className="opts hsg-opts hsg-opts--grid" role="group" aria-label={`${cap(dom)} cards`}>
              {list.map((k) => {
                const on = c.domainCardIds.includes(k.id);
                return (
                  <Check key={k.id} id={k.id} name={k.name} book={k.book} src={k.src} domain={dom} checked={on} onToggle={() => toggle(k.id)}
                    blocked={!on && c.domainCardIds.length >= want}
                    facts={<><b>{cap(k.type)}</b> · Level {k.level} · Recall {k.recall}</>}>
                    <FeatRow text={k.summary} />
                  </Check>
                );
              })}
            </ul>
          </div>
        );
      })}
      <p className="sh-note">Your loadout holds up to 5 cards; at level 1 you have fewer. <Cite src={core(21)} /></p>
    </>
  );
}

/* ---------------- Step 9: Connections ---------------- */
export function StepConnections({ c, set }: StepProps) {
  const q = getQuestions(c.classId);
  const book = q?.connections ?? [];
  const list = c.connections;
  const full = list.length >= MAX_CONNECTIONS;
  const focusNext = useRef<string | null>(null);
  useEffect(() => { // after an add or a remove, focus goes somewhere sensible
    const id = focusNext.current; focusNext.current = null;
    if (id) document.getElementById(id)?.focus();
  }, [list.length]);
  const patch = (i: number, p: Partial<ConnectionEntry>) => set((x) => ({ ...x, connections: x.connections.map((e, j) => (j === i ? { ...e, ...p } : e)) }));
  const add = () => { focusNext.current = `conn-char-${list.length}`; set((x) => (x.connections.length >= MAX_CONNECTIONS ? x : { ...x, connections: [...x.connections, { character: "", question: "", answer: "" }] })); };
  const remove = (i: number) => { focusNext.current = list.length > 1 ? `conn-remove-${Math.min(i, list.length - 2)}` : "conn-add"; set((x) => ({ ...x, connections: x.connections.filter((_, j) => j !== i) })); };
  return (
    <>
      <Intro eyebrow="Ties at the table" title="Connections">Ask each player at the table a question or two. Add one entry per question. {book.length ? <>Pick one of {c.classId ? "your class's" : "the"} book questions or write your own. </> : null}<Cite src={q?.src ?? core(21)} /></Intro>
      {list.length === 0 ? <p className="sh-note" data-testid="conn-empty">No connections yet. Add one when you have a question for another player, or leave them for the table.</p> : null}
      <ul className="opts hsg-opts" aria-label="Connections">
        {list.map((e, i) => {
          const who = e.character.trim();
          return (
            <li key={i} className="hsg-formcard hsg-cut" data-testid="conn-entry"><div className="hsg-opt__stack">
              <div className="hsg-opt__head hsg-opt__head--row" style={{ alignItems: "center", justifyContent: "space-between" }}>
                <h2 className="hsg-lbl hsg-lbl--hope">Connection {i + 1}{who ? ` · ${who}` : ""}</h2>
                <button type="button" id={`conn-remove-${i}`} className="bbtn hsg-btn hsg-btn--ghost" aria-label={who ? `Remove connection with ${who}` : `Remove connection ${i + 1}`} onClick={() => remove(i)}>Remove</button>
              </div>
              <Field id={`conn-char-${i}`} label="Character" value={e.character} max={MAX_CONN_CHARACTER} hint="The character you are asking." onChange={(v) => patch(i, { character: v })} />
              {book.length ? (
                <label className="fld" htmlFor={`conn-pick-${i}`}><span className="feat-k">Pick a book question (optional)</span>
                  <select id={`conn-pick-${i}`} className="inp" value={book.includes(e.question) ? String(book.indexOf(e.question)) : ""} onChange={(ev) => { if (ev.target.value !== "") patch(i, { question: book[Number(ev.target.value)] }); }}>
                    <option value="">Choose a book question…</option>
                    {book.map((t, k) => <option key={k} value={k}>{t}</option>)}
                  </select></label>
              ) : null}
              <Field id={`conn-q-${i}`} label="Question" area value={e.question} max={MAX_QUESTION} hint="The pick fills this in. You can change it, or write your own." onChange={(v) => patch(i, { question: v })} />
              <Field id={`conn-a-${i}`} label="Their answer" area value={e.answer} max={MAX_ANSWER} onChange={(v) => patch(i, { answer: v })} />
            </div></li>
          );
        })}
      </ul>
      <button type="button" id="conn-add" className="bbtn hsg-btn hsg-btn--hope" onClick={add} disabled={full} aria-describedby={full ? "conn-full" : undefined}>Add a connection</button>
      {full ? <p className="sh-note" id="conn-full">That is the most connections one character can hold ({MAX_CONNECTIONS}).</p> : null}
      <HomebrewNotes c={c} set={set} />
    </>
  );
}

/* ---------------- Review ---------------- */
export function Review({ c, d, issues }: StepProps) {
  const cls = getClass(c.classId), sub = getSubclass(c.subclassId), com = getCommunity(c.communityId), arm = getArmor(c.armorId);
  const anc = c.ancestry?.kind === "single" ? getAncestry(c.ancestry.id)?.name : c.ancestry?.kind === "mixed" ? `Mixed: ${getAncestry(c.ancestry.first)?.name ?? "?"} + ${getAncestry(c.ancestry.second)?.name ?? "?"}` : null;
  const tr = getTransformation(c.transformationId);
  const none = "Not chosen yet";
  const rows: { step: StepId; label: string; value: ReactNode }[] = [
    { step: "class", label: "Class and subclass", value: cls ? `${cls.name}${sub ? `, ${sub.name}` : ""}` : none },
    { step: "heritage", label: "Heritage", value: [anc, com?.name, tr ? `${tr.name} (transformation, needs GM permission)` : null].filter(Boolean).join(" · ") || none },
    { step: "traits", label: "Traits", value: Object.entries(d.traits).map(([t, v]) => `${cap(t)} ${v.base === null ? "–" : (v.base > 0 ? "+" : "") + v.base}`).join(", ") },
    { step: "numbers", label: "Numbers", value: `Evasion ${d.evasion}, HP ${d.hp}, Stress ${d.stress}, Hope ${d.hope}` },
    { step: "equipment", label: "Equipment", value: [getWeapon(c.primaryId)?.name, getWeapon(c.secondaryId)?.name, arm?.name ?? (d.bareBones ? "Bare Bones (no armor)" : "no armor")].filter(Boolean).join(", ") },
    { step: "background", label: "Background", value: c.name.trim() || "Unnamed" },
    { step: "experiences", label: "Experiences", value: <span className="hsg-review-exp">{d.experiences.map((e, i) => <span key={i} style={{ display: "block" }}>{e.name || "(blank)"} {e.bonus >= 0 ? "+" : ""}{e.bonus}{e.description ? <small className="hsg-note" style={{ display: "block" }}>{e.description}</small> : null}</span>)}</span> },
    { step: "cards", label: "Domain cards", value: c.domainCardIds.map((i) => getCard(i)?.name).filter(Boolean).join(", ") || none },
    { step: "connections", label: "Connections", value: connectionsSummary(c.connections) ?? "Left for the table" },
  ];
  const errs = issues.filter((i) => i.level === "error"), warns = issues.filter((i) => i.level === "warn");
  const ok = isComplete(issues);
  const read = READINGS.filter((r) => (r.id === "DHB13" && sub?.id === "stalwart") || (r.id === "DHB14" && c.ancestry?.kind === "mixed") || (r.id === "DHB15" && sub?.id === "beastbound") || r.id === "DHB17" || (r.id === "DHB18" && !!arm) || (r.id === "BB1" && d.bareBones));
  return (
    <>
      <Intro eyebrow="One last look" title="Review">Check every choice. Each row has an Edit link back to its step.</Intro>
      {errs.length ? <div role="alert" data-testid="review-errors">{errs.map((i: Issue) => <Reason key={i.id + i.message} src={i.src}><b>{STEP_TITLES[i.step as StepId]?.long ?? i.step}: {i.message}</b> <Link className="linkish" href={`/builder/edit?c=${c.id}&step=${i.step}`}>Fix<span className="sr-only"> {i.message}</span></Link></Reason>)}</div> : null}
      {warns.map((i) => <Reason key={i.id + i.message} src={i.src}><b>Heads up. {i.message}</b></Reason>)}
      {issues.filter((i) => i.level === "info").map((i) => <p className="sh-note" key={i.id} data-testid="review-info">Note: {i.message} {i.src ? <Cite src={i.src} /> : null}</p>)}
      <ul className="opts hsg-opts review">
        {rows.map((r) => (
          <Row key={r.step} h="h2" name={r.label} meta={r.value}
            aside={<Link className="bbtn hsg-btn hsg-btn--ghost" href={`/builder/edit?c=${c.id}&step=${r.step}`}>Edit<span className="sr-only"> {r.label}</span></Link>} />
        ))}
      </ul>
      {c.customEntries.length ? <p className="sh-note">{c.customEntries.length} homebrew {c.customEntries.length === 1 ? "entry" : "entries"}: not from the book, changing no numbers.</p> : null}
      <GroupLabel>Our readings</GroupLabel>
      {read.map((r) => <Reading key={r.id} id={r.id} />)}
      {!ok ? <p className="sh-note" id="review-why">Fix the red items above, then use View sheet.</p> : null}
    </>
  );
}

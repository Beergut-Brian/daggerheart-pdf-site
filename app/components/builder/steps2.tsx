"use client";
import Link from "next/link";
import { useState } from "react";
import { ancestryFeatures } from "../../lib/builder/derive";
import { CARDS, getAncestry, getArmor, getCard, getClass, getCommunity, getQuestions, getSubclass, getWeapon } from "../../lib/builder/data";
import { core } from "../../lib/builder/cite";
import { MAX_EXPERIENCE_TEXT, MAX_HOMEBREW_TEXT, READINGS } from "../../lib/builder/rules";
import { homebrewIssues, isComplete, type StepId } from "../../lib/builder/validate";
import type { Character, Issue } from "../../lib/builder/types";
import { Check, Cite, Errors, FeatRow, Reading } from "./ui";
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
      <p className="group-label">Homebrew notes (optional)</p>
      <div className="opt-body" style={{ border: "1px dashed var(--color-text-dim)", borderRadius: "var(--radius-md)" }}>
        <p className="sh-note">Not from the book. Changes no numbers. Plain text, up to {MAX_HOMEBREW_TEXT} characters a note. Shown on the sheet as (Homebrew).</p>
        <Field id="hb-note" label="Note" value={hb} onChange={setHb} />
        <Errors issues={bad} />
        <button type="button" className="bbtn" disabled={!hb.trim() || bad.length > 0}
          onClick={() => { set((x) => ({ ...x, customEntries: [...x.customEntries, { id: `hb${Date.now().toString(36)}${x.customEntries.length}`, kind: "note", text: hb.trim(), homebrew: true }] })); setHb(""); }}>Add homebrew note</button>
        {notes.length ? (
          <ul className="opts">{notes.map((e) => (
            <li key={e.id} className="opt"><div className="saved-row">
              <div><h3 className="opt-name" style={{ margin: 0 }}>{e.text}</h3><p className="opt-facts">Note · Not from the book. Changes no numbers.</p></div>
              <div className="saved-actions"><span className="tag-hb">Homebrew</span>
                <button type="button" className="linkish" onClick={() => set((x) => ({ ...x, customEntries: x.customEntries.filter((y) => y.id !== e.id) }))}>Remove<span className="sr-only"> note {e.text}</span></button></div></div></li>))}</ul>
        ) : null}
      </div>
    </>
  );
}

/** Class questions with a free-text answer each. A player can swap a question for their own. */
function QaList({ c, set, kind }: { c: Character; set: StepProps["set"]; kind: "background" | "connections" }) {
  const qs = getQuestions(c.classId);
  const book = qs?.[kind] ?? [];
  const row = (x: Character, i: number) => x[kind][i] ?? { q: book[i], a: "" };
  const [own, setOwn] = useState<number[]>(() => c[kind].flatMap((r, i) => (book[i] !== undefined && r.q !== book[i] ? [i] : [])));
  const patch = (i: number, p: Partial<{ q: string; a: string }>) => set((x) => ({ ...x, [kind]: book.map((_, j) => (j === i ? { ...row(x, j), ...p } : row(x, j))) }));
  if (!qs) return <p className="sh-note">Pick a class first (step 1) and its questions appear here.</p>;
  return (
    <ul className="opts">
      {book.map((q, i) => {
        const r = row(c, i), mine = own.includes(i);
        return (
          <li key={i} className="opt"><div className="opt-body">
            {mine ? <Field id={`${kind}-q${i}`} label={`Your own question ${i + 1}`} value={r.q} max={160} onChange={(v) => patch(i, { q: v })} />
              : <p className="ftext" id={`${kind}-ql${i}`}>{q}</p>}
            <Field id={`${kind}-a${i}`} label={mine ? "Your answer" : `Your answer to question ${i + 1}`} area value={r.a} max={400} onChange={(v) => patch(i, { a: v })} />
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
      <h1 className="b-h1" id="step-h" tabIndex={-1}>Background</h1>
      <p className="b-intro">Say who your character is. Everything here is optional, and you can come back to it. <Cite src={core(19)} /></p>
      <Field id="name" label="Name" value={c.name} max={60} onChange={(v) => set((x) => ({ ...x, name: v }))} />
      <Field id="pronouns" label="Pronouns" value={c.pronouns} max={30} onChange={(v) => set((x) => ({ ...x, pronouns: v }))} />
      <Field id="description" label="Description" area value={c.description} max={300} onChange={(v) => set((x) => ({ ...x, description: v }))} />
      <p className="group-label">Background questions {q ? <Cite src={q.src} /> : null}</p>
      <p className="sh-note">Your class suggests these. Answer in a few words, or swap a question for your own.</p>
      <QaList c={c} set={set} kind="background" />
    </>
  );
}

/* ---------------- Step 7: Experiences ---------------- */
export function StepExperiences({ c, set, d, issues }: StepProps) {
  const clank = ancestryFeatures(c).some((f) => f.id === "purposeful-design");
  const pick = c.featureChoices["clank-experience"];
  const setText = (i: number, v: string) => set((x) => ({ ...x, experiences: i === 0 ? [{ text: v }, x.experiences[1]] : [x.experiences[0], { text: v }] }));
  const pickClank = (i: string) => set((x) => ({ ...x, featureChoices: { ...x.featureChoices, "clank-experience": i } }));
  const errs = issues.filter((i) => i.step === "experiences");
  return (
    <>
      <h1 className="b-h1" id="step-h" tabIndex={-1}>Experiences</h1>
      <p className="b-intro">Write two Experiences, each worth +2. An Experience is something specific from your past, a phrase or a trade, not a spell or an ability. <Cite src={core(20)} /></p>
      {[0, 1].map((i) => (
        <Field key={i} id={`exp-${i}`} label={`Experience ${i + 1} (${d.experiences[i].bonus >= 0 ? "+" : ""}${d.experiences[i].bonus})`} value={c.experiences[i].text} max={MAX_EXPERIENCE_TEXT}
          hint={`Up to ${MAX_EXPERIENCE_TEXT} characters.`} onChange={(v) => setText(i, v)} />
      ))}
      {clank ? (
        <div className="subq" role="radiogroup" aria-label="Clank: which Experience gets the extra +1">
          <h3>Clank: which Experience gets the extra +1?</h3>
          <ul className="subs" role="none">
            {[0, 1].map((i) => (
              <li key={i} className="bsub" role="radio" aria-checked={pick === String(i)} tabIndex={0} onClick={() => pickClank(String(i))} onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); pickClank(String(i)); } }}>
                <span className="radio" aria-hidden="true" /><div><b>Experience {i + 1}{c.experiences[i].text ? `: ${c.experiences[i].text}` : ""}</b></div><Cite src={core(53)} /></li>))}
          </ul>
        </div>
      ) : null}
      <Errors issues={errs.length ? errs.slice(0, 1) : []} />
    </>
  );
}

/* ---------------- Step 8: Domain cards ---------------- */
export function StepCards({ c, set, d }: StepProps) {
  const cls = getClass(c.classId);
  const want = d.domainCardCount;
  if (!cls) return (<><h1 className="b-h1" id="step-h" tabIndex={-1}>Domain cards</h1><p className="b-intro">Pick a class first (step 1); its two domains offer your cards.</p></>);
  const toggle = (id: string) => set((x) => ({ ...x, domainCardIds: x.domainCardIds.includes(id) ? x.domainCardIds.filter((y) => y !== id) : [...x.domainCardIds, id] }));
  return (
    <>
      <h1 className="b-h1" id="step-h" tabIndex={-1}>Domain cards</h1>
      <p className="b-intro">Pick {want} level 1 cards from your class&rsquo;s two domains, in any split. {want === 3 ? "School of Knowledge gets one extra card. " : ""}You have {c.domainCardIds.length} of {want}. <Cite src={core(21)} /></p>
      {c.domainCardIds.length >= want ? <p className="sh-note" role="status">You have all {want} cards. Untick one to pick a different card.</p> : null}
      {cls.domains.map((dom) => {
        const list = CARDS.filter((k) => k.domain === dom && k.level === 1);
        return (
          <div key={dom}>
            <p className="group-label">{cap(dom)}</p>
            <ul className="opts opts--grid" role="group" aria-label={`${cap(dom)} cards`}>
              {list.map((k) => {
                const on = c.domainCardIds.includes(k.id);
                return (
                  <Check key={k.id} id={k.id} name={k.name} book={k.book} src={k.src} checked={on} onToggle={() => toggle(k.id)}
                    blocked={!on && c.domainCardIds.length >= want}
                    facts={<>{cap(k.type)} · Level {k.level} · Recall {k.recall}</>}>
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
  return (
    <>
      <h1 className="b-h1" id="step-h" tabIndex={-1}>Connections</h1>
      <p className="b-intro">These questions are best answered with your party. Leave them blank and fill them in at the table. <Cite src={q?.src ?? core(21)} /></p>
      <QaList c={c} set={set} kind="connections" />
      <HomebrewNotes c={c} set={set} />
    </>
  );
}

/* ---------------- Review ---------------- */
export function Review({ c, d, issues }: StepProps) {
  const cls = getClass(c.classId), sub = getSubclass(c.subclassId), com = getCommunity(c.communityId), arm = getArmor(c.armorId);
  const anc = c.ancestry?.kind === "single" ? getAncestry(c.ancestry.id)?.name : c.ancestry?.kind === "mixed" ? `Mixed: ${getAncestry(c.ancestry.first)?.name ?? "?"} + ${getAncestry(c.ancestry.second)?.name ?? "?"}` : null;
  const none = "Not chosen yet";
  const rows: { step: StepId; label: string; value: string }[] = [
    { step: "class", label: "Class and subclass", value: cls ? `${cls.name}${sub ? `, ${sub.name}` : ""}` : none },
    { step: "heritage", label: "Heritage", value: [anc, com?.name].filter(Boolean).join(" · ") || none },
    { step: "traits", label: "Traits", value: Object.entries(d.traits).map(([t, v]) => `${cap(t)} ${v.base === null ? "–" : (v.base > 0 ? "+" : "") + v.base}`).join(", ") },
    { step: "numbers", label: "Numbers", value: `Evasion ${d.evasion}, HP ${d.hp}, Stress ${d.stress}, Hope ${d.hope}` },
    { step: "equipment", label: "Equipment", value: [getWeapon(c.primaryId)?.name, getWeapon(c.secondaryId)?.name, arm?.name ?? "no armor"].filter(Boolean).join(", ") },
    { step: "background", label: "Background", value: c.name.trim() || "Unnamed" },
    { step: "experiences", label: "Experiences", value: d.experiences.map((e) => `${e.text || "(blank)"} +${e.bonus}`).join(", ") },
    { step: "cards", label: "Domain cards", value: c.domainCardIds.map((i) => getCard(i)?.name).filter(Boolean).join(", ") || none },
    { step: "connections", label: "Connections", value: c.connections.some((r) => r.a.trim()) ? "Answered" : "Left for the table" },
  ];
  const errs = issues.filter((i) => i.level === "error"), warns = issues.filter((i) => i.level === "warn");
  const ok = isComplete(issues);
  const read = READINGS.filter((r) => (r.id === "DHB13" && sub?.id === "stalwart") || (r.id === "DHB14" && c.ancestry?.kind === "mixed") || (r.id === "DHB15" && sub?.id === "beastbound") || r.id === "DHB17" || (r.id === "DHB18" && !!arm));
  return (
    <>
      <h1 className="b-h1" id="step-h" tabIndex={-1}>Review</h1>
      <p className="b-intro">Check every choice. Each row has an Edit link back to its step.</p>
      {errs.length ? <div role="alert" data-testid="review-errors">{errs.map((i: Issue) => <div className="err" key={i.id + i.message}><p><b>{STEP_TITLES[i.step as StepId]?.long ?? i.step}: {i.message}</b></p>{i.src ? <Cite src={i.src} /> : null}<Link className="linkish" href={`/builder/edit?c=${c.id}&step=${i.step}`}>Fix<span className="sr-only"> {i.message}</span></Link></div>)}</div> : null}
      {warns.map((i) => <div className="err" key={i.id + i.message}><p><b>Heads up. {i.message}</b></p>{i.src ? <Cite src={i.src} /> : null}</div>)}
      <ul className="opts review" style={{ marginTop: "var(--space-4)" }}>
        {rows.map((r) => (
          <li key={r.step} className="opt"><div className="saved-row">
            <div><h2 className="opt-name" style={{ margin: 0 }}>{r.label}</h2><p className="opt-facts">{r.value}</p></div>
            <Link className="bbtn bbtn--quiet" href={`/builder/edit?c=${c.id}&step=${r.step}`}>Edit<span className="sr-only"> {r.label}</span></Link></div></li>
        ))}
      </ul>
      {c.customEntries.length ? <p className="sh-note">{c.customEntries.length} homebrew {c.customEntries.length === 1 ? "entry" : "entries"}: not from the book, changing no numbers.</p> : null}
      <p className="group-label">Our readings</p>
      {read.map((r) => <Reading key={r.id} id={r.id} />)}
      {!ok ? <p className="sh-note" id="review-why">Fix the red items above, then use View sheet.</p> : null}
    </>
  );
}

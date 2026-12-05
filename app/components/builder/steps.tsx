"use client";
import { useState } from "react";
import { ancestryFeatures } from "../../lib/builder/derive";
import { ANCESTRIES, CLASSES, COMMUNITIES, ARMORS, getAncestry, getClass, getCommunity, getSubclass, subclassesOf, tier1Weapons, WEAPONS } from "../../lib/builder/data";
import { core } from "../../lib/builder/cite";
import { COMBAT_TRAINING, ELEMENTS, ELEMENT_SRC, GOLD_SRC, GOLD_UNITS, MAX_HOMEBREW_TEXT, TRAITS, TRAIT_VERBS } from "../../lib/builder/rules";
import { homebrewIssues, type StepId } from "../../lib/builder/validate";
import type { AncestryRec, Character, Derived, Issue, Trait, WeaponRec } from "../../lib/builder/types";
import { Cite, Errors, Feat, FeatRow, Group, Opt, Reading, tabFor, BookTag, arrowFocus } from "./ui";

export interface StepProps { c: Character; set: (f: (c: Character) => Character) => void; d: Derived; issues: Issue[] }
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const domainName = (s: string) => cap(s);
const CLASS_CHOICE_KEYS = ["element", "patron-name", "patron-sphere", "stances", "companion-name", "companion-kind"];

function Field({ label, value, onChange, hint, max, id }: { label: string; value: string; onChange: (v: string) => void; hint?: string; max?: number; id: string }) {
  return (
    <label className="fld" htmlFor={id}><span className="feat-k">{label}</span>
      <input id={id} className="inp" type="text" value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} aria-describedby={hint ? `${id}-h` : undefined} />
      {hint ? <span className="sh-note" id={`${id}-h`}>{hint}</span> : null}</label>
  );
}

/* ---------------- Step 1: class and subclass ---------------- */
export function StepClass({ c, set }: StepProps) {
  const pickClass = (id: string) => set((x) => {
    if (x.classId === id) return x;
    const fc = { ...x.featureChoices }; for (const k of CLASS_CHOICE_KEYS) delete fc[k];
    return { ...x, classId: id, subclassId: null, featureChoices: fc, domainCardIds: [], classItem: null, background: [], connections: [] };
  });
  const setFc = (k: string, v: string | string[]) => set((x) => ({ ...x, featureChoices: { ...x.featureChoices, [k]: v } }));
  const fc = c.featureChoices, str = (k: string) => (typeof fc[k] === "string" ? (fc[k] as string) : "");
  const sub = getSubclass(c.subclassId);
  const groups = [{ label: "Core Rulebook", list: CLASSES.filter((k) => k.book === "core") }, { label: "Hope & Fear", list: CLASSES.filter((k) => k.book !== "core") }];
  return (
    <>
      <h1 className="b-h1" id="step-h" tabIndex={-1}>Choose a class</h1>
      <p className="b-intro">Your class sets your two domains, your starting Evasion and Hit Points, and your class features. Then pick one of its two subclasses. <Cite src={core(13)} /></p>
      {groups.map((g) => {
        const ids = g.list.map((k) => k.id), tab = tabFor(ids, ids.includes(c.classId ?? "") ? c.classId : null);
        return (
          <div key={g.label}>
            <p className="group-label">{g.label}</p>
            <Group label={g.label} grid>
              {g.list.map((k) => {
                const checked = c.classId === k.id, subs = subclassesOf(k.id);
                return (
                  <Opt key={k.id} id={k.id} name={k.name} book={k.book} wide src={k.src} checked={checked} tab={tab(k.id)} onPick={() => pickClass(k.id)}
                    facts={<><b>Evasion {k.evasion}</b> · <b>HP {k.hp}</b> · {k.domains.map(domainName).join(" + ")}</>}>
                    <Feat k="Hope feature"><FeatRow name={k.hopeFeature.name} text={k.hopeFeature.summary} /></Feat>
                    <Feat k="Class features">{k.classFeatures.map((f) => <FeatRow key={f.id} name={f.name} text={f.summary} />)}</Feat>
                    <Feat k="Class items (pick one in Equipment)"><FeatRow text={`${cap(k.classItems[0])}, or ${k.classItems[1]}.`} /></Feat>
                    <div className="subq" role="radiogroup" aria-label={`${k.name} subclass`}>
                      <h3>Choose a subclass</h3>
                      <ul className="subs" role="none">
                        {subs.map((s, i) => (
                          <li key={s.id} className="bsub bsub--cite" role="none" data-sub={s.id} data-checked={c.subclassId === s.id}
                            onClick={(e) => { if (!(e.target as HTMLElement).closest("a")) set((x) => ({ ...x, subclassId: s.id })); }}>
                            <div className="bsub-main" role="radio" aria-checked={c.subclassId === s.id} tabIndex={c.subclassId === s.id || (!c.subclassId && i === 0) ? 0 : -1} aria-labelledby={`s-${s.id}`}
                              onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); set((x) => ({ ...x, subclassId: s.id })); } else arrowFocus(e); }}>
                              <span className="radio" aria-hidden="true" />
                              <div><b id={`s-${s.id}`}>{s.name}{s.book === "hope-and-fear" ? <> <BookTag book={s.book} /></> : null}</b><span className="s">Spellcast: {s.spellcastTrait ? cap(s.spellcastTrait) : "none"} · {s.foundation.map((f) => f.name).join(", ")}</span></div>
                            </div>
                            <Cite src={s.src} />
                          </li>
                        ))}
                      </ul>
                    </div>
                    {sub && sub.classId === k.id ? <SubDetails sub={sub} c={c} setFc={setFc} str={str} /> : null}
                  </Opt>
                );
              })}
            </Group>
          </div>
        );
      })}
    </>
  );
}

function SubDetails({ sub, c, setFc, str }: { sub: NonNullable<ReturnType<typeof getSubclass>>; c: Character; setFc: (k: string, v: string | string[]) => void; str: (k: string) => string }) {
  const cls = getClass(c.classId)!;
  const stances = Array.isArray(c.featureChoices.stances) ? (c.featureChoices.stances as string[]) : [];
  return (
    <>
      <Feat k={`${sub.name}, foundation`}>{sub.foundation.map((f) => <FeatRow key={f.id} name={f.name} text={f.summary} src={f.src} />)}</Feat>
      {sub.id === "stalwart" ? <Reading id="DHB13" /> : null}
      {sub.id === "elemental-origin" ? (
        <div className="subq" role="radiogroup" aria-label="Element"><h3>Choose your element</h3>
          <ul className="subs" role="none">{ELEMENTS.map((el) => (
            <li key={el} className="bsub bsub--cite" role="none" data-checked={str("element") === el} onClick={(e) => { if (!(e.target as HTMLElement).closest("a")) setFc("element", el); }}>
              <div className="bsub-main" role="radio" aria-checked={str("element") === el} tabIndex={0} onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); setFc("element", el); } }}>
                <span className="radio" aria-hidden="true" /><div><b>{cap(el)}</b></div></div><Cite src={ELEMENT_SRC} /></li>))}</ul></div>
      ) : null}
      {cls.id === "warlock" ? (
        <>
          <Feat k="Your patron"><FeatRow text={`Name your patron and settle its sphere of influence. You start with ${cls.patron?.startingFavor ?? 3} Favor and a ${cls.patron?.patronDie ?? "d6"} Patron Die.`} src={cls.classFeatures[0].src} /></Feat>
          <Field id="patron-name" label="Patron's name" value={str("patron-name")} onChange={(v) => setFc("patron-name", v)} max={60} />
          <label className="fld" htmlFor="patron-sphere"><span className="feat-k">Sphere of influence</span>
            <select id="patron-sphere" className="inp" value={(cls.patron?.spheres ?? []).includes(str("patron-sphere")) ? str("patron-sphere") : str("patron-sphere") ? "__custom" : ""} onChange={(e) => setFc("patron-sphere", e.target.value === "__custom" ? " " : e.target.value)}>
              <option value="">Choose…</option>{(cls.patron?.spheres ?? []).map((s) => <option key={s} value={s}>{s}</option>)}<option value="__custom">Write my own</option></select></label>
          {str("patron-sphere") && !(cls.patron?.spheres ?? []).includes(str("patron-sphere")) ? <Field id="patron-sphere-own" label="Your own sphere" value={str("patron-sphere").trim()} onChange={(v) => setFc("patron-sphere", v || " ")} max={40} /> : null}
        </>
      ) : null}
      {sub.stanceChoice && sub.stances ? (
        <fieldset className="subq"><legend><h3>Choose {sub.stanceChoice.count} Tier 1 stances</h3></legend>
          <ul className="subs" role="none">{sub.stances.filter((s) => s.tier === sub.stanceChoice!.tier).map((s) => {
            const on = stances.includes(s.id), full = !on && stances.length >= sub.stanceChoice!.count;
            return (<li key={s.id} className="bsub"><input id={`st-${s.id}`} type="checkbox" checked={on} disabled={full} onChange={() => setFc("stances", on ? stances.filter((x) => x !== s.id) : [...stances, s.id])} />
              <label htmlFor={`st-${s.id}`}><b>{s.name}</b><span className="s">{s.summary}</span></label><Cite src={s.src} /></li>);
          })}</ul></fieldset>
      ) : null}
      {sub.id === "beastbound" ? (
        <>
          <Feat k="Your companion"><FeatRow text="Note your companion's name and kind. The full companion sheet comes with level-up." src={sub.src} /></Feat>
          <Field id="comp-name" label="Companion's name" value={str("companion-name")} onChange={(v) => setFc("companion-name", v)} max={60} />
          <Field id="comp-kind" label="Companion's kind" value={str("companion-kind")} onChange={(v) => setFc("companion-kind", v)} max={60} />
          <Reading id="DHB15" />
        </>
      ) : null}
    </>
  );
}

/* ---------------- Step 2: heritage ---------------- */
export function StepHeritage({ c, set }: StepProps) {
  const mixed = c.ancestry?.kind === "mixed";
  const [mode, setMode] = useState<"single" | "mixed">(mixed ? "mixed" : "single");
  const setFc = (k: string, v: string | string[]) => set((x) => ({ ...x, featureChoices: { ...x.featureChoices, [k]: v } }));
  const str = (k: string) => (typeof c.featureChoices[k] === "string" ? (c.featureChoices[k] as string) : "");
  const single = c.ancestry?.kind === "single" ? c.ancestry.id : null;
  const feats = ancestryFeatures(c);
  const hasBreath = feats.some((f) => f.id === "elemental-breath");
  const mx = c.ancestry?.kind === "mixed" ? c.ancestry : null;
  const sayings = Array.isArray(c.featureChoices["orderborne-sayings"]) ? (c.featureChoices["orderborne-sayings"] as string[]) : ["", "", ""];
  const setMode2 = (m: "single" | "mixed") => { setMode(m); set((x) => ({ ...x, ancestry: m === "single" ? null : { kind: "mixed", label: "", first: "", second: "" } })); };
  const groups = (list: AncestryRec[]) => [{ label: "Core Rulebook", list: list.filter((a) => a.book === "core") }, { label: "Hope & Fear", list: list.filter((a) => a.book !== "core") }];
  const comTab = tabFor(COMMUNITIES.map((k) => k.id), c.communityId);
  return (
    <>
      <h1 className="b-h1" id="step-h" tabIndex={-1}>Heritage</h1>
      <p className="b-intro">Your heritage is an ancestry and a community. An ancestry gives you two features; a community gives you one. <Cite src={core(16)} /></p>

      <p className="group-label">Ancestry</p>
      <div className="subq" role="radiogroup" aria-label="Ancestry kind">
        <ul className="subs" role="none">
          {(["single", "mixed"] as const).map((m) => (
            <li key={m} className="bsub bsub--cite" role="none" data-checked={mode === m} onClick={(e) => { if (!(e.target as HTMLElement).closest("a")) setMode2(m); }}>
              <div className="bsub-main" role="radio" aria-checked={mode === m} tabIndex={0} onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); setMode2(m); } }}>
                <span className="radio" aria-hidden="true" /><div><b>{m === "single" ? "One ancestry" : "Mixed ancestry"}</b><span className="s">{m === "single" ? "Both features of one ancestry" : "One feature from each of two ancestries"}</span></div></div>{m === "mixed" ? <Cite src={core(71)} /> : null}</li>
          ))}
        </ul>
      </div>

      {mode === "single" ? groups(ANCESTRIES).map((g) => (
        <div key={g.label}><p className="group-label">{g.label}</p>
          <Group label={`${g.label} ancestries`} grid>
            {g.list.map((a) => (
              <Opt key={a.id} id={`a-${a.id}`} name={a.name} book={a.book} wide src={a.src} checked={single === a.id} tab={tabFor(g.list.map((i) => `a-${i.id}`), single && g.list.some((i) => i.id === single) ? `a-${single}` : null)(`a-${a.id}`)}
                onPick={() => set((x) => ({ ...x, ancestry: { kind: "single", id: a.id } }))} facts={a.features.map((f) => f.name).join(" · ")}>
                {a.features.map((f) => <FeatRow key={f.id} name={f.name} text={f.summary} />)}
              </Opt>
            ))}
          </Group></div>
      )) : (
        <div className="opt-body" style={{ border: "1px solid var(--color-line-strong)", borderRadius: "var(--radius-md)" }}>
          <Field id="mix-label" label="Your heritage's name" value={mx?.label ?? ""} max={60} hint="For example a hyphenated pair, or a name of your own."
            onChange={(v) => set((x) => ({ ...x, ancestry: { kind: "mixed", label: v, first: mx?.first ?? "", second: mx?.second ?? "" } }))} />
          {(["first", "second"] as const).map((slot, i) => {
            const rec = getAncestry(mx?.[slot]);
            return (
              <div key={slot} className="fld">
                <label htmlFor={`mix-${slot}`} className="feat-k">{i === 0 ? "First feature, from" : "Second feature, from"}</label>
                <select id={`mix-${slot}`} className="inp" value={mx?.[slot] ?? ""} onChange={(e) => set((x) => ({ ...x, ancestry: { kind: "mixed", label: mx?.label ?? "", first: mx?.first ?? "", second: mx?.second ?? "", [slot]: e.target.value } }))}>
                  <option value="">Choose an ancestry…</option>
                  {ANCESTRIES.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.features[i].name}){a.book !== "core" ? " · H&F" : ""}</option>)}
                </select>
                {rec ? <FeatRow name={rec.features[i].name} text={rec.features[i].summary} src={rec.src} /> : null}
              </div>
            );
          })}
          <Reading id="DHB14" />
        </div>
      )}
      {hasBreath ? <Field id="drakona-el" label="Elemental Breath: your element" value={str("drakona-element")} onChange={(v) => setFc("drakona-element", v)} max={30} /> : null}
      {feats.some((f) => f.id === "purposeful-design") ? <p className="sh-note">Clank: you choose which Experience gets the extra +1 in the Experiences step.</p> : null}

      <p className="group-label">Community</p>
      <Group label="Community" grid>
        {COMMUNITIES.map((k) => (
          <Opt key={k.id} id={`c-${k.id}`} name={k.name} book={k.book} wide src={k.src} checked={c.communityId === k.id} tab={comTab(k.id) && true} onPick={() => set((x) => ({ ...x, communityId: k.id }))} facts={k.feature.name}>
            <FeatRow name={k.feature.name} text={k.feature.summary} />
            {k.id === "orderborne" ? (
              <div className="feat"><span className="feat-k">Your three sayings</span>
                {[0, 1, 2].map((i) => (
                  <input key={i} className="inp" aria-label={`Saying ${i + 1}`} type="text" maxLength={80} value={sayings[i] ?? ""} onChange={(e) => { const n = [...sayings, "", "", ""].slice(0, 3); n[i] = e.target.value; setFc("orderborne-sayings", n); }} />))}</div>
            ) : null}
            {k.id === "wanderborne" ? <p className="sh-note">A Nomadic Pack is added to your inventory.</p> : null}
          </Opt>
        ))}
      </Group>
    </>
  );
}

/* ---------------- Step 3: traits ---------------- */
export function StepTraits({ c, set, d }: StepProps) {
  const [sel, setSel] = useState<number | null>(null);
  const pool = [2, 1, 1, 0, 0, -1];
  const used = TRAITS.map((t) => c.traits[t]).filter((v): v is number => v !== null);
  const remaining = [...pool]; for (const v of used) { const i = remaining.indexOf(v); if (i >= 0) remaining.splice(i, 1); }
  const fmt = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");
  const click = (t: Trait) => {
    const cur = c.traits[t];
    if (sel !== null) { set((x) => ({ ...x, traits: { ...x.traits, [t]: sel } })); setSel(null); }
    else if (cur !== null) set((x) => ({ ...x, traits: { ...x.traits, [t]: null } }));
  };
  const shown = Array.from(new Set(remaining));
  return (
    <>
      <h1 className="b-h1" id="step-h" tabIndex={-1}>Assign traits</h1>
      <p className="b-intro">Give each of the six traits one of these values: +2, +1, +1, 0, 0, −1. Tap a value, then tap a trait. Tap a filled trait to clear it. <Cite src={core(17)} /></p>
      <p className="group-label">Values left</p>
      <div role="group" aria-label="Values left to assign" style={{ display: "flex", gap: "var(--space-2)", flexWrap: "wrap", minHeight: "2.75rem" }}>
        {shown.length === 0 ? <span className="sh-note">All six values are placed.</span> : shown.map((v) => (
          <button key={v} type="button" className={`bbtn${sel === v ? " bbtn--light" : ""}`} aria-pressed={sel === v} onClick={() => setSel(sel === v ? null : v)} data-val={v}>
            {fmt(v)}{remaining.filter((x) => x === v).length > 1 ? ` ×${remaining.filter((x) => x === v).length}` : ""}</button>))}
      </div>
      <p className="group-label">Traits</p>
      <ul className="opts opts--grid">
        {TRAITS.map((t) => {
          const e = d.traits[t], cur = c.traits[t];
          return (
            <li key={t} className="opt"><div className="opt-head" style={{ gridTemplateAreas: "none", gridTemplateColumns: "minmax(0,1fr) auto" }}>
              <div style={{ display: "block" }}><h3 className="opt-name">{cap(t)}</h3><p className="opt-facts">{TRAIT_VERBS[t]}</p>
                {cur !== null && e.effective !== cur ? <p className="opt-facts">With your gear: <b>{fmt(e.effective ?? 0)}</b></p> : null}</div>
              <button type="button" className={`bbtn${cur !== null ? " bbtn--light" : ""}`} onClick={() => click(t)} aria-label={cur === null ? (sel === null ? `${cap(t)}: not set` : `Set ${cap(t)} to ${fmt(sel)}`) : `${cap(t)} is ${fmt(cur)}. ${sel === null ? "Clear it" : `Replace with ${fmt(sel)}`}`}
                disabled={cur === null && sel === null} data-trait={t}>{cur === null ? (sel === null ? "–" : `Set ${fmt(sel)}`) : fmt(cur)}</button>
            </div></li>
          );
        })}
      </ul>
    </>
  );
}

/* ---------------- Step 4: derived numbers ---------------- */
export function StepNumbers({ c, d }: StepProps) {
  const [open, setOpen] = useState<string | null>("evasion");
  const rows: { k: keyof Derived["why"]; label: string; v: string }[] = [
    { k: "evasion", label: "Evasion", v: String(d.evasion) }, { k: "hp", label: "Hit Points", v: String(d.hp) }, { k: "stress", label: "Stress", v: String(d.stress) }, { k: "hope", label: "Hope", v: `${d.hope} of ${d.hopeMax}` },
  ];
  return (
    <>
      <h1 className="b-h1" id="step-h" tabIndex={-1}>Your numbers</h1>
      <p className="b-intro">These come from your class, ancestry and subclass. Nothing to choose here: tap “why?” to see how each was worked out. Armor and thresholds appear after Equipment. <Cite src={core(18)} /></p>
      <ul className="opts">
        {rows.map((r) => (
          <li key={r.k} className="opt"><div className="opt-head" style={{ gridTemplateAreas: "none", gridTemplateColumns: "minmax(0,1fr) auto" }}>
            <div style={{ display: "block" }}><h2 className="opt-name" style={{ margin: 0 }}>{r.label}</h2></div>
            <div className="opt-side" style={{ flexDirection: "row", alignItems: "center" }}><span className="v" style={{ fontSize: "var(--text-lead)", fontWeight: "var(--weight-semibold)" }} data-stat={r.k}>{r.v}</span>
              <button type="button" className="why" aria-expanded={open === r.k} aria-label={`Why is ${r.label} ${r.v}?`} onClick={() => setOpen(open === r.k ? null : r.k)}>why?</button></div></div>
            {open === r.k ? <div className="opt-body"><WhyRows rows={d.why[r.k]} total={r.v} /></div> : null}
          </li>
        ))}
        <li className="opt"><div className="opt-head" style={{ gridTemplateAreas: "none", gridTemplateColumns: "minmax(0,1fr) auto" }}>
          <div style={{ display: "block" }}><h2 className="opt-name" style={{ margin: 0 }}>Proficiency</h2></div>
          <div className="opt-side"><span className="v" data-stat="proficiency">{d.proficiency}</span><Cite src={core(18)} /></div></div></li>
      </ul>
      {c.subclassId === "stalwart" ? <div style={{ marginTop: "var(--space-4)" }}><Reading id="DHB13" /></div> : null}
    </>
  );
}

export function WhyRows({ rows, total }: { rows: Derived["why"]["evasion"]; total: string }) {
  return (
    <ul className="whyrows">
      {rows.map((r, i) => (<li key={i}><span className="n">{r.value}</span><span>{r.label}</span>{r.src ? <Cite src={r.src} /> : <span />}</li>))}
      <li className="total"><span className="n">{total}</span><span>Total</span><span /></li>
    </ul>
  );
}

/* ---------------- Step 5: equipment ---------------- */
const rangeName = (r: string) => ({ veryClose: "Very Close" } as Record<string, string>)[r] ?? cap(r);
const dmg = (w: WeaponRec) => `${w.damage.dice}${w.damage.mod ? `+${w.damage.mod}` : ""} ${w.damage.type === "mag" ? "magic" : "physical"}`;

export function StepEquipment({ c, set, d }: StepProps) {
  const cls = getClass(c.classId);
  const warrior = cls?.id === COMBAT_TRAINING.classId;
  const setFc = (k: string, v: string) => set((x) => ({ ...x, featureChoices: { ...x.featureChoices, [k]: v } }));
  const primaries = tier1Weapons().filter((w) => w.slot !== "secondary"), secondaries = tier1Weapons().filter((w) => w.slot === "secondary");
  const primary = WEAPONS.find((w) => w.id === c.primaryId);
  const [hb, setHb] = useState("");
  const magicBlock = (w: WeaponRec) => ((w.category === "magic" || w.trait === "spellcast") && !d.spellcastTrait ? `Your subclass has no Spellcast trait, so you can't use a magic weapon.` : undefined);
  const view = (w: WeaponRec) => d.weapons.find((x) => x.rec?.id === w.id);
  const wFacts = (w: WeaponRec) => <><b>{cap(w.trait === "spellcast" ? "Spellcast" : w.trait)} · {rangeName(w.range)}</b> · {dmg(w)} · {w.burden === 2 ? "Two-handed" : "One-handed"}{w.effects.length ? ` · ${w.feature?.summary}` : ""}</>;
  const wBody = (w: WeaponRec) => (
    <>
      <Feat k="Your damage roll"><FeatRow name={view(w)?.damage ?? ""} text={`Proficiency ${d.proficiency} × ${w.damage.dice}${w.damage.mod ? `, plus ${w.damage.mod}. The flat bonus is not multiplied.` : "."}`} src={core(113)} /></Feat>
      <Feat k="Feature">{w.feature ? <FeatRow name={w.feature.name} text={w.feature.summary} /> : <FeatRow text="None." />}</Feat>
      {w.slot === "wheelchair" ? <p className="sh-note">A combat wheelchair counts as your primary weapon.</p> : null}
    </>
  );
  const none = (id: string, label: string, checked: boolean, pick: () => void, tab: boolean, note: string) => (
    <li className="opt" role="none" data-opt={id} data-checked={checked} onClick={pick}>
      <div className="opt-head">
        <div className="opt-main" role="radio" aria-checked={checked} tabIndex={tab ? 0 : -1} aria-labelledby={`o-${id}`} onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); pick(); } else arrowFocus(e); }}>
          <span className="radio" aria-hidden="true" /><h3 className="opt-name" id={`o-${id}`}>{label}</h3><p className="opt-facts">{note}</p>
        </div>
      </div>
    </li>
  );
  const pIds = primaries.map((w) => w.id), tabP = tabFor(cls?.grantedWeapon ? ["none-p", ...pIds] : pIds, c.primaryId ?? (cls?.grantedWeapon ? "none-p" : null));
  const sIds = secondaries.map((w) => w.id), tabS = tabFor(["none-s", ...sIds], c.secondaryId ?? "none-s");
  const aIds = ARMORS.filter((a) => a.tier === 1).map((a) => a.id), tabA = tabFor(["none-a", ...aIds], c.armorId ?? "none-a");
  const hasTraitChoice = !!cls?.grantedWeapon && !c.primaryId && !c.secondaryId;
  return (
    <>
      <h1 className="b-h1" id="step-h" tabIndex={-1}>Starting equipment</h1>
      <p className="b-intro">Take one two-handed primary weapon, or one one-handed primary and one one-handed secondary. Then one armor, a potion and one of your class items. <Cite src={core(18)} /></p>

      <p className="group-label">Primary weapon</p>
      <Group label="Primary weapon" grid>
        {cls?.grantedWeapon ? none("none-p", "No weapon", !c.primaryId, () => set((x) => ({ ...x, primaryId: null, secondaryId: null })), tabP("none-p"), `Use ${cls.grantedWeapon.name}: d8+d6 physical, +1 Evasion while it is your only weapon.`) : null}
        {primaries.map((w) => (
          <Opt key={w.id} id={w.id} name={w.name} book={w.book} src={w.src} wide checked={c.primaryId === w.id} tab={tabP(w.id)} blocked={magicBlock(w)} facts={wFacts(w)}
            onPick={() => set((x) => ({ ...x, primaryId: w.id, secondaryId: w.burden === 2 && !warrior ? null : x.secondaryId }))}>{wBody(w)}</Opt>
        ))}
      </Group>

      <p className="group-label">Secondary weapon (optional)</p>
      <Group label="Secondary weapon" grid>
        {none("none-s", "No secondary", !c.secondaryId, () => set((x) => ({ ...x, secondaryId: null })), tabS("none-s"), "Leave the off hand free.")}
        {secondaries.map((w) => {
          const blocked = !c.primaryId ? "Pick a primary weapon first." : primary && primary.burden === 2 && !warrior ? `Both hands are in use. The ${primary.name} is two-handed, so you can't add a secondary weapon.` : magicBlock(w);
          return <Opt key={w.id} id={w.id} name={w.name} book={w.book} src={w.src} wide checked={c.secondaryId === w.id} tab={tabS(w.id)} blocked={blocked} facts={wFacts(w)} onPick={() => set((x) => ({ ...x, secondaryId: w.id }))}>{wBody(w)}</Opt>;
        })}
      </Group>
      {warrior ? <p className="sh-note">Warrior: Combat Training ignores burden when you equip weapons, so any pairing is allowed. <Cite src={COMBAT_TRAINING.src} /></p> : null}
      {hasTraitChoice ? (
        <div className="subq" role="radiogroup" aria-label="Brawler's Strike trait"><h3>Brawler’s Strike: choose its trait</h3>
          <ul className="subs" role="none">{TRAITS.map((t) => (
            <li key={t} className="bsub" role="radio" aria-checked={c.featureChoices["brawler-trait"] === t} tabIndex={0} onClick={() => setFc("brawler-trait", t)} onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); setFc("brawler-trait", t); } }}>
              <span className="radio" aria-hidden="true" /><div><b>{cap(t)}</b></div><Cite src={cls!.classFeatures[0].src} /></li>))}</ul></div>
      ) : null}

      <p className="group-label">Armor</p>
      <Group label="Armor" grid>
        {none("none-a", "No armor", !c.armorId, () => set((x) => ({ ...x, armorId: null })), tabA("none-a"), "Major threshold = level, Severe = 2 × level, Armor Score 0. The book says to pick one.")}
        {ARMORS.filter((a) => a.tier === 1).map((a) => (
          <Opt key={a.id} id={a.id} name={a.name} book={a.book} src={a.src} wide checked={c.armorId === a.id} tab={tabA(a.id)} onPick={() => set((x) => ({ ...x, armorId: a.id }))}
            facts={<><b>Thresholds {a.baseThresholds.major} / {a.baseThresholds.severe}</b> · Armor Score {a.baseScore}{a.feature ? ` · ${a.feature.name}` : ""}</>}>
            <Feat k="Feature">{a.feature ? <FeatRow name={a.feature.name} text={a.feature.summary} /> : <FeatRow text="None." />}</Feat>
            <Feat k="With your level"><FeatRow text={`Thresholds ${a.baseThresholds.major + 1} / ${a.baseThresholds.severe + 1} at level 1.`} src={core(114)} /></Feat>
          </Opt>
        ))}
      </Group>

      <p className="group-label">Potion</p>
      <Group label="Potion">
        {([["health", "Minor Health Potion", "Clears Hit Points: roll a d4."], ["stamina", "Minor Stamina Potion", "Clears Stress: roll a d4."]] as const).map(([id, name, note]) => (
          <Opt key={id} id={`potion-${id}`} name={name} src={core(19)} checked={c.potion === id} tab={tabFor(["potion-health", "potion-stamina"], c.potion ? `potion-${c.potion}` : null)(`potion-${id}`)} onPick={() => set((x) => ({ ...x, potion: id }))} facts={note} />
        ))}
      </Group>
      <p className="group-label">Class item</p>
      <Group label="Class item">
        {cls ? cls.classItems.map((it, i) => (
          <Opt key={i} id={`item-${i}`} name={cap(it)} src={cls.src} checked={c.classItem === i} tab={tabFor(["item-0", "item-1"], c.classItem === null ? null : `item-${c.classItem}`)(`item-${i}`)} onPick={() => set((x) => ({ ...x, classItem: i as 0 | 1 }))} facts={`${cls.name} class item`} />
        )) : <p className="sh-note">Pick a class first.</p>}
      </Group>

      <p className="group-label">Also in your pack</p>
      <div className="opt-body" style={{ border: "1px solid var(--color-line-strong)", borderRadius: "var(--radius-md)" }}>
        <FeatRow text="A torch, 50 feet of rope, basic supplies and a handful of gold." src={core(19)} />
        {c.communityId === "wanderborne" ? <FeatRow name="Nomadic Pack" text="From your community." src={getCommunity("wanderborne")!.feature.src} /> : null}
        <Field id="gold" label="Gold" value={c.gold} max={40} onChange={(v) => set((x) => ({ ...x, gold: v }))} hint={`The book gives no number for the handful, so write what you have. ${GOLD_UNITS}.`} />
        <Reading id="DHB17" />
        <p className="sh-note">Gold units: <Cite src={GOLD_SRC} /></p>
        <Field id="focus" label="What you carry your spells in (optional)" value={c.spellFocus} max={60} onChange={(v) => set((x) => ({ ...x, spellFocus: v }))} />
      </div>

      <p className="group-label">Homebrew item (optional)</p>
      <div className="opt-body" style={{ border: "1px dashed var(--color-text-dim)", borderRadius: "var(--radius-md)" }}>
        <p className="sh-note">Not from the book. Changes no numbers. Plain text, up to {MAX_HOMEBREW_TEXT} characters.</p>
        <Field id="hb-item" label="Item or note" value={hb} onChange={setHb} />
        {(() => { const bad = hb ? homebrewIssues([{ id: "x", kind: "item", text: hb, homebrew: true }]) : []; return <>
          <Errors issues={bad} />
          <button type="button" className="bbtn" disabled={!hb.trim() || bad.length > 0} onClick={() => { set((x) => ({ ...x, customEntries: [...x.customEntries, { id: `hb${Date.now().toString(36)}`, kind: "item", text: hb.trim(), homebrew: true }] })); setHb(""); }}>Add homebrew item</button></>; })()}
        {c.customEntries.filter((e) => e.kind === "item").length ? (
          <ul className="opts">{c.customEntries.filter((e) => e.kind === "item").map((e) => (
            <li key={e.id} className="opt"><div className="opt-head" style={{ gridTemplateAreas: "none", gridTemplateColumns: "minmax(0,1fr) auto" }}>
              <div style={{ display: "block" }}><h3 className="opt-name">{e.text}</h3><p className="opt-facts">Inventory item · Not from the book. Changes no numbers.</p></div>
              <div className="opt-side"><span className="tag-hb">Homebrew</span><button type="button" className="linkish" onClick={() => set((x) => ({ ...x, customEntries: x.customEntries.filter((y) => y.id !== e.id) }))}>Remove<span className="sr-only"> {e.text}</span></button></div></div></li>))}</ul>
        ) : null}
      </div>
    </>
  );
}

export const STEP_TITLES: Record<StepId, { short: string; long: string }> = {
  class: { short: "Class", long: "Class & subclass" }, heritage: { short: "Heritage", long: "Heritage" }, traits: { short: "Traits", long: "Traits" },
  numbers: { short: "Numbers", long: "Your numbers" }, equipment: { short: "Equipment", long: "Equipment" }, background: { short: "Background", long: "Background" },
  experiences: { short: "Experiences", long: "Experiences" }, cards: { short: "Domain cards", long: "Domain cards" }, connections: { short: "Connections", long: "Connections" },
};

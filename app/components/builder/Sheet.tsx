"use client";
import type { ReactNode } from "react";
import { ancestryFeatures } from "../../lib/builder/derive";
import { getAncestry, getCard, getClass, getCommunity, getQuestions, getSubclass, getArmor } from "../../lib/builder/data";
import { core } from "../../lib/builder/cite";
import { GOLD_SRC, TRAITS, TRAIT_VERBS } from "../../lib/builder/rules";
import type { Character, Derived, Src } from "../../lib/builder/types";
import { Cite } from "./ui";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const sg = (n: number) => (n < 0 ? `−${-n}` : n > 0 ? `+${n}` : "0");
const Slots = ({ n, on = 0, round, label }: { n: number; on?: number; round?: boolean; label: string }) => (
  <ul className={`slots${round ? " round" : ""}`} aria-label={label}>{Array.from({ length: n }, (_, i) => <li key={i} className={i < on ? "on" : ""} />)}</ul>
);
const K = ({ children, src }: { children: ReactNode; src?: Src }) => <p className="sh-k">{children}{src ? <Cite src={src} /> : null}</p>;
const Ft = ({ name, text, tag }: { name?: string; text: string; tag?: string }) => <p className="ftext">{name ? <b>{name}.</b> : null} {text}{tag ? <> <span className="tag-hb">{tag}</span></> : null}</p>;

const CHOICE_LABELS: Record<string, string> = {
  element: "Element", "drakona-element": "Breath element", "patron-name": "Patron", "patron-sphere": "Patron's sphere", "companion-name": "Companion", "companion-kind": "Companion kind", "brawler-trait": "Brawler's Strike trait",
};

export default function Sheet({ c, d }: { c: Character; d: Derived }) {
  const cls = getClass(c.classId), sub = getSubclass(c.subclassId), com = getCommunity(c.communityId), arm = getArmor(c.armorId);
  const anc = c.ancestry?.kind === "single" ? getAncestry(c.ancestry.id) : null;
  const mx = c.ancestry?.kind === "mixed" ? c.ancestry : null;
  const heritage = [mx ? (mx.label.trim() || `${getAncestry(mx.first)?.name} / ${getAncestry(mx.second)?.name}`) : anc?.name, com?.name].filter(Boolean).join(" · ");
  const feats = ancestryFeatures(c);
  const q = getQuestions(c.classId);
  const rows = (kind: "background" | "connections") => (q?.[kind] ?? []).map((text, i) => c[kind][i] ?? { q: text, a: "" });
  const fc = c.featureChoices;
  const choices = Object.entries(CHOICE_LABELS).map(([k, l]) => [l, typeof fc[k] === "string" ? (fc[k] as string).trim() : ""] as const).filter(([, v]) => v);
  const stances = Array.isArray(fc.stances) ? (fc.stances as string[]).map((id) => sub?.stances?.find((s) => s.id === id)?.name ?? id) : [];
  const says = Array.isArray(fc["orderborne-sayings"]) ? (fc["orderborne-sayings"] as string[]).filter((x) => x.trim()) : [];
  const potion = c.potion === "health" ? ["Minor Health Potion", "clear 1d4 Hit Points"] : c.potion === "stamina" ? ["Minor Stamina Potion", "clear 1d4 Stress"] : null;
  const item = cls && c.classItem !== null ? cls.classItems[c.classItem] : null;
  const notes = c.customEntries.filter((e) => e.kind === "note"), hbItems = c.customEntries.filter((e) => e.kind === "item");
  const cards = c.domainCardIds.map(getCard).filter((x): x is NonNullable<typeof x> => !!x);
  const slotsOf = (i: number) => d.weapons[i];
  const wpn = (i: number, label: string) => {
    const w = slotsOf(i);
    if (!w) return (
      <div className="wpn"><span className="slot">{label}</span>
        <div className="f full"><span className="v dim">{i === 1 && d.weapons[0]?.hands === 2 ? `Empty: the ${d.weapons[0].name} uses both hands.` : "Empty"}</span></div></div>
    );
    return (
      <div className="wpn">
        <span className="slot">{label} <span className="hands" role="img" aria-label={w.hands ? `${w.hands} hand${w.hands > 1 ? "s" : ""}` : "no hands"}><i className="on" />{w.hands === 2 ? <i className="on" /> : null}</span></span>
        <div className="f full"><span className="l">Name</span><span className="v">{w.name}</span></div>
        <div className="f"><span className="l">Trait &amp; range</span><span className="v">{w.trait ? cap(w.trait) : w.traitNote ?? "—"} {w.range}</span></div>
        <div className="f"><span className="l">Damage dice &amp; type</span><span className="v">{w.damage}</span></div>
        <div className="f full"><span className="l">Feature</span><span className={`v${w.rec?.feature ? "" : " dim"}`}>{w.rec?.feature ? `${w.rec.feature.name}: ${w.rec.feature.summary}` : w.rec ? "None" : "Brawler's Strike"}</span></div>
      </div>
    );
  };

  return (
    <div data-testid="sheet">
      <section className="sh-page" id="p1" aria-labelledby="p1-h">
        <p className="sh-pagelabel" id="p1-h">Sheet · page 1 of 2</p>
        <div className="sh-head">
          <div className="sh-class">
            <div><h2>{cls?.name ?? "No class"}</h2><p>{cls ? cls.domains.map(cap).join(" & ") : ""}</p></div>{cls ? <Cite src={cls.src} /> : null}
          </div>
          <div className="sh-ident">
            <div className="sh-field"><span className="l">Name</span><span className="v" data-f="name">{c.name || " "}</span></div>
            <div className="sh-field"><span className="l">Pronouns</span><span className="v">{c.pronouns || " "}</span></div>
            <div className="sh-field"><span className="l">Heritage</span><span className="v" data-f="heritage">{heritage || " "}</span></div>
            <div className="sh-field"><span className="l">Subclass</span><span className="v">{sub?.name ?? " "}</span></div>
          </div>
          <div className="sh-field sh-field--level"><span className="l">Level</span><span className="v">{d.level}</span></div>
        </div>

        <div className="sh-top">
          <div className="sh-def">
            <div className="sh-box sh-big"><span className="sh-k">Evasion</span><span className="num" data-sheet="evasion">{d.evasion}</span><span className="hint">Starts at {cls?.evasion ?? "–"}</span></div>
            <div className="sh-box sh-big"><span className="sh-k">Armor</span><span className="num" data-sheet="armor">{d.armorScore}</span><Slots n={d.armorScore} label={`${d.armorScore} Armor Slots, none marked`} /></div>
          </div>
          <div>
            <K src={core(17)}>Traits</K>
            <ul className="sh-traits">
              {TRAITS.map((t) => {
                const v = d.traits[t];
                return <li key={t}><span className="t">{cap(t)}</span><span className="n" data-trait-val={t}>{v.effective === null ? "–" : sg(v.effective)}</span><span className="verbs">{TRAIT_VERBS[t].replaceAll(", ", " · ")}{v.base !== null && v.base !== v.effective ? ` (base ${sg(v.base)})` : ""}</span></li>;
              })}
            </ul>
          </div>
        </div>

        <div className="sh-cols">
          <div className="sh-col">
            <div className="sh-box">
              <K src={core(18)}>Damage &amp; Health</K>
              <div className="thr" role="group" aria-label={`Damage thresholds: Major ${d.thrMajor}, Severe ${d.thrSevere}`}>
                <div><span className="lab">Minor</span><span className="hpmk">Mark 1 HP</span></div>
                <div className="val" data-sheet="major">{d.thrMajor}</div>
                <div><span className="lab">Major</span><span className="hpmk">Mark 2 HP</span></div>
                <div className="val" data-sheet="severe">{d.thrSevere}</div>
                <div><span className="lab">Severe</span><span className="hpmk">Mark 3 HP</span></div>
              </div>
              <p className="sh-rule">{arm ? `Your level is already added: ${arm.name} ${arm.baseThresholds.major} / ${arm.baseThresholds.severe}, plus ${d.level}.` : `No armor: Major is your level, Severe is twice your level.`}</p>
              <div className="trk"><span className="l">HP</span><div><Slots n={d.hp} label={`${d.hp} Hit Point slots`} /></div></div>
              <div className="trk"><span className="l">Stress</span><div><Slots n={d.stress} label={`${d.stress} Stress slots`} /></div></div>
            </div>
            <div className="sh-box">
              <K src={core(18)}>Hope</K>
              <Slots n={d.hopeMax} on={d.hope} round label={`Hope: ${d.hope} of ${d.hopeMax} marked`} />
              <p className="sh-rule">Spend a Hope to use an Experience or Help an Ally.</p>
              {cls ? <><p className="sh-k" style={{ marginTop: "var(--space-3)" }}>Hope feature</p><Ft name={cls.hopeFeature.name} text={cls.hopeFeature.summary} /></> : null}
            </div>
            <div className="sh-box">
              <K src={core(20)}>Experience</K>
              <ul className="exp">{d.experiences.map((e, i) => <li key={i}><span>{e.text || " "}</span><span className="bonus">{sg(e.bonus)}</span></li>)}</ul>
            </div>
            <div className="sh-box">
              <K src={GOLD_SRC}>Gold</K>
              <div className="gold">
                <div><span className="l">Handfuls</span><Slots n={9} round label="Handfuls, none marked" /></div>
                <div><span className="l">Bags</span><Slots n={9} round label="Bags, none marked" /></div>
                <div><span className="l">Chest</span><Slots n={1} round label="Chest, not marked" /></div>
              </div>
              <p className="sh-rule" data-f="gold">{c.gold.trim() ? `Starting gold: ${c.gold.trim()}` : "Starting gold: write it here."}</p>
            </div>
            <div className="sh-box">
              <K src={cls?.src}>Class feature</K>
              <ul className="flist">{(cls?.classFeatures ?? []).map((f) => <li key={f.id}><Ft name={f.name} text={f.summary} /></li>)}</ul>
            </div>
          </div>

          <div className="sh-col">
            <div className="sh-box">
              <K src={core(113)}>Active weapons</K>
              <div className="prof">Proficiency <Slots n={6} on={d.proficiency} round label={`Proficiency ${d.proficiency} of 6`} /></div>
              {wpn(0, "Primary")}
              {wpn(1, "Secondary")}
            </div>
            <div className="sh-box">
              <K src={arm?.src ?? core(114)}>Active armor</K>
              <div className="wpn">
                <div className="f full"><span className="l">Name</span><span className="v">{arm?.name ?? "No armor"}</span></div>
                <div className="f"><span className="l">Base thresholds</span><span className="v">{arm ? `${arm.baseThresholds.major} / ${arm.baseThresholds.severe}` : "—"}</span></div>
                <div className="f"><span className="l">Base score</span><span className="v">{arm ? arm.baseScore : 0}</span></div>
                <div className="f full"><span className="l">Feature</span><span className={`v${arm?.feature ? "" : " dim"}`}>{arm?.feature ? `${arm.feature.name}: ${arm.feature.summary}` : "None"}</span></div>
              </div>
            </div>
            <div className="sh-box">
              <K src={core(19)}>Inventory</K>
              <ul className="inv">
                <li><span>A torch</span></li><li><span>50 feet of rope</span></li><li><span>Basic supplies</span></li>
                {potion ? <li><span>{potion[0]} <span className="dim">({potion[1]})</span></span></li> : null}
                {item && cls ? <li><span>{cap(item)} <span className="dim">(class item)</span></span><Cite src={cls.src} /></li> : null}
                {c.communityId === "wanderborne" && com ? <li><span>Nomadic Pack <span className="dim">(community)</span></span><Cite src={com.feature.src} /></li> : null}
                {c.spellFocus.trim() ? <li><span>{c.spellFocus.trim()} <span className="dim">(spell focus)</span></span></li> : null}
                {hbItems.map((e) => <li key={e.id}><span>{e.text} (Homebrew)</span><span className="tag-hb" aria-hidden="true">Homebrew</span></li>)}
              </ul>
            </div>
            <div className="sh-box">
              <K>Inventory weapons</K>
              {[1, 2].map((n) => <div className="wpn" key={n}><span className="slot">{n} <span className="hands">Primary · Secondary</span></span><div className="f full"><span className="v dim">Empty</span></div></div>)}
            </div>
          </div>
        </div>
      </section>

      <section className="sh-page" id="p2" aria-labelledby="p2-h">
        <p className="sh-pagelabel" id="p2-h">Sheet · page 2 of 2 · cards and story</p>
        <div className="sh-p2">
          <div className="sh-box">
            <K src={sub?.src}>Subclass · {sub?.name ?? "none"}</K>
            {sub ? <p className="ftext"><b>Spellcast trait:</b> {sub.spellcastTrait ? cap(sub.spellcastTrait) : "none"}</p> : null}
            {(sub?.foundation ?? []).map((f) => <Ft key={f.id} name={f.name} text={f.summary} />)}
            {choices.map(([l, v]) => <p className="ftext" key={l}><b>{l}:</b> {v}</p>)}
            {stances.length ? <p className="ftext"><b>Stances:</b> {stances.join(", ")}</p> : null}
          </div>
          <div className="sh-box">
            <K src={(anc ?? getAncestry(mx?.first))?.src}>Ancestry · {mx ? (mx.label.trim() || "Mixed") : anc?.name ?? "none"}</K>
            {feats.map((f) => <Ft key={f.id} name={f.name} text={f.summary} />)}
            {mx?.extra?.trim() ? <p className="ftext"><b>Also in the lineage:</b> {mx.extra.trim()}</p> : null}
          </div>
          <div className="sh-box">
            <K src={com?.src}>Community · {com?.name ?? "none"}</K>
            {com ? <Ft name={com.feature.name} text={com.feature.summary} /> : null}
            {c.adjectives.length ? <p className="ftext"><b>Described as:</b> {c.adjectives.join(", ")}</p> : null}
            {says.length ? <p className="ftext"><b>Sayings:</b> {says.join("; ")}</p> : null}
          </div>

          <div className="sh-box span3">
            <K src={core(21)}>Domain cards · loadout {cards.length} of 5</K>
            <ul className="cards">
              {cards.map((k) => (
                <li className="dcard" key={k.id}>
                  <div className="top"><h4>{k.name}</h4><Cite src={k.src} /></div>
                  <div className="kv"><span>{cap(k.domain)}</span><span>Level {k.level}</span><span>{cap(k.type)}</span><span>Recall {k.recall}</span></div>
                  <p className="ftext">{k.summary}</p>
                </li>
              ))}
            </ul>
          </div>

          <div className="sh-box span2">
            <K src={q?.src}>Background</K>
            <ul className="qa">{rows("background").map((r, i) => <li key={i}><p className="q">{r.q}</p><p className={`a${r.a.trim() ? "" : " blank"}`}>{r.a.trim() || "Not answered yet"}</p></li>)}</ul>
          </div>
          <div className="sh-box">
            <K src={q?.src}>Connections</K>
            <ul className="qa">{rows("connections").map((r, i) => <li key={i}><p className="q">{r.q}</p><p className={`a${r.a.trim() ? "" : " blank"}`}>{r.a.trim() || "Ask the party"}</p></li>)}</ul>
          </div>
          {c.description.trim() || notes.length ? (
            <div className="sh-box span3">
              <K>Description and notes</K>
              {c.description.trim() ? <p className="ftext">{c.description.trim()}</p> : null}
              {notes.map((n) => <p className="ftext" key={n.id}>{n.text} (Homebrew) <span className="tag-hb" aria-hidden="true">Homebrew</span></p>)}
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}

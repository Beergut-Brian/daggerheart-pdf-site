"use client";
import type { ReactNode, Ref } from "react";
import { ancestryFeatures } from "../../lib/builder/derive";
import { getAncestry, getCard, getClass, getCommunity, getTransformation, getQuestions, getSubclass, getArmor } from "../../lib/builder/data";
import { core } from "../../lib/builder/cite";
import { groupConnections } from "../../lib/builder/connections";
import { BARE_BONES, GOLD_SRC, TRAITS, TRAIT_VERBS } from "../../lib/builder/rules";
import type { Character, Derived, Src } from "../../lib/builder/types";
import { Sv } from "./BuilderRoot";
import { Brew, Cite, Dom } from "./ui";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const sg = (n: number) => (n < 0 ? `−${-n}` : n > 0 ? `+${n}` : "0");

/** Marked or open slots as a row of pips. The shape says what is tracked: hex HP, diamond Stress and Proficiency, square Armor, coin Gold. */
function Pips({ n, on = 0, shape, label }: { n: number; on?: number; shape?: "dia" | "sq" | "coin"; label: string }) {
  return (
    <span className="hsg-pips slots" role={label ? "img" : undefined} aria-label={label || undefined} aria-hidden={label ? undefined : true}>
      {Array.from({ length: n }, (_, i) => <i key={i} className={`hsg-pip${shape ? ` hsg-pip--${shape}` : ""}${i < on ? " hsg-is-on" : ""}`} />)}
    </span>
  );
}
const Orbs = ({ n, on, label }: { n: number; on: number; label: string }) => (
  <div className="hsg-orbs" role="img" aria-label={label}>{Array.from({ length: n }, (_, i) => <span key={i} className={`hsg-orb${i < on ? " hsg-is-on" : ""}`}><Sv id={i < on ? "i-sun" : "i-moon"} /></span>)}</div>
);
/** A panel: a cut frame, a small caps heading, and the cite chip for the page it comes from. */
function Panel({ title, src, tone, className, children }: { title: ReactNode; src?: Src; tone?: "hope"; className?: string; children: ReactNode }) {
  return (
    <section className={`sh-box hsg-panel hsg-cut${tone ? ` hsg-${tone}` : ""}${className ? ` ${className}` : ""}`}>
      <div className="hsg-ph"><h2 className={`sh-k hsg-lbl${tone ? ` hsg-lbl--${tone}` : ""}`}>{title}</h2>{src ? <Cite src={src} /> : null}</div>
      {children}
    </section>
  );
}
const Ft = ({ name, text, tag }: { name?: string; text: string; tag?: string }) => <p className="ftext hsg-txt">{name ? <b>{name}.</b> : null} {text}{tag ? <> <Brew label={tag} /></> : null}</p>;
const Kv = ({ k, children, full, big, dim }: { k: string; children: ReactNode; full?: boolean; big?: boolean; dim?: boolean }) => (
  <div className={full ? "hsg-kv__full" : undefined}><dt className="hsg-lbl">{k}</dt><dd className={big ? "hsg-kv__big" : dim ? "hsg-kv__none" : undefined}>{children}</dd></div>
);

/** Domain card art: the design's two painted sigils, and for the other domains a domain-coloured field with one of the design's sigils. */
const ART_SIGIL: Record<string, string> = { grace: "bard", codex: "staff", sage: "druid", valor: "shield", blade: "rogue", bone: "ranger", splendor: "seraph", dread: "star" };
function CardArt({ domain }: { domain: string }) {
  if (domain === "arcana") return (
    <svg viewBox="0 0 240 138" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g fill="none" stroke="#f7f1e3" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="120" cy="62" r="50" strokeWidth="10" strokeDasharray="1.2 8.27" opacity=".5" />
        <circle cx="120" cy="62" r="38" strokeWidth="1.2" /><circle cx="120" cy="62" r="33" strokeWidth=".8" opacity=".7" />
        <path d="M120 29l28.6 16.5v33L120 95 91.4 78.5v-33z" strokeWidth="1.2" opacity=".85" />
        <path d="M120 44v36M110 52l10-8 10 8M112 70h16" strokeWidth="2.2" stroke="#ffe6ac" />
        <path d="M36 30l3 7 7 3-7 3-3 7-3-7-7-3 7-3zM204 84l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" strokeWidth="1" opacity=".8" />
      </g>
    </svg>
  );
  if (domain === "midnight") return (
    <svg viewBox="0 0 240 138" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <circle cx="184" cy="104" r="14" fill="#f7f1e3" opacity=".9" /><circle cx="190" cy="99" r="13" fill="#263a85" />
      <g fill="#f7f1e3" stroke="#1c2a66" strokeWidth=".8">
        <path d="M52 12l5 34-5 14-5-14z" /><path d="M88 34l5 38-5 16-5-16z" opacity=".9" /><path d="M122 6l5 40-5 16-5-16z" />
        <path d="M152 48l5 36-5 15-5-15z" opacity=".9" /><path d="M26 58l4 28-4 12-4-12z" opacity=".7" /><path d="M212 62l4 30-4 13-4-13z" opacity=".7" />
      </g>
      <g stroke="#f7f1e3" strokeWidth=".8" opacity=".45" strokeLinecap="round"><path d="M52 2v8M88 20v12M122 0v4M152 30v16M26 44v12M212 46v14M70 50v20M138 70v24M104 90v18" /></g>
    </svg>
  );
  return (
    <svg viewBox="0 0 240 138" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <circle cx="120" cy="64" r="52" fill="none" stroke="#f7f1e3" strokeWidth="9" strokeDasharray="1.2 8.27" opacity=".4" />
      <circle cx="120" cy="64" r="40" fill="none" stroke="#f7f1e3" strokeWidth="1.1" opacity=".7" />
      <use href={`#hsg-sg-${ART_SIGIL[domain] ?? "star"}`} x="78" y="22" width="84" height="84" color="#f7f1e3" />
      <path d="M36 30l3 7 7 3-7 3-3 7-3-7-7-3 7-3zM204 84l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="none" stroke="#f7f1e3" strokeWidth="1" opacity=".7" />
    </svg>
  );
}

const CHOICE_LABELS: Record<string, string> = {
  element: "Element", "drakona-element": "Breath element", "patron-name": "Patron", "patron-sphere": "Patron's sphere", "companion-name": "Companion", "companion-kind": "Companion kind", "brawler-trait": "Brawler's Strike trait",
};

export default function Sheet({ c, d, h1Ref }: { c: Character; d: Derived; h1Ref?: Ref<HTMLHeadingElement> }) {
  const cls = getClass(c.classId), sub = getSubclass(c.subclassId), com = getCommunity(c.communityId), arm = getArmor(c.armorId), bb = d.bareBones ? getCard(BARE_BONES.cardId) : null;
  const anc = c.ancestry?.kind === "single" ? getAncestry(c.ancestry.id) : null;
  const mx = c.ancestry?.kind === "mixed" ? c.ancestry : null;
  const heritage = [mx ? (mx.label.trim() || `${getAncestry(mx.first)?.name} / ${getAncestry(mx.second)?.name}`) : anc?.name, com?.name].filter(Boolean).join(" · ");
  const feats = ancestryFeatures(c);
  const q = getQuestions(c.classId);
  const rows = (kind: "background") => (q?.[kind] ?? []).map((text, i) => c[kind][i] ?? { q: text, a: "" });
  const conns = groupConnections(c.connections);
  const fc = c.featureChoices;
  const choices = Object.entries(CHOICE_LABELS).map(([k, l]) => [l, typeof fc[k] === "string" ? (fc[k] as string).trim() : ""] as const).filter(([, v]) => v);
  const stances = Array.isArray(fc.stances) ? (fc.stances as string[]).map((id) => sub?.stances?.find((s) => s.id === id)?.name ?? id) : [];
  const says = Array.isArray(fc["orderborne-sayings"]) ? (fc["orderborne-sayings"] as string[]).filter((x) => x.trim()) : [];
  const potion = c.potion === "health" ? ["Minor Health Potion", "clear 1d4 Hit Points"] : c.potion === "stamina" ? ["Minor Stamina Potion", "clear 1d4 Stress"] : null;
  const item = cls && c.classItem !== null ? cls.classItems[c.classItem] : null;
  const notes = c.customEntries.filter((e) => e.kind === "note"), hbItems = c.customEntries.filter((e) => e.kind === "item");
  const trans = getTransformation(c.transformationId);
  const cards = c.domainCardIds.map(getCard).filter((x): x is NonNullable<typeof x> => !!x);
  const slotsOf = (i: number) => d.weapons[i];
  const title = c.name.trim() || "Unnamed character";
  const topTrait = (() => { const vals = TRAITS.map((t) => d.traits[t].effective ?? -9); const m = Math.max(...vals); return m > 0 ? TRAITS[vals.indexOf(m)] : null; })();
  const hands = (n: number) => (n === 2 ? "Two-handed" : n === 1 ? "One-handed" : "No hands");
  const wpn = (i: number, label: string) => {
    const w = slotsOf(i);
    const lbl = i === 0 ? "hope" : "fear";
    if (!w) return (
      <div className={i === 0 ? undefined : "hsg-sec"}>
        <div className="hsg-slot"><span className={`hsg-lbl hsg-lbl--${lbl}`}>{label}</span></div>
        <p className="hsg-empty">{i === 1 && d.weapons[0]?.hands === 2 ? `Empty: the ${d.weapons[0].name} uses both hands.` : "Empty"}</p>
      </div>
    );
    return (
      <div className={i === 0 ? undefined : "hsg-sec"}>
        <div className="hsg-slot"><span className={`hsg-lbl hsg-lbl--${lbl}`}>{label}</span>
          <span className="hsg-slot__hands"><Pips n={w.hands} on={w.hands} shape="coin" label="" />{hands(w.hands)}</span></div>
        <dl className="hsg-kv">
          <Kv k="Name" full big>{w.name}</Kv>
          <Kv k="Trait & range">{w.trait ? cap(w.trait) : w.traitNote ?? "—"} {w.range}</Kv>
          <Kv k="Damage dice & type">{w.damage}</Kv>
          <Kv k="Feature" full dim={!w.rec?.feature}>{w.rec?.feature ? `${w.rec.feature.name}: ${w.rec.feature.summary}` : w.rec ? "None" : "Brawler's Strike"}</Kv>
        </dl>
      </div>
    );
  };

  return (
    <div data-testid="sheet" className="hsg-sheet">
      <article className="sh-page hsg-page hsg-cut" id="p1" aria-labelledby="p1-h">
        <div className="hsg-page__top"><span className="sh-pagelabel hsg-lbl" id="p1-h">Sheet · page 1 of 2</span>{cls ? <Cite src={cls.src} /> : null}</div>

        <header className="hsg-title hsg-cut">
          <Sv className="hsg-title__corner hsg-title__corner--tl" id="corner" /><Sv className="hsg-title__corner hsg-title__corner--tr" id="corner" />
          <Sv className="hsg-title__corner hsg-title__corner--bl" id="corner" /><Sv className="hsg-title__corner hsg-title__corner--br" id="corner" />
          <svg className="hsg-medal" viewBox="0 0 140 140" aria-hidden="true">
            <defs><clipPath id="hsg-medal-l"><rect x="0" y="0" width="70" height="140" /></clipPath><clipPath id="hsg-medal-r"><rect x="70" y="0" width="70" height="140" /></clipPath></defs>
            <g fill="none">
              <circle cx="70" cy="70" r="60" stroke="#f2c66d" strokeWidth="14" strokeDasharray="1.5 8.97" clipPath="url(#hsg-medal-l)" />
              <circle cx="70" cy="70" r="60" stroke="#b8a6f7" strokeWidth="6" strokeDasharray="1 9.47" clipPath="url(#hsg-medal-r)" />
              <circle cx="70" cy="70" r="49" stroke="#f2c66d" strokeWidth="1.2" clipPath="url(#hsg-medal-l)" />
              <circle cx="70" cy="70" r="49" stroke="#b8a6f7" strokeWidth="1.2" clipPath="url(#hsg-medal-r)" />
              <circle cx="70" cy="70" r="44" stroke="#3b3068" strokeWidth="1" />
            </g>
            <circle cx="70" cy="70" r="40" fill="#1f173f" />
            <path d="M70 30a40 40 0 0 0 0 80z" fill="rgba(242,198,109,.14)" />
            <path d="M70 30a40 40 0 0 1 0 80z" fill="rgba(109,84,216,.22)" />
            <g fill="none" stroke="#ffe6ac" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round"><path d="M70 40l6 24 24 6-24 6-6 24-6-24-24-6 24-6z" /><circle cx="70" cy="70" r="4.5" /></g>
          </svg>
          <h1 className={`hsg-title__name${title.length > 56 ? " hsg-title__name--xlong" : title.length > 28 ? " hsg-title__name--long" : ""}`} ref={h1Ref} tabIndex={-1} data-f="name">{title}</h1>
          <p className="hsg-title__class"><b>{cls?.name ?? "No class"}</b> {cls ? cls.domains.map((dm) => <Dom key={dm} d={dm} sm={false} />) : null}</p>
          <div className="hsg-orn" aria-hidden="true"><Sv id="duo" /></div>
          <dl className="hsg-title__fields">
            <div><dt className="hsg-lbl">Pronouns</dt><dd>{c.pronouns || "–"}</dd></div>
            <div><dt className="hsg-lbl">Heritage</dt><dd data-f="heritage">{heritage || "–"}</dd></div>
            <div><dt className="hsg-lbl">Subclass</dt><dd>{sub?.name ?? "–"}</dd></div>
            <div><dt className="hsg-lbl">Level</dt><dd><span className="hsg-lvl">{d.level}</span></dd></div>
          </dl>
        </header>

        <div className="hsg-stats">
          <div className="hsg-core">
            <div className="sh-box hsg-die hsg-die--hope hsg-cut">
              <h2 className="sh-k hsg-lbl">Evasion</h2>
              <div className="hsg-die__fig"><Sv id="d12" /><b data-sheet="evasion">{d.evasion}</b></div>
              <p className="hsg-die__sub">Starts at {cls?.evasion ?? "–"}</p>
            </div>
            <div className="sh-box hsg-die hsg-die--fear hsg-cut">
              <h2 className="sh-k hsg-lbl">Armor</h2>
              <div className="hsg-die__fig"><Sv id="d12" /><b data-sheet="armor">{d.armorScore}</b></div>
              <p className="hsg-die__sub"><Pips n={d.armorScore} shape="sq" label={`${d.armorScore} Armor Slots, none marked`} /></p>
            </div>
          </div>
          <section className="hsg-traits hsg-cut">
            <div className="hsg-ph"><h2 className="sh-k hsg-lbl">Traits</h2><Cite src={core(17)} /></div>
            <ul className="sh-traits">
              {TRAITS.map((t) => {
                const v = d.traits[t], e = v.effective;
                return (
                  <li key={t} className={`hsg-trait hsg-cut hsg-cut--plain${e !== null && e > 0 ? " hsg-trait--pos" : e !== null && e < 0 ? " hsg-trait--neg" : ""}${t === topTrait ? " hsg-trait--top" : ""}`}>
                    <span className={`t hsg-lbl${t === topTrait ? " hsg-lbl--hope" : ""}`}>{cap(t)}</span><b className="n" data-trait-val={t}>{e === null ? "–" : sg(e)}</b>
                    <small className="verbs">{TRAIT_VERBS[t].replaceAll(", ", " · ")}{v.base !== null && v.base !== v.effective ? ` (base ${sg(v.base)})` : ""}</small>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        <div className="hsg-cols">
          <div className="hsg-col">
            <Panel title="Damage & Health" src={core(18)}>
              <div className="hsg-thr thr" role="group" aria-label={`Damage thresholds: Major ${d.thrMajor}, Severe ${d.thrSevere}`}>
                <div><span>Minor</span><small>Mark 1 HP</small></div>
                <b data-sheet="major">{d.thrMajor}</b>
                <div><span>Major</span><small>Mark 2 HP</small></div>
                <b className="hsg-thr__severe" data-sheet="severe">{d.thrSevere}</b>
                <div><span>Severe</span><small>Mark 3 HP</small></div>
              </div>
              <p className="hsg-note sh-rule">{arm ? `Your level is already added: ${arm.name} ${arm.baseThresholds.major} / ${arm.baseThresholds.severe}, plus ${d.level}.` : bb ? `Your level is already added: Bare Bones ${BARE_BONES.thresholds.major} / ${BARE_BONES.thresholds.severe}, plus ${d.level}.` : `No armor: Major is your level, Severe is twice your level.`}</p>
              <div className="hsg-track"><span className="hsg-lbl">HP</span><Pips n={d.hp} label={`${d.hp} Hit Point slots`} /></div>
              <div className="hsg-track"><span className="hsg-lbl">Stress</span><Pips n={d.stress} shape="dia" label={`${d.stress} Stress slots`} /></div>
            </Panel>
            <Panel title="Hope" tone="hope" src={core(18)}>
              <Orbs n={d.hopeMax} on={d.hope} label={`Hope: ${d.hope} of ${d.hopeMax} marked`} />
              <p className="hsg-txt">Spend a Hope to use an Experience or Help an Ally.</p>
              {cls ? (
                <div className="hsg-feat">
                  <h3 className="hsg-lbl hsg-lbl--hope"><Sv id="i-sun" /> Hope feature</h3>
                  <div className="hsg-hopebox"><Ft name={cls.hopeFeature.name} text={cls.hopeFeature.summary} /></div>
                </div>
              ) : null}
            </Panel>
            <Panel title="Experience" src={core(20)}>
              <ul className="hsg-rows hsg-rows--exp exp">{d.experiences.map((e, i) => <li key={i}><span className="hsg-rows__nm">{e.name || " "}{e.description ? <small className="hsg-exp-desc">{e.description}</small> : null}</span><span className="hsg-mod bonus">{sg(e.bonus)}</span></li>)}</ul>
            </Panel>
            <Panel title="Gold" src={GOLD_SRC}>
              <div className="hsg-gold gold">
                <div><span className="hsg-lbl">Handfuls</span><Pips n={9} shape="coin" label="Handfuls, none marked" /></div>
                <div><span className="hsg-lbl">Bags</span><Pips n={9} shape="coin" label="Bags, none marked" /></div>
                <div><span className="hsg-lbl">Chest</span><Pips n={1} shape="coin" label="Chest, not marked" /></div>
              </div>
              <p className="hsg-note sh-rule" data-f="gold">{c.gold.trim() ? `Starting gold: ${c.gold.trim()}` : "Starting gold: write it here."}</p>
            </Panel>
            <Panel title="Class feature" src={cls?.src}>
              {(cls?.classFeatures ?? []).map((f) => <Ft key={f.id} name={f.name} text={f.summary} />)}
            </Panel>
          </div>

          <div className="hsg-col">
            <Panel title="Active weapons" src={core(113)}>
              <div className="hsg-prof prof"><span className="hsg-lbl">Proficiency</span><Pips n={6} on={d.proficiency} shape="dia" label={`Proficiency ${d.proficiency} of 6`} /></div>
              {wpn(0, "Primary")}
              {wpn(1, "Secondary")}
            </Panel>
            <Panel title="Active armor" src={arm?.src ?? (bb ? BARE_BONES.src : core(114))}>
              <dl className="hsg-kv">
                <Kv k="Name" full big>{arm?.name ?? (bb ? "Bare Bones" : "No armor")}</Kv>
                <Kv k="Base thresholds">{arm ? `${arm.baseThresholds.major} / ${arm.baseThresholds.severe}` : bb ? `${BARE_BONES.thresholds.major} / ${BARE_BONES.thresholds.severe}` : "—"}</Kv>
                <Kv k="Base score">{arm ? arm.baseScore : bb ? `${BARE_BONES.baseScore} + Strength (${sg(d.traits.strength.effective ?? 0)})` : 0}</Kv>
                <Kv k="Feature" full dim={!arm?.feature && !bb}>{arm?.feature ? `${arm.feature.name}: ${arm.feature.summary}` : bb ? "Bare Bones: with no armor worn, Armor Score is 3 + Strength and thresholds start at 9 / 19." : "None"}</Kv>
              </dl>
            </Panel>
            <Panel title="Inventory" src={core(19)}>
              <ul className="hsg-rows inv">
                <li><span className="hsg-rows__nm">A torch</span></li><li><span className="hsg-rows__nm">50 feet of rope</span></li><li><span className="hsg-rows__nm">Basic supplies</span></li>
                {potion ? <li><span className="hsg-rows__nm">{potion[0]} <small>({potion[1]})</small></span></li> : null}
                {item && cls ? <li><span className="hsg-rows__nm">{cap(item)} <small>(class item)</small></span><Cite src={cls.src} /></li> : null}
                {c.communityId === "wanderborne" && com ? <li><span className="hsg-rows__nm">Nomadic Pack <small>(community)</small></span><Cite src={com.feature.src} /></li> : null}
                {c.spellFocus.trim() ? <li><span className="hsg-rows__nm">{c.spellFocus.trim()} <small>(spell focus)</small></span></li> : null}
                {hbItems.map((e) => <li key={e.id}><span className="hsg-rows__nm">{e.text} (Homebrew)</span><Brew hidden /></li>)}
              </ul>
            </Panel>
            <Panel title="Inventory weapons">
              <ul className="hsg-rows hsg-rows--slots">
                {[1, 2].map((n) => <li key={n}><div className="hsg-slot"><span className="hsg-lbl hsg-lbl--hope">{n}</span><span className="hsg-slot__hands">Primary · Secondary</span></div><p className="hsg-empty">Empty</p></li>)}
              </ul>
            </Panel>
          </div>
        </div>
      </article>

      <article className="sh-page hsg-page hsg-cut" id="p2" aria-labelledby="p2-h">
        <div className="hsg-page__top"><h2 className="sh-pagelabel hsg-lbl" id="p2-h">Sheet · page 2 of 2 · Cards and story</h2></div>
        <div className="hsg-trio sh-p2">
          <Panel title={<>Subclass · {sub?.name ?? "none"}</>} src={sub?.src}>
            {sub ? <p className="ftext hsg-txt"><b>Spellcast trait:</b> {sub.spellcastTrait ? cap(sub.spellcastTrait) : "none"}</p> : null}
            {(sub?.foundation ?? []).map((f) => <Ft key={f.id} name={f.name} text={f.summary} />)}
            {choices.map(([l, v]) => <p className="ftext hsg-txt" key={l}><b>{l}:</b> {v}</p>)}
            {stances.length ? <p className="ftext hsg-txt"><b>Stances:</b> {stances.join(", ")}</p> : null}
          </Panel>
          <Panel title={<>Ancestry · {mx ? (mx.label.trim() || "Mixed") : anc?.name ?? "none"}</>} src={(anc ?? getAncestry(mx?.first))?.src}>
            {feats.map((f) => <Ft key={f.id} name={f.name} text={f.summary} />)}
            {mx?.extra?.trim() ? <p className="ftext hsg-txt"><b>Also in the lineage:</b> {mx.extra.trim()}</p> : null}
          </Panel>
          <Panel title={<>Community · {com?.name ?? "none"}</>} src={com?.src}>
            {com ? <Ft name={com.feature.name} text={com.feature.summary} /> : null}
            {d.tideTokenMax > 0 ? (
              <div className="hsg-track tide" data-testid="tide-track" data-max={d.tideTokenMax}><span className="hsg-lbl">Tokens</span><Pips n={d.tideTokenMax} shape="coin" label={`Know the Tide tokens: room for ${d.tideTokenMax}, none marked`} /><small className="hsg-note">Up to {d.tideTokenMax} (your level). Clear unspent ones each session.</small></div>
            ) : null}
            {c.adjectives.length ? <p className="ftext hsg-txt"><b>Described as:</b> {c.adjectives.join(", ")}</p> : null}
            {says.length ? <p className="ftext hsg-txt"><b>Sayings:</b> {says.join("; ")}</p> : null}
          </Panel>
        </div>

        <Panel title={<>Domain cards · Loadout {cards.length} of 5</>} src={core(21)} className="hsg-loadout">
          <ul className="hsg-deck cards">
            {cards.map((k) => (
              <li className={`hsg-dcard dcard hsg-dcard--${k.domain}`} key={k.id}>
                <div className="hsg-dcard__in hsg-cut">
                  <div className="hsg-dcard__art">
                    <CardArt domain={k.domain} />
                    <span className="hsg-dcard__lvl"><small>Level</small><b>{k.level}</b></span>
                    <span className="hsg-dcard__rc"><span><b>{k.recall}</b><small>Recall</small></span></span>
                  </div>
                  <span className="hsg-dcard__type">{cap(k.domain)} · {cap(k.type)}</span>
                  <h3 className="hsg-dcard__name">{k.name}</h3>
                  <svg className="hsg-dcard__orn" viewBox="0 0 90 10" aria-hidden="true"><path d="M0 5h36M54 5h36" stroke="currentColor" /><path d="M45 1l4 4-4 4-4-4z" fill="currentColor" /></svg>
                  <p className="hsg-dcard__text">{k.summary}</p>
                  <div className="hsg-dcard__foot"><Cite src={k.src} ink /></div>
                </div>
              </li>
            ))}
            {cards.length < 5 ? (
              <li className="hsg-ghosts">
                <div className="hsg-ghosts__row" role="img" aria-label={`${5 - cards.length} open loadout slots`}>{Array.from({ length: 5 - cards.length }, (_, i) => <span key={i} className="hsg-ghost">{cards.length + i + 1}</span>)}</div>
                <span className="hsg-lbl">Open slots</span>
              </li>
            ) : null}
          </ul>
        </Panel>

        <div className="hsg-duo">
          <Panel title={<>Background{q ? " · Short versions" : ""}</>} src={q?.src}>
            <ul className="hsg-qa qa">{rows("background").map((r, i) => <li key={i}><p className="hsg-qa__q q">{r.q}</p><p className={`hsg-qa__a a${r.a.trim() ? " hsg-is-filled" : " blank"}`}>{r.a.trim() || "Not answered yet"}</p></li>)}</ul>
          </Panel>
          <Panel title="Connections" src={q?.src} className="hsg-conns">
            {conns.length ? conns.map((g) => (
              <div key={g.name} className="hsg-conn-group" data-testid="conn-group">
                <h3 className="hsg-lbl hsg-lbl--hope hsg-conn-group__name">{g.name}</h3>
                <ul className="hsg-qa qa">{g.entries.map((e, i) => <li key={i}><p className="hsg-qa__q q">{e.question.trim() || "No question written"}</p><p className={`hsg-qa__a a${e.answer.trim() ? " hsg-is-filled" : " blank"}`}>{e.answer.trim() || "Ask them"}</p></li>)}</ul>
              </div>
            )) : <ul className="hsg-qa qa">{(q?.connections ?? []).map((text, i) => <li key={i}><p className="hsg-qa__q q">{text}</p><p className="hsg-qa__a a blank">Ask the party</p></li>)}</ul>}
          </Panel>
        </div>
        {trans || c.description.trim() || notes.length ? (
          <div className="hsg-addons">
        {trans ? (
          <Panel title={<>Transformation · {trans.name} · needs GM permission</>} src={trans.src} className="hsg-trans">
            <div data-testid="sheet-transformation">
              {trans.features.map((f) => <Ft key={f.id} name={f.name} text={f.summary} />)}
            </div>
          </Panel>
        ) : null}

        {c.description.trim() || notes.length ? (
          <Panel title="Description and notes" className="hsg-notes">
            {c.description.trim() ? <p className="ftext hsg-txt">{c.description.trim()}</p> : null}
            {notes.map((n) => <p className="ftext hsg-txt" key={n.id}>{n.text} (Homebrew) <Brew hidden /></p>)}
          </Panel>
        ) : null}
          </div>
        ) : null}
      </article>
    </div>
  );
}

"use client";
import { useState } from "react";
import type { Derived } from "../../lib/builder/types";
import { Sv } from "./BuilderRoot";
import { WhyRows } from "./steps";
import { TRAITS } from "../../lib/builder/rules";

const ABBR: Record<string, string> = { agility: "AGI", strength: "STR", finesse: "FIN", instinct: "INS", presence: "PRE", knowledge: "KNO" };
const plus = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");
const spoken = (n: number) => (n > 0 ? `plus ${n}` : n < 0 ? `minus ${-n}` : "zero");

type Why = { key: keyof Derived["why"]; label: string; v: string };

/** Sticky "Sheet so far" dock (phone and tablet) / right-hand panel (from 1080px). Children render the Back / Next row. */
export default function SummaryBar({ d, showArmor, children, error }: { d: Derived; showArmor: boolean; children: React.ReactNode; error?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [why, setWhy] = useState<keyof Derived["why"] | null>(null);
  const thr = showArmor ? `${d.thrMajor}/${d.thrSevere}` : "–";
  const arm = showArmor ? String(d.armorScore) : "–";
  const stats: Why[] = [
    { key: "evasion", label: "Evasion", v: String(d.evasion) }, { key: "hp", label: "Hit Points", v: String(d.hp) }, { key: "stress", label: "Stress", v: String(d.stress) }, { key: "hope", label: "Hope", v: String(d.hope) },
    { key: "armorScore", label: "Armor Score", v: arm }, { key: "thresholds", label: "Thresholds", v: thr },
  ];
  const cur = stats.find((s) => s.key === why);
  const vals = TRAITS.map((t) => d.traits[t].effective ?? -9), top = Math.max(...vals), topTrait = top > 0 ? TRAITS[vals.indexOf(top)] : null;
  return (
    <aside className={`sumbar hsg-sum hsg-sum--dock${open ? " hsg-is-open" : ""}`} aria-label="Sheet so far" data-open={open ? "" : undefined}>
      <div className="hsg-sum__frame hsg-cut">
        <div className="hsg-sum__title" aria-hidden="true"><span className="hsg-sum__h">Sheet so far</span><Sv id="duo" /></div>
        <div className="hsg-sum__bar">
          <ul className="sum-stats hsg-sum__mini">
            <li><span>Evasion</span><b>{d.evasion}</b></li>
            <li><span>HP</span><b>{d.hp}</b></li>
            <li><span>Stress</span><b>{d.stress}</b></li>
            <li className="hsg-is-hope"><span>Hope</span><b>{d.hope}</b></li>
            <li><span>Armor</span><b className={showArmor ? "" : "none"}>{arm}</b></li>
            <li><span>Thresh.</span><b className={showArmor ? "" : "none"}>{thr}</b></li>
          </ul>
          <button className="sum-toggle hsg-sum__toggle" type="button" aria-expanded={open} aria-controls="sum-panel" onClick={() => setOpen(!open)}>
            <span className="sr-only">{open ? "Hide" : "Show"} the sheet so far</span><Sv id="i-chev" />
          </button>
        </div>
        <div className="sum-panel hsg-sum__panel" id="sum-panel">
          <dl className="hsg-tiles">
            {stats.map((s) => {
              const none = s.v === "–";
              return (
                <div key={s.key} className={`hsg-tile hsg-cut hsg-cut--plain${s.key === "hope" ? " hsg-tile--hope" : ""}${why === s.key ? " hsg-is-open" : ""}`}>
                  <dt>{s.label}</dt>
                  <dd><b className={none ? "none" : ""}>{s.v}</b>
                    {none ? null : <button className="why hsg-whybtn" type="button" aria-expanded={why === s.key} aria-controls={why === s.key ? "sum-why" : undefined} aria-label={`Why is ${s.label} ${s.v}?`} onClick={() => setWhy(why === s.key ? null : s.key)}>why?<Sv id="i-chev" /></button>}</dd>
                </div>
              );
            })}
          </dl>
          <ul className="hsg-sum__traits" aria-label="Traits so far" data-testid="sum-traits">
            {TRAITS.map((t) => {
              const e = d.traits[t].effective, name = t.charAt(0).toUpperCase() + t.slice(1);
              return (
                <li key={t} data-sum-trait={t} className={`hsg-trait hsg-cut hsg-cut--plain${e !== null && e > 0 ? " hsg-trait--pos" : e !== null && e < 0 ? " hsg-trait--neg" : ""}${t === topTrait ? " hsg-trait--top" : ""}`}>
                  <span className="hsg-lbl" aria-hidden="true">{ABBR[t]}</span><b aria-hidden="true">{e === null ? "–" : plus(e)}</b>
                  <span className="sr-only">{name} {e === null ? "not set" : spoken(e)}</span>
                </li>
              );
            })}
          </ul>
          {!showArmor ? <p className="sh-note sum-later">Armor and thresholds appear after Equipment (step 5).</p> : null}
          {cur ? (
            <div className="whysheet hsg-whysum hsg-cut" id="sum-why" role="region" aria-label={`How ${cur.label} was worked out`}>
              <h3>{cur.key === "thresholds" ? `Damage thresholds ${cur.v.replace("/", " / ")}` : `${cur.label} ${cur.v}`}</h3>
              <WhyRows rows={d.why[cur.key]} total={cur.v} both={cur.key === "thresholds"} totalLabel={cur.key === "thresholds" ? "Major / Severe" : undefined} />
            </div>
          ) : null}
        </div>
        {error}
        <div className="sum-nav hsg-sum__actions">{children}</div>
      </div>
    </aside>
  );
}

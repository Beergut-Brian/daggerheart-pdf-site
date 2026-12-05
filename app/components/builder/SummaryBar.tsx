"use client";
import { useState } from "react";
import type { Derived } from "../../lib/builder/types";
import { Chevron } from "./ui";
import { WhyRows } from "./steps";

type Why = { key: keyof Derived["why"]; label: string; v: string };

/** Sticky "Sheet so far" bar (phone) / side panel (desktop). Children render the Back / Next row. */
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
  return (
    <aside className={`sumbar sumbar--side`} aria-label="Sheet so far" data-open={open ? "" : undefined}>
      <button className="sum-toggle" type="button" aria-expanded={open} aria-controls="sum-panel" onClick={() => setOpen(!open)}>
        <ul className="sum-stats">
          <li><span className="k">Evasion</span><span className="v">{d.evasion}</span></li>
          <li><span className="k">HP</span><span className="v">{d.hp}</span></li>
          <li><span className="k">Stress</span><span className="v">{d.stress}</span></li>
          <li><span className="k">Armor</span><span className={`v${showArmor ? "" : " none"}`}>{arm}</span></li>
          <li><span className="k">Thresh.</span><span className={`v${showArmor ? "" : " none"}`}>{thr}</span></li>
        </ul>
        <span className="sr-only">{open ? "Hide" : "Show"} the sheet so far</span><span className="sum-chev"><Chevron up={!open} /></span>
      </button>
      <div className="sum-panel" id="sum-panel">
        <ul className="sum-grid">
          {stats.map((s) => {
            const none = s.v === "–";
            return (
              <li key={s.key}><span className="k">{s.label}</span><span className={`v${none ? " none" : ""}`}>{s.v}</span>
                {none ? null : <button className="why" type="button" aria-expanded={why === s.key} aria-label={`Why is ${s.label} ${s.v}?`} onClick={() => setWhy(why === s.key ? null : s.key)}>why?</button>}</li>
            );
          })}
        </ul>
        {!showArmor ? <p className="sh-note sum-later">Armor and thresholds appear after Equipment (step 5).</p> : null}
        {cur ? (
          <div className="whysheet" role="region" aria-label={`How ${cur.label} was worked out`}>
            <h3>{cur.label} {cur.v}</h3>
            <WhyRows rows={d.why[cur.key]} total={cur.v} />
          </div>
        ) : null}
      </div>
      {error}
      <div className="sum-nav">{children}</div>
    </aside>
  );
}

"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { derive } from "../../lib/builder/derive";
import { STEPS, errorsFor, validate, warningsFor, type StepId } from "../../lib/builder/validate";
import { loadCharacter, saveCharacter } from "../../lib/builder/storage";
import type { Character } from "../../lib/builder/types";
import { Chevron, Errors } from "./ui";
import SummaryBar from "./SummaryBar";
import { STEP_TITLES, StepClass, StepEquipment, StepHeritage, StepNumbers, StepTraits, type StepProps } from "./steps";

const BUILT: StepId[] = ["class", "heritage", "traits", "numbers", "equipment"];

export default function Editor() {
  const router = useRouter();
  const sp = useSearchParams();
  const id = sp.get("c") ?? "";
  const stepParam = sp.get("step") as StepId | null;
  const step: StepId = STEPS.includes(stepParam as StepId) ? (stepParam as StepId) : "class";
  const idx = STEPS.indexOf(step);

  const [c, setC] = useState<Character | null>(null);
  const [missing, setMissing] = useState(false);
  const [saved, setSaved] = useState<"saved" | "failed" | "idle">("idle");
  const [menu, setMenu] = useState(false);
  const dirty = useRef(false);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { const x = loadCharacter(id); if (x) setC(x); else setMissing(true); }, [id]);
  const set = useCallback((f: (c: Character) => Character) => { dirty.current = true; setC((x) => (x ? f(x) : x)); }, []);
  useEffect(() => {
    if (!c || !dirty.current) return;
    const t = setTimeout(() => { setSaved(saveCharacter(c) ? "saved" : "failed"); dirty.current = false; }, 300);
    return () => clearTimeout(t);
  }, [c]);

  // a pending change is written when the page is hidden or closed, not only after the 300 ms wait
  const latest = useRef<Character | null>(null);
  useEffect(() => { latest.current = c; }, [c]);
  useEffect(() => {
    const flush = () => { if (dirty.current && latest.current) { saveCharacter(latest.current); dirty.current = false; } };
    window.addEventListener("pagehide", flush); document.addEventListener("visibilitychange", flush);
    return () => { window.removeEventListener("pagehide", flush); document.removeEventListener("visibilitychange", flush); flush(); };
  }, []);

  const d = useMemo(() => (c ? derive(c) : null), [c]);
  const issues = useMemo(() => (c ? validate(c) : []), [c]);
  const h1 = useRef<HTMLElement | null>(null);
  useEffect(() => { if (c) { const el = document.getElementById("step-h"); el?.focus({ preventScroll: true }); h1.current = el; } }, [step, !!c]); // eslint-disable-line react-hooks/exhaustive-deps

  if (missing) return (<><h1 className="b-h1" id="step-h" tabIndex={-1}>Character not found</h1><p className="b-intro">This character is not saved in this browser. <Link className="linkish" href="/builder">Back to the builder</Link></p></>);
  if (!c || !d) return <p className="b-intro" role="status">Loading…</p>;

  const go = (s: StepId) => { setMenu(false); router.push(`/builder/edit?c=${c.id}&step=${s}`); window.scrollTo({ top: 0 }); };
  const errs = errorsFor(issues, step), warns = warningsFor(issues, step);
  const blocked = BUILT.includes(step) && errs.length > 0;
  const next = STEPS[idx + 1];
  const props: StepProps = { c, set, d, issues };
  const showArmor = idx >= 4 || !!c.armorId;

  return (
    <>
      <div className="b-steps">
        <div className="b-steps-top">
          <button className="b-stepbtn" type="button" aria-expanded={menu} aria-controls="step-menu" onClick={() => setMenu(!menu)}>{idx + 1} of 9 · <strong>{STEP_TITLES[step].long}</strong><Chevron up={menu} /></button>
          <span className="b-save" role="status">{saved === "failed" ? "Not saved" : <><span className="long">Saved in this browser</span><span className="short">Saved</span></>}</span>
        </div>
        {menu ? (
          <ol id="step-menu" className="stepmenu">
            {STEPS.map((s, i) => (<li key={s}><button type="button" className="bbtn bbtn--quiet" aria-current={s === step ? "step" : undefined} onClick={() => go(s)}>{i + 1}. {STEP_TITLES[s].long}</button></li>))}
          </ol>
        ) : null}
        <ol className="b-progress" aria-hidden="true">{STEPS.map((s, i) => <li key={s} className={i === idx ? "now" : i < idx ? "done" : ""} />)}</ol>
        <ol className="b-progress-labels" aria-hidden="true">{STEPS.map((s, i) => <li key={s} className={i === idx ? "now" : i < idx ? "done" : ""}>{STEP_TITLES[s].short}</li>)}</ol>
      </div>
      {saved === "failed" ? <div className="err" role="alert" style={{ marginBottom: "var(--space-4)" }}><p><b>Not saved in this browser: export the file to keep it.</b></p></div> : null}

      <div className="b-layout">
        <section aria-labelledby="step-h">
          {step === "class" && <StepClass {...props} />}
          {step === "heritage" && <StepHeritage {...props} />}
          {step === "traits" && <StepTraits {...props} />}
          {step === "numbers" && <StepNumbers {...props} />}
          {step === "equipment" && <StepEquipment {...props} />}
          {!BUILT.includes(step) && (
            <>
              <h1 className="b-h1" id="step-h" tabIndex={-1}>{STEP_TITLES[step].long}</h1>
              <p className="b-intro">This step arrives in the next build. Your character is saved as you go.</p>
            </>
          )}
        </section>
        <SummaryBar d={d} showArmor={showArmor}
          error={<Errors issues={[...errs, ...(blocked ? [] : warns)].slice(0, 1)} id="step-errors" />}>
          {idx === 0 ? <Link className="bbtn bbtn--quiet" href="/builder">Back</Link> : <button type="button" className="bbtn bbtn--quiet" onClick={() => go(STEPS[idx - 1])}>Back</button>}
          {next ? <button type="button" className="bbtn bbtn--light" disabled={blocked} aria-describedby={blocked ? "step-errors" : undefined} onClick={() => go(next)}>Next: {STEP_TITLES[next].short}</button>
            : <button type="button" className="bbtn bbtn--light" disabled>Review (next build)</button>}
        </SummaryBar>
      </div>
    </>
  );
}

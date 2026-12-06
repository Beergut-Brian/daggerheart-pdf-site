"use client";
import { MAX_REPORT_NOTE } from "../../lib/builder/rules";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { derive, ancestryFeatures } from "../../lib/builder/derive";
import { DATA_VERSION, getTransformation, getArmor, getClass, getCommunity, getSubclass, getWeapon } from "../../lib/builder/data";
import { newId } from "../../lib/builder/character";
import { exportText, isStored, loadCharacter, saveCharacter } from "../../lib/builder/storage";
import { packedFromHash, reportText, shareUrl, unpackCharacter } from "../../lib/builder/share";
import { citeOf } from "../../lib/builder/cite";
import type { Character, Src } from "../../lib/builder/types";
import Sheet from "./Sheet";
import { Reason } from "./ui";

type Load = { state: "loading" } | { state: "missing" } | { state: "bad"; error: string } | { state: "ok"; c: Character; shared: boolean };

async function copy(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

export default function SheetPage() {
  const router = useRouter();
  const sp = useSearchParams();
  const id = sp.get("c") ?? "";
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [msg, setMsg] = useState("");
  const [manual, setManual] = useState<{ label: string; text: string } | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [note, setNote] = useState("");
  const h1 = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let live = true;
    const run = async () => {
      const packed = packedFromHash(window.location.hash);
      if (packed) {
        const r = await unpackCharacter(packed);
        if (live) setLoad(r.ok ? { state: "ok", c: r.character, shared: true } : { state: "bad", error: r.error });
      } else {
        const c = loadCharacter(id);
        if (live) { setLoad(c ? { state: "ok", c, shared: false } : { state: "missing" }); if (c && !isStored(c.id)) setBlocked(true); }
      }
    };
    void run();
    window.addEventListener("hashchange", run);
    return () => { live = false; window.removeEventListener("hashchange", run); };
  }, [id]);
  useEffect(() => { if (load.state !== "loading") h1.current?.focus({ preventScroll: true }); }, [load.state]);

  const c = load.state === "ok" ? load.c : null;
  const d = useMemo(() => (c ? derive(c) : null), [c]);

  if (load.state === "loading") return <p className="hsg-txt" role="status">Loading…</p>;
  if (load.state === "missing") return (<div className="hsg-intro"><h1 className="hsg-h1" ref={h1} tabIndex={-1}>Character not found</h1><p>This character is not saved in this browser. <Link className="linkish" href="/builder">Back to the builder</Link></p></div>);
  if (load.state === "bad") return (<div className="hsg-intro"><h1 className="hsg-h1" ref={h1} tabIndex={-1}>Share link not readable</h1><div role="alert"><Reason><b>{load.error}</b></Reason></div><p><Link className="linkish" href="/builder">Back to the builder</Link></p></div>);
  if (!c || !d) return null;

  const shared = load.shared;
    const tell = (m: string) => { setMsg(m); setManual(null); };
  const give = async (label: string, text: string) => { if (await copy(text)) tell(`${label} copied.`); else { setMsg(""); setManual({ label, text }); } };
  const onShare = async () => give("Share link", await shareUrl(window.location.origin, c));
  const onExport = () => {
    const url = URL.createObjectURL(new Blob([exportText(c)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = `${(c.name.trim() || "character").replace(/[^\w-]+/g, "-").toLowerCase()}.dhchar.json`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    tell("Character file downloaded.");
  };
  const onSaveCopy = () => {
    const copyOf: Character = { ...c, id: loadCharacter(c.id) ? newId() : c.id };
    if (saveCharacter(copyOf)) { setBlocked(false); router.push(`/builder/sheet?c=${copyOf.id}`); } else setBlocked(true);
  };
  const where: Src[] = [getClass(c.classId)?.src, getSubclass(c.subclassId)?.src, ...ancestryFeatures(c).map((f) => f.src), getCommunity(c.communityId)?.src, getTransformation(c.transformationId)?.src,
    getWeapon(c.primaryId)?.src, getWeapon(c.secondaryId)?.src, getArmor(c.armorId)?.src].filter((s): s is Src => !!s)
    .filter((s, i, a) => a.findIndex((t) => citeOf(t).href === citeOf(s).href && t.book === s.book) === i);
  const onReport = () => give("Report", reportText(c, d, where, note, window.location.origin));

  return (
    <>
      <div className="b-intro-sheet hsg-toolbar">
        <p className="sh-note hsg-note">Level {c.level} {getClass(c.classId)?.name ?? ""}. {shared ? "A shared copy: it is not saved in this browser unless you save it." : blocked ? "Not saved in this browser." : "Saved in this browser."}</p>
        {c.dataVersion !== DATA_VERSION ? <p className="sh-note hsg-note" role="note">The rules data was updated after you built this character; the numbers below use the new data.</p> : null}
        {blocked ? <div role="alert"><Reason><b>Not saved in this browser: export the file to keep it.</b></Reason></div> : null}
        <div className="sh-actions hsg-actions">
          <button className="bbtn hsg-btn hsg-btn--hope" type="button" onClick={() => window.print()}>Print / Save as PDF</button>
          <button className="bbtn hsg-btn hsg-btn--ghost" type="button" onClick={() => void onShare()}>Share link</button>
          <button className="bbtn hsg-btn hsg-btn--ghost" type="button" onClick={onExport}>Export file</button>
          {shared ? <button className="bbtn hsg-btn hsg-btn--ghost" type="button" onClick={onSaveCopy}>Save a copy in this browser</button>
            : <Link className="bbtn hsg-btn hsg-btn--ghost" href={`/builder/edit?c=${c.id}&step=class`}>Edit</Link>}
        </div>
        <p className="sh-note hsg-note" role="status" data-testid="sheet-status">{msg}</p>
        {manual ? (
          <label className="fld" htmlFor="manual-copy"><span className="feat-k hsg-lbl">{manual.label}: copy this text</span>
            <textarea id="manual-copy" className="inp ta" readOnly rows={4} value={manual.text} onFocus={(e) => e.currentTarget.select()} /></label>
        ) : null}
        <details className="report">
          <summary className="linkish">Something wrong? Copy a report</summary>
          <label className="fld" htmlFor="report-note"><span className="feat-k hsg-lbl">What looks wrong (optional)</span>
            <textarea id="report-note" className="inp ta" rows={3} maxLength={MAX_REPORT_NOTE} value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <p className="sh-note hsg-note">The report has the rules data version, the numbers shown and the book pages to check. It leaves out your homebrew text, your name and your answers.</p>
          <button className="bbtn hsg-btn hsg-btn--ghost" type="button" onClick={() => void onReport()}>Copy report</button>
        </details>
      </div>
      <Sheet c={c} d={d} h1Ref={h1} />
    </>
  );
}

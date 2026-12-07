"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { marlowe, newCharacter } from "../../lib/builder/character";
import { deleteCharacter, duplicateCharacter, importText, listCharacters, readAll, saveCharacter } from "../../lib/builder/storage";
import { getClass, getSubclass } from "../../lib/builder/data";
import type { Character } from "../../lib/builder/types";
import { GroupLabel, Intro, Reason, Row } from "./ui";
import { Sv } from "./BuilderRoot";
import { citeOf, core } from "../../lib/builder/cite";
import { firstIncompleteStep, validate } from "../../lib/builder/validate";
import { offerable, readMeta, standing, type Link as SyncLink } from "../../lib/builder/sync";
import { retry, saveToAccount, useSync } from "../../lib/builder/syncRuntime";

const summary = (c: Character) => [getClass(c.classId)?.name, getSubclass(c.subclassId)?.name].filter(Boolean).join(" · ") || "Not started";

export default function Start() {
  const router = useRouter();
  const [list, setList] = useState<Character[] | null>(null);
  const [corrupt, setCorrupt] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [links, setLinks] = useState<Record<string, SyncLink>>({});
  const file = useRef<HTMLInputElement>(null);
  const sync = useSync(), me = sync.userId;
  const refresh = () => { setList(listCharacters()); setLinks(readMeta().links); setCorrupt(readAll().corrupt); };
  // reading the browser's storage must wait until after hydration; sync changes the browser's list too (sign-in merge, the button)
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { refresh(); }, [sync.version]);
  // signed in: another account's characters on this browser are not shown, and never offered to this one
  const shown = list && me ? list.filter((c) => standing(c.id, me, links) !== "other-account") : list;
  const unsaved = shown && me && sync.ready ? offerable(shown, me, links) : [];

  const open = (c: Character) => router.push(`/builder/edit?c=${c.id}&step=class`); // a new or imported character starts at step 1
  const create = (c: Character) => { if (!saveCharacter(c)) setMsg("This browser would not save the character. You can still build it; export the file to keep it."); open(c); };
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const r = importText(await f.text());
    if (!r.ok) { setMsg(r.error); return; }
    const c = { ...r.character, id: readAll().characters[r.character.id] ? newCharacter().id : r.character.id };
    create(c);
  };

  return (
    <>
      <Intro eyebrow="Hope & Fear" title="Character Builder">Build a level 1 Daggerheart character from the Core Rulebook and Hope &amp; Fear. Every option links to its page in the book. {me ? "Your characters are saved to your account, and a copy stays in this browser." : "Your characters stay in this browser."} <a className="textlink" href={citeOf(core(13)).href} target="_blank" rel="noopener">Read Character Creation in the Core Rulebook (p.13)<span className="sr-only">, opens in a new tab</span></a>.</Intro>
      <div className="sh-actions hsg-actions">
        <button className="bbtn hsg-btn hsg-btn--hope" type="button" onClick={() => create(newCharacter())}>New character <Sv id="i-arrow" /></button>
        <button className="bbtn hsg-btn hsg-btn--ghost" type="button" onClick={() => create(marlowe())}>Load the book’s example: Marlowe</button>
        <button className="bbtn hsg-btn hsg-btn--ghost" type="button" onClick={() => file.current?.click()}>Import file</button>
        <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Import a character file" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
      {msg ? <div role="alert"><Reason><b>{msg}</b></Reason></div> : null}
      {corrupt ? <div role="alert"><Reason><b>The saved characters in this browser could not be read, so they are not shown. They have not been deleted.</b></Reason></div> : null}
      {unsaved.length ? (
        <div className="hsg-formcard hsg-cut sync-banner" data-testid="save-banner" role="region" aria-label="Characters not in your account">
          <p className="hsg-txt"><b>{unsaved.length === 1 ? "1 character on this browser isn’t" : `${unsaved.length} characters on this browser aren’t`} saved to your account.</b></p>
          <div className="sh-actions hsg-actions"><button className="bbtn hsg-btn hsg-btn--hope" type="button" disabled={sync.busy} onClick={() => void saveToAccount()}>{sync.busy ? "Saving…" : "Save to my account"}</button></div>
        </div>
      ) : null}
      {sync.note ? <div role={sync.failed.size ? "alert" : "status"} data-testid="save-note"><Reason><b>{sync.note}</b></Reason></div> : null}
      {me && sync.offline ? <p className="hsg-note" role="status">Your account could not be reached, so only this browser’s characters are shown. Changes are kept here and sent when it works again.</p> : null}
      <GroupLabel>Saved characters</GroupLabel>
      {shown === null ? <p className="hsg-txt">Loading…</p> : shown.length === 0 ? <div className="hsg-formcard hsg-cut" data-testid="empty"><p className="hsg-txt">Nothing saved yet. Start a new character above.</p></div> : (
        <ul className="opts hsg-opts hsg-opts--grid" data-testid="saved">
          {shown.map((c) => (
            <Row key={c.id} h="h2" name={c.name || "Unnamed character"} meta={summary(c)}>
              {me && sync.ready && standing(c.id, me, links) === "browser-only" ? <p className="hsg-note sync-row" data-testid="browser-only">This browser only</p> : null}
              {me && sync.failed.has(c.id) ? <p className="hsg-note sync-row" data-testid="failed">Not saved to your account yet. It is still in this browser. <button className="linkish" type="button" onClick={() => void retry(c.id)}>Try again<span className="sr-only"> for {c.name || "unnamed character"}</span></button></p> : null}
              <div className="saved-actions hsg-opt__foot">
                <Link className="bbtn hsg-btn hsg-btn--ghost" href={`/builder/sheet?c=${c.id}`}>Open<span className="sr-only"> {c.name || "unnamed character"}</span></Link>
                <Link className="bbtn hsg-btn hsg-btn--ghost" href={`/builder/edit?c=${c.id}&step=${firstIncompleteStep(validate(c)) ?? "class"}`}>Edit<span className="sr-only"> {c.name || "unnamed character"}</span></Link>
                <button className="bbtn hsg-btn hsg-btn--ghost" type="button" onClick={() => { duplicateCharacter(c.id); refresh(); }}>Duplicate<span className="sr-only"> {c.name || "unnamed character"}</span></button>
                {confirm === c.id ? (
                  <><button className="bbtn hsg-btn hsg-btn--hope" type="button" onClick={() => { deleteCharacter(c.id); setConfirm(null); refresh(); }}>Delete for good</button>
                    <button className="bbtn hsg-btn hsg-btn--ghost" type="button" onClick={() => setConfirm(null)}>Keep</button></>
                ) : <button className="bbtn hsg-btn hsg-btn--ghost" type="button" onClick={() => setConfirm(c.id)}>Delete<span className="sr-only"> {c.name || "unnamed character"}</span></button>}
              </div>
            </Row>
          ))}
        </ul>
      )}
    </>
  );
}

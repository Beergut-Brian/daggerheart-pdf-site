"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { marlowe, newCharacter } from "../../lib/builder/character";
import { deleteCharacter, duplicateCharacter, importText, listCharacters, readAll, saveCharacter } from "../../lib/builder/storage";
import { getClass, getSubclass } from "../../lib/builder/data";
import type { Character } from "../../lib/builder/types";
import { Cite, GroupLabel, Intro, Reason, Row } from "./ui";
import { Sv } from "./BuilderRoot";
import { core } from "../../lib/builder/cite";
import { firstIncompleteStep, validate } from "../../lib/builder/validate";

const summary = (c: Character) => [getClass(c.classId)?.name, getSubclass(c.subclassId)?.name].filter(Boolean).join(" · ") || "Not started";

export default function Start() {
  const router = useRouter();
  const [list, setList] = useState<Character[] | null>(null);
  const [corrupt, setCorrupt] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const refresh = () => { setList(listCharacters()); setCorrupt(readAll().corrupt); };
  // reading the browser's storage must wait until after hydration
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { refresh(); }, []);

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
      <Intro eyebrow="Hope & Fear" title="Character Builder">Build a level 1 Daggerheart character from the Core Rulebook and Hope &amp; Fear. Every option links to its page in the book. Your characters stay in this browser. <Cite src={core(13)} /></Intro>
      <div className="sh-actions hsg-actions">
        <button className="bbtn hsg-btn hsg-btn--hope" type="button" onClick={() => create(newCharacter())}>New character <Sv id="i-arrow" /></button>
        <button className="bbtn hsg-btn hsg-btn--ghost" type="button" onClick={() => create(marlowe())}>Load the book’s example: Marlowe</button>
        <button className="bbtn hsg-btn hsg-btn--ghost" type="button" onClick={() => file.current?.click()}>Import file</button>
        <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Import a character file" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
      {msg ? <div role="alert"><Reason><b>{msg}</b></Reason></div> : null}
      {corrupt ? <div role="alert"><Reason><b>The saved characters in this browser could not be read, so they are not shown. They have not been deleted.</b></Reason></div> : null}
      <GroupLabel>Saved characters</GroupLabel>
      {list === null ? <p className="hsg-txt">Loading…</p> : list.length === 0 ? <div className="hsg-formcard hsg-cut" data-testid="empty"><p className="hsg-txt">Nothing saved yet. Start a new character above.</p></div> : (
        <ul className="opts hsg-opts hsg-opts--grid" data-testid="saved">
          {list.map((c) => (
            <Row key={c.id} h="h2" name={c.name || "Unnamed character"} meta={summary(c)}>
              <div className="saved-actions hsg-opt__foot">
                <Link className="bbtn hsg-btn hsg-btn--ghost" href={`/builder/sheet?c=${c.id}`}>Open<span className="sr-only"> {c.name || "unnamed character"}</span></Link>
                <Link className="bbtn hsg-btn hsg-btn--quiet" href={`/builder/edit?c=${c.id}&step=${firstIncompleteStep(validate(c)) ?? "class"}`}>Edit<span className="sr-only"> {c.name || "unnamed character"}</span></Link>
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

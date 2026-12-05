"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { marlowe, newCharacter } from "../../lib/builder/character";
import { deleteCharacter, duplicateCharacter, importText, listCharacters, readAll, saveCharacter } from "../../lib/builder/storage";
import { getClass, getSubclass } from "../../lib/builder/data";
import type { Character } from "../../lib/builder/types";
import { Cite } from "./ui";
import { core } from "../../lib/builder/cite";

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

  const open = (c: Character) => router.push(`/builder/edit?c=${c.id}&step=class`);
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
      <h1 className="b-h1" id="step-h" tabIndex={-1}>Character Builder</h1>
      <p className="b-intro">Build a level 1 Daggerheart character from the Core Rulebook and Hope &amp; Fear. Every option links to its page in the book. Your characters stay in this browser. <Cite src={core(13)} /></p>
      <div className="sh-actions" style={{ display: "flex", gap: "var(--space-3)", flexWrap: "wrap", margin: "var(--space-6) 0" }}>
        <button className="bbtn bbtn--light" type="button" onClick={() => create(newCharacter())}>New character</button>
        <button className="bbtn" type="button" onClick={() => create(marlowe())}>Load the book’s example: Marlowe</button>
        <button className="bbtn" type="button" onClick={() => file.current?.click()}>Import file</button>
        <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Import a character file" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
      {msg ? <div className="err" role="alert"><p><b>{msg}</b></p></div> : null}
      {corrupt ? <div className="err" role="alert"><p><b>The saved characters in this browser could not be read, so they are not shown. They have not been deleted.</b></p></div> : null}
      <p className="group-label">Saved characters</p>
      {list === null ? <p className="b-intro">Loading…</p> : list.length === 0 ? <p className="b-intro" data-testid="empty">Nothing saved yet. Start a new character above.</p> : (
        <ul className="opts" data-testid="saved">
          {list.map((c) => (
            <li className="opt" key={c.id}>
              <div className="saved-row">
                <div><h2 className="opt-name" style={{ margin: 0 }}>{c.name || "Unnamed character"}</h2><p className="opt-facts">{summary(c)}</p></div>
                <div className="saved-actions">
                  <Link className="bbtn bbtn--quiet" href={`/builder/edit?c=${c.id}&step=class`}>Open<span className="sr-only"> {c.name || "unnamed character"}</span></Link>
                  <button className="bbtn bbtn--quiet" type="button" onClick={() => { duplicateCharacter(c.id); refresh(); }}>Duplicate<span className="sr-only"> {c.name || "unnamed character"}</span></button>
                  {confirm === c.id ? (
                    <><button className="bbtn bbtn--light" type="button" onClick={() => { deleteCharacter(c.id); setConfirm(null); refresh(); }}>Delete for good</button>
                      <button className="bbtn bbtn--quiet" type="button" onClick={() => setConfirm(null)}>Keep</button></>
                  ) : <button className="bbtn bbtn--quiet" type="button" onClick={() => setConfirm(c.id)}>Delete<span className="sr-only"> {c.name || "unnamed character"}</span></button>}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

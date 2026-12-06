"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { useAccount, type Account } from "../../lib/feedback/account";
import type { Db } from "../../lib/feedback/api";

/** The GM's database handle, or the line to show instead. The server has already shut /admin to everyone else; this is the
 *  page's own check, and the database refuses the GM functions again. */
export function useGmDb(): { db: Db | null; account: Account; notice: ReactNode } {
  const { db, account } = useAccount();
  if (db === null) return { db: null, account, notice: <p className="fb-muted" role="status">Accounts are not switched on here.</p> };
  if (db === undefined || account.state === "loading") return { db: null, account, notice: <p className="fb-muted" role="status">Loading…</p> };
  if (account.state !== "in" || !account.gm) return { db: null, account, notice: <p className="fb-msg" role="alert">Not available.</p> };
  return { db, account, notice: null };
}

/** A modal dialog (focus stays inside, Escape closes). The parent renders it only while it is open. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog ref={ref} className="ad-dialog" aria-labelledby="ad-dialog-h" onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="ad-dialog-in">
        <h2 id="ad-dialog-h">{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

export function ConfirmDelete({ title, what, busy, onYes, onNo }: { title: string; what: string; busy?: boolean; onYes: () => void; onNo: () => void }) {
  return (
    <Modal title={title} onClose={onNo}>
      <p>{what}</p>
      <p className="fb-row">
        <button className="fb-btn ad-danger" type="button" disabled={busy} onClick={onYes}>Delete for good</button>
        <button className="fb-btn fb-btn--quiet" type="button" onClick={onNo}>Keep it</button>
      </p>
    </Modal>
  );
}

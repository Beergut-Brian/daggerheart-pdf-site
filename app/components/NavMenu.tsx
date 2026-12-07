"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";

export type NavMenuItem = { href: string; label: string; current?: boolean };

/** A top-level link that is also a dropdown (Daggerheart Resources, Workshop). Still a link to `href`. Hover or focus opens the list; the caret button toggles it (touch, keyboard). */
export default function NavMenu({ id, href, label, caretLabel, current, items, end }: {
  id: string; href: string; label: ReactNode; caretLabel: string; current: boolean; items: NavMenuItem[]; end?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLLIElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mouse = useRef(false); // a mouse click arrives already hovered (so already open): keep it open; leaving closes
  const caret = useRef<HTMLButtonElement>(null);

  const cancel = () => clearTimeout(timer.current);
  const openNow = () => { cancel(); setOpen(true); };
  const closeSoon = () => { cancel(); timer.current = setTimeout(() => setOpen(false), 200); };

  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  useEffect(() => cancel, []);

  return (
    <li
      ref={root}
      className={`nav-menu${end ? " nav-menu--end" : ""}`}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") openNow(); }}
      onPointerLeave={(e) => { if (e.pointerType === "mouse") closeSoon(); }}
      onBlur={(e) => { if (!root.current?.contains(e.relatedTarget as Node | null)) closeSoon(); }}
      onKeyDown={(e) => { if (e.key === "Escape" && open) { setOpen(false); if (root.current?.contains(document.activeElement)) caret.current?.focus(); } }}
    >
      <Link href={href} onFocus={openNow} aria-current={current ? "page" : undefined}>{label}</Link>
      <button ref={caret} type="button" className="nav-caret" aria-label={caretLabel} aria-expanded={open} aria-controls={id} onPointerDown={(e) => { mouse.current = e.pointerType === "mouse"; }} onClick={() => { if (mouse.current) { mouse.current = false; openNow(); } else setOpen((o) => !o); }}>
        <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false"><path d="M2 4.25 6 8l4-3.75" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      <ul id={id} className="nav-dropdown" hidden={!open}>
        {items.map((it) => (
          <li key={it.href}><Link href={it.href} aria-current={it.current ? "page" : undefined} onClick={() => setOpen(false)}>{it.label}</Link></li>
        ))}
      </ul>
    </li>
  );
}

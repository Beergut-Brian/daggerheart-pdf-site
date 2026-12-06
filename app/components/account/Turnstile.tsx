"use client";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";

type Api = { render(el: HTMLElement, o: Record<string, unknown>): string; reset(id?: string): void; remove(id?: string): void };
declare global { interface Window { turnstile?: Api } }

const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<Api> | null = null;
function load(): Promise<Api> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise<Api>((res, rej) => {
    const s = document.createElement("script");
    s.src = SRC; s.async = true;
    s.onload = () => (window.turnstile ? res(window.turnstile) : rej(new Error("turnstile")));
    s.onerror = () => { loading = null; rej(new Error("turnstile")); };
    document.head.appendChild(s);
  });
  return loading;
}

export type TurnstileHandle = { reset(): void };

/** Cloudflare Turnstile. A token is single-use, so the form calls reset() after each send. */
export default function Turnstile({ siteKey, onToken, onError, handle }: { siteKey: string; onToken: (t: string | null) => void; onError: () => void; handle?: Ref<TurnstileHandle> }) {
  const box = useRef<HTMLDivElement>(null);
  const id = useRef<string | null>(null);
  const cb = useRef({ onToken, onError });
  useEffect(() => { cb.current = { onToken, onError }; });
  useImperativeHandle(handle, () => ({ reset: () => { cb.current.onToken(null); if (id.current && window.turnstile) window.turnstile.reset(id.current); } }), []);
  useEffect(() => {
    let gone = false;
    load().then((api) => {
      if (gone || !box.current) return;
      id.current = api.render(box.current, {
        sitekey: siteKey, theme: "dark",
        callback: (t: string) => cb.current.onToken(t),
        "expired-callback": () => cb.current.onToken(null),
        "error-callback": () => { cb.current.onToken(null); cb.current.onError(); },
      });
    }, () => cb.current.onError());
    return () => { gone = true; if (id.current && window.turnstile) window.turnstile.remove(id.current); id.current = null; };
  }, [siteKey]);
  return <div ref={box} className="acct-turnstile" />;
}

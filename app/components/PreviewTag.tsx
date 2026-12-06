"use client";

import { useRef, useSyncExternalStore } from "react";

const noSubscribe = () => () => {};

/**
 * True when this browser can run the /table scene: it only needs WebGL 2.
 * HTML-in-Canvas (Chrome 157+) makes the table's surfaces live HTML, but /table falls back to
 * painted surfaces without it (surfaces.js detect()), so that is never a reason to keep anyone out.
 * Opera GX and other Chromium builds without the flag were wrongly turned away by the old check.
 */
export function canDrawHtmlInCanvas(): boolean {
  if (typeof document === "undefined") return false;
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

/** Hero tag: opens the /table scene where the browser has WebGL 2, otherwise explains why not. */
export default function PreviewTag({ href = "/table" }: { href?: string }) {
  // null on the server and during hydration, the real answer in the browser
  const supported = useSyncExternalStore<boolean | null>(noSubscribe, canDrawHtmlInCanvas, () => null);
  const dialog = useRef<HTMLDialogElement>(null);

  const onClick = () => {
    if (supported ?? canDrawHtmlInCanvas()) {
      window.location.assign(href);
    } else {
      dialog.current?.showModal();
    }
  };

  return (
    <>
      <button type="button" className="tag tag-button" onClick={onClick} data-supported={supported === null ? undefined : String(supported)}>
        Preview the new version
      </button>
      <dialog ref={dialog} className="preview-dialog" aria-labelledby="preview-dialog-title">
        <h2 id="preview-dialog-title">Not in this browser yet</h2>
        <p>The new version is a 3D scene and needs WebGL 2, which this browser has turned off or doesn&rsquo;t have.</p>
        <p>Try an up-to-date Chrome, Edge, Firefox, Safari or Opera, or check that hardware acceleration is on.</p>
        <form method="dialog">
          <button type="submit" className="preview-dialog-close" autoFocus>Got it</button>
        </form>
      </dialog>
    </>
  );
}

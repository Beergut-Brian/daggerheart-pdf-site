import type { ReactNode } from "react";
import { SPRITE } from "./sprite-data";
import SyncRunner from "./SyncRunner";

/** The scope for every builder style: tokens, type and page background live on .hsg-root, so nothing leaks to the rest of the site. */
export default function BuilderRoot({ children }: { children: ReactNode }) {
  return (
    <div className="hsg-root">
      <svg className="hsg-sprite" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: SPRITE }} />
      <SyncRunner />
      <main id="main" className="hsg-builder hsg-wrap b-main">{children}</main>
    </div>
  );
}

/** A sprite icon or sigil. */
export const Sv = ({ id, className }: { id: string; className?: string }) => (
  <svg className={className} aria-hidden="true" focusable="false"><use href={`#hsg-${id}`} /></svg>
);

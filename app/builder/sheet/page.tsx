import type { Metadata } from "next";
import { Suspense } from "react";
import BuilderRoot from "../../components/builder/BuilderRoot";
import SiteNav from "../../components/SiteNav";
import SheetPage from "../../components/builder/SheetPage";

export const metadata: Metadata = { title: "Character sheet | High Sodium Gaming" };

export default function SheetRoute() {
  return (
    <>
      <SiteNav current="builder" />
      <BuilderRoot><Suspense fallback={<p className="hsg-txt">Loading…</p>}><SheetPage /></Suspense></BuilderRoot>
    </>
  );
}

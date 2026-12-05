import type { Metadata } from "next";
import { Suspense } from "react";
import SiteNav from "../../components/SiteNav";
import SheetPage from "../../components/builder/SheetPage";

export const metadata: Metadata = { title: "Character sheet | High Sodium Gaming" };

export default function SheetRoute() {
  return (
    <>
      <SiteNav current="builder" />
      <main id="main" className="b-main"><Suspense fallback={<p className="b-intro">Loading…</p>}><SheetPage /></Suspense></main>
    </>
  );
}

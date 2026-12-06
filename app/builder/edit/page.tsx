import type { Metadata } from "next";
import { Suspense } from "react";
import BuilderRoot from "../../components/builder/BuilderRoot";
import SiteNav from "../../components/SiteNav";
import Editor from "../../components/builder/Editor";

export const metadata: Metadata = { title: "Build a character | High Sodium Gaming" };

export default function EditPage() {
  return (
    <>
      <SiteNav current="builder" />
      <BuilderRoot><Suspense fallback={<p className="hsg-txt">Loading…</p>}><Editor /></Suspense></BuilderRoot>
    </>
  );
}

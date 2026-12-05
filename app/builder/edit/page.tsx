import type { Metadata } from "next";
import { Suspense } from "react";
import SiteNav from "../../components/SiteNav";
import Editor from "../../components/builder/Editor";

export const metadata: Metadata = { title: "Build a character | High Sodium Gaming" };

export default function EditPage() {
  return (
    <>
      <SiteNav current="builder" />
      <main id="main" className="b-main"><Suspense fallback={<p className="b-intro">Loading…</p>}><Editor /></Suspense></main>
    </>
  );
}

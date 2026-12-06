import type { Metadata } from "next";
import Link from "next/link";
import Roadmap from "../../components/feedback/Roadmap";
import SiteNav from "../../components/SiteNav";

export const metadata: Metadata = { title: "Roadmap | High Sodium Gaming" };

export default function RoadmapPage() {
  return (
    <>
      <SiteNav current="ideas" />
      <main id="main" className="fb-main fb-main--wide">
        <header className="fb-head">
          <span className="tag">Roadmap</span>
          <h1 className="display"><span className="dim">What&rsquo;s coming,</span>{" "}<span className="bright">and what&rsquo;s here</span></h1>
          <p className="fb-lede">Requests we have planned, are building, or recently shipped. <Link className="fb-link" href="/ideas">All requests</Link> · <Link className="fb-link" href="/changelog">Changelog</Link></p>
        </header>
        <Roadmap />
      </main>
    </>
  );
}

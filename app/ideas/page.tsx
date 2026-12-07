import type { Metadata } from "next";
import Link from "next/link";
import Board from "../components/feedback/Board";
import SiteNav from "../components/SiteNav";

export const metadata: Metadata = { title: "Ideas | High Sodium Gaming", description: "Request a feature, vote on what you want next, and follow what is planned." };

export default function Ideas() {
  return (
    <>
      <SiteNav current="ideas" />
      <main id="main" className="fb-main">
        <header className="fb-head">
          <span className="tag">Feature board</span>
          <h1 className="display"><span className="dim">What should we</span>{" "}<span className="bright">build next?</span></h1>
          <p className="fb-lede">Anyone can read. Sign in with an email code to request, vote and comment. Votes and comments tell us what to build. See the <Link className="fb-link" href="/ideas/roadmap">roadmap</Link> or what already <Link className="fb-link" href="/changelog">shipped</Link>.</p>
        </header>
        <Board />
      </main>
    </>
  );
}

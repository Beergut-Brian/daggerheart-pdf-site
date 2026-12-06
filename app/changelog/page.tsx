import type { Metadata } from "next";
import Link from "next/link";
import SiteNav from "../components/SiteNav";
import EntryView from "../components/changelog/EntryView";
import { getChangelog } from "../lib/changelog/db";

export const metadata: Metadata = { title: "Changelog | High Sodium Gaming", description: "What changed on the site, newest first." };

/** Read from the database on the server, kept for a few minutes; publishing in /admin refreshes it at once. */
export const revalidate = 300;

export default async function Changelog() {
  const entries = await getChangelog();
  return (
    <>
      <SiteNav current="changelog" />
      <main id="main" className="fb-main">
        <header className="fb-head">
          <span className="tag">{entries.length} {entries.length === 1 ? "release" : "releases"}</span>
          <h1 className="display"><span className="dim">What&rsquo;s</span>{" "}<span className="bright">new</span></h1>
          <p className="fb-lede">Every change to the site and the character builder, newest first. Have an idea? <Link className="fb-link" href="/ideas">Request it</Link>.</p>
        </header>
        {entries.length === 0 ? <p className="fb-muted">No releases yet.</p> : null}
        <ol className="cl-list" aria-label="Releases">
          {entries.map((e) => <EntryView key={e.slug} e={e} />)}
        </ol>
        <p className="fb-foot">Wanna have a say? <Link className="fb-link" href="/ideas">Submit your idea</Link></p>
      </main>
    </>
  );
}

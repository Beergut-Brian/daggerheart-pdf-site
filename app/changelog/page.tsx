import type { Metadata } from "next";
import Link from "next/link";
import SiteNav from "../components/SiteNav";
import { loadChangelog } from "../lib/changelog/load";
import { formatEntryDate } from "../lib/changelog/parse";

export const metadata: Metadata = { title: "Changelog | High Sodium Gaming", description: "What changed on the site, newest first." };

export default function Changelog() {
  const entries = loadChangelog();
  return (
    <>
      <SiteNav current="changelog" />
      <main id="main" className="fb-main">
        <header className="fb-head">
          <span className="tag">{entries.length} {entries.length === 1 ? "release" : "releases"}</span>
          <h1 className="display"><span className="dim">What&rsquo;s</span>{" "}<span className="bright">new</span></h1>
          <p className="fb-lede">Every change to the site and the character builder, newest first. Have an idea? <Link className="fb-link" href="/ideas">Request it</Link>.</p>
        </header>
        <ol className="cl-list" aria-label="Releases">
          {entries.map((e) => (
            <li key={e.slug} id={e.slug} className="cl-entry">
              <div className="cl-meta">
                <time dateTime={e.date}>{formatEntryDate(e.date)}</time>
                {e.version ? <span className="cl-version">{e.version}</span> : null}
              </div>
              <div className="cl-body">
                <h2><a className="cl-anchor" href={`#${e.slug}`}>{e.title}</a></h2>
                <p className="cl-summary">{e.summary}</p>
                {e.sections.map((s) => (
                  <section key={s.kind} className="cl-sec" aria-label={`${s.kind} in ${e.title}`}>
                    <h3 className={`cl-kind cl-kind--${s.kind.toLowerCase()}`}>{s.kind}</h3>
                    <ul>
                      {s.items.map((it, i) => (
                        <li key={i}>{it.text}{it.ideas.map((id) => <Link key={id} className="cl-idea" href={`/ideas/${id}`}>Requested on the board</Link>)}</li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            </li>
          ))}
        </ol>
        <p className="fb-foot">Wanna have a say? <Link className="fb-link" href="/ideas">Submit your idea</Link></p>
      </main>
    </>
  );
}

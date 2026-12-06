import Link from "next/link";
import type { ChangeEntry } from "../../lib/changelog/parse";
import { formatEntryDate } from "../../lib/changelog/parse";

/** One release as /changelog shows it. The admin preview renders the same thing, so what the GM sees is what visitors get.
 *  `headingLevel` 2 on the page; the preview uses it inside its own heading. */
export default function EntryView({ e }: { e: ChangeEntry }) {
  return (
    <li id={e.slug} className="cl-entry">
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
        {e.ideas?.length ? (
          <p className="cl-shipped">Requested on the board: {e.ideas.map((d, i) => (
            <span key={d.id}>{i ? ", " : ""}<Link className="cl-idea-link" href={`/ideas/${d.id}`}>{d.title}</Link></span>
          ))}</p>
        ) : null}
      </div>
    </li>
  );
}

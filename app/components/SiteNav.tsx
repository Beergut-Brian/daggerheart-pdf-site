import Link from "next/link";
import { books } from "../books";

/** The floating light pill nav. `current` marks the active top-level link. */
export default function SiteNav({ current }: { current?: "home" | "resources" | "builder" | "changelog" | "ideas" }) {
  return (
    <header className="site-nav">
      <nav className="nav-pill" aria-label="Main">
        <Link className="wordmark" href="/">{/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="mark" src="/brand/shaker.png" alt="High Sodium Gaming" width={31} height={28} /><span className="wm-text">High Sodium Gaming</span></Link>
        <ul className="nav-links">
          <li className="nav-home"><Link href="/" aria-current={current === "home" ? "page" : undefined}>Home</Link></li>
          <li><Link href="/resources" aria-current={current === "resources" ? "page" : undefined}><span className="nav-extra">Daggerheart </span>Resources</Link></li>
          <li className="nav-builder"><Link href="/builder" aria-current={current === "builder" ? "page" : undefined}><span className="nav-extra">Character </span>Builder</Link></li>
          <li><Link href="/changelog" aria-current={current === "changelog" ? "page" : undefined}>Changelog</Link></li>
          <li><Link href="/ideas" aria-current={current === "ideas" ? "page" : undefined}>Ideas</Link></li>
          <li className="nav-divider" aria-hidden="true" />
          {books.map((b) => (
            <li key={b.slug} className="nav-books"><Link href={`/resources/${b.slug}`}>{b.navLabel}</Link></li>
          ))}
        </ul>
      </nav>
    </header>
  );
}

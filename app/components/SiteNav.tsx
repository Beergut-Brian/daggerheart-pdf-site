import Link from "next/link";
import { books } from "../books";
import { supabaseSettings } from "../lib/supabase/env";
import NavAccount from "./NavAccount";
import NavMenu from "./NavMenu";

/** The label of the feedback tab (Changelog, Roadmap, Ideas Board). Kaden may rename it: change it here only. */
export const NAV_FEEDBACK_LABEL = "Workshop";

type Current = "home" | "resources" | "builder" | "changelog" | "ideas" | "roadmap";

/** The floating light pill nav. `current` marks the active top-level link (and the page inside the Workshop menu). */
export default function SiteNav({ current }: { current?: Current }) {
  const here = (c: Current) => (current === c ? "page" : undefined);
  return (
    <header className="site-nav">
      <nav className="nav-pill" aria-label="Main">
        <Link className="wordmark" href="/">{/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="mark" src="/brand/shaker.png" alt="High Sodium Gaming" width={31} height={28} /><span className="wm-text">High Sodium Gaming</span></Link>
        <ul className="nav-links">
          <li className="nav-home"><Link href="/" aria-current={here("home")}>Home</Link></li>
          <NavMenu id="nav-books-menu" href="/resources" label={<><span className="nl-x">Daggerheart </span>Resources</>} caretLabel="Daggerheart Resources books" current={current === "resources"}
            items={books.map((b) => ({ href: `/resources/${b.slug}`, label: b.navLabel }))} />
          <li className="nav-builder"><Link href="/builder" aria-current={here("builder")}><span className="nl-x">Character </span>Builder</Link></li>
          <NavMenu id="nav-workshop-menu" href="/ideas" label={NAV_FEEDBACK_LABEL} caretLabel={`${NAV_FEEDBACK_LABEL} pages`} current={current === "changelog" || current === "ideas" || current === "roadmap"} end
            items={[
              { href: "/changelog", label: "Changelog", current: current === "changelog" },
              { href: "/ideas/roadmap", label: "Roadmap", current: current === "roadmap" },
              { href: "/ideas", label: "Ideas Board", current: current === "ideas" },
            ]} />
        </ul>
      </nav>
      {supabaseSettings() ? <NavAccount /> : null}
    </header>
  );
}

import Link from "next/link";
import { supabaseSettings } from "../lib/supabase/env";
import NavAccount from "./NavAccount";
import ResourcesMenu from "./ResourcesMenu";

/** The floating light pill nav. `current` marks the active top-level link.
 *  /changelog and /ideas are reachable by direct link only for now (Kaden, Dec 6): not in this nav. */
export default function SiteNav({ current }: { current?: "home" | "resources" | "builder" | "changelog" | "ideas" }) {
  return (
    <header className="site-nav">
      <nav className="nav-pill" aria-label="Main">
        <Link className="wordmark" href="/">{/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="mark" src="/brand/shaker.png" alt="High Sodium Gaming" width={31} height={28} /><span className="wm-text">High Sodium Gaming</span></Link>
        <ul className="nav-links">
          <li className="nav-home"><Link href="/" aria-current={current === "home" ? "page" : undefined}>Home</Link></li>
          <ResourcesMenu current={current === "resources"} />
          <li className="nav-builder"><Link href="/builder" aria-current={current === "builder" ? "page" : undefined}>Character Builder</Link></li>
        </ul>
      </nav>
      {supabaseSettings() ? <NavAccount /> : null}
    </header>
  );
}

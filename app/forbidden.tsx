import type { Metadata } from "next";
import Link from "next/link";
import SiteNav from "./components/SiteNav";

export const metadata: Metadata = { title: "Not available | High Sodium Gaming" };

/** The plain page for /admin when you are signed out or not the GM. It says nothing about what is behind it. */
export default function Forbidden() {
  return (
    <>
      <SiteNav />
      <main id="main" className="fb-main">
        <div className="fb-card">
          <h1 className="fb-h1">Not available</h1>
          <p>This page is not available to you.</p>
          <p><Link className="fb-link" href="/">Back to the home page</Link></p>
        </div>
      </main>
    </>
  );
}

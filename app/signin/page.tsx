import type { Metadata } from "next";
import Link from "next/link";
import BuilderRoot from "../components/builder/BuilderRoot";
import SiteNav from "../components/SiteNav";
import SignInForm from "../components/account/SignInForm";
import { safeNext } from "../lib/auth/signin";

export const metadata: Metadata = { title: "Sign in | High Sodium Gaming" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const q = await searchParams;
  const next = safeNext(q.next, "/");
  return (
    <>
      <SiteNav />
      <BuilderRoot>
        <div className="hsg-intro">
          <h1 className="hsg-h1">Sign in</h1>
          <p>Request features, vote and comment on the ideas board. Your email is the only thing we ask for, and it is never shown to anyone.</p>
        </div>
        <SignInForm next={next} reason={q.error} />
        <p className="hsg-txt"><Link href={next}>Back to where you were</Link></p>
      </BuilderRoot>
    </>
  );
}

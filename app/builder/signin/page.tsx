import type { Metadata } from "next";
import Link from "next/link";
import BuilderRoot from "../../components/builder/BuilderRoot";
import SiteNav from "../../components/SiteNav";
import SignInForm from "../../components/account/SignInForm";
import { safeNext } from "../../lib/auth/signin";

export const metadata: Metadata = { title: "Sign in | High Sodium Gaming" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const q = await searchParams;
  return (
    <>
      <SiteNav current="builder" />
      <BuilderRoot>
        <div className="hsg-intro">
          <h1 className="hsg-h1">Sign in</h1>
          <p>Keep your characters on every device. Your email is the only thing we ask for.</p>
        </div>
        <SignInForm next={safeNext(q.next)} reason={q.error} />
        <p className="hsg-txt"><Link href="/builder">Back to the builder</Link></p>
      </BuilderRoot>
    </>
  );
}

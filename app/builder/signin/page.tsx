import { redirect } from "next/navigation";
import { safeNext } from "../../lib/auth/signin";

/** The sign-in page now lives at /signin for the whole site. Old links land there with their return path. */
export default async function BuilderSignInRedirect({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const q = await searchParams;
  const p = new URLSearchParams({ next: safeNext(q.next) });
  if (q.error) p.set("error", q.error);
  redirect(`/signin?${p}`);
}

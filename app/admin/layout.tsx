import type { Metadata } from "next";
import { forbidden } from "next/navigation";
import AdminNav from "../components/admin/AdminNav";
import SiteNav from "../components/SiteNav";
import { isGm } from "../lib/admin/guard";

export const metadata: Metadata = { title: "Admin | High Sodium Gaming" };
export const dynamic = "force-dynamic";

/** Everything under /admin is for the GM (profiles.role = 'gm'). Anyone else gets the plain "not available" page and never
 *  the tools. The database refuses the GM functions to non-GMs as well; this is the second lock. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await isGm())) forbidden();
  return (
    <>
      <SiteNav />
      <main id="main" className="fb-main fb-main--wide ad-main">
        <AdminNav />
        {children}
      </main>
    </>
  );
}

import ChangelogEditor from "../../../components/admin/ChangelogEditor";

/** /admin/changelog/new starts a new entry; /admin/changelog/<slug> edits one. Slugs start with a date, so "new" cannot clash. */
export default async function EditEntry({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ saved?: string }> }) {
  const { slug } = await params;
  const { saved } = await searchParams;
  return <ChangelogEditor slug={slug === "new" ? null : slug} justSaved={saved} />;
}

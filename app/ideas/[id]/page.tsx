import type { Metadata } from "next";
import IdeaView from "../../components/feedback/IdeaView";
import SiteNav from "../../components/SiteNav";
import { loadChangelog } from "../../lib/changelog/load";

export const metadata: Metadata = { title: "Request | High Sodium Gaming" };

export default async function IdeaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const changelog = loadChangelog().map((e) => ({ slug: e.slug, title: e.title, date: e.date }));
  return (
    <>
      <SiteNav current="ideas" />
      <main id="main" className="fb-main">
        <IdeaView id={id} changelog={changelog} />
      </main>
    </>
  );
}

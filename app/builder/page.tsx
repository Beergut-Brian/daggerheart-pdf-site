import type { Metadata } from "next";
import BuilderRoot from "../components/builder/BuilderRoot";
import SiteNav from "../components/SiteNav";
import Start from "../components/builder/Start";

export const metadata: Metadata = { title: "Character Builder | High Sodium Gaming" };

export default function BuilderPage() {
  return (
    <>
      <SiteNav current="builder" />
      <BuilderRoot><Start /></BuilderRoot>
    </>
  );
}

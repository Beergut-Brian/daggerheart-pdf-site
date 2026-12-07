import type { Metadata } from "next";
import SettingsForm from "../../components/account/SettingsForm";
import SiteNav from "../../components/SiteNav";

export const metadata: Metadata = { title: "Settings | High Sodium Gaming" };

export default function SettingsPage() {
  return (
    <>
      <SiteNav />
      <main id="main" className="fb-main">
        <header className="fb-head">
          <span className="tag">Account</span>
          <h1 className="display"><span className="bright">Settings</span></h1>
        </header>
        <SettingsForm />
      </main>
    </>
  );
}

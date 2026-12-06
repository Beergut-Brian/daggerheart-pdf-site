// Prints the SQL that seeds public.changelog_entries / changelog_items from content/changelog/*.md (used once to write
// supabase/migrations/0005_admin.sql). The markdown files stay in the repo as the seed source and as the offline fallback
// (app/data/changelog.json) when accounts are off or the database cannot be reached.
import { buildChangelog } from "./build-changelog.mjs";

const q = (s) => `$cl$${s}$cl$`;
const out = [];
for (const e of buildChangelog()) {
  out.push(`insert into public.changelog_entries (slug, entry_date, title, version, summary, status, published_at, created_at, updated_at) values (${q(e.slug)}, '${e.date}', ${q(e.title)}, ${e.version ? q(e.version) : "null"}, ${q(e.summary)}, 'published', '${e.date}T12:00:00Z', '${e.date}T12:00:00Z', '${e.date}T12:00:00Z');`);
  for (const s of e.sections) {
    out.push(`insert into public.changelog_items (entry_slug, kind, position, text) values`);
    out.push(s.items.map((it, i) => `  (${q(e.slug)}, '${s.kind}', ${i}, ${q(it.text)})`).join(",\n") + ";");
  }
  out.push("");
}
console.log(out.join("\n"));

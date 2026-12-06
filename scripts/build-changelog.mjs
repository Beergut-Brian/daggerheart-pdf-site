// Reads content/changelog/*.md (one release per file) and writes app/data/changelog.json for the /changelog page and the
// GM's changelog picker. Runs before dev and build. A bad file stops the build with the reason.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseEntry, sortEntries } from "../app/lib/changelog/parse.mjs";

export function buildChangelog(dir = "content/changelog") {
  const files = readdirSync(dir).filter((f) => f.endsWith(".md"));
  return sortEntries(files.map((f) => parseEntry(f.slice(0, -3), readFileSync(join(dir, f), "utf8"))));
}

if (process.argv[1]?.endsWith("build-changelog.mjs")) {
  const out = "app/data/changelog.json";
  mkdirSync("app/data", { recursive: true });
  writeFileSync(out, JSON.stringify(buildChangelog(), null, 2) + "\n");
  console.log(`changelog: ${out}`);
}

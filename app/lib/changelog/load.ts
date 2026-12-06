import data from "../../data/changelog.json";
import type { ChangeEntry } from "./parse";

/** The release notes built from content/changelog/*.md by scripts/build-changelog.mjs (prebuild, predev): the seed of the
 *  database and the fallback when it cannot be read. The site reads the database through db.ts. */
export function loadChangelog(): ChangeEntry[] {
  return data as ChangeEntry[];
}

import data from "../../data/changelog.json";
import type { ChangeEntry } from "./parse";

/** Every release note, newest first. The JSON is built from content/changelog/*.md by scripts/build-changelog.mjs (prebuild, predev). */
export function loadChangelog(): ChangeEntry[] {
  return data as ChangeEntry[];
}

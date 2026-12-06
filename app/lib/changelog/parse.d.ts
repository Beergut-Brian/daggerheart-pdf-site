export type ChangeItem = { text: string; ideas: string[] };
export type ChangeSection = { kind: "New" | "Improved" | "Fixed"; items: ChangeItem[] };
export type ChangeEntry = {
  /** The file name without .md, also the page anchor: 2026-12-06-a-new-look */
  slug: string;
  date: string;
  title: string;
  version?: string;
  summary: string;
  sections: ChangeSection[];
};
export const SECTION_KINDS: readonly ["New", "Improved", "Fixed"];
export function parseItem(line: string): ChangeItem;
export function parseEntry(slug: string, raw: string): ChangeEntry;
export function sortEntries(list: ChangeEntry[]): ChangeEntry[];
export function formatEntryDate(date: string): string;

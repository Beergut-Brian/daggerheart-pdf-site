import { describe, expect, it } from "vitest";
import { loadChangelog } from "../../app/lib/changelog/load";
import { buildChangelog } from "../../scripts/build-changelog.mjs";
import { formatEntryDate, parseEntry, parseItem, sortEntries } from "../../app/lib/changelog/parse.mjs";

const ID = "3f2a9c1e-5b7d-4e08-9a41-0c6d2b8e7f10";

describe("changelog parser", () => {
  const raw = `---
date: 2026-12-06
title: "A title"
version: Builder 1.2
summary: One line.
---

## Fixed
- Second thing
## New
- First thing {idea: ${ID.toUpperCase()}}
- Another
## Improved
-
`;
  it("reads the front matter, orders New / Improved / Fixed and drops empty sections", () => {
    const e = parseEntry("2026-12-06-a-title", raw);
    expect(e).toMatchObject({ slug: "2026-12-06-a-title", date: "2026-12-06", title: "A title", version: "Builder 1.2", summary: "One line." });
    expect(e.sections.map((s) => s.kind)).toEqual(["New", "Fixed"]);
    expect(e.sections[0].items).toEqual([{ text: "First thing", ideas: [ID] }, { text: "Another", ideas: [] }]);
  });
  it("version is optional", () => {
    expect(parseEntry("2026-12-06-x", raw.replace("version: Builder 1.2\n", "")).version).toBeUndefined();
  });
  it("names several ideas on one item", () => {
    expect(parseItem(`Both {ideas: ${ID}, ${ID.replace("3f2a", "4f2a")}}`).ideas).toHaveLength(2);
  });
  it("refuses a bad file name, date, missing title or an unknown section", () => {
    expect(() => parseEntry("Notes", raw)).toThrow(/file name/);
    expect(() => parseEntry("2026-12-07-x", raw)).toThrow(/start with its date/);
    expect(() => parseEntry("2026-12-06-x", raw.replace("2026-12-06", "6 Dec"))).toThrow(/date/);
    expect(() => parseEntry("2026-12-06-x", raw.replace("title: \"A title\"\n", ""))).toThrow(/title/);
    expect(() => parseEntry("2026-12-06-x", raw.replace("## Fixed", "## Broken"))).toThrow(/section/);
    expect(() => parseEntry("2026-12-06-x", "no front matter")).toThrow(/front matter/);
  });
  it("sorts newest first, same day by file name", () => {
    const mk = (slug: string) => parseEntry(slug, raw.replace("2026-12-06", slug.slice(0, 10)));
    expect(sortEntries([mk("2026-12-01-a"), mk("2026-12-06-a"), mk("2026-12-06-b")]).map((e) => e.slug)).toEqual(["2026-12-06-b", "2026-12-06-a", "2026-12-01-a"]);
  });
  it("formats the date without a time zone shift", () => {
    expect(formatEntryDate("2026-12-06")).toBe("6 December 2026");
    expect(formatEntryDate("2026-01-01")).toBe("1 January 2026");
  });
});

describe("the shipped release notes", () => {
  const entries = loadChangelog();
  it("has the backfill since Nov 15, one entry per live day, newest first", () => {
    expect(entries.map((e) => e.date)).toEqual(["2026-12-06", "2026-12-05", "2026-12-04", "2026-11-21", "2026-11-20", "2026-11-18", "2026-11-15"]);
  });
  it("every entry has a summary and at least one item", () => {
    for (const e of entries) {
      expect(e.summary.length, e.slug).toBeGreaterThan(20);
      expect(e.sections.flatMap((s) => s.items).length, e.slug).toBeGreaterThan(0);
    }
  });
  it("is in player words: no hashes, deploy ids, vendor names or the private campaign", () => {
    const text = entries.map((e) => [e.title, e.summary, e.version, ...e.sections.flatMap((s) => s.items.map((i) => i.text))].join("\n")).join("\n");
    expect(text).not.toMatch(/\b[0-9a-f]{7,40}\b/);
    expect(text).not.toMatch(/dpl_|vercel|supabase|cloudflare|\bR2\b|next\.?js|github|turnstile|this is us|commit|deploy|preview branch/i);
  });
});

describe("the built index", () => {
  it("app/data/changelog.json matches content/changelog (run npm run build:changelog after editing a release note)", () => {
    expect(loadChangelog()).toEqual(buildChangelog());
  });
});

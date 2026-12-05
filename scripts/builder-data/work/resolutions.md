# Resolutions: pass A vs pass B, run D1 (Core level 1)

Pass A = `scripts/builder-data/extract-a.mjs` (text layer + word boxes). Pass B = a separate sub-agent that read the page
images (`work/images/pdf-<n>.png`, rendered by `render-page.mjs`) with the schema in `SCHEMA.md` only, and never saw pass A.
Compare = `compare.mjs` (field by field; summaries and blurbs are not compared by script).

## First compare: 98 differences, all in the parser or the comparison, none in the data
Pass A and pass B first disagreed on 98 lines. Every one traced to the tools, not to a value on a page:

| Lines | Cause | Fix |
|---|---|---|
| most | An empty `effects: []` in A against no `effects` key in B | the compare treats an empty `effects` as absent |
| a few | Subclasses whose card sits on the page after the class page (Wordsmith p.29 pdf 30, Warden of Renewal pdf 32, Wayfinder pdf 40, Syndicate pdf 44, School of War pdf 52): A stamped the class page | A now records the page where the subclass heading is |
| about a dozen | Class-feature headings: A's first heading rule (box height) missed single-feature classes (Guardian, Seraph) and the first feature of Druid and Wizard, and picked up the page footer | rule rewritten: short unpunctuated line after the heading or a finished paragraph, left column, above the footer |
| a few | Faerie page prints "ANCESTRY FEATURE" (singular); A looked for "FEATURES" | pattern accepts both |
| 1 | "Fueled by Fear" (School of War, pdf 52) cut to "Fear" because "by" was not an allowed lower-case word in a feature name | "by" added |
| rest | knock-on lines of the above | – |

(The first diff file was overwritten by the re-run, so these counts are from reading it, not from a saved copy.)

## Second compare: 4 differences, each resolved against the page image

| Field | A | B | Page image | Chosen | Right pass |
|---|---|---|---|---|---|
| classes/wizard `classItems[0]` | a book you're trying to translate | a book you are trying to translate | pdf 51: "A book you're trying to translate or a tiny, harmless elemental pet" | A | A (B expanded the contraction) |
| classes/wizard `classItems[1]` | a tiny, harmless elemental pet | a tiny harmless elemental pet | pdf 51, same line, comma after "tiny" | A | A (B dropped the comma) |
| ancestries/ribbet (row id) | ribbet | ribbit | pdf 70: heading "RIBBET", body "Ribbets resemble..." | `ribbet` | A (B misspelled the id; `resolutions.json` maps B's `ribbit` to `ribbet` when pulling its summaries) |

(the Ribbet row is one decision, shown by the compare as two lines: a missing row on each side.)

Nothing else differs. All values the two passes share were read independently: class Evasion and HP, domains, class items,
Hope feature names and costs, class feature names and effects, subclass spellcast traits and every feature name and effect,
ancestry and community feature names and effects, the 27 level 1 cards (name, domain, type, recall, page), the 35 weapon rows
(trait, range, dice, modifier, damage type, burden, feature name, effects) and 4 armor rows (thresholds, score).

## Other checks made while building (not diffs)
- Card collector ids ("DH Core 065/270") are read by pass A from pdf 395-397, one id per card block (blocks start "ANCESTRY <Name>" and end with the id); all 27 are distinct. Faun is 063 and Simiah 055, as printed.
- The level 1 cards' level and recall were also matched against the card art pages (pdf 368-370) by `build.mjs` and by a unit test. Those pages print the two digits in no fixed order, so the match is on the sorted pair (all are level 1).
- Magic weapons keep the trait printed in the table (Strength, Agility, Instinct, ...); only the Arcane-Frame wheelchair has "Spellcast" as its trait.
- The wheelchair rows are on pdf 124 (printed 123).

## Left open for R1 (not settled by the books' text, see DATA-PLAN §6)
Whether the three Stalwart threshold bonuses stack; the mixed-ancestry slot reading; the Ranger companion sheet; the level-up slot table (graphic only; not part of D1, so `rules.json` holds only the level 1 constants).

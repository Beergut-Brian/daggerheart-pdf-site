# L1C data: transformations, suggested traits, community adjectives (run L1C, 2026-12-05)

Files: `app/data/daggerheart/transformations.json`, `suggested-traits.json`, `community-adjectives.json`. Built by `scripts/builder-data/build-l1c.mjs` from pass A (`extract-a-l1c.mjs`, text layer) and pass B (separate sub-agents that read only the page images and a short brief; they were not given pass A, the data or the scripts). Data version 1.1.0 -> 1.2.0.

## Method
- **Pass A**: H&F and Core search text (adjectives, transformation feature blocks) and pdf.js text of `class-guides-aug2026.pdf` (suggested traits, weapons, armor).
- **Pass B**: image-only readers. Adjectives: Core pdf 74-82 and H&F pdf 28-33 (2x renders). Transformations: H&F pdf 35-41. Class guide: guide pdf 2, 6, 8, 11, 13, 15, 17, 19, 21 (one image per class).
- **Compare** (`build-l1c.mjs`): adjectives, trait values, weapon and armor lines and transformation names compared field by field; transformation feature numbers and dice compared as token sets (summaries are pass B's own words, not compared by script). A difference with no entry in `resolutions-l1c.json` stops the build.
- I also read guide pages 2, 6, 8, 11, 13, 15, 17, 19, 21 and H&F pdf 41 myself on the images (a third look); every trait value matched.

## Diff, resolved on the page image
First run: 4 lines from pass A parsing (Hearthborne page starts with a caption so the name was read as "Grown"; Greatstaff range "Very Far" split; feature names run together in the OCR) were fixed in the pass A script, not the data. One real line:

| Field | Pass A (OCR) | Pass B (image) | Stored | Page |
|---|---|---|---|---|
| werewolf Wolf Form numbers | `1` ("a ldio bonus") | `1`, `1d10` | 1d10 (page prints "a **1d10** bonus to attack and damage rolls") | H&F pdf 41 |

Adjectives (15 rows) and class guide (9 rows, 6 traits + weapons + armor each): pass A and pass B agree on every value, no diff.

## Transformations (6 records)
Demigod (pdf 36), Ghost (37), Reanimated (38), Shapeshifter (39), Vampire (40), Werewolf (41); printed p.35-40. Two features each, our own summaries keeping every number and the drawback. The chapter intro (pdf 35, printed p.34) says: GMs should discuss transformations with players first; a card does not count against the domain card limit (like ancestry and community cards); a PC can have only one. Each record carries `needsGmPermission: true`. The book's six Transformation Questions per card are not stored (count only).

## Suggested traits (guide pdf page, checked against the page image twice)
| Class | Guide pdf | Traits (Ag, St, Fi, In, Pr, Kn) | Primary | Secondary | Armor |
|---|---|---|---|---|---|
| Bard | 2 | 0, -1, +1, 0, +2, +1 | Rapier | Small Dagger | Gambeson |
| Druid | 6 | +1, 0, +1, +2, -1, 0 | Shortstaff | Round Shield | Leather |
| Guardian | 8 | +1, +2, -1, 0, +1, 0 | Battleaxe | none | Chainmail |
| Ranger | 11 | +2, 0, +1, +1, -1, 0 | Shortbow | none | Leather |
| Rogue | 13 | +1, -1, +2, 0, +1, 0 | Dagger | Small Dagger | Gambeson |
| Seraph | 15 | 0, +2, 0, +1, +1, -1 | Hallowed Axe | Round Shield | Chainmail |
| Sorcerer | 17 | 0, -1, +1, +2, +1, 0 | Dualstaff | none | Gambeson |
| Warrior | 19 | +2, +1, 0, +1, -1, 0 | Longsword | none | Chainmail |
| Wizard | 21 | -1, 0, 0, +1, +1, +2 | Greatstaff | none | Leather |

Each set is the +2, +1, +1, 0, 0, -1 array the builder already validates. Each weapon and armor line equals the Tier 1 row in our book data (trait, range, damage, thresholds, score; unit test).

**Hope and Fear classes (Assassin, Brawler, Warlock, Witch): no suggestion.** The class guide PDF has only the nine Core classes (22 pages), and Hope & Fear prints no "suggested traits" text (not in the text layer; the Assassin class page, pdf 9, shows none on the image). Those four classes get no suggestion; the traits step says so.

## Community adjectives (15 x 6, book order)
Core: Highborne, Loreborne, Orderborne, Ridgeborne, Seaborne, Slyborne, Underborne, Wanderborne, Wildborne (pdf 74-82). H&F: Duneborne (28), Freeborne (29), Frostborne (30), Hearthborne (31), Reborne (32), Warborne (33). The sentence is "<Name> are often a, b, c, d, e, and f." Order kept as printed (H&F lists are not alphabetical), so "Roll d6" uses book order.

## Not stored
Guide background questions, descriptions and inventory lines (already in questions.json or out of scope); level 2-10 tables.

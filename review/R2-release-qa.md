# R2: release QA of the character builder

Tree: branch job/builder-2026-12-05, fixes in 26b3705 and 19d29a2 on top of 0725a3f, plus one test-only edit (cite sweep writes its file only when it ran) committed after. Reviewer: fresh pass, SPEC read line by line, checked in a browser (Chromium, 390 and 1440) and against the data files.

## 1. Gate on the final tree

| Check | Result | Output |
|---|---|---|
| `npm test` | exit 0, 294 passed (19 files) | evidence/npm-test.txt |
| `npm run lint` | exit 0, 0 errors, 5 warnings (old files) | evidence/npm-lint.txt |
| `npm run build` | exit 0, /builder, /builder/edit, /builder/sheet static | evidence/npm-build.txt |
| Whole e2e suite | every spec file, both projects, 0 failed. Run in six foreground chunks because one command is capped at 10 minutes: A (all files except table-pieces) 122 passed, 2 failed = the axe spec, which ran without its axe file because /tmp had been cleared; C reran it: 2 passed. B table-surfaces 6 passed. D table-pieces desktop 10 passed, E phone 6 passed. F cite sweep 6 passed. Skips are the project-only specs (print once, evidence screenshots, desktop-only reader tests) | evidence/e2e-full-A.txt to F |

The reader specs that failed in U2 and U3 (reader-scroll, reader-shots, site viewer) pass now that the PDFs are in public/pdfs, so no comparison with 912e26b was needed. An earlier full run on the tree before my fixes also passed (112 passed, 18 skipped, 17.4 min); I deleted its output file by mistake, so the chunked run above is the evidence.

## 2. SPEC, line by line

✓ = built and checked, ✗ = not as written. "Test" names the spec that pins it.

| SPEC | | Evidence |
|---|---|---|
| 0 Scope: v1 core book, 9 classes, 18 subclasses, 18 ancestries + mixed, 9 communities, Tier 1 gear, 27 level-1 cards | ✓ | counts from data: 9/18/18/9, 35 core weapons (15 physical primary, 10 magic primary, 7 secondary, 3 wheelchair), 4 armors, 27 cards |
| 0 Scope: on-screen sheet, print, local saves, export/import, homebrew | ✓ | builder-sheet.spec |
| 0/3 H&F: 4 classes, 8 subclasses, Dread level-1 cards, 6 ancestries, 6 communities, 6/6/6 weapons, 4 armors | ✓ | data counts match |
| 3/7 "Books: Core / Core + H&F" switch on the start screen, stored per character; `books` on Character; V-BOOKS | ✗ | no switch, no `books` field, no V-BOOKS. H&F options are always listed with an H&F tag. **Not fixed**: needs a field, a filter, a rule and the share/import shape. Recommendation below |
| 8 Share links "not in v1 [DHB3]" | note | share link is built (U3 packet asked for it). Works for both books: unit round trip over every class, ancestry (single and mixed), community and card; e2e Warlock link in a fresh context. Fine if Kaden wants it |
| 1 Step order 1 to 9, intro not a step | ✓ | builder.spec |
| 1 Class table (domains, Evasion, HP, spellcast trait for 9 classes, pages) | ✓ | compared with classes.json and subclasses.json, all 9 rows and 18 traits equal; H&F rows equal §3 |
| 1 Sub-choices: Elemental Origin element, Wizard +1 card, School of War +1 HP, Vengeance +1 Stress, Stalwart +1, Beastbound companion name and kind, Druid none | ✓ | builder-derive, builder-validate, builder.spec |
| 1 No suggested builds; Marlowe loadable | ✓ | start screen, golden test |
| 2 Ancestry: both features; mixed = slot 1 of A, slot 2 of B, A ≠ B, free-text name, extra flavour field; Surefooted + Tusks allowed, Surefooted + Sturdy refused | ✓ | builder-validate V-ANC; Warlock and Wizard e2e |
| 2 Number-changing ancestry features (Giant, Human, Simiah, Galapa, Clank, Drakona element) | ✓ | builder-derive each alone |
| 2 Anatomy swap shown as a note only | not checked in the UI | low risk |
| 2 Community: pick one; "tick adjectives or roll a d6"; Orderborne sayings; Wanderborne Nomadic Pack; Seaborne token track | ✗ in part | sayings (warn), Nomadic Pack on sheet: ✓. **Adjectives: no tick or roll UI and no adjective data** (`adjectives` is stored and printed, never filled). **Not fixed**: needs 15 communities x 6 words read from the book pages (a data run). Seaborne token track not found on the sheet either |
| 3 Traits: array +2,+1,+1,0,0,−1, tap value then trait, exact permutation | ✓ | V-TRAITS, e2e |
| 4 Evasion, HP, Stress 6, Hope 2/6, Proficiency 1, caps 12, with "why?" lines | ✓ | derive tests, summary bar e2e |
| 5 Weapons: Tier 1, 2H or 1H + 1H secondary, magic needs a spellcast trait, wheelchairs labelled | ✓ | V-WEAP, V-MAGIC, e2e blocked options |
| 5 One armor (or none with a warning); one potion; one class item; spell-focus text; gold in handfuls | ✓ | V-ARMOR, V-ITEMS; gold is a blank field by DHB17 |
| 5 Gear features that change numbers applied, others text | ✓ | derive "gear modifiers" tests |
| 6 Background: 3 questions, free text, own-question swap, name, pronouns, description | ✓ | builder-sheet.spec |
| 7 Experiences: exactly 2, +2, non-empty, ≤ 40, different; Clank +3 on the picked one | ✓ | V-EXP |
| 8 Domain cards: 2 (3 for School of Knowledge), level 1, own domains, no repeats; each card shows name, domain, level, type, recall, summary, page chip | ✓ | V-CARDS; new e2e: mixed-ancestry Wizard picks 3, the 4th is blocked, sheet lists 3 |
| 9 Connections, optional | ✓ | e2e |
| Review: every choice with Edit, errors red with page, View sheet only when valid | ✓ | e2e |
| 2 Derived numbers table (thresholds, armor score, no-armor rule, damage = Proficiency x die + flat, Warrior +L physical, spellcast trait) | ✓ | derive tests; Marlowe golden (10, 6, 6, 2, 7/14, 3, 1d6+3 magic) |
| 2 Situational features not folded into numbers | ✓ | listed as features |
| 5 Validation V-CLASS, V-ANC, V-COMM, V-TRAITS, V-WEAP, V-MAGIC, V-ARMOR, V-ITEMS, V-EXP, V-CARDS, V-CHOICES, V-CAPS: one pass and one fail each | ✓ | builder-validate |
| 5 V-BOOKS | ✗ | see books switch |
| 5 Next blocks only on hard rules; import runs the same rules | ✓ | e2e, storage tests |
| 6 Data model, ids kebab-case and stable, derived numbers never stored, dataVersion note | ✓ | types, storage tests, sheet note |
| 6a Homebrew: notes and inventory item, marked in words, (Homebrew) on sheet and print, never a number, no report link row, ≤ 80 chars, no links or markup, flag set by code, import refuses unflagged | ✓ | V-HB-1, V-HB-2, derive test; new e2e: an item and a note leave page 1 of the sheet unchanged |
| 6a Homebrew custom name for an Experience slot | ✗ | not in the UI (Experiences are free text already). **Not fixed**: recommend dropping this line from the SPEC |
| 7 Start screen: New, Load example, Import, saved list with Open, Duplicate, Delete with confirm | ✓ | builder.spec |
| 7 Step screens: step indicator, cards with 2 or 3 facts and a cite chip, sticky Back/Next, "Sheet so far", why? | ✓ | screenshots evidence/screens-r2 |
| 7 Sheet: all listed fields, chips on rule rows, Print, Export, Edit | ✓ | cite sweep (496 sheet chips), e2e |
| 7 Print: page 1 sheet, page 2 features and cards, no nav, chips as text | ✓ with a limit | see section 5 |
| 7 Accessibility: radio groups, visible focus, focus to step heading, reduced motion, touch ≥ 44px | ✓ after fixes | sections 3 and 4 |
| 7 Style: site tokens, no book art, no footer, no "unofficial" text | ✓ | new e2e on four pages |
| 9 Routes static, query params; nav link after Resources; noindex on /builder, /builder/edit, /builder/sheet | ✓ | no-index.spec, build output |
| 9 Don't touch /table, public/table, reader URL contract, robots.ts, no new runtime dependency | ✓ | diff against 912e26b: package.json gains one script line; SiteNav and base.css only for the nav link and phone layout |
| 10 Storage keys, autosave, blocked banner, nothing leaves the browser | ✓ | new e2e: a whole build plus share and export makes no cross-origin request and no non-GET request |
| 10 Schema + upgrade() | ✓ | storage tests |
| 8 Export `.dhchar.json`, import validates and refuses unknown ids | ✓ | e2e (bad file refused with reason) |
| 11 Unit tests listed (golden, baselines, each feature, rules, storage, data integrity incl. page text check) | ✓ | 294 pass |
| 11 E2E listed (Guardian, mixed Wizard, reload, export and import, print, chip opens p=37, noindex, keyboard-only, homebrew) | ✓ | all present; mixed Wizard was missing and is now added |

## 3. Accessibility

**Axe** (wcag2a, wcag2aa, wcag21a, wcag21aa) on start, steps 1 to 9, review, sheet, plus open states (Warlock, Brawler with Martial Artist, Beastbound Ranger, Elemental Origin Sorcerer, mixed ancestry), at 390 and 1440: **0 violations**, and 0 colour-contrast items left "needs review", so AA contrast was fully computed. Output: evidence/axe.*.json, test builder-a11y.spec.

Before the fixes: label-content-name-mismatch (chip names began "Core page 36" but the visible text is "Core p.36"), nested-interactive (an option card was a radio holding links and inputs), aria-prohibited-attr (hand icons). Same counts on both widths (evidence/axe-before-fix.txt). Fixes:
- chip accessible name now starts with its visible text ("Core p.36, opens the book in a new tab");
- the radio or checkbox is now the card's head and the cite chip is its sibling; same for subclass, element and ancestry-kind rows; keyboard handling and roving focus kept (existing keyboard-only run passes);
- hands icon given role img.

**Keyboard-only path**: the existing run (start to sheet to export, Tab, Arrow, Space, Enter only) passes and shows focus on the step heading after every Next. New focus-order test (builder-focus.spec, both widths, all steps, review, sheet): every Tab stop is visible and has a 2px ring, order follows reading order, Tab comes full circle (no trap). The desktop sheet is exempt from the order check because it reads column by column like the paper sheet.

**Touch targets, reduced motion** (SPEC 7), failing before, fixed:
- chip tap area was 42px (inset started inside the border): now 44; option heads 43px: now 44; site nav text links 16px tall on the phone: tap area extended to 44; test builder-spec-lines hit-tests a 44px square around each small control.
- transitions ran under prefers-reduced-motion: builder and nav links now stop them.

## 4. Cite-link sweep

Test builder-cites.spec, output evidence/cite-sweep.json.
- **Checked: 757 chips. Wrong: 0. Missing: 0.**
- By place: class 13, subclass 26, subclass foundation feature rows 40, stances 4, ancestry 24, community 15, weapon 53 (35 core + 18 H&F), armor 8, domain card 78 (every one of the 30 level-1 cards, reached through every class that offers it), sheet chips 496 over 26 generated characters (every class, both subclasses, all 24 ancestries single and mixed, all 15 communities, all gear).
- Option chips are compared with the data row of the same id: link book and PDF page equal the row's. Sheet chips are matched to the row's own name; chips on generic rule rows (Traits, Hope, Gold, Inventory, Background, and so on) are not row-bound and are listed in the JSON as "unmapped"; their labels were read by hand and agree with the pages the SPEC names (p.17, 18, 19, 20, 21, 104, 113, 126; class pages).
- Reader: all 83 distinct pages that any data row cites (both books) opened in the reader, which showed that page each time: **wrong 0**.
- Gap: class and subclass step cards list Hope and class features without their own chip (the class card's chip covers them); the sheet does give them chips.

## 5. Print

- zoom 0.64 is fine for realistic input: all 26 class/subclass pairs (so every class, including the longest class text: Witch, Druid) with the longest ancestry, community, gear and cards, and free text at a quarter and at three quarters of each field's limit: exactly 2 pages on Letter and A4, no text inside 0.35in of the edge (test builder-print-worst.spec, evidence/print-worst-*.json).
- **Bug found and fixed**: at 390 to 1023px wide (every print width) the phone spacer under the content (18rem) came back after the print rule and pushed a blank third page whenever page 2 was long. Before the fix, 26 of 26 pairs printed 3 pages at three quarters length (seen in the run; not saved). Now 2 pages.
- **Left**: with every field at its absolute limit (name 60, three 400-character answers and three 400-character connections, description 300, five 80-character notes plus an item, longest gear) Letter needs a third page (page 1 spills; A4 stays at 2). Evidence: evidence/print-limit-limit.json. Not fixed; a real fix measures the page in the browser and shrinks to fit, or caps what the sheet prints.
- Text size: 10.5pt at zoom 0.64 is about 6.7pt on paper. It meets the "two pages" goal but is small. I did not print on a real printer.

## 6. Other checks asked for

- Share links, both books: ✓ (section 2). A damaged link and a copy-and-save are covered by the existing test.
- Storage blocked: ✓ setItem throwing (banner, in-session build all the way to sheet and export: new), and localStorage throwing on access (no page error, banner, a share link still opens: new).
- Homebrew changes no numbers: ✓ (unit and new e2e).
- Readings DHB13 to DHB18: all six marked "Our reading" with the book page (unit test). On screen they show where they apply: DHB13 Stalwart (class, numbers, review), DHB14 mixed ancestry, DHB15 Beastbound, DHB17 gold, DHB18 whenever armor is chosen (review). **DHB16 (multiclass) is never shown**: it is level-up only, so nothing to show at level 1. New e2e pins the pages p.36, 71, 40, 104, 114.

## 7. For Kaden

1. **Books switch (SPEC 3, V-BOOKS)**: not built. Recommend shipping v1 as is (both books visible, H&F tagged) and changing the SPEC, because the switch only hides options. If he wants it, it is its own small run.
2. **Community adjectives (tick or d6 roll)**: not built, and the adjective words are not in the data. Recommend after release: one data run (15 communities), then a tick list and a roll button.
3. **Homebrew experience name**: recommend dropping from the SPEC.
4. **Print**: ship as is. The extreme case on Letter (every field full) gets a third page; the text is about 6.7pt. Recommend a printed test on a real Letter printer and an A4 printer before telling people to print, and a later fit-to-page script if the small text bothers him.
5. Share link ships although the SPEC said not in v1: confirm he wants it.
6. Seaborne token track (SPEC 2) was not found on the sheet; confirm whether it matters.
7. Release is RobBot's step: preview, then his go.

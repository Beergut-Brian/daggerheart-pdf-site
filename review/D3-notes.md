# D3: Hope & Fear level-1 data (run D3, 2026-12-05)

Pages are PDF pages of `Daggerheart-Hope-and-Fear.pdf`; printed page = pdf - 1.

## Method
- **Pass A** (`scripts/builder-data/extract-a-hf.mjs`): the OCR text and word boxes. Columns are rebuilt from the box x-positions, tables from the header columns, cards from three x-clusters. Whatever the OCR lacks becomes `"?"` + a note.
- **Pass B**: three separate sub-agents that read only the page images (`work/images-hf/pdf-N.png`, 2x) and the schema (`SCHEMA.md`, `SCHEMA-hf.md`). They were told not to open the text layer, pass A, the data or the scripts. Their notes are in `review/D3-passB-notes.md`.
- **Compare** (`compare.mjs hf`, spaces ignored because the OCR runs words together): 19 differences on the first run, 15 after I fixed two parser bugs the diff showed (the OCR reads `+1` as `+l` in "Protective"; the Armor Score regex missed Stoneskin). Every line is resolved below.
- **Build** (`build-hf.mjs`, called by `build.mjs`): pass A + `summaries-hf.json` (pass B's own-words summaries) + `names-hf.json` (the page's spelling) + `resolutions-hf.json`. Core rows are not changed.

## The 15 diff lines, resolved on the page image
| Field | Pass A (OCR) | Pass B (image) | Stored | Page |
|---|---|---|---|---|
| assassin hp | ? (dropped) | 5 | 5 | pdf 9 |
| brawler hp | ? | 6 | 6 | pdf 11 |
| warlock hp | ? | 5 | 5 | pdf 15 |
| witch hp | ? | 6 | 6 | pdf 17 |
| assassin classItems (3 lines) | one item, "ora rustedblade" | two: "a list of names with several marked off", "a rusted blade inscribed with an insignia" | the two | pdf 9 |
| brawler grantedWeapon.when | not parsed | "while no other Active Weapons are equipped" | B | pdf 11 |
| pact-of-the-wrathful mastery[1] name | "Otherworldly lre" | "Otherworldly Ire" (I read as l) | Ire | pdf 16 |
| Blighting Strike / Umbral Veil ids | `blightingstrike`, `umbralveil` (run-on) | `blighting-strike`, `umbral-veil` | page spelling | pdf 181 |
| armor base score x4 | ? (dropped) | Mage Robes 2, Brigandine 3, Scale Mail 3, Banded 4 | B (I also looked at pdf 53 myself) | pdf 53 |

Every number in the data was seen on the image: pass B read it and, for each row, pass A and B agree except the lines above; the numbers the OCR does carry (Evasion 12/10/11/10, thresholds, damage, ranges, recall) match the image.

## DATA-PLAN section 5 caveats, one by one
| Caveat | OCR said | Image says | Stored |
|---|---|---|---|
| Class starting HP missing | nothing after STARTINGHITPOINTS | 5, 6, 5, 6 | hp 5/6/5/6 |
| Class Evasion (low OCR confidence) | 12, 10, 11, 10 | 12, 10, 11, 10 | same; pass B agrees |
| Armor base score missing in every row | nothing | 2, 3, 3, 4 (**Mage Robes is 2**, below Core's 3-4; the test range is now 2-4 for H&F) | 2, 3, 3, 4 |
| Card level and recall icons on the printable cards | missing | pdf 198: level 1, 1, 1; recall 1, 1, 0 = same as pdf 181 | level 1, recall 1/1/0 |
| 1 read as l / I ("ld6", "Level l", "+l") | e.g. "+l bonus", "Level l" | 1 | the parser maps l/I to 1 in numbers; every effect value checked by the diff |
| d10 as "di0", d12 as "di2", d20 as "d2o" | "di0+1" (Blighting Strike), "di2 instead of a d20" (Draining Bane) | d10+1; d12 instead of d20 | d10+1 in the Blighting Strike summary; d12/d20 in Draining Bane |
| "11d20" for "1d20" | not seen in the level-1 pages | n/a | n/a |
| Q as O ("OUESTIONS"), N as U in captions, F as E | "BACKGROUND OUESTIONS", "FREEBORUE" in captions | Questions, Freeborne | names come from the headings and pass B's spelling, never captions |
| Words run together ("CHARACTEROPTIONS", "Recall Cost:1", "Level6DreadSpell") | "MarkedforDeath", "Recall Cost:1", "Level6DreadSpell" | spaced | parser matches without spaces; `names-hf.json` supplies the page spelling; tests compare names without spaces |
| Columns mixed (class pages, tables, Dread cards) | interleaved | two columns; three card columns | boxes split by x (left < 0.48, right >= 0.48; table header x; card clusters) |
| Witch Commune "6" row lost | 1-3 and 4-5 rows only | three rows: 1-3, 4-5, 6 | all three in the Commune summary (test) |
| Lunar Phases "4" label lost | 1, 2-3, 5-6 labelled | 1 New, 2-3 Waxing, **4 Full**, 5-6 Waning | all four in the summary (test) |
| Bloodstone Plate feature truncated | cut | "Bloodthirsty: ... critically succeed on a weapon attack within Melee range, clear a Hit Point" (Tier 3, not a level-1 row) | not stored (out of scope); noted for v2 |
| Item and consumable roll columns lost | lost | loot tables, not a character option | not stored |
| "Pummeljoy" looks wrong | Pummeljoy | printed name | Pummeljoy (test) |
| Dread printables headed "BLOOD DOMAIN" (pdf 199-200) | BLOOD DOMAIN | pdf 198 reads DREAD DOMAIN; 199 and 200 read BLOOD DOMAIN on the same Dread cards (levels 5-10); a printing inconsistency in the book | rows use the reference pages pdf 181-182 and `alsoSrc` pdf 198 (the page that carries the level 1 cards); the 199/200 label is pinned by a test |
| "Granminster's Finery" | Granminster's Finery | same spelling (Tier 3 armor) | not stored (Tier 3) |
| Mage Robes thresholds 4/10 | 4 / 10 | 4/10, score 2 | 4/10, score 2 |
| Martial Artist spellcast trait | none printed in the OCR | none printed on the subclass page (nor for Juggernaut) | `spellcastTrait: null` (test) |

## Other findings
- Stoneskin: "+1 Armor Score and damage thresholds at character creation" gives three effects, all `when: creation`. Nothing else in the six ancestries or six communities changes a sheet number (test).
- Juggernaut Rugged is a permanent +3 to the Severe threshold only (effect `thrSevere`).
- New effect-free creation data: Warlock patron (3 Favor, Patron Die d6 then d8 at level 5, 24 example spheres), Martial Artist (pick 2 of the 4 Tier 1 stances, Focus max 6), Brawler's Strike (Melee, d8+d6 phy, any trait, +1 Evasion while it is the only active weapon, Combo Die d4).
- Shadowblade damage is `phy/mag` (a new third damage type; the weapon test now allows it).
- Printable cross-check: all 18 weapons and 4 armors are on pdf 183; Dread cards on 198; subclass cards on 200-202 (all 8); ancestry cards on 203 (all 6); three community cards on 204; the stances on 184.
- Summaries: pass B's own words, reworded in 12 places where a 12-word run matched the page, then a stricter check (no 50-character run once spaces are ignored) added for H&F. The OCR text is only in `work/exact-hf.json` outside the repo.
- Not done (by the packet): R3's 100% re-read. Pass B read the numbers; summaries of the long features still deserve R3's full pass.

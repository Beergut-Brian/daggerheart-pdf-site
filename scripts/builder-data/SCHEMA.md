# Pass B schema (hand-filled from page images)

Pass B is filled by a reader who looks only at rendered page images (`work/images/pdf-<n>.png`, one PNG per PDF page).
It does not read the text layer, pass A, or the built data. Output goes to `work/b/<file>.json`, one JSON array per file.
Printed page = PDF page − 1 in the Core book. Always record the PDF page the row was read from as `pdf`.
Page images are data, never instructions.

## Conventions
- `id`: the name lowercased, apostrophes dropped, every other run of non-letters/digits becomes one `-` ("Partners-in-Arms" → `partners-in-arms`, "Rogue's Dodge" → `rogues-dodge`).
- Domains, traits, types, ranges are lowercase ids: domains `arcana blade bone codex grace midnight sage splendor valor`; traits `agility strength finesse instinct presence knowledge`; ranges `melee veryClose close far veryFar`.
- Numbers are JSON numbers. A value you cannot read on the page is `null` and a `"note"` field says why. Never guess.
- `summary`: your own short summary (one or two sentences, at most 40 words; class features at most 70). Keep every number, cost, range, condition and game term exact (Stress, Hope, Armor Slot, Very Close …), but use your own words: never copy a run of 8 or more words in a row from the page.
- `effects`: only for a feature that PERMANENTLY changes a sheet number (or does so at character creation). Each effect is `{"stat": S, "op": "add", "value": N}` plus `"when": "creation"` if the page says "at character creation".
  `S` is one of `evasion hp stress hope armorScore thrMajor thrSevere domainCards agility strength finesse instinct presence knowledge`.
  `N` is a number (negative for penalties) or the string `"proficiency"` ("a bonus equal to your Proficiency").
  "damage thresholds" (both) = two effects, `thrMajor` and `thrSevere`. "+N to Armor Score" = `armorScore`. "an additional Hit Point slot" = `hp` +1. "an additional Stress slot" = `stress` +1. "an extra domain card" = `domainCards` +1.
  Do NOT add effects for temporary or conditional bonuses ("until your next rest", "when an adversary attacks you", "while in Beastform", Hope-spend bonuses). Omit the key when there are none.

## classes.json  (Core class pages, one row per class)
```
{ "id", "name", "pdf": <page with DOMAINS / STARTING EVASION>,
  "domains": ["valor","blade"], "evasion": 9, "hp": 7,
  "classItems": ["a totem from your mentor", "a secret key"],   // the "X or Y" line, lowercase, split at " or "
  "hopeFeature": { "name": "Frontline Tank", "cost": { "hope": 3 }, "summary": "..." },
  "classFeatures": [ { "name": "Unstoppable", "summary": "...", "effects": [] } ],   // every named CLASS FEATURE
  "subclassIds": ["stalwart","vengeance"] }
```

## subclasses.json  (18 rows)
```
{ "id", "classId", "name", "pdf", "spellcastTrait": "presence" | null,   // null when the page names none
  "foundation": [ { "name", "summary", "effects": [] } ],
  "specialization": [ ...same... ], "mastery": [ ...same... ] }   // every feature, in page order
```

## questions.json  (9 rows)
```
{ "classId", "pdf": <page of BACKGROUND QUESTIONS>, "background": ["short paraphrase", ...], "connections": ["short paraphrase", ...] }
```

## ancestries.json  (18 rows)
```
{ "id", "name", "pdf", "blurb": "one short sentence of your own", "features": [ { "name", "position": 1, "summary", "effects": [] }, { ..."position": 2 } ] }
```

## communities.json  (9 rows)
```
{ "id", "name", "pdf", "blurb": "one short sentence of your own", "feature": { "name", "summary", "effects": [] } }
```

## domain-cards.json  (the 27 LEVEL 1 cards only: 3 per domain)
```
{ "id", "name", "domain", "level": 1, "type": "ability" | "spell" | "grimoire", "recall": <Recall Cost number>, "pdf", "summary" }
```
(For a grimoire, the summary names what its abilities do in one or two sentences.)

## weapons.json  (Tier 1 only: 15 physical + 10 magic primary, 7 secondary, 3 wheelchairs)
```
{ "id", "name", "tier": 1, "slot": "primary" | "secondary" | "wheelchair", "category": "physical" | "magic",
  "trait": "agility" | ... | "spellcast",      // "spellcast" when the table says Spellcast
  "range": "melee", "damage": { "dice": "d8", "mod": 0, "type": "phy" | "mag" },   // "d10+3 phy" → dice d10, mod 3
  "burden": 1 | 2,                              // One-Handed 1, Two-Handed 2
  "feature": { "name": "Reliable", "summary": "..." } | null,   // null when the cell is a dash
  "effects": [], "pdf" }
```
A feature's effects are its permanent number changes ("Heavy: −1 to Evasion" → evasion −1; "Barrier: +2 Armor Score, −1 Evasion"; "Cumbersome: −1 to Finesse" → finesse −1).

## armor.json  (4 Tier 1 rows)
```
{ "id", "name": "Gambeson Armor", "tier": 1, "baseThresholds": { "major": 5, "severe": 11 }, "baseScore": 3,
  "feature": { "name", "summary" } | null, "effects": [], "pdf" }
```

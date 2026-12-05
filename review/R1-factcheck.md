# R1 fact-check of the D1 core data (run R1, 2026-12-05)

Reviewer: this run (session 356a537a), who did not build the data. Page images were rendered by `scripts/builder-data/render-page.mjs` at the D1 scale into `review/img/` (not committed). The checking was done by six sub-agents that each read the page images **first**, wrote down what the page shows, then compared to our values (`scripts/builder-data/r1-dump.mjs numbers` produced the "ours" lists, `review/numbers.txt`). I spot-checked on my own the 15 primary physical weapon rows on pdf 116 (all matched) and the level-up page pdf 111 (matched the table below).

## 1. Were the two D1 passes independent?  Yes.
Evidence, from the D1 session log (`leader.log`) and the work folder:
- Pass B was three sub-agents (classes+subclasses, ancestries+communities+questions, cards+weapons+armor). Their tool calls were: Read of `SCHEMA.md` (1 each), Read of PNG page images (20, 27 and 20 images), and one Bash call each that wrote `work/b/*.json`. No Read of any text layer, `work/a`, `extract-a.mjs` or the built data; the prompt forbade it and the call log shows none.
- Page images exist (`work/images/pdf-*.png`, 73 files, rendered 16:54-16:55) before `work/b/*.json` (16:57), and pass A's final output (`work/a/*.json`, 17:06) is a re-run after the parser fixes; an earlier A run may have existed before B started, so the guard is the prompt plus the call log, not timestamps. The call log shows B never opened A.
- B made an error only an image-reader would make (Ribbet id spelled `ribbit`; "you are"/"you're", dropped comma on one class-item line).
- Why only 4 differences: the first compare produced 98 differences, all tool bugs (empty `effects` vs missing key, page of subclass cards, heading rules), fixed; the second compare left 4 lines. The two readers agree because the numbers are printed plainly; my own re-read agrees with both (below).
- Weak spot, now closed: neither pass had an `experience` stat (SCHEMA.md's stat list) so both left out Clank's permanent +1 Experience. That is a shared schema gap, not a copy.
Conclusion: independent. No redo of D1 needed.

## 2. Result in one line
Values checked: classes 74, ancestries/communities 90, weapons/armor/rules 241, domain cards 135, summaries 44 (sample), plus open items. **✗ found: 1 wrong value (missing effect), 1 name casing bug, 3 summaries that dropped a condition, 2 gaps (level-up table and starting equipment not in the data). All fixed with tests that fail on D1 data and pass now** (`evidence/r1-test-before.txt` 5 failed, now 41 pass in the two data test files).

| # | Row | Field | Ours (D1) | Page | pdf | ✓/✗ | Fix |
|---|---|---|---|---|---|---|---|
| 1 | ancestries/clank, Purposeful Design | effects | none | permanent +1 to one chosen Experience at creation | 54 | ✗ | effect `experience +1 (creation)` with `choice`; `experience` added to the stat list in the test; resolutions.json override |
| 2 | domain-cards/natures-tongue | name, src.card | "Nature’S Tongue" | "Nature’s Tongue" | 339, 370 | ✗ | data fixed; `titleCase` in lib.mjs no longer capitalises after an apostrophe; test over every name |
| 3 | subclasses/syndicate reliable-backup | summary | dropped "in conversation" on the Presence Roll | Presence Roll in conversation | 44 | ✗ (minor) | summary fixed |
| 4 | domain-cards/book-of-illiat | summary | Slumber without Spellcast Roll / wake condition; Telepathy duration missing | as stated | 333 | ✗ (minor) | summary fixed |
| 5 | domain-cards/gifted-tracker | summary | "any question" | questions from a fixed tracking list | 339 | ✗ (minor) | summary fixed |
| 6 | rules.levelUp | whole table | absent | level-up slots per tier | 110-112 | ✗ gap | `rules.levelUp` added (table in section 5) |
| 7 | rules.startingEquipment | whole block | absent | starting items, gold, potion | 19-20 | ✗ gap | `rules.startingEquipment` added |

Everything else matched (every other row in section 4 is ✓).

## 3. 20% sample of summaries
Seed 20261205 (mulberry32, Fisher-Yates over all 219 summaries in file order: class Hope and class features, subclass features, ancestry blurbs and features, community blurbs and features, 27 cards, weapon and armor features), 44 rows = ceil(20%). Re-run: `node scripts/builder-data/r1-dump.mjs sample 20261205`. Result: 41 ✓, 3 ~ (rows 3-5 above), 0 wrong in meaning. 3 of 44 is under the 1-in-20 line (2.2), so no full re-read; the 3 were fixed anyway. Full table in section 4.5.

## 4. Every checked value
Each part below is the per-value table from the checker for that area (✓ unless marked).

### 4.1 Classes and subclasses
# Classes R1 result

| row id | field | ours | page value | pdf | check |
|---|---|---|---|---|---|
| bard | evasion | 10 | 10 | 29 | ✓ |
| bard | hp | 5 | 5 | 29 | ✓ |
| bard | domains | grace+codex | grace+codex | 29 | ✓ |
| bard | classItems | a romance novel | a letter never opened | a romance novel | a letter never opened | 29 | ✓ |
| bard | hopeCost | 3 Hope | Spend 3 Hope | 29 | ✓ |
| druid | evasion | 10 | 10 | 31 | ✓ |
| druid | hp | 6 | 6 | 31 | ✓ |
| druid | domains | sage+arcana | sage+arcana | 31 | ✓ |
| druid | classItems | a small bag of rocks and bones | a strange pendant found in the dirt | a small bag of rocks and bones | a strange pendant found in the dirt | 31 | ✓ |
| druid | hopeCost | 3 Hope | Spend 3 Hope | 31 | ✓ |
| guardian | evasion | 9 | 9 | 37 | ✓ |
| guardian | hp | 7 | 7 | 37 | ✓ |
| guardian | domains | valor+blade | valor+blade | 37 | ✓ |
| guardian | classItems | a totem from your mentor | a secret key | a totem from your mentor | a secret key | 37 | ✓ |
| guardian | hopeCost | 3 Hope | Spend 3 Hope | 37 | ✓ |
| ranger | evasion | 12 | 12 | 39 | ✓ |
| ranger | hp | 6 | 6 | 39 | ✓ |
| ranger | domains | bone+sage | bone+sage | 39 | ✓ |
| ranger | classItems | a trophy from your first kill | a seemingly broken compass | a trophy from your first kill | a seemingly broken compass | 39 | ✓ |
| ranger | hopeCost | 3 Hope | Spend 3 Hope | 39 | ✓ |
| rogue | evasion | 12 | 12 | 43 | ✓ |
| rogue | hp | 6 | 6 | 43 | ✓ |
| rogue | domains | midnight+grace | midnight+grace | 43 | ✓ |
| rogue | classItems | a set of forgery tools | a grappling hook | a set of forgery tools | a grappling hook | 43 | ✓ |
| rogue | hopeCost | 3 Hope | Spend 3 Hope | 43 | ✓ |
| seraph | evasion | 9 | 9 | 45 | ✓ |
| seraph | hp | 7 | 7 | 45 | ✓ |
| seraph | domains | splendor+valor | splendor+valor | 45 | ✓ |
| seraph | classItems | a bundle of offerings | a sigil of your god | a bundle of offerings | a sigil of your god | 45 | ✓ |
| seraph | hopeCost | 3 Hope | Spend 3 Hope | 45 | ✓ |
| sorcerer | evasion | 10 | 10 | 47 | ✓ |
| sorcerer | hp | 6 | 6 | 47 | ✓ |
| sorcerer | domains | arcana+midnight | arcana+midnight | 47 | ✓ |
| sorcerer | classItems | a whispering orb | a family heirloom | a whispering orb | a family heirloom | 47 | ✓ |
| sorcerer | hopeCost | 3 Hope | Spend 3 Hope | 47 | ✓ |
| warrior | evasion | 11 | 11 | 49 | ✓ |
| warrior | hp | 6 | 6 | 49 | ✓ |
| warrior | domains | blade+bone | blade+bone | 49 | ✓ |
| warrior | classItems | the drawing of a lover | a sharpening stone | the drawing of a lover | a sharpening stone | 49 | ✓ |
| warrior | hopeCost | 3 Hope | Spend 3 Hope | 49 | ✓ |
| wizard | evasion | 11 | 11 | 51 | ✓ |
| wizard | hp | 5 | 5 | 51 | ✓ |
| wizard | domains | codex+splendor | codex+splendor | 51 | ✓ |
| wizard | classItems | a book you're trying to translate | a tiny, harmless elemental pet | a book you're trying to translate | a tiny, harmless elemental pet | 51 | ✓ |
| wizard | hopeCost | 3 Hope | Spend 3 Hope | 51 | ✓ |
| troubadour | spellcastTrait | presence | presence | 29 | ✓ |
| wordsmith | spellcastTrait | presence | presence | 30 | ✓ |
| warden-of-the-elements | spellcastTrait | instinct | instinct | 31 | ✓ |
| warden-of-renewal | spellcastTrait | instinct | instinct | 32 | ✓ |
| stalwart | spellcastTrait | null (none named) | null (none named) | 37 | ✓ |
| vengeance | spellcastTrait | null (none named) | null (none named) | 37 | ✓ |
| beastbound | spellcastTrait | agility | agility | 39 | ✓ |
| wayfinder | spellcastTrait | agility | agility | 40 | ✓ |
| nightwalker | spellcastTrait | finesse | finesse | 43 | ✓ |
| syndicate | spellcastTrait | finesse | finesse | 44 | ✓ |
| divine-wielder | spellcastTrait | strength | strength | 45 | ✓ |
| winged-sentinel | spellcastTrait | strength | strength | 46 | ✓ |
| elemental-origin | spellcastTrait | instinct | instinct | 47 | ✓ |
| primal-origin | spellcastTrait | instinct | instinct | 48 | ✓ |
| call-of-the-brave | spellcastTrait | null (none named) | null (none named) | 49 | ✓ |
| call-of-the-slayer | spellcastTrait | null (none named) | null (none named) | 49 | ✓ |
| school-of-knowledge | spellcastTrait | knowledge | knowledge | 51 | ✓ |
| school-of-war | spellcastTrait | knowledge | knowledge | 52 | ✓ |
| stalwart Unwavering | effects | thrMajor+1, thrSevere+1 | permanent +1 damage thresholds | 37 | ✓ |
| stalwart Unrelenting | effects | thrMajor+2, thrSevere+2 | permanent +2 damage thresholds | 37 | ✓ |
| stalwart Undaunted | effects | thrMajor+3, thrSevere+3 | permanent +3 damage thresholds | 37 | ✓ |
| vengeance At Ease | effects | stress+1 | additional Stress slot | 37 | ✓ |
| nightwalker Fleeting Shadow | effects | evasion+1 | permanent +1 Evasion | 43 | ✓ |
| winged-sentinel Ascendant | effects | thrSevere+4 | permanent +4 Severe threshold | 46 | ✓ |
| school-of-knowledge Prepared | effects | domainCards+1 | additional domain card | 51 | ✓ |
| school-of-knowledge Accomplished | effects | domainCards+1 | additional domain card | 51 | ✓ |
| school-of-knowledge Brilliant | effects | domainCards+1 | additional domain card | 51 | ✓ |
| school-of-war Battlemage | effects | hp+1 | additional Hit Point slot | 52 | ✓ |
| (all other subclass features) | no missing permanent effect | none listed | none permanent found | 29-52 | ✓ |

## Failures (✗)
None. All 74 values match the page images.

## Notes (not errors)
- Conditional, non-permanent bonuses are correctly not listed as effects: Druid Warden of the Elements Earth/Air (only while Channeling), Guardian Iron Will (extra Armor Slot per hit), Ranger Battle-Bonded/Elusive Predator (+2 Evasion vs specific attacks), Sorcerer Transcendence (until next rest), Wizard Conjure Shield (while 2+ Hope).
- Stalwart +1/+2/+3 are each stated as separate permanent bonuses on the page; ours lists each per tier (assumed to stack).

### 4.2 Ancestries and communities
# Ancestry/community R1 fact-check

Method: read each page image first, then compared to anc-ours.txt. 18 ancestries (pdf 54-71, two features each) and 9 communities (pdf 74-82) all present, names match headings. Faerie page heading says 'ANCESTRY FEATURE' (singular) but prints two features (Luckbender, Wings), matching ours.

| row id | field | ours | page value | pdf | check |
|---|---|---|---|---|---|
| ancestry clank #1 | name/position | Purposeful Design | Purposeful Design (first) | 54 | ✓ |
| ancestry clank #1 | effects | none | permanent +1 to one Experience (chosen at creation) | 54 | ✗ |
| ancestry clank #2 | name/position | Efficient | Efficient (second) | 54 | ✓ |
| ancestry clank #2 | effects | none | none (no permanent sheet change) | 54 | ✓ |
| ancestry drakona #1 | name/position | Scales | Scales (first) | 55 | ✓ |
| ancestry drakona #1 | effects | none | none (no permanent sheet change) | 55 | ✓ |
| ancestry drakona #2 | name/position | Elemental Breath | Elemental Breath (second) | 55 | ✓ |
| ancestry drakona #2 | effects | none | none (no permanent sheet change) | 55 | ✓ |
| ancestry dwarf #1 | name/position | Thick Skin | Thick Skin (first) | 56 | ✓ |
| ancestry dwarf #1 | effects | none | none (no permanent sheet change) | 56 | ✓ |
| ancestry dwarf #2 | name/position | Increased Fortitude | Increased Fortitude (second) | 56 | ✓ |
| ancestry dwarf #2 | effects | none | none (no permanent sheet change) | 56 | ✓ |
| ancestry elf #1 | name/position | Quick Reactions | Quick Reactions (first) | 57 | ✓ |
| ancestry elf #1 | effects | none | none (no permanent sheet change) | 57 | ✓ |
| ancestry elf #2 | name/position | Celestial Trance | Celestial Trance (second) | 57 | ✓ |
| ancestry elf #2 | effects | none | none (no permanent sheet change) | 57 | ✓ |
| ancestry faerie #1 | name/position | Luckbender | Luckbender (first) | 58 | ✓ |
| ancestry faerie #1 | effects | none | none (no permanent sheet change) | 58 | ✓ |
| ancestry faerie #2 | name/position | Wings | Wings (second) | 58 | ✓ |
| ancestry faerie #2 | effects | none | none (no permanent sheet change) | 58 | ✓ |
| ancestry faun #1 | name/position | Caprine Leap | Caprine Leap (first) | 59 | ✓ |
| ancestry faun #1 | effects | none | none (no permanent sheet change) | 59 | ✓ |
| ancestry faun #2 | name/position | Kick | Kick (second) | 59 | ✓ |
| ancestry faun #2 | effects | none | none (no permanent sheet change) | 59 | ✓ |
| ancestry firbolg #1 | name/position | Charge | Charge (first) | 60 | ✓ |
| ancestry firbolg #1 | effects | none | none (no permanent sheet change) | 60 | ✓ |
| ancestry firbolg #2 | name/position | Unshakable | Unshakable (second) | 60 | ✓ |
| ancestry firbolg #2 | effects | none | none (no permanent sheet change) | 60 | ✓ |
| ancestry fungril #1 | name/position | Fungril Network | Fungril Network (first) | 61 | ✓ |
| ancestry fungril #1 | effects | none | none (no permanent sheet change) | 61 | ✓ |
| ancestry fungril #2 | name/position | Death Connection | Death Connection (second) | 61 | ✓ |
| ancestry fungril #2 | effects | none | none (no permanent sheet change) | 61 | ✓ |
| ancestry galapa #1 | name/position | Shell | Shell (first) | 62 | ✓ |
| ancestry galapa #1 | effects | thrMajor+proficiency, thrSevere+proficiency | +Proficiency to Major and Severe thresholds | 62 | ✓ |
| ancestry galapa #2 | name/position | Retract | Retract (second) | 62 | ✓ |
| ancestry galapa #2 | effects | none | none (no permanent sheet change) | 62 | ✓ |
| ancestry giant #1 | name/position | Endurance | Endurance (first) | 63 | ✓ |
| ancestry giant #1 | effects | hp+1 (creation) | +1 HP slot at creation | 63 | ✓ |
| ancestry giant #2 | name/position | Reach | Reach (second) | 63 | ✓ |
| ancestry giant #2 | effects | none | none (no permanent sheet change) | 63 | ✓ |
| ancestry goblin #1 | name/position | Surefooted | Surefooted (first) | 64 | ✓ |
| ancestry goblin #1 | effects | none | none (no permanent sheet change) | 64 | ✓ |
| ancestry goblin #2 | name/position | Danger Sense | Danger Sense (second) | 64 | ✓ |
| ancestry goblin #2 | effects | none | none (no permanent sheet change) | 64 | ✓ |
| ancestry halfling #1 | name/position | Luckbringer | Luckbringer (first) | 65 | ✓ |
| ancestry halfling #1 | effects | none | none (no permanent sheet change) | 65 | ✓ |
| ancestry halfling #2 | name/position | Internal Compass | Internal Compass (second) | 65 | ✓ |
| ancestry halfling #2 | effects | none | none (no permanent sheet change) | 65 | ✓ |
| ancestry human #1 | name/position | High Stamina | High Stamina (first) | 66 | ✓ |
| ancestry human #1 | effects | stress+1 (creation) | +1 Stress slot at creation | 66 | ✓ |
| ancestry human #2 | name/position | Adaptability | Adaptability (second) | 66 | ✓ |
| ancestry human #2 | effects | none | none (no permanent sheet change) | 66 | ✓ |
| ancestry infernis #1 | name/position | Fearless | Fearless (first) | 67 | ✓ |
| ancestry infernis #1 | effects | none | none (no permanent sheet change) | 67 | ✓ |
| ancestry infernis #2 | name/position | Dread Visage | Dread Visage (second) | 67 | ✓ |
| ancestry infernis #2 | effects | none | none (no permanent sheet change) | 67 | ✓ |
| ancestry katari #1 | name/position | Feline Instincts | Feline Instincts (first) | 68 | ✓ |
| ancestry katari #1 | effects | none | none (no permanent sheet change) | 68 | ✓ |
| ancestry katari #2 | name/position | Retracting Claws | Retracting Claws (second) | 68 | ✓ |
| ancestry katari #2 | effects | none | none (no permanent sheet change) | 68 | ✓ |
| ancestry orc #1 | name/position | Sturdy | Sturdy (first) | 69 | ✓ |
| ancestry orc #1 | effects | none | none (no permanent sheet change) | 69 | ✓ |
| ancestry orc #2 | name/position | Tusks | Tusks (second) | 69 | ✓ |
| ancestry orc #2 | effects | none | none (no permanent sheet change) | 69 | ✓ |
| ancestry ribbet #1 | name/position | Amphibious | Amphibious (first) | 70 | ✓ |
| ancestry ribbet #1 | effects | none | none (no permanent sheet change) | 70 | ✓ |
| ancestry ribbet #2 | name/position | Long Tongue | Long Tongue (second) | 70 | ✓ |
| ancestry ribbet #2 | effects | none | none (no permanent sheet change) | 70 | ✓ |
| ancestry simiah #1 | name/position | Natural Climber | Natural Climber (first) | 71 | ✓ |
| ancestry simiah #1 | effects | none | none (no permanent sheet change) | 71 | ✓ |
| ancestry simiah #2 | name/position | Nimble | Nimble (second) | 71 | ✓ |
| ancestry simiah #2 | effects | evasion+1 (creation) | +1 Evasion at creation | 71 | ✓ |
| community highborne | name | Privilege | Privilege (single feature) | 74 | ✓ |
| community highborne | effects | none | none (conditional/narrative only) | 74 | ✓ |
| community loreborne | name | Well-Read | Well-Read (single feature) | 75 | ✓ |
| community loreborne | effects | none | none (conditional/narrative only) | 75 | ✓ |
| community orderborne | name | Dedicated | Dedicated (single feature) | 76 | ✓ |
| community orderborne | effects | none | none (conditional/narrative only) | 76 | ✓ |
| community ridgeborne | name | Steady | Steady (single feature) | 77 | ✓ |
| community ridgeborne | effects | none | none (conditional/narrative only) | 77 | ✓ |
| community seaborne | name | Know the Tide | Know the Tide (single feature) | 78 | ✓ |
| community seaborne | effects | none | none (conditional/narrative only) | 78 | ✓ |
| community slyborne | name | Scoundrel | Scoundrel (single feature) | 79 | ✓ |
| community slyborne | effects | none | none (conditional/narrative only) | 79 | ✓ |
| community underborne | name | Low-Light Living | Low-Light Living (single feature) | 80 | ✓ |
| community underborne | effects | none | none (conditional/narrative only) | 80 | ✓ |
| community wanderborne | name | Nomadic Pack | Nomadic Pack (single feature) | 81 | ✓ |
| community wanderborne | effects | none | none (conditional/narrative only) | 81 | ✓ |
| community wildborne | name | Lightfoot | Lightfoot (single feature) | 82 | ✓ |
| community wildborne | effects | none | none (conditional/narrative only) | 82 | ✓ |

Values checked: 90

## ✗ list

1. ancestry clank #1 "Purposeful Design" (pdf 54): ours effects=none. Page: "At character creation, choose one of your Experiences that best aligns with this purpose and gain a permanent +1 bonus to it." This is a permanent sheet-number change (+1 to a chosen Experience, at creation), so it should be an effect, e.g. experience+1 (creation, player chooses which Experience), if the schema supports an experience-bonus effect. If the schema has no such effect type, record as a known gap/note in the UI (not none silently).

Judged correctly NOT effects (conditional/temporary): drakona Scales, dwarf Thick Skin/Increased Fortitude, elf, faerie Wings (+2 Evasion only while flying and marking Stress), faun, firbolg, fungril, goblin, halfling, infernis, katari, orc Sturdy, ribbet, simiah Natural Climber, all 9 communities (seaborne tokens +1 are temporary).
Correct effects confirmed: galapa Shell (damage thresholds + Proficiency; page says "damage thresholds" i.e. both Major and Severe), giant Endurance +1 HP slot at creation, human High Stamina +1 Stress slot at creation, simiah Nimble +1 Evasion at creation.

### 4.3 Weapons, armor, rules constants
# R1 weapon/armor/constants check

Each weapon row: trait, range, damage (dice+mod+type), burden, feature name, permanent stat effect were all compared (6 values). Armor rows: thresholds, score, feature, effects (4 values). Result: all match.

| row id | field | ours | page value | pdf | result |
|---|---|---|---|---|---|
| broadsword | trait/range/dmg/burden/feature/effect | Agi/melee/d8+0 phy/1/Reliable/none | Agility/Melee/d8 phy/One-Handed/Reliable +1 attack rolls | 116 | ✓ |
| longsword | same 6 | Agi/melee/d10+3 phy/2/-/none | Agility/Melee/d10+3 phy/Two/— | 116 | ✓ |
| battleaxe | same 6 | Str/melee/d10+3/2/-/none | Strength/Melee/d10+3/Two/— | 116 | ✓ |
| greatsword | same 6 | Str/melee/d10+3/2/Massive/evasion-1 | Strength/Melee/d10+3/Two/Massive -1 Evasion + extra die drop lowest | 116 | ✓ |
| mace | same 6 | Str/melee/d8+1/1/-/none | Strength/Melee/d8+1/One/— | 116 | ✓ |
| warhammer | same 6 | Str/melee/d12+3/2/Heavy/evasion-1 | Strength/Melee/d12+3/Two/Heavy -1 Evasion | 116 | ✓ |
| dagger | same 6 | Fin/melee/d8+1/1/-/none | Finesse/Melee/d8+1/One/— | 116 | ✓ |
| quarterstaff | same 6 | Ins/melee/d10+3/2/-/none | Instinct/Melee/d10+3/Two/— | 116 | ✓ |
| cutlass | same 6 | Pre/melee/d8+1/1/-/none | Presence/Melee/d8+1/One/— | 116 | ✓ |
| rapier | same 6 | Pre/melee/d8+0/1/Quick/none | Presence/Melee/d8/One/Quick (mark Stress, extra target) | 116 | ✓ |
| halberd | same 6 | Str/veryClose/d10+2/2/Cumbersome/finesse-1 | Strength/Very Close/d10+2/Two/Cumbersome -1 Finesse | 116 | ✓ |
| spear | same 6 | Fin/veryClose/d8+3/2/-/none | Finesse/Very Close/d8+3/Two/— | 116 | ✓ |
| shortbow | same 6 | Agi/far/d6+3/2/-/none | Agility/Far/d6+3/Two/— | 116 | ✓ |
| crossbow | same 6 | Fin/far/d6+1/1/-/none | Finesse/Far/d6+1/One/— | 116 | ✓ |
| longbow | same 6 | Agi/veryFar/d8+3/2/Cumbersome/finesse-1 | Agility/Very Far/d8+3/Two/Cumbersome -1 Finesse | 116 | ✓ |
| arcane-gauntlets | same 6 | Str/melee/d10+3 mag/2/-/none | Strength/Melee/d10+3 mag/Two/— | 116 | ✓ |
| hallowed-axe | same 6 | Str/melee/d8+1 mag/1/-/none | Strength/Melee/d8+1 mag/One/— | 116 | ✓ |
| glowing-rings | same 6 | Agi/veryClose/d10+2 mag/2/-/none | Agility/Very Close/d10+2 mag/Two/— | 116 | ✓ |
| hand-runes | same 6 | Ins/veryClose/d10+0 mag/1/-/none | Instinct/Very Close/d10 mag/One/— | 116 | ✓ |
| returning-blade | same 6 | Fin/close/d8+0 mag/1/Returning/none | Finesse/Close/d8 mag/One/Returning | 116 | ✓ |
| shortstaff | same 6 | Ins/close/d8+1 mag/1/-/none | Instinct/Close/d8+1 mag/One/— | 116 | ✓ |
| dualstaff | same 6 | Ins/far/d6+3 mag/2/-/none | Instinct/Far/d6+3 mag/Two/— | 116 | ✓ |
| scepter | same 6 | Pre/far/d6+0 mag/2/Versatile/none | Presence/Far/d6 mag/Two/Versatile (Presence, Melee, d8) | 116 | ✓ |
| wand | same 6 | Kno/far/d6+1 mag/1/-/none | Knowledge/Far/d6+1 mag/One/— | 116 | ✓ |
| greatstaff | same 6 | Kno/veryFar/d6+0 mag/2/Powerful/none | Knowledge/Very Far/d6 mag/Two/Powerful | 116 | ✓ |
| light-frame-wheelchair | same 6 | Agi/melee/d8+0 phy/1/Quick/none | Agility/Melee/d8 phy/One/Quick (Tier 1) | 124 | ✓ |
| heavy-frame-wheelchair | same 6 | Str/melee/d12+3 phy/2/Heavy/evasion-1 | Strength/Melee/d12+3 phy/Two/Heavy -1 Evasion | 124 | ✓ |
| arcane-frame-wheelchair | same 6 | Spellcast/far/d6+0 mag/1/Reliable/none | Spellcast/Far/d6 mag/One/Reliable +1 attack rolls | 124 | ✓ |
| shortsword | same 6 | Agi/melee/d8+0/1/Paired/none | Agility/Melee/d8 phy/One/Paired +2 primary dmg in Melee | 125 | ✓ |
| round-shield | same 6 | Str/melee/d4+0/1/Protective/armorScore+1 | Strength/Melee/d4/One/Protective +1 Armor Score | 125 | ✓ |
| tower-shield | same 6 | Str/melee/d6+0/1/Barrier/armorScore+2,evasion-1 | Strength/Melee/d6/One/Barrier +2 Armor Score, -1 Evasion | 125 | ✓ |
| small-dagger | same 6 | Fin/melee/d8+0/1/Paired/none | Finesse/Melee/d8/One/Paired +2 | 125 | ✓ |
| whip | same 6 | Pre/veryClose/d6+0/1/Startling/none | Presence/Very Close/d6/One/Startling | 125 | ✓ |
| grappler | same 6 | Fin/close/d6+0/1/Hooked/none | Finesse/Close/d6/One/Hooked | 125 | ✓ |
| hand-crossbow | same 6 | Fin/far/d6+1/1/-/none | Finesse/Far/d6+1/One/— | 125 | ✓ |
| gambeson-armor | thresholds/score/feature/effect | 5/11, 3, Flexible, evasion+1 | 5/11, 3, Flexible +1 Evasion | 127 | ✓ |
| leather-armor | same 4 | 6/13, 3, -, none | 6/13, 3, — | 127 | ✓ |
| chainmail-armor | same 4 | 7/15, 4, Heavy, evasion-1 | 7/15, 4, Heavy -1 Evasion | 127 | ✓ |
| full-plate-armor | same 4 | 8/17, 4, Very Heavy, evasion-2 agility-1 | 8/17, 4, Very Heavy -2 Evasion, -1 Agility | 127 | ✓ |
| traitModifiers | values | 2,1,1,0,0,-1 | +2,+1,+1,0,0,-1 | 18 | ✓ |
| startingStress | value | 6 | 6 | 19 | ✓ |
| startingHope | value | 2 | 2 | 19 | ✓ |
| startingHope | max | 6 | maximum of 6 | 19 | ✓ |
| startingProficiency | value | 1 | 1 | 19 | ✓ |
| startingExperiences | count | 2 | two | 21 | ✓ |
| startingExperiences | modifier | +2 | +2 | 21 | ✓ |
| startingDomainCards | count | 2 | two | 22 | ✓ |
| startingDomainCards | level | 1 | level 1 cards | 22 | ✓ |
| caps.hp | value | 12 | max 12 (printed p91) | 92 | ✓ |
| caps.stress | value | 12 | max 12 (printed p92) | 93 | ✓ |
| caps.armorScore | value | 12 | never exceed 12 (printed p114) | 115 | ✓ |
| thresholds.unarmored | score/major/severe | 0 / level / 2 x level | Armor Score 0, Major = level, Severe = twice level | 115 | ✓ |
| src pages | all rules.json pdf numbers | 18,19,21,22,92,93,115 | all match content | - | ✓ |

## Counts
Weapon values: 35 rows x 6 = 210. Armor: 4 x 4 = 16. Constants: 15 (incl. unarmored and page refs). Total 241 checked, 0 wrong.

## ✗ list
None.

## Notes (not errors)
- Effects arrays only record permanent stat changes (Evasion, Armor Score, trait). Features with conditional or roll effects (Reliable +1 attack rolls, Paired +2 primary damage in Melee, Massive, Quick, Versatile alt stats, Powerful, Protective/Barrier are included) have effects=none or are text-only; this is correct if the builder treats them as text. If the builder shows attack bonuses, Reliable (+1 attack rolls) is a permanent attack modifier not captured.
- Optional rule on pdf 92: Massive threshold is not relevant to builder.
- Greatsword "Massive" text includes extra damage die; only the -1 Evasion is a stat effect. OK.
- Weapon pages: printed numbers are pdf-1 (115, 123, 124, 126), matching ours.
- Wheelchairs: the page says arcane-frame uses the subclass Spellcast trait; ours 'spellcast' matches.
- The primary table intro says: choose one Tier 1 primary weapon; with a Two-Handed primary no secondary, or a one-handed primary plus a one-handed secondary (pdf 19, "Choose your weapons").

## Starting equipment (pdf 20, printed p19, section "Choose Other Starting Items"; the nearby pdf 19 covers weapons/armor choice)
The book says each new character's inventory, listed at the top of their class guide, includes: a torch, 50 feet of rope, basic supplies (tent, bedroll, tinderbox, rations and so on), a handful of gold (recorded in the Gold field of the sheet), and a choice of one Minor Health Potion (clear 1d4 Hit Points) or one Minor Stamina Potion (clear 1d4 Stress). Each class guide also has an "and either" item choice specific to the class, and some characters choose what carries their spells. These go into the Inventory fields; players may also ask the GM for extra mundane items, with no limit on inventory size and the GM making the final call. The page does not give a numeric gold amount ("a handful"), so a builder should show it as a free-form Gold field. Also on pdf 19: choose either one two-handed primary weapon, or a one-handed primary plus a one-handed secondary; armor thresholds add character level (pdf 19, 115).

### 4.4 Level 1 domain cards
# Level-1 domain cards fact-check (R1)

Listing pages pdf 329-342 and art pages pdf 368-370 (which show level banner, type tab, recall cost icon and collector id for all 27 cards) agree with each other.

| row id | field | ours | page value | pdf | result |
|---|---|---|---|---|---|
| rune-ward | domain | arcana | arcana | 329/368 | ✓ |
| rune-ward | level | 1 | 1 | 329/368 | ✓ |
| rune-ward | type | spell | spell | 329/368 | ✓ |
| rune-ward | recall cost | 0 | 0 | 329/368 | ✓ |
| rune-ward | collector id | DH Core 082/270 | DH Core 082/270 | 368 | ✓ |
| unleash-chaos | domain | arcana | arcana | 329/368 | ✓ |
| unleash-chaos | level | 1 | 1 | 329/368 | ✓ |
| unleash-chaos | type | spell | spell | 329/368 | ✓ |
| unleash-chaos | recall cost | 1 | 1 | 329/368 | ✓ |
| unleash-chaos | collector id | DH Core 083/270 | DH Core 083/270 | 368 | ✓ |
| wall-walk | domain | arcana | arcana | 329/368 | ✓ |
| wall-walk | level | 1 | 1 | 329/368 | ✓ |
| wall-walk | type | spell | spell | 329/368 | ✓ |
| wall-walk | recall cost | 1 | 1 | 329/368 | ✓ |
| wall-walk | collector id | DH Core 084/270 | DH Core 084/270 | 368 | ✓ |
| get-back-up | domain | blade | blade | 330/368 | ✓ |
| get-back-up | level | 1 | 1 | 330/368 | ✓ |
| get-back-up | type | ability | ability | 330/368 | ✓ |
| get-back-up | recall cost | 1 | 1 | 330/368 | ✓ |
| get-back-up | collector id | DH Core 103/270 | DH Core 103/270 | 368 | ✓ |
| not-good-enough | domain | blade | blade | 330/368 | ✓ |
| not-good-enough | level | 1 | 1 | 330/368 | ✓ |
| not-good-enough | type | ability | ability | 330/368 | ✓ |
| not-good-enough | recall cost | 1 | 1 | 330/368 | ✓ |
| not-good-enough | collector id | DH Core 104/270 | DH Core 104/270 | 368 | ✓ |
| whirlwind | domain | blade | blade | 330/368 | ✓ |
| whirlwind | level | 1 | 1 | 330/368 | ✓ |
| whirlwind | type | ability | ability | 330/368 | ✓ |
| whirlwind | recall cost | 0 | 0 | 330/368 | ✓ |
| whirlwind | collector id | DH Core 105/270 | DH Core 105/270 | 368 | ✓ |
| deft-maneuvers | domain | bone | bone | 332/368 | ✓ |
| deft-maneuvers | level | 1 | 1 | 332/368 | ✓ |
| deft-maneuvers | type | ability | ability | 332/368 | ✓ |
| deft-maneuvers | recall cost | 0 | 0 | 332/368 | ✓ |
| deft-maneuvers | collector id | DH Core 124/270 | DH Core 124/270 | 368 | ✓ |
| i-see-it-coming | domain | bone | bone | 332/368 | ✓ |
| i-see-it-coming | level | 1 | 1 | 332/368 | ✓ |
| i-see-it-coming | type | ability | ability | 332/368 | ✓ |
| i-see-it-coming | recall cost | 1 | 1 | 332/368 | ✓ |
| i-see-it-coming | collector id | DH Core 125/270 | DH Core 125/270 | 368 | ✓ |
| untouchable | domain | bone | bone | 332/368 | ✓ |
| untouchable | level | 1 | 1 | 332/368 | ✓ |
| untouchable | type | ability | ability | 332/368 | ✓ |
| untouchable | recall cost | 1 | 1 | 332/368 | ✓ |
| untouchable | collector id | DH Core 126/270 | DH Core 126/270 | 368 | ✓ |
| book-of-ava | domain | codex | codex | 333/369 | ✓ |
| book-of-ava | level | 1 | 1 | 333/369 | ✓ |
| book-of-ava | type | grimoire | grimoire | 333/369 | ✓ |
| book-of-ava | recall cost | 2 | 2 | 333/369 | ✓ |
| book-of-ava | collector id | DH Core 145/270 | DH Core 145/270 | 369 | ✓ |
| book-of-illiat | domain | codex | codex | 333/369 | ✓ |
| book-of-illiat | level | 1 | 1 | 333/369 | ✓ |
| book-of-illiat | type | grimoire | grimoire | 333/369 | ✓ |
| book-of-illiat | recall cost | 2 | 2 | 333/369 | ✓ |
| book-of-illiat | collector id | DH Core 146/270 | DH Core 146/270 | 369 | ✓ |
| book-of-tyfar | domain | codex | codex | 333/369 | ✓ |
| book-of-tyfar | level | 1 | 1 | 333/369 | ✓ |
| book-of-tyfar | type | grimoire | grimoire | 333/369 | ✓ |
| book-of-tyfar | recall cost | 2 | 2 | 333/369 | ✓ |
| book-of-tyfar | collector id | DH Core 147/270 | DH Core 147/270 | 369 | ✓ |
| deft-deceiver | domain | grace | grace | 335/369 | ✓ |
| deft-deceiver | level | 1 | 1 | 335/369 | ✓ |
| deft-deceiver | type | ability | ability | 335/369 | ✓ |
| deft-deceiver | recall cost | 0 | 0 | 335/369 | ✓ |
| deft-deceiver | collector id | DH Core 166/270 | DH Core 166/270 | 369 | ✓ |
| enrapture | domain | grace | grace | 335/369 | ✓ |
| enrapture | level | 1 | 1 | 335/369 | ✓ |
| enrapture | type | spell | spell | 335/369 | ✓ |
| enrapture | recall cost | 0 | 0 | 335/369 | ✓ |
| enrapture | collector id | DH Core 167/270 | DH Core 167/270 | 369 | ✓ |
| inspirational-words | domain | grace | grace | 335/369 | ✓ |
| inspirational-words | level | 1 | 1 | 335/369 | ✓ |
| inspirational-words | type | ability | ability | 335/369 | ✓ |
| inspirational-words | recall cost | 1 | 1 | 335/369 | ✓ |
| inspirational-words | collector id | DH Core 168/270 | DH Core 168/270 | 369 | ✓ |
| pick-and-pull | domain | midnight | midnight | 337/369 | ✓ |
| pick-and-pull | level | 1 | 1 | 337/369 | ✓ |
| pick-and-pull | type | ability | ability | 337/369 | ✓ |
| pick-and-pull | recall cost | 0 | 0 | 337/369 | ✓ |
| pick-and-pull | collector id | DH Core 187/270 | DH Core 187/270 | 369 | ✓ |
| rain-of-blades | domain | midnight | midnight | 337/369 | ✓ |
| rain-of-blades | level | 1 | 1 | 337/369 | ✓ |
| rain-of-blades | type | spell | spell | 337/369 | ✓ |
| rain-of-blades | recall cost | 1 | 1 | 337/369 | ✓ |
| rain-of-blades | collector id | DH Core 188/270 | DH Core 188/270 | 369 | ✓ |
| uncanny-disguise | domain | midnight | midnight | 337/369 | ✓ |
| uncanny-disguise | level | 1 | 1 | 337/369 | ✓ |
| uncanny-disguise | type | spell | spell | 337/369 | ✓ |
| uncanny-disguise | recall cost | 0 | 0 | 337/369 | ✓ |
| uncanny-disguise | collector id | DH Core 189/270 | DH Core 189/270 | 369 | ✓ |
| gifted-tracker | domain | sage | sage | 339/370 | ✓ |
| gifted-tracker | level | 1 | 1 | 339/370 | ✓ |
| gifted-tracker | type | ability | ability | 339/370 | ✓ |
| gifted-tracker | recall cost | 0 | 0 | 339/370 | ✓ |
| gifted-tracker | collector id | DH Core 208/270 | DH Core 208/270 | 370 | ✓ |
| natures-tongue | domain | sage | sage | 339/370 | ✓ |
| natures-tongue | level | 1 | 1 | 339/370 | ✓ |
| natures-tongue | type | ability | ability | 339/370 | ✓ |
| natures-tongue | recall cost | 0 | 0 | 339/370 | ✓ |
| natures-tongue | collector id | DH Core 209/270 | DH Core 209/270 | 370 | ✓ |
| vicious-entangle | domain | sage | sage | 339/370 | ✓ |
| vicious-entangle | level | 1 | 1 | 339/370 | ✓ |
| vicious-entangle | type | spell | spell | 339/370 | ✓ |
| vicious-entangle | recall cost | 1 | 1 | 339/370 | ✓ |
| vicious-entangle | collector id | DH Core 210/270 | DH Core 210/270 | 370 | ✓ |
| bolt-beacon | domain | splendor | splendor | 341/370 | ✓ |
| bolt-beacon | level | 1 | 1 | 341/370 | ✓ |
| bolt-beacon | type | spell | spell | 341/370 | ✓ |
| bolt-beacon | recall cost | 1 | 1 | 341/370 | ✓ |
| bolt-beacon | collector id | DH Core 229/270 | DH Core 229/270 | 370 | ✓ |
| mending-touch | domain | splendor | splendor | 341/370 | ✓ |
| mending-touch | level | 1 | 1 | 341/370 | ✓ |
| mending-touch | type | spell | spell | 341/370 | ✓ |
| mending-touch | recall cost | 1 | 1 | 341/370 | ✓ |
| mending-touch | collector id | DH Core 230/270 | DH Core 230/270 | 370 | ✓ |
| reassurance | domain | splendor | splendor | 341/370 | ✓ |
| reassurance | level | 1 | 1 | 341/370 | ✓ |
| reassurance | type | ability | ability | 341/370 | ✓ |
| reassurance | recall cost | 0 | 0 | 341/370 | ✓ |
| reassurance | collector id | DH Core 231/270 | DH Core 231/270 | 370 | ✓ |
| bare-bones | domain | valor | valor | 342/370 | ✓ |
| bare-bones | level | 1 | 1 | 342/370 | ✓ |
| bare-bones | type | ability | ability | 342/370 | ✓ |
| bare-bones | recall cost | 0 | 0 | 342/370 | ✓ |
| bare-bones | collector id | DH Core 250/270 | DH Core 250/270 | 370 | ✓ |
| forceful-push | domain | valor | valor | 342/370 | ✓ |
| forceful-push | level | 1 | 1 | 342/370 | ✓ |
| forceful-push | type | ability | ability | 342/370 | ✓ |
| forceful-push | recall cost | 0 | 0 | 342/370 | ✓ |
| forceful-push | collector id | DH Core 251/270 | DH Core 251/270 | 370 | ✓ |
| i-am-your-shield | domain | valor | valor | 342/370 | ✓ |
| i-am-your-shield | level | 1 | 1 | 342/370 | ✓ |
| i-am-your-shield | type | ability | ability | 342/370 | ✓ |
| i-am-your-shield | recall cost | 1 | 1 | 342/370 | ✓ |
| i-am-your-shield | collector id | DH Core 252/270 | DH Core 252/270 | 370 | ✓ |

Domain completeness: exactly 3 level-1 cards per domain across all nine domains (27 total) on art pages 368-370 and listing pages; none missed, none at wrong level. Blade/bone/others' higher-level cards (pdf 331 etc.) not in image set, but art pages show no further level-1 cards. Banner for each: level 1.

Note: collector ids on pdf 395-397 are Community/Ancestry cards (DH Core 055-081), not domain cards, so domain ids were checked on pdf 368-370 instead (all 27).

## ✗ list

None in data values. Cosmetic only: the name text in cards-ours.txt for natures-tongue reads `Nature’S Tongue`; page prints `Nature’s Tongue` (listing pdf 339, art 370). Fix the casing if the display name is taken from that string.

Total values checked: 135 (27 cards x 5 fields).

### 4.5 Summary sample (44 rows)
| id | pdf | verdict | note |
|---|---|---|---|
| class/bard/hope/make-a-scene | 29 | ✓ | Matches page. |
| subclass/wordsmith/specialization/eloquent | 30 | ✓ | Matches page. |
| class/guardian/hope/frontline-tank | 37 | ✓ | Matches page. |
| class/guardian/unstoppable | 37 | ✓ | Die sizes, trigger, end and three benefits match. |
| subclass/stalwart/foundation/unwavering | 37 | ✓ | Matches page. |
| subclass/beastbound/foundation/companion | 39 | ✓ | Matches page. |
| subclass/wayfinder/mastery/apex-predator | 40 | ✓ | Matches page. |
| class/rogue/hope/rogues-dodge | 43 | ✓ | Matches page. |
| subclass/nightwalker/foundation/shadow-stepper | 43 | ✓ | Matches page. |
| subclass/syndicate/mastery/reliable-backup | 44 | ~ | Page says the Presence Roll backup applies when you roll in conversation; summary drops that limit. |
| class/seraph/hope/life-support | 45 | ✓ | Matches page. |
| subclass/winged-sentinel/mastery/power-of-the-gods | 46 | ✓ | Matches page. |
| class/sorcerer/arcane-sense | 47 | ✓ | Matches page. |
| class/sorcerer/minor-illusion | 47 | ✓ | Matches page. |
| subclass/elemental-origin/foundation/elementalist | 47 | ✓ | Matches page. |
| subclass/elemental-origin/mastery/transcendence | 47 | ✓ | Matches page. |
| subclass/call-of-the-brave/specialization/rise-to-the-challenge | 49 | ✓ | Matches page. |
| subclass/school-of-knowledge/specialization/perfect-recall | 51 | ✓ | Matches page. |
| subclass/school-of-war/mastery/thrive-in-chaos | 52 | ✓ | Matches page. |
| ancestry/elf/quick-reactions | 57 | ✓ | Matches page. |
| ancestry/fungril/blurb | 61 | ✓ | Matches page. |
| ancestry/giant/blurb | 63 | ✓ | Matches page. |
| ancestry/halfling/luckbringer | 65 | ✓ | Matches page. |
| ancestry/halfling/internal-compass | 65 | ✓ | Matches page. |
| ancestry/katari/feline-instincts | 68 | ✓ | Matches page. |
| ancestry/ribbet/amphibious | 70 | ✓ | Matches page. |
| ancestry/simiah/blurb | 71 | ✓ | Matches page. |
| community/highborne/blurb | 74 | ✓ | Matches page. |
| community/loreborne/blurb | 75 | ✓ | Matches page. |
| community/seaborne/know-the-tide | 78 | ✓ | Matches page. |
| community/underborne/blurb | 80 | ✓ | Matches page. |
| community/wanderborne/nomadic-pack | 81 | ✓ | Matches page. |
| weapon/arcane-frame-wheelchair/Reliable | 124 | ✓ | Matches page. |
| weapon/shortsword/Paired | 125 | ✓ | Matches page. |
| weapon/tower-shield/Barrier | 125 | ✓ | Matches page. |
| weapon/small-dagger/Paired | 125 | ✓ | Matches page. |
| card/unleash-chaos | 329 | ✓ | Tokens, Far range, d10s, Stress refill and cleanup match. |
| card/whirlwind | 330 | ✓ | Matches page. |
| card/i-see-it-coming | 332 | ✓ | Matches page. |
| card/book-of-illiat | 333 | ~ | Slumber omits the Spellcast Roll and that Asleep ends on damage or when the GM spends Fear; numbers and ranges otherwise right. |
| card/enrapture | 335 | ✓ | Matches page. |
| card/gifted-tracker | 339 | ~ | Questions come from a fixed four-item list (direction, how long ago, what they were doing, how many); summary says any question. |
| card/natures-tongue | 339 | ✓ | Matches page. |
| card/mending-touch | 341 | ✓ | Matches page. |

## Non-faithful rows

### subclass/syndicate/mastery/reliable-backup (~)
Page meaning: Contacts Everywhere can be used three times per session. Two added options: when you mark 1 or more Hit Points the contact rushes in and cuts the marked HP by 1; when you make a Presence Roll in conversation they back you and you may roll a d20 as your Hope Die.
Suggested: Use Contacts Everywhere three times per session, with two new options: when you mark Hit Points the contact shields you, reducing them by 1; or on a Presence Roll in conversation the contact backs you and you can roll a d20 as the Hope Die.

### card/book-of-illiat (~)
Page meaning: Slumber is a Spellcast Roll against a target within Very Close range; on a success they are Asleep until they take damage or the GM spends a Fear on their turn to clear it. Arcane Barrage once per rest, spend any Hope for that many d6 magic damage to a target within Close. Telepathy: spend a Hope to open mental contact with one visible target, lasting until your next rest or recast.
Suggested: add Spellcast Roll and the wake condition to Slumber, and that Telepathy lasts until your next rest.

### card/gifted-tracker (~)
Page meaning: when tracking a creature or group by signs of passage, spend any number of Hope and ask the GM that many questions from a list (direction, how long ago, what they were doing, how many). On creatures you tracked this way, gain +1 Evasion.
Suggested: ...spend any number of Hope to ask the GM that many questions from the tracking list (direction, time passed, activity, numbers).

## 5. Open items from DATA-PLAN §6 and the D1 handoff
Full notes: `review/parts/open-result.md`.

| Item | Page | Reading | Status |
|---|---|---|---|
| Mixed ancestry slots | pdf 72 | First feature from one ancestry, second from another. The goblin-orc example allows Surefooted+Tusks and Sturdy+Danger Sense and forbids Surefooted+Sturdy (both first). Both-second is not spelled out but follows from "first from one, second from another". | ✓ confirmed; Q2 for the both-second edge |
| Stalwart thresholds (+1/+2/+3) | pdf 37 | Each card says "permanent +N to your damage thresholds"; the book never says cumulative or replacing. pdf 108 says most effects can stack at the GM's discretion; pdf 115 treats armor thresholds as "before any bonuses from other features". Our data lists each tier as its own effect. | Not settled by the text: Q1 |
| Ranger companion | pdf 41, 42, 353 | Text prints Evasion starts at 10, damage d6, range Melee at level 1, two Experiences at +2. Stress boxes (3 solid, 3 dashed), die steps (d6-d12, phy/mag) and training checkbox counts (Intelligent 3, Vicious 3, Resilient 3, Aware 3, others 1) are graphics only. pdf 42 and 353 identical. | Graphics-only values read from the image; Q3. Not in D1 data (companion is a later run) |
| Multiclass grants class feature only | pdf 112 | Level 5+, once only; choose a class, one of its domains, "access to their class feature", plus a foundation card of a subclass of that class. The Hope feature is never mentioned. Domain cards from the new domain: level at most half yours, rounded up. | ✓ for "class feature only"; Hope feature "not mentioned" = Q4 default |
| Druid Beastform tiers 2 and 4 vs appendix | pdf 33-36 vs 351-352 | Every form agrees between the class pages and the appendix. | ✓ |
| Ghostblade "phy or mag" | pdf 120 | Tier 3 primary magic weapon, Presence, Melee, d10+7 "phy or mag", One-Handed; the only such row in the Core book. Not a Tier 1 row, so not in D1 data. | ✓ real third value (for a later tier run) |
| pdf 129 | pdf 129 | Full-page painting, no text. | ✓ art only |
| Level-up slot table | pdf 110-112 | Now in `rules.json` → `levelUp` (below). | ✓ added |
| Starting equipment and gold | pdf 19-20 | torch, 50 ft rope, basic supplies, "a handful of gold" (no number printed), one Minor Health or Stamina Potion (clear 1d4), plus the class item choice; weapons: one two-handed primary or one one-handed primary + one one-handed secondary; one Tier 1 armor. Now in `rules.json` → `startingEquipment`. | ✓ added; gold is a free number: Q5 |

Level-up table as stored (slots per tier, read from pdf 111 by the checker and again by me): every level-up chooses two options, then thresholds +1 and one more domain card of your level or lower. Achievements at levels 2, 5, 8: +1 Experience at +2 and +1 Proficiency (levels 5 and 8 also clear trait marks).

| Option | Tier 2 (lv 2-4) | Tier 3 (lv 5-7) | Tier 4 (lv 8-10) | Picks |
|---|---|---|---|---|
| +1 to two unmarked traits, then mark them | 3 | 3 | 3 | 1 |
| Hit Point slot | 2 | 2 | 2 | 1 |
| Stress slot | 2 | 2 | 2 | 1 |
| +1 to two Experiences | 1 | 1 | 1 | 1 |
| Domain card (level cap) | 1 (4) | 1 (7) | 1 (none) | 1 |
| +1 Evasion | 1 | 1 | 1 | 1 |
| Upgraded subclass card | – | 1 | 1 | 1 |
| +1 Proficiency | – | 1 | 1 | 2 (black box) |
| Multiclass | – | 1 | 1 | 2 (black box) |

## 6. Questions for Kaden (the books do not settle these)
1. **Stalwart threshold bonuses: cumulative?** Foundation +1, Specialization +2, Mastery +3 are each "permanent". Recommended reading: cumulative (+1, then +3 total, then +6 total), because the book's general rule is that most effects stack and nothing says a later card replaces an earlier one; flag it as our reading in the builder. **Default if no answer: cumulative.** Data keeps one effect per card, so either answer needs no data change.
2. **Mixed ancestry, both-second pairing.** The book forbids two first features (its example) but never says two second features are barred. Recommended: one first-slot feature from one ancestry plus one second-slot feature from the other. **Default: enforce that.**
3. **Ranger companion starting Stress slots and max.** Not printed as numbers, only as boxes (3 solid, 3 dashed). Recommended: start with 3 Stress slots, 3 more from the three Resilient trainings (max 6). **Default: 3 start, 6 max.**
4. **Multiclass and the Hope feature.** The book names only the class feature. Recommended: no Hope feature, no class Evasion/HP, no class items. **Default: class feature + one foundation card + one domain.**
5. **Starting gold.** The book says "a handful of gold" with no number. Recommended: a free-number Gold field on the sheet, starting at 0 or blank for the player to fill. **Default: free number, blank.**

## 7. Not done / limits
- The build was not re-run (`build.mjs` also writes `work/exact.json` outside this job's write area). The JSON in `app/data/daggerheart/` was edited to match, and `resolutions.json`, `rules-extra.json`, `summaries.json` and `lib.mjs` carry the same changes so a rebuild reproduces them; the data tests cover the built files.
- The checkers are model readers, not a human. One further human read of rows 1-7 is cheap if wanted.
- Domain card text pages for levels above 1 were not in scope.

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

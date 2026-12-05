# R3a fact-check of the Hope and Fear data (run R3a, 2026-12-05)

Reviewer: this run (session 3d6ea1f5), who did not build the data. Page images are `work/images-hf/pdf-N.png` (D3's render, same render-page script). Four sub-agents each read the page images **first**, wrote down what the page shows, then compared it to every field of every Hope and Fear row (`scripts/builder-data/r3-dump.mjs` writes the "ours" rows). I re-read pdf 9 (Assassin) and pdf 15 (Warlock, Pact of the Endless) myself against the data: all matched. Per-value tables are in sections 3-6.

## 1. Result in one line
Rows checked: 4 classes, 4 question rows, 8 subclasses, 6 ancestries, 6 communities, 3 Dread cards, 18 weapons, 4 armors (every H&F row). Values and summaries checked: classes+questions 92, subclasses 58, ancestries+communities 84, cards+weapons+armor 216 = 450. **✗ found: 2 summaries (rules dropped or changed). Both fixed with tests that fail before and pass after** (`evidence/r3a-test-before.txt`: 2 failed; after: pass). No wrong number was found; D3's HP, Evasion, armor scores, damage, thresholds, recall and levels all match the images.

## 2. The two ✗
| # | Row | Field | Ours (D3) | Page | pdf | ✓/✗ | Fix |
|---|---|---|---|---|---|---|---|
| 1 | communities/reborne, Found Family | summary | dropped the second paragraph | "When you join a new community or rediscover your old one, you can permanently trade this card for that one" | 32, card 204 | ✗ | summary now carries the trade-in rule (reworded: the no-copy test caught a 50-character run in the first fix) |
| 2 | domain-cards/voice-of-dread | summary | "Speak into the mind of a creature you can see"; no "frozen with terror" | "magically speak to a creature you can see, tormenting them", target "frozen with terror" | 181 | ✗ | summary now says magically speak, tormenting, frozen with terror, temporarily Restrained |

Tests: `tests/unit/builder-data-r3a.test.ts`. Fix lives in `scripts/builder-data/summaries-hf-edits.json` (the pull script applies edits last); data rebuilt with `pull-summaries-hf.mjs` then `build.mjs`; only those two data rows changed.

## 3. Questions for Kaden (the book leaves these open; defaults given)
1. **Padded (Fighting Cloak, "+2 to damage thresholds") and Stoneskin ("damage thresholds").** There is no Minor threshold on the sheet, so we apply the bonus to both Major and Severe. Default: both. 
2. **Mage Robes Enchanted** (bonus depends on the Spellcast trait): no numeric effect stored; the UI computes it. Default: leave effects empty, UI computes.
3. **Hex** ("a penalty to damage rolls and Difficulty equal to your tier") might mean the penalty is separate for each. Default: tier penalty to both, as stored.
4. **Martial Artist stances beyond Tier 1 and the Focus refocus rule** are not in the data (level-1 build only). Default: add at level-up support (v2).
5. **Throwing Knives**: the range column says Melee but Stockpiled allows throwing within Close. Default: store Melee and mention Close in the feature (as stored).
6. **Katana Quick**: "within range" does not say which range. Default: keep the book's phrase.
7. Whether a changed roll counts as "rolled with Hope" for other features, and "small amount of water" (Lifespring) are undefined in the book. Default: no code rule; show the text.

## 4. Classes and questions (pdf 9-18)

# Classes fact-check (pdf 9-12, 15-18)

| row id | field | ours | page value | pdf | check |
|---|---|---|---|---|---|
| assassin | domains | Blade, Midnight | Blade, Midnight | 9 | ✓ |
| assassin | evasion | 12 | 12 | 9 | ✓ |
| assassin | hp | 5 | 5 | 9 | ✓ |
| assassin | classItems | list of names / rusted blade | list of names / rusted blade | 9 | ✓ |
| assassin | hope feature name | Deadly Determination | Deadly Determination | 9 | ✓ |
| assassin | hope cost | 3 Hope | 3 Hope | 9 | ✓ |
| assassin | hope summary | matches | Spend 3 Hope effect as summarised | 9 | ✓ |
| assassin | feature name: Marked for Death | Marked for Death | Marked for Death | 9 | ✓ |
| assassin | feature summary: Marked for Death | summary re-read: no drops/additions | see page | 9 | ✓ |
| assassin | feature name: Get In & Get Out | Get In & Get Out | Get In & Get Out | 9 | ✓ |
| assassin | feature summary: Get In & Get Out | summary re-read: no drops/additions | see page | 9 | ✓ |
| assassin | subclassIds | Executioners Guild, Poisoners Guild | Executioners Guild, Poisoners Guild | 9 | ✓ |
| assassin | backgroundQs count | 3 | 3 | 10 | ✓ |
| assassin | connectionQs count | 3 | 3 | 10 | ✓ |
| assassin | background Q1 | killed someone close | same meaning | 10 | ✓ |
| assassin | background Q2 | organization trained you | same meaning | 10 | ✓ |
| assassin | background Q3 | target escaped | same meaning | 10 | ✓ |
| assassin | connection Q1 | killed for you | same meaning | 10 | ✓ |
| assassin | connection Q2 | saved me from brink / promise | same meaning | 10 | ✓ |
| assassin | connection Q3 | secret I told you | same meaning | 10 | ✓ |
| brawler | domains | Valor, Bone | Valor, Bone | 11 | ✓ |
| brawler | evasion | 10 | 10 | 11 | ✓ |
| brawler | hp | 6 | 6 | 11 | ✓ |
| brawler | classItems | hand wraps / book on secret hobby | hand wraps / book on secret hobby | 11 | ✓ |
| brawler | hope feature name | Square Up | Square Up | 11 | ✓ |
| brawler | hope cost | 3 Hope | 3 Hope | 11 | ✓ |
| brawler | hope summary | matches | Spend 3 Hope effect as summarised | 11 | ✓ |
| brawler | feature name: I Am the Weapon | I Am the Weapon | I Am the Weapon | 11 | ✓ |
| brawler | feature summary: I Am the Weapon | summary re-read: no drops/additions | see page | 11 | ✓ |
| brawler | feature name: Combo Strike | Combo Strike | Combo Strike | 11 | ✓ |
| brawler | feature summary: Combo Strike | summary re-read: no drops/additions | see page | 11 | ✓ |
| brawler | subclassIds | Juggernaut, Martial Artist | Juggernaut, Martial Artist | 11 | ✓ |
| brawler | backgroundQs count | 3 | 3 | 12 | ✓ |
| brawler | connectionQs count | 3 | 3 | 12 | ✓ |
| brawler | background Q1 | formative years | same meaning | 12 | ✓ |
| brawler | background Q2 | org sworn to kill you | same meaning | 12 | ✓ |
| brawler | background Q3 | lost fight, rematch | same meaning | 12 | ✓ |
| brawler | connection Q1 | both afraid of | same meaning | 12 | ✓ |
| brawler | connection Q2 | what I rely on you for | same meaning | 12 | ✓ |
| brawler | connection Q3 | unforgiven remark | same meaning | 12 | ✓ |
| brawler | grantedWeapon name | Brawler's Strike | Brawler's Strike | 11 | ✓ |
| brawler | grantedWeapon trait | choice | trait of your choice | 11 | ✓ |
| brawler | grantedWeapon range | melee | Melee | 11 | ✓ |
| brawler | grantedWeapon damage | d8+d6 phy | d8+d6 physical | 11 | ✓ |
| brawler | grantedWeapon evasionBonus | 1 | +1 | 11 | ✓ |
| brawler | grantedWeapon when | no other Active Weapons | no other Active Weapons | 11 | ✓ |
| brawler | comboDie | d4 | d4 | 11 | ✓ |
| warlock | domains | Dread, Grace | Dread, Grace | 15 | ✓ |
| warlock | evasion | 11 | 11 | 15 | ✓ |
| warlock | hp | 5 | 5 | 15 | ✓ |
| warlock | classItems | carving of patron / ring can't remove | carving of patron / ring can't remove | 15 | ✓ |
| warlock | hope feature name | Patron's Boon | Patron's Boon | 15 | ✓ |
| warlock | hope cost | 3 Hope | 3 Hope | 15 | ✓ |
| warlock | hope summary | matches | Spend 3 Hope effect as summarised | 15 | ✓ |
| warlock | feature name: Patron's Pact | Patron's Pact | Patron's Pact | 15 | ✓ |
| warlock | feature summary: Patron's Pact | summary re-read: no drops/additions | see page | 15 | ✓ |
| warlock | feature name: Favor | Favor | Favor | 15 | ✓ |
| warlock | feature summary: Favor | summary re-read: no drops/additions | see page | 15 | ✓ |
| warlock | subclassIds | Pact of the Endless, Pact of the Wrathful | Pact of the Endless, Pact of the Wrathful | 15 | ✓ |
| warlock | backgroundQs count | 3 | 3 | 16 | ✓ |
| warlock | connectionQs count | 3 | 3 | 16 | ✓ |
| warlock | background Q1 | shunned after pact | same meaning | 16 | ✓ |
| warlock | background Q2 | desperate situation | same meaning | 16 | ✓ |
| warlock | background Q3 | one task above all | same meaning | 16 | ✓ |
| warlock | connection Q1 | why I confide | same meaning | 16 | ✓ |
| warlock | connection Q2 | saw me pay tribute | same meaning | 16 | ✓ |
| warlock | connection Q3 | foolish thing | same meaning | 16 | ✓ |
| warlock | patron startingFavor | 3 | 3 | 15 | ✓ |
| warlock | patron patronDie | d6 | d6 | 15 | ✓ |
| warlock | patronDieUpgrade level | 5 | 5 | 15 | ✓ |
| warlock | patronDieUpgrade die | d8 | d8 | 15 | ✓ |
| warlock | patron spheres | 24 spheres Ambition..Wisdom | all 24 listed, spelling and count match | 15 | ✓ |
| witch | domains | Sage, Dread | Sage, Dread | 17 | ✓ |
| witch | evasion | 10 | 10 | 17 | ✓ |
| witch | hp | 6 | 6 | 17 | ✓ |
| witch | classItems | small harmless pet / scrying stone | small harmless pet / scrying stone | 17 | ✓ |
| witch | hope feature name | Witch's Charm | Witch's Charm | 17 | ✓ |
| witch | hope cost | 3 Hope | 3 Hope | 17 | ✓ |
| witch | hope summary | matches | Spend 3 Hope effect as summarised | 17 | ✓ |
| witch | feature name: Hex | Hex | Hex | 17 | ✓ |
| witch | feature summary: Hex | summary re-read: no drops/additions | see page | 17 | ✓ |
| witch | feature name: Commune | Commune | Commune | 17 | ✓ |
| witch | feature summary: Commune | summary re-read: no drops/additions | see page | 17 | ✓ |
| witch | subclassIds | Hedge, Moon | Hedge, Moon | 17 | ✓ |
| witch | backgroundQs count | 3 | 3 | 18 | ✓ |
| witch | connectionQs count | 3 | 3 | 18 | ✓ |
| witch | background Q1 | community feared craft / rumor / truth | same meaning | 18 | ✓ |
| witch | background Q2 | helped someone in dire need | same meaning | 18 | ✓ |
| witch | background Q3 | door best left closed | same meaning | 18 | ✓ |
| witch | connection Q1 | unique ritual | same meaning | 18 | ✓ |
| witch | connection Q2 | appeared in dream | same meaning | 18 | ✓ |
| witch | connection Q3 | advice about | same meaning | 18 | ✓ |

Totals: 92 checked, all ✓, 0 ✗.

## Readings the book leaves open
- Hex: 'penalty to their damage rolls and Difficulty equal to your tier' could mean the penalty applies to both; ours reads it that way.
- Marked for Death: d4s are added to the damage roll (our wording 'gains d4s' is equivalent).
- Get In & Get Out: book gives no limit on how often; none stated in ours.
- Page-number src fields (book pages 8,10,14,16; questions 9,11,15,17) match the image footers.

## 5. Subclasses

# Subclass fact-check (Hope and Fear)

| row id | field | ours | page value | pdf | result |
|---|---|---|---|---|---|
| executioners-guild | spellcastTrait | agility | Agility | 9 | ✓ |
| poisoners-guild | spellcastTrait | knowledge | Knowledge | 10 | ✓ |
| juggernaut | spellcastTrait | null | none printed | 11 | ✓ |
| martial-artist | spellcastTrait | null | none printed | 12 | ✓ |
| pact-of-the-endless | spellcastTrait | presence | Presence | 15 | ✓ |
| pact-of-the-wrathful | spellcastTrait | presence | Presence | 16 | ✓ |
| hedge | spellcastTrait | knowledge | Knowledge | 17 | ✓ |
| moon | spellcastTrait | instinct | Instinct | 18 | ✓ |
| executioners-guild/first-strike | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 9 | ✓ |
| executioners-guild/ambush | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 9 | ✓ |
| executioners-guild/death-strike | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 9 | ✓ |
| executioners-guild/scorpions-poise | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 9 | ✓ |
| executioners-guild/true-strike | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 9 | ✓ |
| executioners-guild/backstab | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 9 | ✓ |
| poisoners-guild/toxic-concoctions | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 10 | ✓ |
| poisoners-guild/poison-compendium | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 10 | ✓ |
| poisoners-guild/twin-fang | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 10 | ✓ |
| poisoners-guild/venomancer | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 10 | ✓ |
| poisoners-guild/adders-blessing | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 10 | ✓ |
| juggernaut/rugged | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 11 | ✓ |
| juggernaut/overwhelm | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 11 | ✓ |
| juggernaut/surrounded | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 11 | ✓ |
| juggernaut/eye-for-an-eye | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 11 | ✓ |
| juggernaut/pummeljoy | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 11 | ✓ |
| juggernaut/not-done-yet | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 11 | ✓ |
| martial-artist/stance-fighter | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 12 | ✓ |
| martial-artist/keen-defenses | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 12 | ✓ |
| martial-artist/focus-cannon | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 12 | ✓ |
| martial-artist/limit-breaker | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 12 | ✓ |
| martial-artist/flow-state | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 12 | ✓ |
| pact-of-the-endless/patrons-mantle | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 15 | ✓ |
| pact-of-the-endless/deathless-embrace | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 15 | ✓ |
| pact-of-the-endless/harrowing-invocation | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 15 | ✓ |
| pact-of-the-endless/damage-sink | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 15 | ✓ |
| pact-of-the-endless/dark-aegis | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 15 | ✓ |
| pact-of-the-endless/draining-bane | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 15 | ✓ |
| pact-of-the-wrathful/patrons-fury | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 16 | ✓ |
| pact-of-the-wrathful/deadly-vengeance | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 16 | ✓ |
| pact-of-the-wrathful/menacing-reach | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 16 | ✓ |
| pact-of-the-wrathful/diminish-my-foes | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 16 | ✓ |
| pact-of-the-wrathful/fearsome-attack | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 16 | ✓ |
| pact-of-the-wrathful/otherworldly-ire | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 16 | ✓ |
| hedge/herbal-remedies | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 17 | ✓ |
| hedge/enchanted-talisman | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 17 | ✓ |
| hedge/walk-between-worlds | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 17 | ✓ |
| hedge/vexing-malison | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 17 | ✓ |
| hedge/circle-of-power | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 17 | ✓ |
| moon/nights-glamour | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 18 | ✓ |
| moon/moonbeam | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 18 | ✓ |
| moon/ire-of-pale-light | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 18 | ✓ |
| moon/lunar-phases | name + summary | matches | name and rules match page (all conditions, numbers, limits present) | 18 | ✓ |
| juggernaut/rugged | effects | thrSevere add 3 | +3 Severe threshold | 11 | ✓ |
| martial-artist | stanceChoice | tier 1, count 2 | two Tier 1 stances | 13 | ✓ |
| martial-artist | focus.max | 6 | max 6 Focus | 13 | ✓ |
| martial-artist/stance/favored | name + tier 1 + summary | matches | matches Tier 1 text | 13 | ✓ |
| martial-artist/stance/invigorating | name + tier 1 + summary | matches | matches Tier 1 text | 13 | ✓ |
| martial-artist/stance/quick | name + tier 1 + summary | matches | matches Tier 1 text | 13 | ✓ |
| martial-artist/stance/reliable | name + tier 1 + summary | matches | matches Tier 1 text | 13 | ✓ |

## Open readings / notes (not errors)
- martial-artist stances list holds only the 4 Tier 1 stances; Tiers 2-4 (Aggressive, Anchored, Defensive, Otherworldly, Grappling, Scary, Stable, Vigilant, Crushing, Exacting, Honed, Isolating) are absent. Fine for level 1; needed if level-ups are supported (pdf 13). Focus refocus rule (once per rest, roll Instinct d6s, take highest) is not in the data.
- Adder's Blessing: page says "immune to poisons and other toxins"; ours "cannot be harmed by" - equivalent, optional rewording.
- Poison Compendium / Venomancer: "learn two/three more poisons" is our framing of "You also know these poisons" (two and three listed); consistent.
- Circle of Power: page says "you or an ally within the circle"; ours "someone inside" - equivalent.
- Printable cards (pdf 200-202) not checked; only the book pages were read.

## 6. Ancestries and communities

# Heritage fact-check (ancestries and communities)

Pages read: pdf 20-26 (ancestries; pdf 21 is the Elemental Kin intro, it has no features), 203 (ancestry cards), 28-33 (communities), 204 (community cards). Row ids refer to line numbers in heritage.txt via the id.

| row id | field | ours | page value | pdf | ok |
|---|---|---|---|---|---|
| aetheris | src pdf | 20 (book p19) | Aetheris, printed p19 | 20 | ✓ |
| aetheris | alsoSrc | 203 Aetheris | card on 203 | 203 | ✓ |
| aetheris | blurb | winged, glowing-marked angel descendants, Hallows Above | wings, sacred markings, descended from angels of the Hallows Above | 20 | ✓ |
| aetheris | feature 1 name/order | Hallowed Aura, 1 | Hallowed Aura first | 20 | ✓ |
| aetheris | hallowed-aura summary | once per long rest, ally within Close rolls with Fear, turn into Hope | same | 20/203 | ✓ |
| aetheris | feature 2 name/order | Celestial Wings, 2 | Celestial Wings second | 20 | ✓ |
| aetheris | celestial-wings summary | wings, fly; once per scene while flying spend a Hope rather than mark an Armor Slot | same | 20/203 | ✓ |
| earthkin | src pdf | 22 (p21) | Earthkin p21 | 22 | ✓ |
| earthkin | alsoSrc | 203 Earthkin | card on 203 | 203 | ✓ |
| earthkin | blurb | flesh and stone, crystal or soil, from earth elementals | flesh and earth: rock, crystal, clay, soil, sand | 22 | ✓ |
| earthkin | feature 1 name/order | Stoneskin, 1 | Stoneskin first | 22 | ✓ |
| earthkin | stoneskin summary | creation, permanent +1 Armor Score and damage thresholds | "permanent +1 bonus to your Armor Score and damage thresholds at character creation" | 22/203 | ✓ |
| earthkin | stoneskin effect armorScore | add 1, when creation | +1 Armor Score at creation | 22 | ✓ |
| earthkin | stoneskin effect thrMajor | add 1, when creation | +1 damage thresholds | 22 | ✓ |
| earthkin | stoneskin effect thrSevere | add 1, when creation | +1 damage thresholds | 22 | ✓ |
| earthkin | feature 2 name/order | Immovable, 2 | Immovable second | 22 | ✓ |
| earthkin | immovable summary | while in contact with ground, nothing can lift or move you against your will | "While you're touching the ground, you can't be lifted or moved against your will" | 22/203 | ✓ |
| emberkin | src pdf | 23 (p22) | Emberkin p22 | 23 | ✓ |
| emberkin | alsoSrc | 203 Emberkin | card on 203 | 203 | ✓ |
| emberkin | blurb | fiery, glowing eyes, flaming hair, from fire elementals | flesh and fire, embers eyes, flaming hair | 23 | ✓ |
| emberkin | feature 1 name/order | Fireproof, 1 | Fireproof first | 23 | ✓ |
| emberkin | fireproof summary | no damage from magical or mundane flame | immune to damage from magical or mundane flame | 23/203 | ✓ |
| emberkin | feature 2 name/order | Ignition, 2 | Ignition second | 23 | ✓ |
| emberkin | ignition summary | mark a Stress, primary weapon alight until scene ends, bright light, +1d6 damage with it | same (1d6 bonus to damage rolls with that weapon) | 23/203 | ✓ |
| skykin | src pdf | 24 (p23) | Skykin p23 | 24 | ✓ |
| skykin | alsoSrc | 203 Skykin | card on 203 | 203 | ✓ |
| skykin | blurb | color-shifting, wind-touched, from air elementals | flesh and air, color-shifting skin | 24 | ✓ |
| skykin | feature 1 name/order | Gale Force, 1 | Gale Force first | 24 | ✓ |
| skykin | gale-force summary | mark Stress, gust moves you or Very Close ally up to Very Far; always control fall speed | same | 24/203 | ✓ |
| skykin | feature 2 name/order | Eye of the Storm, 2 | Eye of the Storm second | 24 | ✓ |
| skykin | eye-of-the-storm summary | spend 2 Hope, +1 Evasion to you or ally in Melee, until Severe damage or reuse | same | 24/203 | ✓ |
| tidekin | src pdf | 25 (p24) | Tidekin p24 | 25 | ✓ |
| tidekin | alsoSrc | 203 Tidekin | card on 203 | 203 | ✓ |
| tidekin | blurb | water-bodied, finlike ears, webbed fingers, from water elementals | flesh and water, finlike ears, webbing between digits | 25 | ✓ |
| tidekin | feature 1 name/order | Amphibious, 1 | Amphibious first | 25 | ✓ |
| tidekin | amphibious summary | breathe and move normally underwater | breathe and move naturally underwater | 25/203 | ✓ |
| tidekin | feature 2 name/order | Lifespring, 2 | Lifespring second | 25 | ✓ |
| tidekin | lifespring summary | once per rest, small amount of water, mark Stress, clear a HP on self or ally within Very Close | same | 25/203 | ✓ |
| gnome | src pdf | 26 (p25) | Gnome p25 | 26 | ✓ |
| gnome | alsoSrc | 203 Gnome | card on 203 | 203 | ✓ |
| gnome | blurb | small, conical heads, big hands, teleport short distances | small, conical heads, teleport short distances, large hands | 26 | ✓ |
| gnome | feature 1 name/order | Nimble Fingers, 1 | Nimble Fingers first | 26 | ✓ |
| gnome | nimble-fingers summary | Finesse Roll, spend 2 Hope, reroll Hope Die | same | 26/203 | ✓ |
| gnome | feature 2 name/order | Flicker Step, 2 | Flicker Step second | 26 | ✓ |
| gnome | flicker-step summary | once per scene teleport to spot you can see within Far | same | 26/203 | ✓ |
| duneborne | src pdf | 28 (p27) | Duneborne p27 | 28 | ✓ |
| duneborne | alsoSrc | absent | card also on 203 (not a defect, see notes) | 203 | ✓ |
| duneborne | blurb | desert dwellers, shifting sands, oases, shared effort | desert, sands, oases, collaboration | 28 | ✓ |
| duneborne | feature name | Oasis | Oasis | 28 | ✓ |
| duneborne | oasis summary | short rest, you or ally reroll a die used for a downtime move, keep higher | same | 28/203 | ✓ |
| freeborne | src pdf | 29 (p28) | Freeborne p28 | 29 | ✓ |
| freeborne | alsoSrc | absent | card also on 203 (see notes) | 203 | ✓ |
| freeborne | blurb | once-oppressed, now free, protective, proud of culture | once under tyranny, now liberated, protective, celebrate culture | 29 | ✓ |
| freeborne | feature name | Unbound | Unbound | 29 | ✓ |
| freeborne | unbound summary | once per session, roll with Fear, turn into Hope | same | 29/203 | ✓ |
| frostborne | src pdf | 30 (p29) | Frostborne p29 | 30 | ✓ |
| frostborne | alsoSrc | absent | card also on 203 (see notes) | 203 | ✓ |
| frostborne | blurb | hardy folk of snow and ice, make supply count | snow and ice, harshest conditions, supplies go a long way | 30 | ✓ |
| frostborne | feature name | Hardy | Hardy | 30 | ✓ |
| frostborne | hardy summary | whenever you take a rest, clear a Hit Point | When you take a rest, you clear a Hit Point | 30/203 | ✓ |
| hearthborne | src pdf | 31 (p30) | Hearthborne p30 | 31 | ✓ |
| hearthborne | alsoSrc | 204 Hearthborne | card on 204 | 204 | ✓ |
| hearthborne | blurb | villagers, humble, close-knit, welcoming, farming or pastoral | humble origins, modest village, agrarian and pastoral, welcoming | 31 | ✓ |
| hearthborne | feature name | Close-Knit | Close-Knit | 31 | ✓ |
| hearthborne | close-knit summary | once per long rest, spend any number of Hope, ally within Far gets same number | same | 31/204 | ✓ |
| reborne | src pdf | 32 (p31) | Reborne p31 | 32 | ✓ |
| reborne | alsoSrc | 204 Reborne | card on 204 | 204 | ✓ |
| reborne | blurb | cut off from former community, building new bonds | once a member of a different community, no longer part of it | 32 | ✓ |
| reborne | feature name | Found Family | Found Family | 32 | ✓ |
| reborne | found-family summary | once per rest, spend Hope, use ally's Experience as own, describe how time with ally prepared you | also: "When you join a new community or rediscover your old one, you can permanently trade this card for that one instead." | 32/204 | ✗ |
| warborne | src pdf | 33 (p32) | Warborne p32 | 33 | ✓ |
| warborne | alsoSrc | 204 Warborne | card on 204 | 204 | ✓ |
| warborne | blurb | war survivors, resourceful, skilled at self-defense | ravaged by war, resourcefulness, self-defense | 33 | ✓ |
| warborne | feature name | Brave Face | Brave Face | 33 | ✓ |
| warborne | brave-face summary | once per session, when forced to mark a Stress, spend a Hope instead | same | 33/204 | ✓ |

## Problem found

reborne / found-family summary drops the second paragraph of the feature (pdf 32 and card pdf 204): "When you join a new community or rediscover your old one, you can permanently trade this card for that one instead." This is a rule (the card can be swapped permanently), not flavor.
Proposed summary: "Once per rest, spend a Hope to use an ally's Experience as if it were your own, describing how time with that ally prepared you for this moment. When you join a new community or rediscover your old one, you can permanently trade this card for that community's card."

## Readings the book leaves open

- Stoneskin: "damage thresholds" is plural with no named tier. Ours maps it to Major and Severe (+1 each), which is the only sensible reading since Minor has no threshold. Also "permanent bonus at character creation" does not say whether it stacks with armor-derived thresholds; ours treats it as a flat add.
- Hallowed Aura / Unbound: the book does not say whether the changed roll counts as "rolled with Hope" for features that trigger off Hope or Fear; ours adds nothing.
- Lifespring: "small amount of water" has no definition; "once per rest" does not specify short or long (ours says "once per rest", faithful).
- Reborne trade rule: no limit on how often it can be done beyond "when you join a new community or rediscover your old one".

## Notes (not defects)

- Duneborne, Freeborne, Frostborne cards are also on pdf 203 (bottom row) but their rows carry no alsoSrc; Hearthborne, Reborne, Warborne have alsoSrc 204 correctly. Optional to add alsoSrc pdf 203 for those three.
- The three Elemental Kin ancestries and the intro (pdf 21) carry no mechanics.
- No sheet-number changes other than Earthkin Stoneskin appear in these ancestries or communities.

## Counts

83 ✓, 1 ✗.

## 7. Cards, weapons, armor

# Gear fact-check (R3)

Counts: 215 ✓, 1 ✗.

| row id | field | ours | page value | pdf | check |
|---|---|---|---|---|---|
| blighting-strike | level | 1 | 1 | 181/198 | ✓ |
| blighting-strike | type | spell | Spell | 181/198 | ✓ |
| blighting-strike | recall | 1 | 1 | 181/198 | ✓ |
| blighting-strike | summary | Spellcast Roll against a target within Far range. On a success: roll with Hope deals d6+1 magic damage using Proficiency, roll with Fear deals d10+1; the target's next successful attack deals half damage. On a failure, spend a Hope or mark a Stress. | Level 1 Dread Spell, recall 1; Spellcast Roll vs target in Far; success: Hope roll d6+1 magic using Proficiency, Fear roll d10+1; target's next successful attack deals half damage; failure: spend a Hope or mark a Stress | 181/198 | ✓ |
| umbral-veil | level | 1 | 1 | 181/198 | ✓ |
| umbral-veil | type | spell | Spell | 181/198 | ✓ |
| umbral-veil | recall | 1 | 1 | 181/198 | ✓ |
| umbral-veil | summary | Once per rest, mark a Stress to wrap yourself in shadow, placing tokens on the card equal to the Fear in the GM's pool. After an attack roll against you, spend any tokens for a -1 penalty each to the result. Unspent tokens clear at scene end. | Level 1 Dread Spell, recall 1; once per rest mark a Stress, tokens = Fear in GM pool; after attack roll against you spend any tokens for -1 per token; end of scene clear unspent tokens | 181/198 | ✓ |
| voice-of-dread | level | 1 | 1 | 181/198 | ✓ |
| voice-of-dread | type | spell | Spell | 181/198 | ✓ |
| voice-of-dread | recall | 0 | 0 | 181/198 | ✓ |
| voice-of-dread | summary | Speak into the mind of a creature you can see and make a Spellcast Roll against it. On a success it marks a Stress and is temporarily Restrained. | Level 1 Dread Spell, recall 0; magically speak to a creature you can see, tormenting with words; Spellcast Roll; success: they mark a Stress and are frozen with terror, temporarily Restrained | 181/198 | ✗ Adds 'into the mind' (page: 'magically speak to a creature you can see, tormenting them with your words'; no mind contact stated) and drops 'frozen with terror'. Proposed: 'Magically speak to a creature you can see, tormenting them. Make a Spellcast Roll against it. On a success it marks a Stress and, frozen with terror, is temporarily Restrained.' |
| katana | tier | 1 | 1 | 44/183 | ✓ |
| katana | slot | primary | primary | 44/183 | ✓ |
| katana | category | physical | physical | 44/183 | ✓ |
| katana | trait | agility | agility | 44/183 | ✓ |
| katana | range | melee | melee | 44/183 | ✓ |
| katana | damage | d10+3 phy | d10+3 phy | 44/183 | ✓ |
| katana | burden | 2 | Two-Handed | 44/183 | ✓ |
| katana | feature name | Quick | Quick | 44/183 | ✓ |
| katana | feature summary | When you attack, you can mark a Stress to also target another creature within range. | (page rule matches in meaning) | 44/183 | ✓ |
| katana | effects | [] | no unconditional stat effect on page (conditional/other rules left to summary) | 44/183 | ✓ |
| brass-knuckles | tier | 1 | 1 | 44/183 | ✓ |
| brass-knuckles | slot | primary | primary | 44/183 | ✓ |
| brass-knuckles | category | physical | physical | 44/183 | ✓ |
| brass-knuckles | trait | strength | strength | 44/183 | ✓ |
| brass-knuckles | range | melee | melee | 44/183 | ✓ |
| brass-knuckles | damage | d8+1 phy | d8+1 phy | 44/183 | ✓ |
| brass-knuckles | burden | 1 | One-Handed | 44/183 | ✓ |
| brass-knuckles | feature name | none | — | 44/183 | ✓ |
| brass-knuckles | feature summary | none | — | 44/183 | ✓ |
| brass-knuckles | effects | [] | no unconditional stat effect on page (conditional/other rules left to summary) | 44/183 | ✓ |
| scimitar | tier | 1 | 1 | 44/183 | ✓ |
| scimitar | slot | primary | primary | 44/183 | ✓ |
| scimitar | category | physical | physical | 44/183 | ✓ |
| scimitar | trait | presence | presence | 44/183 | ✓ |
| scimitar | range | melee | melee | 44/183 | ✓ |
| scimitar | damage | d8+1 phy | d8+1 phy | 44/183 | ✓ |
| scimitar | burden | 1 | One-Handed | 44/183 | ✓ |
| scimitar | feature name | none | — | 44/183 | ✓ |
| scimitar | feature summary | none | — | 44/183 | ✓ |
| scimitar | effects | [] | no unconditional stat effect on page (conditional/other rules left to summary) | 44/183 | ✓ |
| twisted-dagger | tier | 1 | 1 | 44/183 | ✓ |
| twisted-dagger | slot | primary | primary | 44/183 | ✓ |
| twisted-dagger | category | physical | physical | 44/183 | ✓ |
| twisted-dagger | trait | knowledge | knowledge | 44/183 | ✓ |
| twisted-dagger | range | melee | melee | 44/183 | ✓ |
| twisted-dagger | damage | d8 phy | d8 phy | 44/183 | ✓ |
| twisted-dagger | burden | 1 | One-Handed | 44/183 | ✓ |
| twisted-dagger | feature name | Piercing | Piercing | 44/183 | ✓ |
| twisted-dagger | feature summary | Damage from this weapon counts the target's Major threshold as 2 lower. | (page rule matches in meaning) | 44/183 | ✓ |
| twisted-dagger | effects | [] | no unconditional stat effect on page (conditional/other rules left to summary) | 44/183 | ✓ |
| whipsword | tier | 1 | 1 | 44/183 | ✓ |
| whipsword | slot | primary | primary | 44/183 | ✓ |
| whipsword | category | physical | physical | 44/183 | ✓ |
| whipsword | trait | finesse | finesse | 44/183 | ✓ |
| whipsword | range | veryClose | veryClose | 44/183 | ✓ |
| whipsword | damage | d8 phy | d8 phy | 44/183 | ✓ |
| whipsword | burden | 1 | One-Handed | 44/183 | ✓ |
| whipsword | feature name | Versatile | Versatile | 44/183 | ✓ |
| whipsword | feature summary | Can alternatively be used with Finesse, Melee range, d10 damage. | (page rule matches in meaning) | 44/183 | ✓ |
| whipsword | effects | [] | no unconditional stat effect on page (conditional/other rules left to summary) | 44/183 | ✓ |
| rope-dart | tier | 1 | 1 | 44/183 | ✓ |
| rope-dart | slot | primary | primary | 44/183 | ✓ |
| rope-dart | category | physical | physical | 44/183 | ✓ |
| rope-dart | trait | instinct | instinct | 44/183 | ✓ |
| rope-dart | range | close | close | 44/183 | ✓ |
| rope-dart | damage | d6+1 phy | d6+1 phy | 44/183 | ✓ |
| rope-dart | burden | 2 | Two-Handed | 44/183 | ✓ |
| rope-dart | feature name | none | — | 44/183 | ✓ |
| rope-dart | feature summary | none | — | 44/183 | ✓ |
| rope-dart | effects | [] | no unconditional stat effect on page (conditional/other rules left to summary) | 44/183 | ✓ |
| brightsword | tier | 1 | 1 | 44/183 | ✓ |
| brightsword | slot | primary | primary | 44/183 | ✓ |
| brightsword | category | magic | magic | 44/183 | ✓ |
| brightsword | trait | strength | strength | 44/183 | ✓ |
| brightsword | range | melee | melee | 44/183 | ✓ |
| brightsword | damage | d10+3 mag | d10+3 mag | 44/183 | ✓ |
| brightsword | burden | 2 | Two-Handed | 44/183 | ✓ |
| brightsword | feature name | none | — | 44/183 | ✓ |
| brightsword | feature summary | none | — | 44/183 | ✓ |
| brightsword | effects | [] | no unconditional stat effect on page (conditional/other rules left to summary) | 44/183 | ✓ |
| shadowblade | tier | 1 | 1 | 44/183 | ✓ |
| shadowblade | slot | primary | primary | 44/183 | ✓ |
| shadowblade | category | magic | magic | 44/183 | ✓ |
| shadowblade | trait | presence | presence | 44/183 | ✓ |
| shadowblade | range | melee | melee | 44/183 | ✓ |
| shadowblade | damage | d8 phy/mag | d8 phy/mag | 44/183 | ✓ |
| shadowblade | burden | 1 | One-Handed | 44/183 | ✓ |
| shadowblade | feature name | Otherworldly | Otherworldly | 44/183 | ✓ |
| shadowblade | feature summary | On a successful attack you choose whether the damage is physical or magic. | (page rule matches in meaning) | 44/183 | ✓ |
| shadowblade | effects | [] | no unconditional stat effect on page (conditional/other rules left to summary) | 44/183 | ✓ |
| enchanted-chakram | tier | 1 | 1 | 44/183 | ✓ |
| enchanted-chakram | slot | primary | primary | 44/183 | ✓ |
| enchanted-chakram | category | magic | magic | 44/183 | ✓ |
| enchanted-chakram | trait | finesse | finesse | 44/183 | ✓ |
| enchanted-chakram | range | close | close | 44/183 | ✓ |
| enchanted-chakram | damage | d6+1 mag | d6+1 mag | 44/183 | ✓ |
| enchanted-chakram | burden | 1 | One-Handed | 44/183 | ✓ |
| enchanted-chakram | feature name | Ricochet | Ricochet | 44/183 | ✓ |
| enchanted-chakram | feature summary | Thrown, it comes back to your hand. When you attack, mark a Stress to also hit a second creature that is within Very Close range of the first target. | (page rule matches in meaning) | 44/183 | ✓ |
| enchanted-chakram | effects | [] | no unconditional stat effect on page (conditional/other rules left to summary) | 44/183 | ✓ |
| casting-dagger | tier | 1 | 1 | 44/183 | ✓ |
| casting-dagger | slot | primary | primary | 44/183 | ✓ |
| casting-dagger | category | magic | magic | 44/183 | ✓ |
| casting-dagger | trait | instinct | instinct | 44/183 | ✓ |
| casting-dagger | range | close | close | 44/183 | ✓ |
| casting-dagger | damage | d6 mag | d6 mag | 44/183 | ✓ |
| casting-dagger | burden | 1 | One-Handed | 44/183 | ✓ |
| casting-dagger | feature name | Versatile | Versatile | 44/183 | ✓ |
| casting-dagger | feature summary | Can alternatively be used with Instinct, Melee range, d8 damage. | (page rule matches in meaning) | 44/183 | ✓ |
| casting-dagger | effects | [] | no unconditional stat effect on page (conditional/other rules left to summary) | 44/183 | ✓ |
| runelock-pistol | tier | 1 | 1 | 44/183 | ✓ |
| runelock-pistol | slot | primary | primary | 44/183 | ✓ |
| runelock-pistol | category | magic | magic | 44/183 | ✓ |
| runelock-pistol | trait | knowledge | knowledge | 44/183 | ✓ |
| runelock-pistol | range | far | far | 44/183 | ✓ |
| runelock-pistol | damage | d6+3 mag | d6+3 mag | 44/183 | ✓ |
| runelock-pistol | burden | 1 | One-Handed | 44/183 | ✓ |
| runelock-pistol | feature name | Reloading | Reloading | 44/183 | ✓ |
| runelock-pistol | feature summary | After attacking, roll a d6; on a 1 you must mark a Stress to reload before firing again. | (page rule matches in meaning) | 44/183 | ✓ |
| runelock-pistol | effects | [] | no unconditional stat effect on page (conditional/other rules left to summary) | 44/183 | ✓ |
| arcane-rifle | tier | 1 | 1 | 44/183 | ✓ |
| arcane-rifle | slot | primary | primary | 44/183 | ✓ |
| arcane-rifle | category | magic | magic | 44/183 | ✓ |
| arcane-rifle | trait | agility | agility | 44/183 | ✓ |
| arcane-rifle | range | veryFar | veryFar | 44/183 | ✓ |
| arcane-rifle | damage | d10+3 mag | d10+3 mag | 44/183 | ✓ |
| arcane-rifle | burden | 2 | Two-Handed | 44/183 | ✓ |
| arcane-rifle | feature name | Aimed | Aimed | 44/183 | ✓ |
| arcane-rifle | feature summary | Your attacks have disadvantage when the target is within Very Close range of you, or in Melee range of one of your allies; mark a Stress to ignore that. | (page rule matches in meaning) | 44/183 | ✓ |
| arcane-rifle | effects | [] | no unconditional stat effect on page (conditional/other rules left to summary) | 44/183 | ✓ |
| hatchet | tier | 1 | 1 | 51/183 | ✓ |
| hatchet | slot | secondary | secondary | 51/183 | ✓ |
| hatchet | category | physical | physical | 51/183 | ✓ |
| hatchet | trait | agility | agility | 51/183 | ✓ |
| hatchet | range | melee | melee | 51/183 | ✓ |
| hatchet | damage | d8 phy | d8 phy | 51/183 | ✓ |
| hatchet | burden | 1 | One-Handed | 51/183 | ✓ |
| hatchet | feature name | Follow-Up | Follow-Up | 51/183 | ✓ |
| hatchet | feature summary | After a successful primary weapon attack within Melee range, mark a Stress to gain +1 Proficiency for that attack. | (page rule matches in meaning) | 51/183 | ✓ |
| hatchet | effects | [] | no unconditional stat effect on page (conditional/other rules left to summary) | 51/183 | ✓ |
| offhand-brass-knuckles | tier | 1 | 1 | 51/183 | ✓ |
| offhand-brass-knuckles | slot | secondary | secondary | 51/183 | ✓ |
| offhand-brass-knuckles | category | physical | physical | 51/183 | ✓ |
| offhand-brass-knuckles | trait | strength | strength | 51/183 | ✓ |
| offhand-brass-knuckles | range | melee | melee | 51/183 | ✓ |
| offhand-brass-knuckles | damage | d8 phy | d8 phy | 51/183 | ✓ |
| offhand-brass-knuckles | burden | 1 | One-Handed | 51/183 | ✓ |
| offhand-brass-knuckles | feature name | Paired | Paired | 51/183 | ✓ |
| offhand-brass-knuckles | feature summary | +2 to primary weapon damage against targets within Melee range. | (page rule matches in meaning) | 51/183 | ✓ |
| offhand-brass-knuckles | effects | [] | no unconditional stat effect on page (conditional/other rules left to summary) | 51/183 | ✓ |
| throwing-knives | tier | 1 | 1 | 51/183 | ✓ |
| throwing-knives | slot | secondary | secondary | 51/183 | ✓ |
| throwing-knives | category | physical | physical | 51/183 | ✓ |
| throwing-knives | trait | finesse | finesse | 51/183 | ✓ |
| throwing-knives | range | melee | melee | 51/183 | ✓ |
| throwing-knives | damage | d8 phy | d8 phy | 51/183 | ✓ |
| throwing-knives | burden | 1 | One-Handed | 51/183 | ✓ |
| throwing-knives | feature name | Stockpiled | Stockpiled | 51/183 | ✓ |
| throwing-knives | feature summary | Can be thrown within Close range with an attack roll using Finesse; you always have another on hand, so no retrieving. | (page rule matches in meaning) | 51/183 | ✓ |
| throwing-knives | effects | [] | no unconditional stat effect on page (conditional/other rules left to summary) | 51/183 | ✓ |
| fighting-cloak | tier | 1 | 1 | 51/183 | ✓ |
| fighting-cloak | slot | secondary | secondary | 51/183 | ✓ |
| fighting-cloak | category | physical | physical | 51/183 | ✓ |
| fighting-cloak | trait | presence | presence | 51/183 | ✓ |
| fighting-cloak | range | melee | melee | 51/183 | ✓ |
| fighting-cloak | damage | d4 phy | d4 phy | 51/183 | ✓ |
| fighting-cloak | burden | 1 | One-Handed | 51/183 | ✓ |
| fighting-cloak | feature name | Padded | Padded | 51/183 | ✓ |
| fighting-cloak | feature summary | +2 to damage thresholds. | (page rule matches in meaning) | 51/183 | ✓ |
| fighting-cloak | effects | [{"stat": "thrMajor", "op": "add", "value": 2}, {"stat": "thrSevere", "op": "add", "value": 2}] | Padded +2 to damage thresholds => major+2, severe+2 | 51/183 | ✓ |
| rune-shield | tier | 1 | 1 | 51/183 | ✓ |
| rune-shield | slot | secondary | secondary | 51/183 | ✓ |
| rune-shield | category | magic | magic | 51/183 | ✓ |
| rune-shield | trait | knowledge | knowledge | 51/183 | ✓ |
| rune-shield | range | melee | melee | 51/183 | ✓ |
| rune-shield | damage | d4 mag | d4 mag | 51/183 | ✓ |
| rune-shield | burden | 1 | One-Handed | 51/183 | ✓ |
| rune-shield | feature name | Protective | Protective | 51/183 | ✓ |
| rune-shield | feature summary | +1 to Armor Score. | (page rule matches in meaning) | 51/183 | ✓ |
| rune-shield | effects | [{"stat": "armorScore", "op": "add", "value": 1}] | Protective +1 Armor Score | 51/183 | ✓ |
| focus-runes | tier | 1 | 1 | 51/183 | ✓ |
| focus-runes | slot | secondary | secondary | 51/183 | ✓ |
| focus-runes | category | magic | magic | 51/183 | ✓ |
| focus-runes | trait | instinct | instinct | 51/183 | ✓ |
| focus-runes | range | veryClose | veryClose | 51/183 | ✓ |
| focus-runes | damage | d6 mag | d6 mag | 51/183 | ✓ |
| focus-runes | burden | 1 | One-Handed | 51/183 | ✓ |
| focus-runes | feature name | Focused | Focused | 51/183 | ✓ |
| focus-runes | feature summary | +1 to primary weapon damage against targets within Very Close range. | (page rule matches in meaning) | 51/183 | ✓ |
| focus-runes | effects | [] | no unconditional stat effect on page (conditional/other rules left to summary) | 51/183 | ✓ |
| mage-robes | tier | 1 | 1 | 53/183 | ✓ |
| mage-robes | thresholds | 4 / 10 | 4 / 10 | 53/183 | ✓ |
| mage-robes | base score | 2 | 2 | 53/183 | ✓ |
| mage-robes | feature name | Enchanted | Enchanted | 53/183 | ✓ |
| mage-robes | feature summary | Adds your Spellcast trait to your damage thresholds. | (page rule matches in meaning) | 53/183 | ✓ |
| mage-robes | effects | [] | no unconditional stat effect (Enchanted uses Spellcast trait; Lined conditional) | 53/183 | ✓ |
| brigandine-armor | tier | 1 | 1 | 53/183 | ✓ |
| brigandine-armor | thresholds | 6 / 12 | 6 / 12 | 53/183 | ✓ |
| brigandine-armor | base score | 3 | 3 | 53/183 | ✓ |
| brigandine-armor | feature name | Lined | Lined | 53/183 | ✓ |
| brigandine-armor | feature summary | Mark a Stress to negate Minor damage. | (page rule matches in meaning) | 53/183 | ✓ |
| brigandine-armor | effects | [] | no unconditional stat effect (Enchanted uses Spellcast trait; Lined conditional) | 53/183 | ✓ |
| scale-mail-armor | tier | 1 | 1 | 53/183 | ✓ |
| scale-mail-armor | thresholds | 7 / 14 | 7 / 14 | 53/183 | ✓ |
| scale-mail-armor | base score | 3 | 3 | 53/183 | ✓ |
| scale-mail-armor | feature name | Cumbersome | Cumbersome | 53/183 | ✓ |
| scale-mail-armor | feature summary | -1 to Finesse. | (page rule matches in meaning) | 53/183 | ✓ |
| scale-mail-armor | effects | [{"stat": "finesse", "op": "add", "value": -1}] | -1 to Finesse | 53/183 | ✓ |
| banded-armor | tier | 1 | 1 | 53/183 | ✓ |
| banded-armor | thresholds | 8 / 16 | 8 / 16 | 53/183 | ✓ |
| banded-armor | base score | 4 | 4 | 53/183 | ✓ |
| banded-armor | feature name | Bulky | Bulky | 53/183 | ✓ |
| banded-armor | feature summary | -1 to Evasion, and whenever you take Severe damage you must mark a Stress. | (page rule matches in meaning) | 53/183 | ✓ |
| banded-armor | effects | [{"stat": "evasion", "op": "add", "value": -1}] | -1 to Evasion (Severe-damage Stress is conditional, summary only) | 53/183 | ✓ |

## Readings the book leaves open
- Katana Quick: 'target another creature within range' does not say which range; ours repeats 'within range' (faithful).
- Throwing Knives: Range column says Melee while Stockpiled allows throwing to Close with a Finesse attack roll; ours records Melee plus the rule (faithful).
- Fighting Cloak Padded: '+2 to damage thresholds' is encoded as +2 to both Major and Severe; the book does not say separately, but this is the natural reading.
- Mage Robes Enchanted adds Spellcast trait value (character dependent), so effects is empty and must be computed in code.
- Banded Armor Bulky: the Evasion penalty is encoded as an effect; the Severe-damage Stress is conditional and only in the summary.
- Shadowblade Otherworldly: page says 'you can deal physical or magic damage'; ours says 'you choose', same meaning.

## RobBot's calls on section 3 (2026-12-05 11:40)
- Q1 (Padded, Stoneskin threshold bonus): sent to Kaden as DHB18, default both Major and Severe.
- Q2-Q7: decided by RobBot as the defaults above. They only change how text is shown or are level-up scope (v2), and each shows the book's own rule with its page link. Revisit if Kaden or a player reports one.

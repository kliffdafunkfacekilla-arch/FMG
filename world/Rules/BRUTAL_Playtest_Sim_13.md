# B.R.U.T.A.L. Playtest Sim 13: Noise, charm-shot, chaos, rams, skimming and Aerotime

**Date:** 2026-11-05 · **Rules:** v3.13 (the seven Sim 12 fixes are adopted, plus the author's new directions)
**Scripts:** `brutal_ships.py` (engine), `sim16_sky.py`, `sim16b.py`, `sim16c.py`, `sim13_charts.py`. Each line is 1,500 fights.
**Charts:** `sim13/1_charms.png`, `2_ambient.png`, `3_tactics.png`.

The baseline is two Survey-Hulls, two ballistae each, T5 crews, under v3.13. The mirror fight is 47/47.

## 1. Noise as a nuisance (the author's intent)

With the Sim 12 fixes, Noise sits at **2–6 in a normal fight**. It costs about 1–2 weak or drifted helm rolls a fight. Surges and Blowouts come up fewer than once in 20 fights unless the air is bad. That matches the brief: *a minor extra chance of a failed maneuver in a firefight, an edge if you can manage it.*

**The overflow coil** (new fitting) drinks a drift on a 5+ and stores up to 3 Charge.

| Ship under siege-engine fire | No coil | With coil |
|---|---|---|
| Common drive, spark core, no Voice | 38 | 41 |
| Common drive, Null core, Voice | 40 | 47 |

- It halves the drifts (about 2 a fight down to 0.8) and almost never needs venting (0.3 a fight).
- A 5-Charge coil was no better than a 3-Charge one, so it comes in one size.
- **Verdict:** a real edge, not a cure. It's expensive, imperfect and hard to build, as asked.

## 2. Charm-shot, rewritten (chart 1)

Under v3.12, five charms barely beat plain shot. Ordo, Motus, Anumis, Flux and Nexus won 50–55%, and Mass carried the table at 72%. The rewrite gives every charm a job:

| Charm | v3.12 | v3.13 | What it's for |
|---|---|---|---|
| Nexus (aether-fire, 1 Hull a round) | 54 | **71** | Burning a big hull down |
| Mass (+2 Hull) | 72 | **70** | Plain damage |
| Flux (Hull Value −1, no stacking) | 55 | **70** | Softening armor for every other gun |
| Ratio (Anxiety shock, her guns at Disadvantage) | 70 | **69** | Silencing her guns |
| Anumis (ignores Hull Value) | 54 | **68** | Cracking armored hulls |
| Lux (her gunners blind) | 56 | **65** | Buying a safe round |
| Motus (she can't Maneuver next round) | 54 | **64** | Catching a runner, setting up a ram |
| Omen (drift at Disadvantage, two Ship cards) | 57 | **62** | Crits and chaos |
| Vita (Rigging Major) | 55 | **62** | Slowing a runner |
| Aura (Madness shock, no Ground) | 62 | **60** | Breaking a sparked crew |
| Ordo (no Evade, −2 Maneuver) | 50 | **57** | Setting up a volley or a ram |
| Lex (an unbreakable tether) | n/a | +3 boarding | The raider's charm |

- A first draft of Flux stacked to −2 and Omen gave +1 tier; both reached 79%. They were cut back to the versions above.
- Every charm also does the gun's injury and adds +1 Noise on the target.
- Charms that lean on Noise (Omen, Aura) are worth more against Common drives with sparked crews.

## 3. Ambient chaos (chart 2)

Draft rule (§7.7): the scene's chaos state gives:
- **every check** −0/−0/−1/−2 (Nulls exempt);
- **Power checks**, including all helm rolls, −0/−1/−2/−3;
- a ship's **Noise floor** +0/+1/+2/+4, and +1 Noise a round inside a Chaos Zone.

| Air | Mirror (rounds) | Common drive, sparked crew vs Closed-Loop, Null core |
|---|---|---|
| Calm | 47/48 (7) | 43% |
| Restless | 49/44 (5) | 37% |
| Surging | 47/46 (4) | **25%** |
| Chaos Zone | 42/42 + 16% both crippled (**3**) | 28% |

- **Chaos Zones are slaughterhouses.** Evasion fails, hits land, and fights end in 3 rounds. That's the right fear.
- **The Null exemption carries the lore.** With Nulls *not* exempt, the noisy ship does better in a Chaos Zone (40%), because the penalty lands on everyone equally.
- Blowouts finally appear, but only in Chaos Zones with sparked crews (0.02 a fight). They stay rare.
- **Not tested:** ambient chaos in personal-scale combat. It's symmetric between two sides, but it hits spark-heavy parties more, through the Power column and Glitches. It needs its own sim before it leaves Draft.

## 4. Skimming the flows

| Chase | Escapes |
|---|---|
| The *Wager* runs from a cutter that tethers | 45% |
| …skimming a flow | **74%** |
| …skimming, no Navigator to Read the Air | 58% |
| …and the cutter skims too | 40% |

- **Skimming wins chases.** It does nothing in a standing gun duel, which is right: it's speed, not firepower.
- The risk is real: 0.27 blunders **into** a flow per chase (Noise +4 and a drift check).
- A cutter that skims too erases the edge.

## 5. Ramming (rewritten around Mass)

Several formulas were tried. The chosen one: the target takes a hit at **margin + 2 + Mass difference**, plus the field. The rammer takes a hit at **margin − Mass difference**.

| Rammer vs Survey-Hull | Old rule (target +3, rammer −3) | v3.13 |
|---|---|---|
| Survey-Hull (equal) | 54 | **47** (10% both crippled) |
| Sky-Barque (Mass 3) | 62 | **58** |
| Coil-Cutter, field | 71–74 | **64** |
| A Coil-Cutter that only uses its guns | 50 | 50 |

- **Ramming an equal is mutual wreckage.** It's a gamble, not a free hit.
- Weight and a purpose-built prow are what make a ram pay.
- A ram plus boarding is the Barony interceptor's play: 79% in the old test.

## 6. Aerotime: striking before you fall

A ship strikes at a quarter of her Hull, or on a Keel Major:

| | Fights end by striking | Crippled | Median rounds |
|---|---|---|---|
| Mirror, without striking | 0% | 100% | 7 |
| Mirror, with striking | **74%** | 26% | **5** |
| A Rabid ship that never strikes | n/a | n/a | wins **60%** |

- Striking gives the shorter, less fatal fights the setting wants. Most fights end in a capture and an escort to the ground, not a wreck.
- **A ship that won't strike wins 6 in 10** against an honest equal. That edge is exactly why Aerotime brands her Rabid and every crew hunts her. The sim backs up the lore.

## Rules written into v3.13

- **Sim 12 fixes 1–7:**
  - One Evade covers a volley.
  - The helm rides the drive.
  - Every hit is +1 Noise.
  - Long shot at −2.
  - Mass charm +2 Hull.
  - Cutting a line and Read the Air are both vs 10.
- **New rules:**
  - Charge.
  - The overflow coil.
  - The charm-shot rewrite.
  - Ramming by Mass.
  - Collisions (Draft, untested).
  - Skim the Flow.
  - Ambient chaos (§7.7, Draft).
  - Striking.
  - **§14.10 Aerotime:** no Power aboard; strike before you fall; answer the hoist; the brotherhood of the air; Rabid ships.

**Still to test:**
- Ambient chaos in personal combat.
- Collisions.
- A full sky-travel leg: flows, charts, encounters, Charge from skimming, fuel.
- Three-ship fights, and a rescue under a distress hoist.
- Overdrive and Copper Discharge.

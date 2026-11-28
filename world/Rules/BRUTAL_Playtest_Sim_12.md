# B.R.U.T.A.L. Playtest Sim 12: typed Composure and airships

**Date:** 2026-11-05 · **Rules:** v3.12 (typed Composure §6.1–6.2, mind gear §12.4, Part Fourteen airships and guns)
**Scripts:** `brutal_sim6.py` (character engine), `brutal_ships.py` (new ship engine), `sim14_typed.py`, `sim15_ships.py`, `sim15b.py`, `sim15c.py`, `sim15d.py` (final run), `sim12_charts.py`. Each line is 1,500 fights unless noted.
**Charts:** `sim12/1_guns.png`, `2_charms.png`, `3_noise.png`, `4_chases.png`.

## Part A: typed Composure (v3.10) in the encounter suite

The six types (Fear, Doubt, Anxiety, Rage, Grief, Madness) were tested against the untyped v3.9 rules, using the same parties and foes. Each type now has its own effect on a Major or Crit.

| Encounter (hero win %) | T2 | T5 | T8 | T11 |
|---|---|---|---|---|
| 6 soldiers | 62 → 60 | 84 → 83 | 60 → 60 | 100 → 100 |
| 8 soldiers | 19 → 12 | 26 → 22 | 4 → 4 | 88 → 88 |
| 12 mooks | 14 → 14 | 13 → 10 | 5 → 3 | 100 → 100 |
| Voice party vs 8 soldiers | 36 → 27 | 42 → 35 | 12 → 10 | 80 → 83 |
| Rival party | 8 → 7 | 14 → 10 | 20 → 19 | 36 → 37 |
| Mirror (sanity check) | 47 → 47 | 48 → 50 | 54 → 49 | 47 → 52 |

**Findings:**

- **It's a small, safe shift.** Fights against crowds got a little harder, because the type effects bite the side that takes more Composure hits. The mirror stays even.
- **Type effects fire 0.5–1.3 times a fight.** That's often enough to notice but not enough to swing every fight.
- **Doubt is the weak type against non-casters.** Its effect, no casting, does nothing to a fighter. A stronger Doubt (a Major skips a turn; a Crit makes the foe flee or break) was tested and changed nothing measurable (Voice party 25/38/10 vs 25/39/9). **No change proposed.** Doubt is a caster-killer and a social weapon, and that reads right.

## Part B: airships

### What the ship sim models

- **The round:**
  1. Tether cuts.
  2. Maneuver: d12 + Pilot's Reflex or Intuition + Handling, +2 from *Read the Air* (vs 10), +2 from an Iron drive action.
  3. Range or the weather gauge, as §14.4 has it.
  4. Settle and Ground the Ship, or Hail.
  5. Guns.
  6. Fires.
  7. Quiet round.
- **The Core:** Body + Mind beats. Drive actions (Iron to move, Gold *Slip* or Quartz *Hold*) or *Settle*, every drive action with its drift check. The full drift table, *Stand to the Strap*, Blowout at 12.
- **Noise:** sparked crew feed it by type (Fear, Anxiety and Rage only, +3 on a break). Nulls never feed it.
- **Hull damage:** the full Ship deck, Shore Up (the Shipwright's Reaction), Evade plus the pilot's Calling extras, and Guard.
- **Every v3.12 gun** with its notes: Loud, Misfire, Reload, Tether, grapeshot, siege Fear.
- **Charm-shot:** five charms, plus Noise on the target.
- **Boarding** drops straight into the full character engine, keeping wounds and Composure.
- **Not modeled:** deck Zones, crew moving between stations, rams, overdrive, Copper Discharge, and fights with three or more ships.

**Sanity check:** the mirror fight is 47/48 at every tier, with 5% of fights ending with both hulls crippled at once.

### B1. How a ship fight plays

- **Fast and deadly, like personal combat.** Two Survey-Hulls with two ballistae each finish in a median **6–8 rounds** (4 at T2). Without the Shipwright's *Shore Up* it's 4 rounds. That one Reaction carries a lot of weight.
- **Flight beats fight for anyone outgunned.** A merchant barque that runs from a Barony raider gets away 56%. If it stands and fights, it's boarded and taken **86%** (chart 4). That's the "combat as a last resort" feel you asked for.

### B2. Problems found in v3.12 as written

**1. Gun count is everything (chart 1, grey).**
- Three ballistae beat two **96%** of the time; four scorpions beat two ballistae **91%**.
- The cause: one Evade a round, and every extra gun hits the Guard with no die. That's the "outnumbered is deadly" rule, but at ship scale one extra gun decides the fight.

**2. Noise doesn't matter in a fight (chart 3, grey).**
- All five crews win 46–51% under siege-engine fire. That includes a Closed-Loop drive with a Null core and a Voice, and a Common drive with a spark core and no Voice.
- Noise peaks at 1–4. Drift checks hit only the few drive actions, and losing a +2 hardly matters.
- The ship's "composure" never threatens the ship.

**3. Range is a trap for short guns.**
- A ship with longer guns just keeps the range open: two scorpions win **13%**, siphons **18%** and swivels **39%** against ballistae.
- Starting a siphon ship at Close still only gives it 19%. The ballista ship opens the range on its first win.

**4. Mass charm-shot (+1 tier) is the best charm by far** (85%). Omen, Aura and Nexus do almost nothing (44–49%), because they work through Noise, which doesn't matter yet (problem 2).

**5. Gaps in the text.** The sim needed a number in three places where the rules don't give one:
- **Cutting a tether line** is "a Body beat" with no difficulty. As a free action, the tether is nearly useless against a crewed ship.
- **Read the Air** has no difficulty.
- **Whether Maneuver and Evade use the drive** isn't stated.

**Working as written (no change):**
- **Spring-throwers and siege engines** match ballistae (46–50%).
- **Bombards without loading crews** are fair (51–56%). Misfire and kegs cost about 4 points.
- **A bombard with a loading crew is strong** (78–82%), but the loading crews cost two more crew, which matches what a third gun is worth.
- **The tether is the raider's tool, and it works.** It turns a 92% clean escape into a 43% one. Raiders board 40–44% of fleeing merchants.

### B3. Proposed fixes (v3.13), tested together

| # | Rule | Where | Fixes |
|---|---|---|---|
| 1 | **Evade covers a volley.** A ship's Evade roll is its defense against *every* gun fired at it by one enemy ship this round. Extra Evades (Calling extras) cover extra enemy ships. | §14.4 | Gun count: 3 vs 2 ballistae goes from 96% to 77%; 4 scorpions from 91% to 73% |
| 2 | **The helm rides the drive.** Every Maneuver and every Evade takes a drift check. Weak or Drift: −2 to the roll. Bleed-wash or Surge: the Evade fails (use the Guard), or the Maneuver is at −2. | §14.2, §14.4 | Noise now matters |
| 3 | **Hits shake the drive.** Every Minor-or-worse hull hit is +1 Noise. | §14.2 table | Noise climbs during a fight (peak 2–6), so Voice and Null core earn their place |
| 4 | **Long shot.** Any gun may fire one band past its range at −2. This replaces the special "Distant at −2" line. | §14.4 | Swivel 39% → 50%; siphon 18% → 29%; scorpion 13% → 24% |
| 5 | **Mass charm:** Crush deals **+2 Hull** on a hit (instead of +1 tier). | Charm table | 85% → 70% |
| 6 | **Cutting a line:** a Body beat at the bow, Might or Finesse **vs 10**. The cutter's gun doesn't fire that round. | Tether | Fills the gap. At 10, tethers still work; at 12 they get stronger (raiders 50% vs fleeing merchants) |
| 7 | **Read the Air:** Awareness or Knowledge **vs 10**. | §14.3 | Fills the gap |

**Results with all seven (blue dots on the charts):**

- **Mirror:** 47/48 at all tiers, a median 7 rounds.
- **Noise and crew (chart 3):**

  | Crew | Win % |
  |---|---|
  | Closed-Loop, Null core, Voice | 47 |
  | Common drive, sparked crew, Voice | 42 |
  | No Voice | 39 |
  | Spark core, no Voice | 38 |

  The Voice is worth about 3–7 points, and a Null core plus a Closed-Loop drive about 9. That's the lore: *"This is why the core is Null-run."*
- **Charms now spread out (chart 2):**

  | Charm | Win % |
  |---|---|
  | Mass | 70 |
  | Ratio | 69 |
  | Aura | 59 |
  | Omen | 54 |
  | Nexus | 52 |

  The Noise charms now do something, because Noise does.
- **Chases (chart 4):** the *Wager* outruns an ordinary Compass cutter 88% of the time, but only 43% against one that tethers. Ch29 holds up, with tension.

**Left as roles, not fixed:**
- **Scorpions (24%) and siphons (29%)** still lose a straight gun duel to ballistae. They're the raider's and boarder's guns: a scorpion carries a line, and a siphon sets a tethered prize alight.
- **Untested suggestion:** a scorpion mounts on a **rail** and doesn't use an emplacement, so a small hull can carry one on top of its guns.
- **Fire burning Hull** was tested (1–2 Hull a round). It made Nexus charm-shot too strong (68–76%) without saving the siphon. So Fire stays a crew hazard, a Graze to everyone nearby each round.

### B4. What still never happens

- **Surges and Blowouts are rare in a fight**, under 0.1 a fight even with the fixes. Noise needs 8+ for a surge.
- That seems right: the catastrophic end of the drift table belongs to:
  - **the sky**: flows (+4 on a botched navigation roll), Chaos Zones, Shadowfall;
  - **overdrive**: Kog pulling the limiter.
- A sky-travel leg sim would test that end of the table. It's not run yet.

## Proposed changes for the author's sign-off

1. **v3.13 ship rules 1–7 above.**
2. **No change to typed Composure.** Doubt stays as written.
3. **Pricing note:** Mass and Ratio charm-shot are the strongest charms. Price them highest.

**Still to test:**
- A sky-travel leg (flows, charts, encounters, Noise between fights).
- Rams and the Coil-Cutter repulsion field.
- Three-ship fights.
- Copper Discharge.
- Overdrive.
- The weak-Calling buff pass from Sim 10 (Watcher, Knife-Dancer R2–3, Furnace-Hand R1).

# B.R.U.T.A.L. Playtest Sim 17: Tuning the Schools and Pillars, and the duplicate names

**Date:** 2026-11-08 · **Rules:** v3.17 · **Scripts:**
- `tune.py`: every School and Pillar in the party, at T2, T5 and T8;
- the Sim 15/16 suite, re-run in full.

## 1. Two more simulator fixes first

**1. A smarter caster.** The old one chose an Effect by tier alone, and had to alternate damage and control. So it kept casting weak high-tier controls, such as Anumis's *The Plain* (strip buffs) against soldiers who have none. It also cast grip tags at Nulls, who shake them off. The new caster scores each Effect:
- injury and riders;
- how many foes an Area catches;
- how strong each tag really is (a stun is worth more than [OFF-BALANCE]);
- whether the target is a Null, who makes grip worthless.

This alone lifted most Schools by 10–25 points at T5 and T8. A real player plays like this.

**2. Three Effects were being read too generously.**
- *"An injury, or a thing becomes [X]"*: a creature takes the injury only. The sim was giving both (Omen's *Decay*, Ordo's *Flash-Freeze*).
- *"Against an unaware target"* now works only on a foe who hasn't acted yet.
- **Traps** (*Snare*, *The Death Room*) only bite if someone steps in, about half the time in a melee.
- Ratio's *The Chain* follows the normal extra-target rule. It had been getting free extra targets.

## 2. The rule changes (v3.17)

Each change was tested one at a time, and kept only if it closed a gap without opening another.

| Change | Why | Effect (party vs 6 soldiers) |
|---|---|---|
| **An injuring Area doesn't fill a whole Zone at T7+** (it grows by Power spent on Reach) | Mass and Motus jumped to 96% at T7, when The Well and Thunder-Peal started hitting everyone | Mass and Motus T8: 96–97 → 90 |
| **Lex:** *The Command* and *The Verdict* deal a Psychic injury; *The Edict* adds a Psychic Graze | Lex couldn't hurt anyone until T9 | Lex T5: 48 → **71** |
| **Lex grips Nulls without their Advantage** (they still shake off the tag) | Half of all soldiers are Nulls. Lex is will, not a Power a Null is blind to | (part of the above) |
| **Lux:** *The Spotlight* and *Dazzle* deal a Radiant injury | Lux had nothing that hurt between T2 and T7 | Lux T8: 21 → 75 |
| **Aura:** *Sever* deals a Spirit injury | Aura had no injury after T2 | Aura T8: 39 → 54 |
| **The Commander:** *The Order* gives an ally a free strike; *Formation* restores Composure and a token, and gives +1 | Pure support, weakest Pillar in a fight | Commander T5: 43 → **63** |
| **The Ghost:** *Surgical Strike* works on anyone (+1 tier against the unaware) | Useless once the fight had started | Ghost T2: 22 → 58 |

**Renamed** (the test bench found these names used twice; the Calling perks keep theirs):

| Was | Is now |
|---|---|
| Wrangler T7 *Heave* | **Overturn** |
| Trapwright T2 *Slip the Current* | **Slip the Arc** |
| Vanguard T5 *Iron Will* | **Stone Nerve** |
| Motus T8 *Thunderclap* | **Thunder-Peal** |
| Aura T10 *Beloved* | **Hearts Turn** |

## 3. The test bench on v3.17

**42 pass, 1 warn, 2 fail.** Two new checks were added for high tiers, and those are the two fails.

| Check | v3.16 | v3.17 |
|---|---|---|
| School spread, T5 (best − worst) | 45 | **27** ✔ |
| Pillar spread, T5 | 50 | **29** ✔ |
| Weakest School, T5 | 48 | **67** ✔ |
| Spark School vs Null Pillar, median duel T5 | 38 | **49** ✔ |
| Spark School vs Null Pillar, median duel T8 | 46 | **55** ✔ |
| Duplicate names | 5 | **0** ✔ |
| School spread, **T8** (new check) | — | **39** ✘ |
| Pillar spread, **T8** (new check) | — | **49** ✘ |
| Winner carries a Major+, T2 | 24 | 24 (warn since Sim 8) |

Everything else stayed in its band: mirrors, being outnumbered, bosses, morale, charms, ambient chaos, ships, tactics, traits and a working day.

## 4. What's left: high tiers

At T8 the gaps open again:
- **Schools:** Mass and Motus at 90; Lex (51), Aura (54) and Anumis (56) at the bottom.
- **Pillars:**
  - The Dervish (88) leads; *Thousand Cuts* at T9 and the multi-strikes scale with numbers.
  - The Commander (39), the Medic (45) and the Executioner (43) trail.

The likely fixes, for the next pass:
- give Lex, Aura and Anumis one strong T7–T8 Effect;
- cap the Dervish's multi-strikes at 2 targets until T9;
- give the Medic's healing a combat use at T7+.

The lint is clean: no broken references, no undefined tags, no duplicate names.

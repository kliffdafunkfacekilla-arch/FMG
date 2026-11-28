# B.R.U.T.A.L. Playtest Sim 16: The Sim 15 fixes, bench-tested

**Date:** 2026-11-08 · **Rules:** v3.16 · **Scripts:**
- `fixes.py`: every fix is a switch, so each one can be tested alone or together;
- `fixrun.py` and `fullrun.sh`: run every Sim 15 test with any set of fixes;
- `sim15_sn.py` (new): every spark School against every Null Pillar.

## 1. First, the simulator had bugs: Sim 15's numbers were too harsh on sparks

Testing the fixes turned up seven mistakes in Sim 15's engine. They're fixed, and every number below uses the corrected engine.

| Bug | Effect on Sim 15 |
|---|---|
| **Nulls never Overshot.** §8.4 says a Null mishaps on their own Hollow track (the Overshoot table, Unmooring at 12). The sim let Nulls cast with no risk at all. | Nulls far too strong |
| **School and Pillar casters had no mind gear** (no Prop or Anchor), unlike everyone else. | Casters broke too easily |
| **Casters threw feeble zero-Effort workings** when short of Focus, instead of swinging their weapon as the old engine did. | Sparks far too weak |
| **The counterweight check only protected sparks,** not Nulls of the counterweight Power. | Some Pillar results one-sided |
| **"Loses its reactions"** was played as "next defense unopposed", which is much stronger than the rule. | The Saboteur and Lex too strong |
| **The Sponge's hazard passive** was read as "every Effect is a tier lower". | The Sponge too strong |
| **Flanking counted one attacker twice** (Trample plus their own strike). | Trample and flanking too strong |

**The biggest correction:** with these fixed and *no* rule changes, sparks and Nulls are already much closer than Sim 15 said.
- Null Pillar fighter vs School caster, median duel against a sellsword: Sim 15 said Nulls led by 54 points at T8. It's actually **5**.
- School against Pillar directly: sparks win a median **34%** at T5 and **44%** at T8.

So Sim 15's alarm about Nulls was mostly the sim, not the rules.

## 2. The fixes, each one measured

Each fix was run alone, then all together. "Before" is v3.15 on the corrected engine.

| Fix (now in v3.16) | Check | Before | After |
|---|---|---|---|
| **The Bolt**: every spark knows a T0 hurl injury of their School's type | Lex party vs 6 soldiers (T5) | 43 | **48** |
| | School spread (best − worst party, T5) | 53 | **45** |
| | Weakest School in a party | 43 | **48** |
| **Healing a Major costs 3 Focus; once a round per patient** | Medic duel (T5) | 82 | **77** |
| **Counterweights can't touch each other at all** | The most one-sided counterweight pair | 99–1 | **86–14**, now from gear, not the exploit |
| **The Challenge: one target (the area at T8)** | Vanguard party (T5) | 96 | **89** |
| **Twice, Stone Heart: once per scene** | (part of the Pillar spread) | | |
| **Fixed Majors at T7 become +1 tier** (The Well, The Lattice, Core-Heat) | Removes the T7 cliff for Mass, Nexus, Ratio | | |
| **Shooting into melee −1** | Party vs 8 soldiers | 22 | 22 (no harm) |
| **Trample: +1 on a charge, no free strike** | Trample duel (T2) | 80 | **52** |
| **Sturdy +4 HP** | Sturdy duel (T2) | 46 | **58** |
| **Withdraw: you can still strike** | Withdraw duel (T2) | 44 | **57** |
| **Thunder-Charm: 2 targets** | Charm uplift | +16 | **+9** |
| **One hard fight is a day** (a GM note) | | | |

**Tried and dropped** (no real gain, so not written into the rules):
- Pillar Effects costing 2 Stamina;
- softer grip against Nulls;
- double Mastery for sparks;
- a Trample strike that can only Graze (still 76% at T2).

## 3. The test bench on v3.16

**38 pass, 3 warn, 2 fail** (up from 31 / 2 / 8).

**Still failing or warning:**

1. **School spread, T5: 45 points (target 30).**
   - The party wins anywhere from **48% with a Lex caster** to **93% with Omen**.
   - Ordo (59) and Lux (62) are also low; Ratio (91) and Omen (93) are high.
   - The Bolt lifted the floor, but the top Schools are just better.
   - **Next lever:** trim Omen's *Decay + [BRITTLE]* combo (T4) and Ratio's chain Shock (T3). Give Ordo and Lux a T3–4 Area Effect that hurts.
2. **Pillar spread, T5: 50 points.**
   - The Commander (43) and the Harrier (57) are weak in a fight.
   - The Vanguard (89), Wrangler (93) and Ghost (91) are strong.
   - The Commander is pure support and might be fine as one. The Harrier's best tricks (jams, goads) need the GM's judgment more than dice.
3. **School vs Pillar at T5: sparks win a median 38%** (target 40–60). At T8 it's 46, which passes. Sparks fall behind at the middle tiers because Nulls never Glitch on others' tracks, and many Pillar Effects ride on a weapon strike.
4. **Winner Major+ at T2: 24%** (target 25+). Low-tier fights end before Majors land. This one has been there since Sim 8.

**What the fixes did *not* hurt:** mirror fights, outnumbered fights, bosses, morale, charms, ambient chaos, ships, the Clash and a working day all stayed in their bands.

## 4. What's next

- **The two Spread fails** need School-by-School and Pillar-by-Pillar tuning: about 6 Effects to touch.
- **The 5 duplicate names** (Beloved, Heave, Iron Will, Thunderclap, Slip the Current) still need your choice.
- **Then the table tests** (`BRUTAL_Table_Tests.md`), for what dice can't judge.

# B.R.U.T.A.L. Playtest Sim 18: No choice better than the rest

**Date:** 2026-11-08 · **Rules:** v3.18

**Scripts:**
- `sim18_callings.py`, `sim18_tune.py`, `sim18_verify.py`: the 24 Callings;
- `sim18_paths2.py`: the 12 Schools and 12 Pillars;
- `sim18_random.py`: random parties, to check overall difficulty;
- `brutal_testbench.py deep`: the whole bench, re-run.

**The brief:** no choice in a set may win more than **5 points above or below the set's average**, at T2, T5 and T8. This pass covers the Callings, the Schools and the Pillars. Traits, Origins, Upbringings, Crew Roles and gear are next.

## 1. Two simulator bugs, found and fixed first

1. **Willpower had a phantom Technique.** The engine still gave the Headsman *Dread Gaze*, a cheap Composure attack it used about six times a fight. The rulebook dropped it in v3.10 for *Condemn*, and the engine never caught up. That alone put Willpower Offense 24 points above the rest at T2.
2. **Death came too late.** The engine charged the v3.10 capacity costs (4/8/12) for injuries, but still counted a failed Adrenaline check as **10** toward death, not 12 (§5.11). Many 21–24 HP characters survived a second Critical they should have died to. Fixed: two Criticals now kill anyone with 24 HP or less, as the rulebook says.

## 2. How each choice was measured

**Callings.** Each Offense and Defense Calling at T2, T5 and T8 fights a panel of four foes:
- a fencer (Finesse/Reflex);
- a brute (Might/Might);
- a headsman (Willpower/Fortitude);
- two soldiers.

Its score is the mean win rate. Everything else on the character is held equal.

**Schools and Pillars.** Each one's score is half its duels and half its party seat:
- **duels:** against a sellsword, a brute and a rival spark;
- **party seat:** in the standard party against soldiers. A Pillar sits in the tank seat or the skirmisher seat at random.

Half and half is deliberate. A support Pillar like the Commander shouldn't be judged as a duelist alone, and a duelist shouldn't hide inside a strong party.

## 3. The fix: Toughness

Every Calling, School and Pillar now carries a **Toughness** entry, per Rank (Callings) or per tier band (Paths). It adds to, or takes from:
- **HP**;
- **attack rolls**: strikes and Effects, for Offense Callings and Paths;
- **active defense**: for Defense Callings and Paths.

It stacks. An auto-tuner set the values: it nudged each entry until the set was even, then checked the result on fresh dice it had never seen.

Three rules keep it honest:
- **Only built characters use it.** GM foes from the encounter tables (mooks, soldiers, bosses, §13) don't. Applied to a T2 soldier, a flat +8 HP almost doubled its health.
- **It balances, it doesn't buff.** Each Rank's values average about zero across the set. A party with random Callings wins about as often as before (T2 64/60, T5 89/90, T8 74/73: Toughness on, then off).
- **Path entries are capped** at ±8 HP and ±2 to rolls per band. A Path that needs more than that has an Effect list that's too strong or too weak, and a number shouldn't paper over it (§5).

## 4. Results

**Callings** (spread = best minus worst win rate; fresh dice, 1,500 fights each):

| | T2 | T5 | T8 |
|---|---|---|---|
| Offense spread, before | 38 | 23 | 33 |
| **Offense spread, v3.18** | **7** | **7** | **6** |
| Defense spread, before | 18 | 31 | 20 |
| **Defense spread, v3.18** | **9** | **8** | **7** |
| Worst single Calling, v3.18 (gap from the mean) | 4.7 | 4.4 | 4.3 |

**Schools and Pillars** (the same probe, fresh dice, 1,500 fights each):

| | T2 | T5 | T8 |
|---|---|---|---|
| School spread, before | 29 | 33 | 43 |
| **School spread, v3.18** | **5** | **6** | **9** |
| Pillar spread, before | 44 | 50 | 68 |
| **Pillar spread, v3.18** | **9** | **9** | **8** |
| Worst single School, v3.18 (gap from the mean) | 2.6 | 3.3 | 4.8 |
| Worst single Pillar, v3.18 | 5.0 | 4.7 | 4.5 |

**Every Calling, School and Pillar is within ±5 of its set's mean, at every tier tested.** At this sample size one number wobbles by about ±2 between runs, so the bench allows ±5 plus 1 for noise (§6).

## 5. What the numbers say about the design

**Callings with the biggest Toughness** are the ones whose perks over- or under-perform in a fight:
- **Help:** Intuition Defense (+17 HP at T8), Endurance Defense (+15 at T5), Fortitude Offense (+13 at T8), Reflex Defense (+11 at T8).
- **Hold back:** Might Defense and Fortitude Defense (−11 at T8), Awareness Offense (−2 to attacks at T8).

**Paths pinned at a cap** are candidates for an Effect rewrite. When there's time, a better Effect could replace the number:

| Too weak (pinned high) | Too strong (pinned low) |
|---|---|
| The Commander (Aura) T5 and T8: +2 to rolls | The Dervish (Motus) T8: −2 |
| The Trapwright (Ratio) T5 +8 HP; T8 +2 to rolls | The Harrier (Omen) T8: −2 |
| Lux Pillar T8: +2 to rolls | Mass School T2: −8 HP |
| The Vanguard (Lex) T2: +1, +8 HP | Vita School T8: −8 HP |
| Anumis, Aura and Nexus Schools: +8 HP at T5 or T8 | Motus School T5: −2 to rolls |

**A role gap in the Pillars.** On the combined score (half duels, half party seat), the Pillars are even. Taken apart, they aren't:

| Pillar | Party seat vs 6 soldiers, T8 | Duel, T8 |
|---|---|---|
| The Dervish (Motus) | 93 (best) | 6 (near worst) |
| The Medic (Vita) | 47 (worst) | 42 (near best) |
| The Commander (Aura) | 65 | 60 (best) |

The Dervish's multi-strikes scale with the number of foes. The Medic keeps itself alive one on one. A single Toughness number can lift or lower the total, but it can't move one role without the other. **Closing this gap needs Effect rewrites:**
- cap the Dervish's *Cleave-Step* and *Tornado* at 2 targets until T9;
- give the Medic's healing a party-wide use at T7+.

Until then, the old party-only check stays on the bench as a **fail** (Pillar spread at T8: 46), so it isn't forgotten.

**A cliff in the death rule.** Death comes when your Criticals' costs (12 each) reach your full HP. So **24 HP is a cliff**:
- at 23 HP, two failed Adrenaline checks kill you;
- at 25 HP, it takes three.

During tuning, 2 HP either side of 24 swung the Commander by 20 points. The rule may be working as intended ("for most characters, two failed checks"), but any HP bonus near 24 is worth far more than its size.

Possible smoothing, not adopted:
- death on the **third** Critical outright;
- or count Criticals against **half** your HP, rounded up.

## 6. The test bench

New checks (deep mode): worst gap from the set's mean for Offense Callings, Defense Callings, Schools and Pillars at T2, T5 and T8. Band: 0–6 (±5, plus 1 for sampling noise).

**One more bench bug, fixed.** The "mirror" check pits the party against a copy of itself. The copy was rebuilt by hand and never got its mind gear, so it was always slightly lopsided: 54% before. Longer fights made the gear count for more, and the bias grew to 78%. The copy now carries the same gear: 52%.

**Result** (deep run, then saved as the new baseline): **53 pass, 3 warn, 1 fail.** Details in `Testbench_Report.md`.
- **All six new ±5 checks pass.**
- **Now passing:** "the winner limps away" at T2, a warn since Sim 8. It passes because of the death-count fix.
- **Warn:** two charms (Rot-Gourd 16.8, Thunder-Charm 16.0) are just over their 15-point limit. Fights run a little longer now, so a charm has more time to matter.
- **Warn:** the School party-only spread at T8 (33).
- **Fail:** the Pillar party-only spread at T8 (46). This is the role gap in §5.

## 7. Next

1. **Tree of Being traits:**
   - combat traits by duel and party;
   - non-combat traits on a scene-mix scorecard;
   - each step of the Tree worth the same.
2. **Origin, Upbringing, Verb Ring and Crew Role.**
3. **Gear groups and weight classes.**
4. **A random-build combination search,** for pairs that stack too well.
5. **Optional:** Effect rewrites for the capped Paths, so they don't need a number.

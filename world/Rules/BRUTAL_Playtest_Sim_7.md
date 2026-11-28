# B.R.U.T.A.L. Playtest Sim 7: Active defense and Guard

**Date:** 2026-11-01 · **Rules:** v3.4 plus the author's Guard proposal · **Engine:** `brutal_sim6.py` (`PASSIVE` mode) · **Script:** `sim7_guard.py`, `sim7_guard2.py`. 1,000 fights per cell.

**The rule tested (author):** one rolled defense a round; every other attack hits your **Guard**.

**Three Guard values were compared at T5:**

| Guard value | 6 soldiers | 10 soldiers | 12 mooks | Boss | Rival party | Median rounds |
|---|---|---|---|---|---|---|
| Every attack rolled (v3.4) | 83% | 1% | 33% | 85% | 36% | 11 |
| 6 + stat + armor | 98% | 13% | 72% | 70% | 38% | 14 |
| 10 + armor | 58% | 0% | 12% | 76% | 25% | 9 |
| **Stat + armor (adopted)** | 37% | 0% | 1% | 71% | 13% | 8 |

**Adopted:** Guard = stat + armor. The defender chooses which attacks to roll against. In the sim the AI rolls against the strongest attacker in reach.

**Then extra active defenses from Defense Callings were added (author):** +1 at Rank 2, +1 more at Rank 4.

| Encounter (4 heroes) | T2 | T5 | T8 | T11 |
|---|---|---|---|---|
| Mirror party | 49 | 49 | 51 | 49 |
| Rival party | 7 | 24 | 20 | 14 |
| 4 soldiers | 100 | 100 | 100 | 100 |
| 6 soldiers | 71 | 65 | 56 | 99 |
| 8 soldiers | 3 | 2 | 1 | 73 |
| 8 mooks | 72 | 94 | 96 | 100 |
| 10 mooks | 7 | 34 | 51 | 100 |
| 12 mooks | 0 | 3 | 12 | 100 |
| Boss T+2, 3× HP, 1 turn/hero | 39 | 86 | 54 | 9 |
| Boss T+1, 3× HP, 1 turn/hero | 43 | 87 | 83 | 12 |
| Boss T+0, 3× HP, 1 turn/hero | 42 | 87 | 98 | 28 |
| Boss T+2, 2× HP, 1 turn/hero | 84 | 96 | 83 | 67 |

## Findings

1. **Crowds are now lethal.** That was the goal. The safe number of full soldiers drops from 1½ per hero to 1 per hero, and 2 per hero is a wipe.
2. **Extra active defenses from Defense Callings help** at T5–8: 10 mooks goes from 13–24% to 34–51%.
3. **Offense-heavy parties gain the most.** The rival party (Breaker, Knife-Dancer, Headsman, Ravager) now beats the heroes 76–93% of the time. Under Guard, every extra attack and every multi-target Technique lands more often. Expect Wrecking Swing, Whirl, Fan of Knives and Volley to need a second look.
4. **Boss tuning:** T+1 with 3× HP is the steadiest through T8. At T11, a boss reaches T12 and Rank 4, so drop it to 2× HP.
5. **Fights are shorter:** the median falls from 11 rounds to 8.

## Next

- Retest the multi-target Techniques under Guard.
- Do the buff pass on the weak Callings with positioning modeled.

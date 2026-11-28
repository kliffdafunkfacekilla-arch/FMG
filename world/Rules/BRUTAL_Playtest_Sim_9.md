# B.R.U.T.A.L. Playtest Sim 9: Fear, morale and breaking

**Date:** 2026-11-01 · **Rules:** v3.6 with the dying blow removed (author), plus a morale model. **Script:** `sim10_morale.py` on `brutal_sim6.py`. 400–600 fights per cell.

**The author's brief:**
- Being outnumbered should be deadly.
- Smart teamwork should win fights.
- Composure matters as much as health.
- Seeing death should shake you.
- Combat is a last resort.
- A fight should be as deadly as it needs to be, and no more.

**The model:**
- Every fighter has Composure (Willpower + Intuition + Endurance).
- When an ally drops, each ally who sees it rolls d12 + Willpower. Below the threshold, they take a Composure Minor (4).
- A Critical seen is easier to stomach (+3).
- At 0 Composure, a foe flees and a hero is broken; either way they're out.
- Charm and Willpower attackers can spend a turn Demoralizing (a social attack on Composure).

## Tuning the Shock roll

Win % for four heroes, and how many foes fled:

| Shock rule | T2, 8 soldiers | T5, 8 soldiers | T5, 12 mooks | T8, 8 soldiers |
|---|---|---|---|---|
| No morale | 1 | 11 | 1 | 2 |
| d12 + Will vs 13, mooks at half Composure | 74 (43 fled) | 80 | 99 | 40 |
| d12 + Will vs 13, full Composure | 74 | 85 | 90 | 40 |
| **d12 + Will vs 10, full Composure (adopted)** | **38 (21)** | **54 (20)** | **48 (25)** | **6 (2)** |
| vs 13, only on a miss by 4+ | 22 | 38 | 32 | 3 |
| vs 10, only on a miss by 3+ | 2 | 16 | 7 | 2 |

**The adopted rule** keeps crowds deadly but beatable. About 1 foe in 5 runs instead of dying. Veteran foes (T8, Willpower 5+) rarely break, so numbers still decide fights against them.

## Final tables (adopted rule)

| Foes (4 heroes) | T2 | T5 | T8 | T11 |
|---|---|---|---|---|
| 4 soldiers | 100 | 100 | 100 | 100 |
| 6 soldiers | 71 | 90 | 68 | 100 |
| 8 soldiers | 40 | 54 | 6 | 84 |
| 8 mooks | 83 | 96 | 94 | 100 |
| 10 mooks | 56 | 75 | 48 | 100 |
| 12 mooks | 36 | 53 | 18 | 99 |
| Rival party | 14 | 46 | 46 | 22 |
| Party with a Voice (Gallant) vs 8 soldiers | 36 | 59 | 14 | 88 |

| Boss (1 turn per hero) | T2 | T5 | T8 | T11 |
|---|---|---|---|---|
| T+1, 2× HP | 83 | 93 | 90 | 48 |
| T+1, 3× HP | 50 | 84 | 79 | 8 |
| T+1, 4× HP | 22 | 70 | 61 | 1 |
| T+0, 2× HP | 81 | 94 | 98 | 72 |

## Findings

1. **Morale is the biggest single lever for "smart beats strong".** Dropping foes fast breaks the rest.
2. **Heroes break too:** 8–15% of heroes broke in fights against the rival party.
3. **Demoralizing is weak as it stands:** one Composure hit a turn adds only a few points of win rate. That fits the author's note that abilities should attack Composure far more. A Callings pass on Composure attacks is next.
4. **Bosses hit harder without the dying blow,** because heroes no longer strike back as they fall. The boss table is retuned.

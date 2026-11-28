# B.R.U.T.A.L. Playtest Sim 8: Quick, deadly, and the winner limps

**Date:** 2026-11-01 · **Brief (author):** "Combat should be quick, deadly and tactical. Injuries aren't shrugged off. A sword fight is scary and fatal, and the winner limps away; he doesn't celebrate."
**Scripts:** `sim8_lethal.py`, `sim9_enc.py` on `brutal_sim6.py` (v3.5 rules, Guard on).

**Test setups:**
- **Duels:** six matched pairs (Breaker, Duelist/Dodger, Pike/Bulwark, Headsman/Penitent, Knife-Dancer, Ravager) at T2 and T5.
- **Party:** the T5 hero party against a copy of itself.
- **Soldiers:** the T5 party against 6 soldiers.

**What each column means:**
- **Rounds:** the median length of a fight.
- **Untouched:** survivors on the winning side who took no Minor or worse.
- **Major+:** survivors on the winning side who took a Major or Critical.

| Variant | Duel rounds | Duel untouched | Duel Major+ | Party rounds | Party Major+ | Soldiers Major+ |
|---|---|---|---|---|---|---|
| Rules now (v3.5) | 7.4 | 27% | 30% | 10 | 58% | 57% |
| HP = Vit + Fort | 5.4 | 37% | 19% | 7 | 52% | 48% |
| Wound penalty (−1 per Major) | 7.6 | 31% | 18% | 10 | 56% | 57% |
| Grazes cost 1 capacity | 7.2 | 26% | 27% | 9.5 | 57% | 57% |
| Costs 4/8/12 | 6.3 | 32% | 23% | 8 | 54% | 48% |
| Dying blow | 7.5 | **17%** | **40%** | 10 | 64% | 61% |
| Tiers one point sooner | 6.2 | 25% | 35% | 9 | 60% | 59% |
| Tiers sooner + dying blow | 6.2 | 17% | 43% | 8 | 68% | 64% |
| **Tiers sooner + dying blow + costs 4/8/12 (adopted)** | **4.9** | **22%** | **34%** | **7** | **63%** | **56%** |

## Findings

1. **Shorter fights alone make winners *less* hurt,** because the loser gets fewer swings. Lower HP and bigger costs shorten fights but leave more winners untouched.
2. **The dying blow is what makes the winner limp:** the fallen get one last strike. It's the only lever that raised winners' wounds on its own.
3. **Tiers one point sooner** turns most clean hits into real injuries.
4. **The adopted package** makes duels about a third shorter (7.4 → 4.9 rounds) and leaves more winners hurt.
5. **Wound penalties made winners *safer*,** by crippling the loser sooner. They weren't adopted. The location cards already give lasting effects.
6. **Death is set by the rules, not the dice:** the loser is always down, and with the v3.6 after-fight rule, the unstabilized usually die.

## Encounter and boss retune (Guard + v3.6)

| Foes (4 heroes) | T2 | T5 | T8 | T11 |
|---|---|---|---|---|
| 6 soldiers | 53 | 81 | 63 | 100 |
| 8 soldiers | 1 | 6 | 1 | 84 |
| 8 mooks | 77 | 97 | 97 | 100 |
| 10 mooks | 14 | 44 | 59 | 100 |
| 12 mooks | 0 | 6 | 10 | 99 |

Bosses (one turn per hero; party win %):

| Boss | T2 | T5 | T8 | T11 |
|---|---|---|---|---|
| T+1, 4× HP | 53 | 92 | 80 | 7 |
| T+2, 4× HP | 54 | 90 | 52 | 7 |
| T+2, 5× HP | 20 | 68 | 27 | 0 |
| T+1, 3× HP | 82 | 98 | 92 | 42 |
| T+0, 3× HP | 83 | 98 | 99 | 66 |

**Adopted:** T1–4 boss at party tier +1 with 4× HP; T5–6 +2 with 5×; T7–8 +2 with 4×; T9–12 +1 with 3×.

**Not simulated:** the shakes (a Composure cost at the Come-Down), and lingering location-card lockouts after the fight.

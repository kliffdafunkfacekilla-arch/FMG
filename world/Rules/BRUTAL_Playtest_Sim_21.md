# B.R.U.T.A.L. Playtest Sim 21: The gear check

**Date:** 2026-11-08 · **Rules:** v4.1 (gear) · **Brief:** after Sim 20, the Callings' remaining gaps all came from gear weight. Make each weight class worth the same.

## 1. The finding that started it

With every character in Medium gear, the 24 Callings spread only **4–12 points** at n = 200, which is sampling noise. Everything else came from weight class:

| | Light | Medium | Heavy |
|---|---|---|---|
| Weapons, before | +5 to +11 (Flurry is two strikes) | about 0 (no tool) | −5 to −9 (Weighty: 2 tokens a strike) |
| Armor, before | −5 to −9 | −2 to −9 (its free shift does nothing in a straight fight) | +9 to +14 |

## 2. What was tried

Each test is the 12 Offense or 12 Defense Callings at T2, T5 and T8 against the Sim 18 panel, n = 250–500. The worst gap is from the set's mean.

| Lever | Result |
|---|---|
| Heavier Holding Fees (Heavy 4 or 5) | No change: fees barely bind in a fight |
| Heavy weapon costs 1 token | Overshoots: Heavy goes from −7 to +7 |
| **W1:** a Heavy hit knocks the target [OFF-BALANCE] | Helps a little |
| **W2:** the second Flurry strike only if the first hits | Light weapons come back to the pack |
| **W3:** Weighty is 2 tokens, or 1 for a planted swing | Heavy even (with W1 and W2) |
| **M1:** Medium weapons: a miss gives you Advantage on your next attack on that foe | Medium even. **Offense done: worst gap 5.4–6.2** |
| **A1:** Heavy armor: your rolled defense at Disadvantage | Fixes T2; overcorrects with the others |
| **A2:** Medium armor: a miss on you gives you Advantage on your next attack on that foe | Medium armor even |
| **A3:** Heavy armor: the first attack on you each round has Advantage | Heavy comes back toward the pack |
| **A4:** Light armor's extra active defense only from Defense Rank 2 | Light no longer runs away at T2. **Best set: A2 + A3 + A4** |

## 3. The gear rules now (§12.1)

| | Light | Medium | Heavy |
|---|---|---|---|
| **Weapons** | **Flurry:** two strikes against one defense; the second only if the first hits | **Balanced:** when you miss, your next attack on that foe has Advantage | **Weighty:** 2 tokens a strike, or 1 if you haven't moved this turn. A hit knocks the target [OFF-BALANCE] |
| **Armor** | The first attack on you each round rolls with Disadvantage. From Defense Rank 2, one more active defense a round | When an attack misses you, your next attack on that foe has Advantage | Its value. Plate is slow to turn: the first attack on you each round has Advantage |

Values stay as they were (Light +1, Medium +2, Heavy +3), and so do the fees.

Also: aether-tech in a Surging scene now rolls at Disadvantage. The last "−1 value" in the book is gone.

## 4. Results: deep test bench, saved as the new baseline

**48 pass, 5 warn, 4 fail** (Sim 20: 47, 4, 6). Every core goal still passes:
- mirrors 50;
- duels 3–4 rounds;
- party vs 6 / 8 soldiers: 75 / 29;
- boss 42;
- foes who flee 12%;
- a day of light fights 62;
- the lone archer against a brute 31.

| Worst gap from the set's mean | T2 | T5 | T8 |
|---|---|---|---|
| Offense Callings | 6.3 | 6.0 | 6.2 |
| Defense Callings | 9.2 | 7.1 | 6.8 |
| Schools | 4.7 | 6.6 | 4.8 |
| Pillars | 5.3 | 7.3 | 4.5 |

(Sim 19, before the template: worst gaps of 10–35 points.)

## 5. What's left is the stats themselves

The Calling outliers are no longer gear. They're stats:
- **Willpower Defense: +7 to +9.** Willpower is the only stat that feeds **both** health pools (HP = Vit + Fort + **Will**; Composure = **Will** + Int + End).
- **Reflex and Intuition: −4 to −6.** Both feed **Speed**, which only sets the order of play and wins few fights. Intuition also trails on Offense (−6).

Other fails and warns:
- spark School vs Null Pillar at T8 (63.8; band 40–60);
- one Pillar gap at T5 (7.3);
- the Offense gaps of 6.0–6.3, all Intuition.

## 6. Next: the derived-stat check

Each stat should feed derived stats of equal fighting value. Options for the author:
- **Spread the health pools:** Willpower feeds one health pool, not both, and takes a resource pool instead (for example, Composure = Intuition + Charm + Endurance).
- **Make Speed matter:** a higher Speed than your foe's gives you something (a free shift, or the first Clash stance).
- **Leave it:** Willpower is *grit*, and that's the point.

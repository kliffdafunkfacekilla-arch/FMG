# B.R.U.T.A.L. Playtest Sim 14: Charms, chems, salves and ambient chaos

**Date:** 2026-11-08 · **Rules:** v3.14 (§12.5 new; §7.7 at personal scale for the first time)
**Engine:** `brutal_sim6.py` with the v3.10+ settings of Sims 12–13 · **Scripts:** `sim14_consumables.py`, `sim14b.py` · 1,500 fights per cell.

**Setup:**
- The four-hero party (Bulwark Null, Duelist spark, Hunter Null, Aether-Spark caster) at T2, T5 and T8.
- They face 6 soldiers, 8 soldiers, a rival party, and a T+1 boss with 3× HP.
- Each test changes one thing.
- A charm is carried by the **Duelist**, the party's only non-caster spark: **Nulls can't use charms** (§8.7), and the caster is better off casting.
- The numbers below are the heroes' win %.

> **A note on the rulebook file.** The cleanup on Nov 6 left an old v3.1 copy of `BRUTAL_Rulebook_v3.md` in Rules, while the real v3.13 lived only in the Word file. The v3.13 text was rebuilt from that Word file (checked word-for-word against it) and v3.14 was reapplied on top. The social armory and gear mastery additions from the first attempt were dropped: v3.13 already has better versions (mind gear §12.4, the Callings).

## 1. Market charms

The rule tested is §12.5 as written. Releasing a charm is a **free Mind beat**, so the Duelist still makes her attack. Thunder-Charm deals an injury, so it *is* her attack.

| Duelist carries 2… | T2 vs 6 | T2 vs 8 | T5 vs 6 | T5 vs 8 | T8 vs 6 | Rival T5 | Boss T5 |
|---|---|---|---|---|---|---|---|
| nothing (baseline) | 63 | 14 | 81 | 21 | 59 | 11 | 61 |
| Sun-Seal | 77 | 26 | 89 | 30 | 66 | 17 | 60 |
| Tangle-Bag | 74 | 23 | 87 | 32 | 66 | 16 | 60 |
| Lead-Weight | 74 | 22 | 87 | 31 | 67 | 14 | 60 |
| **Rot-Gourd** | **79** | **29** | **89** | **35** | **70** | 16 | 61 |
| Mist-Vial | 73 | 21 | 88 | 31 | 69 | 13 | 61 |
| Thunder-Charm | 64 | 18 | 82 | 24 | 61 | 12 | 62 |

**Findings:**
1. **The status charms are worth about +7 to +16 against a crowd, and nothing against a single boss.** That's the intended shape: a cheap, one-use edge that never decides the fight on its own. Rot-Gourd is the strongest (it keeps working for two rounds).
2. **Thunder-Charm is weak (+1 to +3).** Because it does damage, it replaces the Duelist's own attack, and a thrown charm at Reflex +1 is roughly a plain strike.
3. **Everything depends on the free Mind beat.** When releasing a status charm costs the attack, Sun-Seal and Lead-Weight become *worse than carrying nothing* (−5 to −17).
4. **Casters shouldn't carry charms.** When the Aether-Spark throws Thunder-Charms instead of casting, the party gets worse, especially against the boss (61 → 41 at T5).
5. **[CUT] charms** went off in the thrower's hand on 9% of throws (a natural 1) and cost about 1–2 points of win rate. That's a fair trade for a cheap price, and it's exactly the Ch4 scene.
6. **A Chaos tick on release changes nothing.** Keep the simple rule: a stored working has already paid its tick.

**Variant tested (`sim14b.py`):** Thunder-Charm as a Mind beat that deals an **Anxiety** Composure hit to the zone (a Startle) instead of a body injury. Its numbers: T2 vs 8: 33, T5 vs 8: 38, T8 vs 6: 69. That's on par with Rot-Gourd and fits "a crack like a beam going."

## 2. Chems, draughts and salves

| Test (T5) | vs 6 | vs 8 | Rival | Boss |
|---|---|---|---|---|
| Baseline | 81 | 21 | 11 | 61 |
| Bulwark drinks **Leech-Blood** as written (heals a Graze each Refresh ×3) | 81 | 21 | 11 | 61 |
| Bulwark drinks **Leech-Blood+** (restores a Minor's worth, 4 capacity, ×3) | 85 | 26 | 14 | 65 |
| Aether-Spark drinks **Sage's Tea** as written (next Effect −1 Focus) | 81 | 21 | 10 | 63 |
| Sage's Tea v2 (all Effects −1 Focus for the scene) | 81 | 24 | 12 | 60 |
| **Salves** (Vigor Salts, Clotting Moss, Mind-Balm) | 80 | 18 | 18 | 62 |

**Findings:**
1. **Leech-Blood as written does nothing.** Since v3.6 a Graze costs no capacity, so "heals a Graze" heals nothing. The fix is to restore 4 capacity (a Minor's worth) at each Refresh, for 3 Refreshes. That's worth +4 to +5.
2. **Sage's Tea is too small to see.** Even the scene-long version is worth +0 to +3. Either let it go as flavour (a scholar's comfort) or make it **+1 Mastery point on your next cast**.
3. **The salves are minor, as intended.** Mind-Balm and Clotting Moss get used (0.7 and 0.4 times a fight). **Vigor Salts almost never** (0.02): the Battery rarely drops to 2 while there's Reserve left. Change Vigor Salts to "+2 Stamina tokens, even above the Battery, until your next Refresh."
4. **Red Swill** (+1 to Might attacks) in a Might mirror duel: the drinker wins 78% at T2, 48% at T5 and 57% at T8. A +1 is huge at low tiers and fades as stats climb. The crash must be real ([FATIGUED] for an hour) and it should cost something.

## 3. Ambient chaos at personal scale (§7.7)

Sim 13 tested §7.7 only for ships. Here it is for the first time in a duel: an equal spark and Null fighter at T5, finesse blade, light armor.

| Air | As written (every check −0/−0/−1/−2) | Softer (every check only at Breach: −1) | Power checks only |
|---|---|---|---|
| Calm | 50 | 50 | 51 |
| Restless | 50 | 51 | 48 |
| Surging | **26** | 53 | 49 |
| Breach | **7** | 24 | 50 |

**Findings:**
1. **As written, ambient chaos is a catastrophe for sparks, not a nuisance.** A −1 on *every* roll, both attack and defense, turns an even duel into 26/74 in Surging air and 7/93 in a Breach.
2. **The ship numbers didn't show this,** because a ship's dice are mostly Power checks that hit both sides.
3. **Recommendation:** at personal scale, drop the "every check" column to **—/—/—/−1**, so only a Breach (a Chaos Zone) presses on every roll. Keep the Power-check column as it is.
   - That keeps the author's intent: Nulls are worth their weight inside a Chaos Zone (24/76) but don't dominate ordinary bad weather.
   - It also leaves the Sim 13 ship results almost unchanged, because ships use the Power column.
4. **Caster vs Bulwark** (a spark caster against a Null tank) is lopsided even in Calm air: 32% at T2 and 15% at T8. That's a matchup, not a bug (a lone caster against a tank), but the gap widens in bad air: 4–8% at Breach. Worth a look when the Null Pillars are next tested.

## 4. Decisions for the author

1. **Charms:** keep the free Mind beat for status charms, and say so in §12.5.
2. **Thunder-Charm:** rewrite it as a Mind-beat Startle (an Anxiety hit on the zone), or leave it weak as written.
3. **Leech-Blood:** change it to restore 4 capacity at each Refresh, for 3 Refreshes.
4. **Sage's Tea:** make it +1 Mastery point on the next cast, or keep it as flavour.
5. **Vigor Salts:** change them to +2 Stamina, even above the Battery.
6. **Ambient chaos at personal scale:** soften the "every check" column to —/—/—/−1.
7. **Price the charms.** Rot-Gourd and Tangle-Bag should cost more than a Sun-Seal. A [CUT] charm should be half price.

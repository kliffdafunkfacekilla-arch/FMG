# B.R.U.T.A.L. Playtest Sim 5: Groups, Being traits, grip and Partner Workings

**Date:** 2026-11-01 · **Rules:** v3.2 (one attack a turn, Mastery tier ÷ 3, +2 ticks above 6)
**Scripts:** `brutal_sim5.py`, `sim5_fixes.py`, `sim5_fixes2.py`, `sim5_charts.py`. Each line is 3,000 fights unless noted.
**Charts:** `sim5/1_balance_fixes.png`, `2_battle_replay.png`, `3_chaos_and_length.png`, `4_trait_power.png`.

Every fighter is stat 6, 15 HP, with a medium weapon (+2) and medium armor (+2) unless noted. Targets are the lowest-health foe. A caster at T4+ facing two or more foes pays 2 Effort to hit a second one.

## 1. Group fights

| Matchup | Side A wins | Median rounds | Mishaps per fight |
|---|---|---|---|
| 3 sparks vs 3 Nulls (T4) | **36%** | 9 | 6.1 |
| 2 sparks + 1 Null vs 1 spark + 2 Nulls | 46% | 9 | 6.0 |
| 3 at T4 vs 4 at T2 | 38% | 13 | 11.4 |
| 3 at T4 vs 5 at T2 | 9% | 11 | 14.3 |
| 4 at T4 vs a T8 boss (30 HP) | **96%** | 5 | 3.9 |
| 3 sparks without area casting vs 3 Nulls | 37% | 11 | 8.5 |

**Finding 1: sparks punish each other.** Every spark feeds the one shared Chaos Tracker, and three sparks peg it at 12 by round 3 (chart 3). Every spark then mishaps on a wide window, while Nulls' Hollows stay personal. A 1v1 is even; a 3v3 is 36/64.
**Fix A (tested):** *casting raises the Tracker by at most +1 a round, however many sparks cast.* Mishaps still add their own ticks. Result: **51/49**, and duels are unchanged (51/49). In the lore, chaos is drawn to Power in use, not counted per caster.

**Finding 2: a lone boss is a speed bump.** Four T4 heroes beat a T8 boss with double HP 96% of the time, in a median 5 rounds. That's action economy.
**Fix B (tested):** *a boss takes one turn for every two heroes, and gets back 1 Stamina and 1 Focus on each turn.* Against four heroes that's two turns, and the heroes win **57%**. Three turns would be 30%.

**Numbers beat tiers.** Four T2s beat three T4s 62% of the time; five T2s win 91%. That's normal, and good for mobs and militia. No change.

## 2. Being traits (duels against the geared baseline)

| Build | Wins |
|---|---|
| Flier with a bow vs a melee-only foe | **99%** |
| Broad + Talons + Fierce, wearing medium armor | **81%** |
| Massive + Living Stone + Sickle-Claw + Fierce + Broad | **78%** |
| Pack (2 Canid vs 2 baseline) | **65%** |
| Broad + Talons + Fierce, no gear | **62%** |
| Sickle-Claw (Heavy +3, no fee) | 57% |
| Apex Ambush | 57% |
| Living Stone (Medium armor, no fee) | 56% |
| Hide | 51% |
| A plain Heavy weapon | 47% |

**Finding 3: it's the Light weapon, not the traits.** Talons are a Light weapon. Testing the weapon on its own shows **a Light weapon beats a Medium one 67% and a Heavy one 70%**, because two Flurry strikes at +1 outpace one at +2 or +3. Sim 2 balanced Light against Heavy before one-attack-a-turn arrived; that change shifted it.
**Fix C (tested):** *a Flurry's second strike is at Disadvantage.* Light vs Medium is now **54%**, Light vs Heavy **55%**, and the Talons build without gear **46%**.

**Finding 4: Flight is unbeatable for a foe without missiles** (99%).
**Fix D (tested):** *missiles and thrown things hit a flier normally (anyone can throw a rock, +0), and staying aloft costs 1 Stamina a round.* Result **48%**. At 2 Stamina it drops to 34%.

**Finding 5: Pack is strong** (65% in 2v2). Advantage on every hit against a shared target is a lot.
**Fix E (tested):** *Perfect Pack gives +1, not Advantage.* Result **56%**.

The rest sit in the fair-to-mild range. The five-trait "tank" (78%) costs five picks plus a people match. Expect it to come down with Fix C, because its edge is fee-free gear.

## 3. Grip vs hurl

| Matchup | Caster wins |
|---|---|
| Hurl: spark T4 vs Null T4 | 50% |
| Grip: spark T4 vs Null T4 | **30%** |
| Hurl: spark T4 vs spark T4 | 49% |
| Grip: spark T4 vs spark T4 | 50% |

**Working as designed.** A Null shrugs off grip and takes hurl normally. A spark who leans on grip against a Null loses, so the rule pushes casters to pick hurled Effects against Nulls. That is the intended lore. **No change**, but the GM tip should say it outright: *against a Null, throw; don't grip.*

## 4. Partner Workings (two T4 sparks vs a T8 Null)

| Mode | Duo wins | Mishaps | Chaos left at the end |
|---|---|---|---|
| Casting separately | 28% | 2.7 | 7.9 |
| Partner Working as written | **21%** | 1.2 | 4.8 |
| Partner Working, tier = sum of both | **30%** | 0.6 | **2.3** |

**Finding 6: as written, a Working is a trap.** Two people spend their turns on one cast, and Advantage plus half cost doesn't make up for it.
**Fix F (tested):** *a Working casts at the sum of both tiers (max 12), with Mastery from that sum.* It now matches separate casting for damage, with a quarter of the mishaps and a third of the chaos. That's the right niche: the **safe** way to do big magic.

## Proposed rule changes (for the author's sign-off)

| # | Rule | Where |
|---|---|---|
| A | Casting raises the Chaos Tracker by at most +1 a round, however many sparks cast. Mishaps and blowouts still add their own ticks. | §7.2, §8.4 |
| B | **Bosses:** a boss takes one turn per two heroes (rounded up) and gets back 1 Stamina and 1 Focus on each turn. | §13.2 |
| C | **Flurry:** a Light weapon's second strike is at Disadvantage. | §5.5 |
| D | **Flight:** missiles and thrown objects hit a flier normally, and staying aloft costs 1 Stamina a round. | §4.4 |
| E | **Perfect Pack:** +1 on attacks against a foe an ally is engaging, instead of Advantage. | §4.8 |
| F | **Partner Workings** cast at the sum of both tiers (max 12), with Mastery from that sum. | §8.8 |

**Still untested:** social combat, Shadowfall, multi-zone movement and positioning, and healing between fights.

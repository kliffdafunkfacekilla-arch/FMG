# B.R.U.T.A.L. Playtest Simulation #3: Sparks against Nulls

**What was tested:** a spark (a fighter casting Anomalies) against a Null (a fighter using Tactics), one on one. Each matchup ran 4,000–6,000 times with `brutal_sim3.py`.

**Rules used:** Rulebook v2 combat:
- capacity 3/6/10, Desperate Strike and Defensive Collapse;
- the Battery shrinks by Holding Fees;
- Weighty and Flurry for weapons.

**Also modeled:**
- the Chaos Tracker and the Glitch window, with a quiet round removing a tick;
- Channel Chaos, aether fever and blowout.

**The fighters.** Both have stat 6, HP 15, Stamina 14 and Focus 12.
- **Spark:** Light armor and a knife. Each turn, the Mind beat casts a Point Anomaly, and the Body beat makes a knife Flurry. When the spark is out of tokens, it Channels Chaos.
- **Null:** Medium gear. The Body beat strikes. The Mind beat uses a T1 Tactic: the Sunderer's Armor Crack, or the Harrier's Feint.

## Finding 1: v2 Anomalies cost too much and hit too hard

In v2 the whole Power Scale went on the roll and cost one Stamina token per point.
- **High-tier sparks win by spending everything in two rounds.** A T4 spark spent 5 tokens a cast, emptied its pools, then lived on Channelling Chaos.
- **Fever was common:** 0.7 aether fevers per fight.
- **The same T4 spark *without* Channelling lost 44/56,** because it starved.
- **Blowouts were too frequent:** up to 0.08 per duel, about one fight in twelve.

## Finding 2: banding fixes it

**The change (Rulebook v2.1):** Power Value is banded like gear: +1, +2 or +3 for Scale 1–2, 3–4 and 5+. The Stamina cost equals the Power Value, and Scale above 6 buys size instead of accuracy.

| Matchup (win % for the spark) | v2 | Banded, cost = Scale | **Banded, cost = Value (adopted)** |
|---|---|---|---|
| T2 vs T2 | 49 | 45 | **52** |
| T4 vs T4 | 65 | 53 | **52** |
| T6 vs T6 (Sunderer) | 56 | 36 | **51\*** |
| T2 spark, no Channelling, vs T2 | 44 | 37 | **49** |

\*After the Sunderer fix below.

## Finding 3: one Null Tactic was too strong at T5

The Sunderer's T5 passive (+1 Injury Tier against 0 Armor Value) beat every lightly armored spark 61/39. As +1 Net Margin, and only against armor the Sunderer cracked itself, the result is 51/49. A +2 margin gives 55/45.

## Finding 4: blowouts are now rare

| Rule | Blowouts per duel |
|---|---|
| v2: any miss by 5+ while Surging | 0.03–0.08 |
| **v2.1: only a miss by 6 while Surging** | **0.01–0.03** |

That's about one duel in forty. Expect more in big fights with several sparks, because the Tracker climbs faster.

## Open problems
1. **Tier barely matters in a fight.** A T4 spark beats a T2 Null only about 52/48, and the reverse is about even too. Higher tiers widen what a character can do: Kickers, area, Expressions, passives. Combat power comes from stats, which cap the tiers. If you want tiers themselves to bite harder in combat, the next lever is a Kicker that lands for free on a Major hit.
2. **Fever from Channelling** still runs about 0.4 per fight for a spark who Channels every time the pools run dry. Fever's lasting cost (−10 Composure until treated) limits it over a campaign, but the duel sim can't see that.
3. **The Harrier is weak at T6:** the spark wins 60/40. The sim only modeled the Feint, not Blind Rage or the Prone-on-1–2 passive.
4. **Not yet modeled:**
   - group fights with several sparks, where the Tracker climbs and blowout risk rises;
   - Partner Workings;
   - grip effects against Nulls;
   - Shadowfall;
   - social combat.

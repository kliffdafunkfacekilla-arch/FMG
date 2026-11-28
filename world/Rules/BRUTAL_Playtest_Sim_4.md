# B.R.U.T.A.L. Playtest Simulation #4: One casting system (Rulebook v3)

**What was tested:** a spark and a Null in one-on-one duels, both casting Effects under the v3 rules. Each matchup ran 4,000–5,000 times with `brutal_sim4.py`.

**How casting was modeled:**
- 1 Focus base cost.
- **Effort** (Focus) gives +1 to hit per point, up to 3.
- **Power** (Stamina) gives +1 Net Margin per point, up to 3.
- Effort and Power together can't exceed the caster's tier.
- **Tracks:** the spark adds to the shared Chaos Tracker; the Null adds to its own Hollow. Mishap windows open from Restless or Faint.
- **Overreach** is optional.

**The fighters:** stat 6 and Medium gear on both sides.

## Finding 1: casting on top of a weapon strike made fights a coin toss

When each fighter could cast **and** strike every turn:
- Fights ended in 2–3 rounds.
- Initiative and luck decided them.
- Even a T6 caster against a fighter with no tier won only 62%.

**Fix:** **one attack a turn**, either an Effect or a weapon. Fights now last 5–11 rounds.

## Finding 2: tiers needed a reason to matter

Even with a bigger spending cap, high-tier casters burned tokens and filled their tracks, so they barely beat low-tier ones.

**Fix:** **Mastery:** tier ÷ 3 free points of Effort or Power each cast. Also, a cast costs +2 ticks only when Effort and Power total more than 6.

| Matchup (win % for the first side) | No Mastery | **With Mastery (adopted)** |
|---|---|---|
| Spark T2 vs Null T2 | 50 / 50 | **49 / 51** |
| Spark T4 vs Null T4 | 50 / 50 | **50 / 50** |
| Spark T6 vs Null T6 | 50 / 50 | **50 / 50** |
| Spark T4 vs Null T2 | 54 / 46 | **61 / 39** |
| Spark T6 vs Null T2 | 45 / 55 | **63 / 37** |
| Null T6 vs Null T2 | 48 / 53 | **63 / 37** |
| Spark T6 vs Spark T2 | 50 / 50 | **60 / 40** |
| Spark T9 vs Null T6 | 51 / 49 | **50 / 50** |

- **Sparks and Nulls are even at every tier.** That holds because their costs and tracks are mirrored.
- **A two-tier or larger gap is worth about 60/40,** which is meaningful but not crushing. Stats still matter more.
- **Gains flatten at the top.** T9 against T6 is even, because both have more power than a duel can use. High tiers pay off in area, Region workings and utility, which a duel doesn't measure.

## Finding 3: mishaps

- **Mishaps run 2–4 per fight** after the change that stops Calm from mishapping. That's frequent but mild: about half are a self-penalty.
- **Fevers, numbness, blowouts and Unmoorings** came out at **0** with optional overreach, because sensible casters don't overreach.
- In the v2 sims, a caster who overreached every time their pool emptied took fever about **0.3–0.4 times a fight**, and **blowouts happened about once in 10–20 fights**. Overreach is a real gamble.

## Not yet modeled
- **The real asymmetries:**
  - spark reach (Area, multiple targets);
  - Null resistance to grip, and helpful grip failing on Nulls;
  - the shared Chaos Tracker in a group, where one spark's casting endangers another's.
- **Group fights,** 3 against 3.
- **Partner Workings.**
- **Specific Effects:** the sim casts a generic attack Effect.

# B.R.U.T.A.L. Playtest Simulation #2: The heavy-gear fix

**What was tested:** one-on-one melee duels, 10,000 runs per matchup, with `brutal_sim2.py`.

**Base rules for every run:** the Sim 1 fixes. Capacity costs are 3/6/10, Desperate Strike is in (attack at Disadvantage with an empty battery), and so is Defensive Collapse (a flat 10 defense with an empty battery).

**Fighters:** stat 6 in attack and defense, HP 15, Stamina 14. Light gear is +1/+1 (knife fee 0), Medium +2/+2, and Heavy +3/+3.

## Options tested

| Option | Rule |
|---|---|
| A | **Fees cap the Battery:** Battery = 10 − Holding Fees on that pool (minimum 4). |
| B | **Weighty:** each Heavy-weapon strike costs 2 tokens. |
| C | **Flurry:** a Light weapon makes two strikes per Body beat, 1 token each, with no Tax. |
| D | **Heavy armor costs 1 refresh.** |

## Results (win % for the first fighter)

| Rules | Heavy vs Light | Heavy vs Medium | Medium vs Light | Mirror |
|---|---|---|---|---|
| Base | 87.1 | 71.0 | 71.6 | 49.7 |
| A | 78.2 | 63.5 | 66.1 | 50.1 |
| B | 78.1 | 59.8 | 71.6 | 50.0 |
| C | 70.9 | 71.4 | 48.6 | 49.3 |
| D | 85.3 | 67.0 | 72.0 | 49.6 |
| A + C | 58.1 | 64.9 | 41.7 | 51.1 |
| B + C | 60.3 | 59.2 | 48.8 | 49.9 |
| A + B | 69.6 | 54.1 | 66.5 | 50.2 |
| **A + B + C (adopted)** | **48.0** | **54.5** | **43.0** | **50.6** |

- **Fight length** under A + B + C: a median of 5–7 rounds, and 7–10 at the 90th percentile.
- **Stat edges are unchanged:** +1 to attack still wins about 62%, and a Professional (6) beats a Survivor (4) about 92% of the time.

## Adopted in Rulebook v2
- **A + B + C** (§2.4, §5.5).
- Every weight now wins about half its fights against the others. Light is slightly ahead of Medium (57/43). That trade is acceptable: Light hits often but softly, and the injury tiers mean it rarely lands a Major.

## Not yet simulated
- 3-vs-3 skirmishes with Zones and Speed order.
- The Anomaly token economy (can a T2 caster afford a Burst?).
- A Null slipping Anomalies against a spark.
- How often the Chaos Tracker reaches Surging, and how often blowouts happen.

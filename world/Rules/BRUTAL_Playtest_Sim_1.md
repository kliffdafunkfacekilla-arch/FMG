# B.R.U.T.A.L. Playtest Simulation #1: Duels

**What was tested:** one-on-one melee duels under Rulebook v1, simulated 8,000–20,000 times per matchup with `brutal_sim.py`.

**Modeled:**
- opposed d12 rolls and Net Margin tiers;
- capacity costs and token shredding;
- Battery and Reserve refresh, including the 50% rule;
- Bleed, Adrenaline Shock and Staggered;
- the Body location deck, with arm lockouts and escalation;
- the Clash;
- the Zero State and death;
- beat-doubling.

**Not modeled yet:** Tactics and Anomalies, movement and Zones, group fights, social combat, and chaos.

Baseline fighter: attack and defense stat 6, Medium gear (+2/+2), HP 15, Stamina 14.

---

## Finding 1: Duels stall (critical)

As written, **65% of even duels end with both fighters out of tokens and nobody down.** The cause is shredding: about 1–3 tokens per hit, plus Bleed and the 1-token cost per attack. That empties a 10-token battery and a ~10-token reserve before HP runs out. A fighter with no tokens can't attack, so the fight freezes.

| Rule set | Median rounds | Decisive fights |
|---|---|---|
| Rulebook v1, mirror match | 13 | 27% |
| + **Desperate Strike** + **Defensive Collapse** | 16 | 100% |

**Recommended fix:**
- **Desperate Strike:** with an empty battery you can still attack, at Disadvantage.
- **Defensive Collapse:** with an empty battery your defense drops to a flat 10, as in the Zero State.

Together these make starvation do what the design intended: the starved fighter collapses and gets finished.

## Finding 2: Fights run long

Even with the stall fixed, a duel lasts a median of **16 rounds**. Raising the capacity costs shortens it:

| Capacity costs (Minor / Major / Critical) | Median rounds (mirror) | 90th percentile |
|---|---|---|
| 1 / 3 / 5 (current) | 16 | 23 |
| 2 / 4 / 8 | 10–11 | 15 |
| **3 / 6 / 10** | **7** | **11** |
| 2 / 5 / 10, plus Grazes cost 1 | 9 | 12 |

**Recommended fix:** capacity costs of **3 / 6 / 10**. Duels end in about 7 rounds, and group fights will be shorter. The death spiral still shows up: arm lockouts happen in about 65% of duels.

## Finding 3: Heavy gear dominates

| Matchup | Win rate (at 3/6/10) |
|---|---|
| Heavy (+3/+3) vs Light (+1/+1) | **87% / 13%** |
| Heavy vs Medium (+2/+2) | 71% / 29% |
| Heavy gear over the 50% rule vs Light (old rules) | Heavy still wins about 37 to 1 when decided |

Holding fees almost never matter, because fights end before the Reserve runs dry. Light gear's only advantage is a cheaper Reserve, so it never pays off.

**Options to test next:**
1. **Fees cap the Battery.** Your Active Battery is 10 minus your Holding Fees, so heavy gear means a smaller hand every turn.
2. **Weight slows you.** Heavy armor costs −2 Speed and a Move beat to cross a Zone. Light armor gives +1 Speed.
3. **Light gear gets a perk.** For example, Light weapons can attack twice without Taxing the track.

## Finding 4: Stat edges are steep (probably fine)

| Edge | Win rate |
|---|---|
| +1 to attack only | 63–66% |
| +2 to both attack and defense | 90–92% |
| Professional (6) vs Survivor (4) | about 86–99% |

That's brutal, and it fits the name. In play, numbers, positioning, Tactics and the Clash will be how the weaker side wins. It's also why the band gap between Survivor and Professional matters so much.

## Finding 5: What works

- **Clash frequency:** about 1 per duel, enough to feel special without bogging down play.
- **Beat-doubling:** a small edge (18% vs 12% when decided under the v1 rules), and the Tax keeps it honest.
- **Death spiral:** lockouts reliably appear mid-fight.
- **Stat and band gaps behave predictably.**

---

## Recommended rule changes

1. Add **Desperate Strike** and **Defensive Collapse** (see Finding 1).
2. Change capacity costs to **Minor 3 / Major 6 / Critical 10**. Death in the Zero State still happens when Critical costs reach your full HP, which is now about 2 failed checks.
3. Pick one fix for heavy-gear dominance from Finding 3, then re-run the simulation.

**Next simulations:**
- a 3-vs-3 skirmish with Zones and Speed order;
- a Null against a spark-user, with Countering, Emptiness and the Chaos Tracker;
- Anomaly token economy: can a T2 caster afford a Burst?

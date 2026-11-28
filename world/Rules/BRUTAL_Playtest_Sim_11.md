# B.R.U.T.A.L. Playtest Sim 11: Mind gear and the near miss

**Date:** 2026-11-01 · **Brief (author):**
- Composure has its own weapons and armor, one type per stat. They're not magic: items, tokens, stances, postures, scents and noisemakers that show your opponent something about you, or keep you focused and grounded.
- They're how you make basic Composure attacks and defenses.
- Composure should be weighed alongside normal combat, not as a separate mode.
- A Graze does no injury but costs Composure: "that knife just missed by a mm, and that'll shake you."

**Script:** `sim13_mind.py` on `brutal_sim6.py`. 400 fights per cell.

## The model

**Gear:**
- **Props:** heroes and rivals whose Offense Calling is a Mind stat carry a Medium Prop of that stat.
- **Anchors:** everyone carries an Anchor of their best Mind stat. Heroes, rivals and bosses carry Medium Anchors; soldiers and mooks carry Light ones.
- **Fees:** Mind gear charges its Holding Fees to Focus.

**Rolls:**
- **Mind attacks:** d12 + the Prop's stat + Prop Value, against an active Mind defense (d12 + the Anchor's stat + Anchor Value) or the Guard (the Anchor's stat + Anchor Value).
- **Active Mind defenses:** one a round, plus your Defense Calling's extras.
- **Shock rolls:** add your Anchor Value.
- **Grazes:** a Graze costs 2 Composure. A 4-Composure version was also tested.

## Results (hero party win %; foes fled / heroes broken)

| Encounter | v3.8 | Mind gear | **+ Graze 2 (adopted)** | + Graze 4 |
|---|---|---|---|---|
| T2, 6 soldiers | 72 (20) | 62 (12) | **62 (14)** | 62 (14) |
| T2, 8 soldiers | 34 (18) | 17 (10) | **19 (11)** | 16 (10) |
| T5, 6 soldiers | 84 (24) | 83 (21) | **84 (21)** | 86 (22) |
| T5, 8 soldiers | 41 (19) | 29 (11) | **26 (11)** | 28 (12) |
| T5, 10 mooks | 57 (24) | 33 (14) | **33 (14)** | 31 (14) |
| T5, Voice party vs 8 soldiers | 57 (26) | 41 (19) | **42 (19)** | 45 (22) |
| T8, 6 soldiers | 70 (16) | 60 (8) | **60 (9)** | 58 (9) |
| T5, rival party | 16 | 12 | **14** | 9 |
| T5, boss T+1, 3× HP | 54 | 60 | **58** | 66 |
| Mirror (every tier) | 46–54 | 47–49 | **47–54** | 45–56 |

## Findings

1. **Anchors make foes steadier.** Even a Light Anchor adds to every Shock roll, so fewer foes run (about 1 in 7 instead of 1 in 4), and crowds are deadlier. That fits the brief: outnumbered is deadly.
2. **A Graze is rare under the v3.6 tiers** (margin exactly 1), so the near-miss rule barely moves the numbers at 2 or 4 Composure. It matters more at the table than in the sim. **Adopted: 2 Composure.**
3. **The Voice still helps:** about 13–16 points against crowds.
4. **The encounter table is retuned** for the new rules (§13.2).

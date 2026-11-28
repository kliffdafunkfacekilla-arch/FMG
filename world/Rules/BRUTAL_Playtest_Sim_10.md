# B.R.U.T.A.L. Playtest Sim 10: Composure in the Callings

**Date:** 2026-11-01 · **Brief (author):** "Abilities should attack Composure just as much as health," balanced. **Scripts:** `sim11_comp.py`, `sim12_final.py` on `brutal_sim6.py`.

## What changed

- **Dread:** a Major or worse hit also deals a Composure injury one tier lower. It's on 13 Techniques.
- **Composure Techniques:**
  - Hedge of Steel and Volley force Shock rolls.
  - Disarm, Spark-Jolt and Death of a Thousand deal straight Composure injuries.
  - Vivisect deals the same tier to Composure, once per foe.
  - Earthbreaker and Sentence force Shock on the target's whole side.
- **Mind attacks** (Mark the Prey, Taunt, Humiliate, Condemn) roll against d12 + Willpower + Status, and are always rolled against.
- **Mind Defense Callings** add their Rank to that roll and to Shock rolls.

## Iterations

| Version | Problem found | Fix |
|---|---|---|
| v1 | Pure Composure Techniques *replaced* attacks, and splitting damage across two pools is weaker than focusing one. Duelist, Surgeon, Whirlwind and Gallant dropped to 13–36%. | Composure mostly rides on hits (Dread). Feint, Taunt and Condemn moved to the Mind beat, once per foe. |
| v2 | Mind attacks added the Calling's Rank, and Composure has no armor, so the Hunter hit 90–97%. | No Rank bonus on Mind attacks; a Prop-like +1 to +3 instead. |
| v3 | Under Guard, a Flurry's second strike nearly always landed: Light weapons beat Medium 82–86%, and the Knife-Dancer's Rank 4 hit 95%. | **Several strikes, one defense.** The second Flurry strike is no longer at Disadvantage. Light vs Medium 54%, vs Heavy 59%. |
| v4 | Savage and Vivisect were still strong. | Savage uses one defense; Vivisect is once per foe. |

## Each Calling vs the same fighter without it (final)

| Offense | T2 | T5 | T8 | T11 | Defense | T2 | T5 | T8 | T11 |
|---|---|---|---|---|---|---|---|---|---|
| Breaker | 59 | 63 | 59 | 58 | Anchor | 52 | 55 | 63 | 81 |
| Pike | 63 | 76 | 78 | 76 | Bulwark | 57 | 60 | 63 | 64 |
| Duelist | 51 | 56 | 57 | 62 | Shade | 57 | 64 | 60 | 73 |
| Knife-Dancer | 52 | 51 | 42 | 60 | Dodger | 59 | 60 | 76 | 71 |
| Ravager | 56 | 55 | 57 | 62 | Hide | 56 | 74 | 77 | 86 |
| Chain-Fist | 63 | 74 | 78 | 78 | Furnace-Hand | 48 | 53 | 73 | 76 |
| Aether-Blade | 53 | 61 | 58 | 55 | Ward-Cloak | 66 | 67 | 67 | 69 |
| Surgeon | 58 | 59 | 57 | 68 | Reckoner | 63 | 63 | 65 | 63 |
| Hunter | 47 | 70 | 71 | 72 | Watcher | 50 | 53 | 55 | 53 |
| Whirlwind | 55 | 56 | 56 | 55 | Hunch | 61 | 65 | 74 | 71 |
| Gallant | 53 | 55 | 75 | 75 | Peacock | 57 | 56 | 71 | 69 |
| Headsman | 63 | 62 | 64 | 78 | Penitent | 52 | 54 | 56 | 71 |

*(Knife-Dancer, Ravager and Surgeon from the final fix run. Knife-Dancer R3 is low because the sim doesn't model First In's "hold your action".)*

## Encounters (final, four heroes)

Win % (foes who fled):

| Foes | T2 | T5 | T8 | T11 |
|---|---|---|---|---|
| 6 soldiers | 73 (19) | 83 (25) | 69 (16) | 99 |
| 8 soldiers | 35 (19) | 41 (19) | 12 (7) | 86 |
| 10 mooks | 50 (25) | 57 (24) | 45 (12) | 100 |
| 12 mooks | 32 (26) | 28 (20) | 14 (9) | 100 |
| Party with a Voice vs 8 soldiers | 45 (27) | 55 (25) | 20 (16) | 85 |
| Party with a Voice vs 12 mooks | 40 (30) | 41 (26) | 19 (14) | 100 |
| Rival party | 5 | 13 | 22 | 30 |
| Boss T+1, 3× HP | 48 | 58 | 59 | 0 |
| Boss T+0, 2× HP | 82 | 86 | 97 | 35 |

## Findings

1. **Composure is now a real second front.** A party with a Voice (Gallant) wins about 10 points more often against crowds, and more foes run.
2. **The rival party still wins.** It has two Composure-heavy Callings (Headsman, Ravager) plus the strongest bruisers. The hero party (Pike, Duelist, Hunter, Aether-Blade) is a weaker build, not a broken one.
3. **Open problems:** the Watcher, the Knife-Dancer's ranks 2–3, and the Furnace-Hand's rank 1 are still flat. The Hide's rank 4 (86%) and the Anchor's rank 4 (81%) are high.

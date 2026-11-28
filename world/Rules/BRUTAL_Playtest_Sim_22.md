# B.R.U.T.A.L. Playtest Sim 22: The derived stats, rebuilt (v4.2)

**Date:** 2026-11-08 · **Rules:** v4.2

**The author's brief:**
> Willpower should never have been both health and composure.
> There are 8 derived stats, and each stat is used exactly twice, without pairing up with the same stat more than once.

## 1. What was wrong with the old table

| Problem | Old |
|---|---|
| **Willpower** fed both health pools | HP = Vit + Fort + **Will**; Composure = **Will** + Int + End |
| **Endurance** fed two pools | Composure = … + **End**; Stamina = Might + **End** + Charm |
| **Finesse** and **Awareness** fed no pool | Only Perception, Stealth and Balance |
| Pairs repeated | (none, but the column swaps below had to avoid creating them) |

## 2. The new table (§2.3)

| | Stats | Body : Mind |
|---|---|---|
| **Health** | Vitality + Fortitude + Intuition | 2 : 1 |
| **Composure** | Willpower + Awareness + Endurance | 1 : 2 |
| **Stamina** | Might + Reflex + Charm | 2 : 1 |
| **Focus** | Logic + Knowledge + Finesse | 1 : 2 |
| Perception | Awareness + Intuition + Finesse | 1 : 2 |
| Speed | Reflex + Vitality + Logic | 2 : 1 |
| Stealth | Knowledge + Charm + Endurance | 1 : 2 |
| Balance | Might + Fortitude + Willpower | 2 : 1 |

Checked by script:
- every stat appears exactly twice;
- all 24 pairs are different;
- every stat feeds **one pool** (Health, Composure, Stamina, Focus) and **one sense** (Perception, Speed, Stealth, Balance);
- every derived stat keeps a 2 : 1 Body–Mind mix.

**Why Intuition, not Willpower, in Health.** Willpower is the only Mind stat that wears Heavy armor. Heavy armor plus extra HP put the Willpower defender 9–11 points above the field. With Intuition in Health ("instinct and luck keep you alive") and Willpower in Composure (resolve), that gap closed.

## 3. Also changed

- **Heavy armor doesn't get a Defense Calling's extra active defenses** (Rank 2 and 4). Plate was the best crowd tank by 6–8 points from T5 on, because the extra defenses stacked on its value.
- **What a fair fight looks like (Part Thirteen):**
  - a light fight is one foe fewer than the party;
  - three light fights in a day: about 95%;
  - three party-sized fights: about 50%. Every armor now holds a crowd about equally well, so no party has a super-tank.
- **Boss at T5–7:** 1.25× HP (was 1.5×).
- **Sunderer T3 *Snap*:** the disarm lasts until the target draws another weapon, not for good. That matches every other Control.

## 4. Test fixes found along the way

- **A fairer Calling panel.** The old panel's attackers dealt mostly Fear, and Fear is resisted by Fortitude or Willpower. It flattered Willpower defenders. The panel now has one attacker of each Composure type (Fear, Grief, Rage, Anxiety, Doubt, Madness) across all three armor weights.
- **The Control slot counts one status:** the template says so. *The Edict* had been read as two.
- **[EXPOSED]** lasts for the target's next defense, as the rules say. The engine had made it a permanent, stacking −1 armor.
- **No test build doubles up its Health stats.** A Fortitude Null had been given Vitality as a secondary stat.

## 5. Results: deep test bench, saved as the new baseline

**51 pass, 5 warn, 2 fail.**

| Worst gap from the set's mean | T2 | T5 | T8 |
|---|---|---|---|
| Offense Callings | 5.6 | 3.8 | 4.5 |
| Defense Callings | **7.2** | 4.2 | 4.3 |
| Schools | 2.6 | 6.1 | 5.1 |
| Pillars | 2.5 | **6.9** | 2.7 |

(Sim 19, before the template: 10–35.)

- **The two fails** are the two effects in §6: Intuition Defense +7 at T2, and the Sunderer (Nexus) +7 at T5.
- **Core goals all pass:**
  - mirrors 48–52;
  - party vs 6 / 8 soldiers: 67 / 19;
  - boss 45;
  - teamwork +16;
  - a day of light fights 93%;
  - a day of party-sized fights 48%.
- **Warns:**
  - foes who flee 9.7% (band 10+);
  - spark School vs Null Pillar at T8 (62);
  - *Trample* and *Grip* (49–50: Maneuver traits barely show in a duel);
  - one School gap of 6.1.

## 6. What's left

- **Health stats are worth a little more.** Fortitude, Vitality and Intuition feed Health, the pool that matters most in a fight. The Paths built on them (Nexus, Vita) run +3 to +7 at T5. That's inherent to "every stat feeds one pool". Two ways to handle it:
  - accept it;
  - or make Stamina and Focus worth more: give each pool a "spend it to save yourself" use.
- **Speed matters little.** Reflex and Logic defenders trail by 4–6 at T2. A Speed edge (a free shift or the first Clash stance) would lift them.
- Perception, Stealth and Balance aren't modeled in the sim at all. Table tests should check them.

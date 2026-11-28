# B.R.U.T.A.L. Playtest Sim 24: Senses at half, lighter armor, and the bow (v4.5)

**Date:** 2026-11-08 · **Rules:** v4.5 (draft) · **Deep test bench: 54 pass, 2 warn, 2 fail** (saved as the new baseline)

## 1. The author's brief

> Of course light armor has lower loadout costs.
> Nerf the composure attacks to bring it into balance however we can; we want it effective but not overpowered.
> Ranged attacks should naturally help keep distance by causing composure checks that slow movement maybe? Advancing in the open while a bowman aims an arrow at you would be nerve-wracking… causing hesitation or flinching. Don't want to overpower it by making the basic ranged attack too powerful.

## 2. Aura wasn't the problem: Areas were

Before touching Aura, the sim was asked *which* of Aura's Effects made it strong. The answer: **none of its Composure attacks.** In duels Aura cast a plain Bolt every time. Every other School's lead attack at T8 was its **T6 Area**, and those Areas almost never landed.

- **Why:** v4.3 made Areas roll against your **Speed**, with no die on your side. Speed is three stats added (about 15 at T2, 21 at T8). An attacker's d12 + 9 rarely beats 21. An active defense averages about 15.
- So every School's Area was wasted, except Aura's, which hits Composure and skips that roll. Aura's "+15" was everyone else's −3.
- Shoves against Balance, and hiding against Perception, had the same flaw.

**The fix (§2.3, senses in a roll):** a sense is used at half. A roll against a sense must beat its **guard: half the sense + 5**.
- Your **Dodge** (Speed) is what Areas, traps and blasts roll against.
- Your **Footing** (Balance) is what shoves roll against.
- When you roll a sense (a chase, hiding), it's d12 + half the sense.

| Schools at T8 | Aura | Worst gap |
|---|---|---|
| Areas against raw Speed (v4.4) | +15 | 15.4 |
| Dodge, half Speed + 4 | −5 | 6 |
| **Dodge, half Speed + 5 (v4.5)** | **−2** | **2.7** |
| Dodge, half Speed + 6 | +3 | 6 |

Aura's Composure attacks are **unchanged**. Once the other Schools' Areas worked, Aura sat at the School average. Nerfing it as well would have pushed it to the bottom.

## 3. Light armor

- **No Holding Fee**, like Light weapons. On its own this was worth about 1 point: one extra token a day doesn't save Health.
- **Roll With It:** once a round, when you take a Minor injury, spend **1 Stamina** to make it a Graze. Light armor turns energy into avoided wounds, and it costs nothing to wear, so you have energy to spend.

| Defense Callings, two fights in a day | T2 | T5 | T8 |
|---|---|---|---|
| v4.4, worst gap | 11.8 | 7.6 | 6.6 |
| Light armor fee 0 only | 11.6 | 7.4 | 5.5 |
| **+ Roll With It (Minor only)** | **6.5** | **3.3** | **3.9** |
| + Roll With It on Majors too (tested, not taken) | 6 | 4 | 5 |

The Light-armor stats went from −5 to −10 up to within about −4 of the average.

## 4. The bow

**Under the Bow (§5.7):**
- **Trigger:** a foe starts a Move toward a shooter across open ground, and the shooter has a ranged weapon, isn't engaged and is in range.
- **The check:** Anxiety (d12 + the better of Reflex or Intuition + Anchor) against **10 + the weapon's Value**.
- **On a fail it flinches:** half its Move that turn. No injury and no tokens lost; the shooter pays nothing.
- One check a turn, whatever the number of shooters.

**Keep Your Distance (§5.7):** with a ranged weapon in hand, you can leave engagement for **1 Stamina** instead of drawing a parting strike.

Both together make the open-ground dance the author described:
- the brute pays Stamina to double its Move;
- the archer pays Stamina to give ground;
- and each time, the brute has to cross that ground under the bow again.

| Lone archer vs brute, T2 (starting two Moves apart) | Win |
|---|---|
| v4.4 (no distance) | 17.5 |
| Starting distance only | 21.5 |
| + Under the Bow | 24 |
| + Keep Your Distance, no Under the Bow | 32.5 |
| **Both (v4.5)** | **38.7** (deep bench: **49.5**) |
| Both, with a flinch that stops the Move dead | 42 |

The half-Move flinch was kept as the gentler version. The basic shot itself is unchanged.

## 5. Results: deep test bench, saved as the new baseline

**54 pass, 2 warn, 2 fail**: the best run yet (v4.2: 51 pass).

**Core goals:**
- mirrors 47–49;
- spark vs Null 49–51;
- party vs 6 / 8 soldiers: 77 / 25;
- boss 57;
- teamwork +15;
- foes who flee 15%;
- a day of light fights 94%, of party-sized fights 55%.

**Worst gap from the set's mean:**

| | T2 | T5 | T8 |
|---|---|---|---|
| Offense Callings | **7.0** | 4.4 | 5.7 |
| Defense Callings | 6.5 | 3.3 | 3.9 |
| Schools | 2.6 | 6.7 | 2.7 |
| Pillars | 4.0 | **8.0** | 3.3 |

## 6. What's left

**The same root cause in every case:** a Health stat is your main stat.
- **Nexus** (Fortitude), both School and Pillar: +7 to +8 at T5.
- **Offense Intuition:** +7 to +8 at T2.
- **Defense Vitality:** +6 at T2.

Health is fixed at creation, so a high Health stat means more HP for life, the pool that matters most in a fight. Two ways to handle it:
- **Accept it.** It fades by T8.
- **Or trim it:** Health = the three stats at creation, but capped, so a main stat counts only up to the average of the other two.

Also not modeled in the sim:
- the Perception and Stealth guards;
- Move distance, beyond the archer probe;
- Footing on shoves.

These need table tests.

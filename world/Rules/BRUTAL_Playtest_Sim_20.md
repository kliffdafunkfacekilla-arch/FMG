# B.R.U.T.A.L. Playtest Sim 20: One template per tier (v4.1)

**Date:** 2026-11-08 · **Rules:** v4.1 · **Status:** decisions made, retuned, baseline saved.

## 1. The brief

> Every power, Calling, etc. should have the same basic ability at each tier, just flavored differently or designed for different tactics. If tier one has a counter-attack (basically a free basic action), the other skills get one at that tier as well: maybe a guard instead of an attack, or a bonus move.

Plus: *"don't forget about chaos."*

## 2. What was rewritten

| Set | Template | Cells |
|---|---|---|
| 24 Callings (Appendix E) | Rank 1 rider, knack, free action on a trigger · Rank 2 gear tool, fight edge, status strike or shrug · Rank 3 setup, immunity, two foes or protect an ally · Rank 4 once a round, once a scene, signature | 288 |
| 12 Schools and 12 Pillars (Appendices B and C) | Strike · Ward · Control · Utility · Protect · Area · Move · Ally · Big Hit · **Mastery and chaos** · Field · Miracle | 288 |
| Tree of Being (Part Four) | Frame: maneuver · Covering: hide · Limbs: body tool · Gait: move · Senses: sense · Instinct: tactic · Temper: nerve | 58 traits and 73 signatures |

**Chaos.** It was already even by Power:
- every School's working ticks the Tracker the same way;
- Glitch windows key off the Chaos Number, not your Power;
- Wild Resonance is one shared table.

What it lacked was a place in each Path's toolkit. **T10 is now each Path's chaos tool:**
- a spark *rides the leak* when the Chaos Number is its Power: its workings have Advantage and can't Glitch;
- a Null is *Hollow* and makes *dead air*: Glitches in its Zone pass over everyone.

## 3. What the simulator found

**The engine now plays the template, not the old one-off perks.** Every Calling runs the same 12 slots, and every Path is read by its tier. So any gap that's left comes from stats and gear, not abilities. Four things showed up:

1. **The token pool decided Callings.** Mind Callings paid Techniques in Focus, so they had a pool to themselves; Body Callings spent the Stamina they also strike with. Fixed: **pay in either pool.** Offense Calling spread fell from 30–35 points to 10–16 (n = 200, noise about ±4).
2. **The template fixed the Pillars:** spread fell from 41–62 to 9–14.
3. **Grip and hurl are now a fixed pattern** in every School: Strike, Area and Big Hit hurl; Ward, Control and Ally grip.
4. **Two test-build artifacts, fixed:**
   - a Lex caster had been built with one secondary stat fewer than every other caster (Lex T5 went from −26 to 0);
   - (from Sim 18) the mirror check's copy had been built without its gear.

## 4. Decided with the author, and the retune that followed

**B. Power level: trim the free action.** The Rank 1 free basic action is once per scene, and once a round from Rank 3.

Trimming it wasn't enough on its own. Most of the swing came from **retiring the old one-off perks**, which had helped foes, bosses most of all, more than heroes. So the GM tables were retuned too:
- **Rank-and-file foes are built at the party's tier** (the same Calling Ranks as the heroes).
- **A boss is a Rank above the party:** party tier +3, with ×3 HP at T1–4 and ×1.5 at T5–7; at T8+, party tier +2 with ×2.5.
- **Every Offense Technique carries Dread** of its stat's type. With the old Composure Techniques gone, only 6% of foes fled; now it's 10.5%.

**A. Armor weight: Light armor gets a tool.**
- **Light:** one more active defense a round, and the first attack on you each round rolls with Disadvantage.
- **Medium:** a free 1-space shift when an attack misses you.
- **Heavy:** its value.

**Sim fixes found along the way:**
- the caster AI over-valued stuns and had been casting them instead of damage;
- the Effect reader double-counted one stun and didn't recognize [WEAKENED];
- a Lex caster had been built with one secondary stat fewer than every other caster.

## 5. Results: deep test bench, saved as the new baseline

**47 pass, 4 warn, 6 fail.** Every core goal passes:

| Check | v4.0 | v4.1 |
|---|---|---|
| Mirrors | 45–52 | 48–50 |
| Party vs 6 soldiers / 8 soldiers, T5 | 80 / 26 | 68 / 25 |
| Boss, T5 | 40 | 59 |
| Foes who flee | 27 | 10.5 |
| Teamwork edge | +20 | +12 |
| A day of light fights | 88 | 60 |

**Balance between choices** (best − worst; worst single gap from the set's average in brackets):

| Set | T2 | T5 | T8 |
|---|---|---|---|
| Schools | 7 (3.7) | 12 (6.4) | 9 (4.3) |
| Pillars | 9 (5.2) | 11 (5.8) | 6 (3.3) |
| Offense Callings | 14 (7.1) | 16 (9.3) | 17 (8.5) |
| Defense Callings | 16 (8.6) | 19 (11.9) | 16 (10.0) |

- **Schools and Pillars meet the ±5 standard** (±6 with noise), down from 28–62-point spreads in Sim 19. The party-only spreads that failed for three sims now pass: 8–25.
- **The Callings are left with gear weight.** With all gear set to Medium, the Callings spread only 4–12 (noise). The rest is weight class:
  - **Offense:** Heavy-weapon stats (Might, Endurance, Willpower) are 6–9 below average; Light-weapon stats (Reflex, Logic, Charm) 7–9 above. Weighty (2 tokens a strike) costs a little too much; at 1 token it overshoots the other way.
  - **Defense:** Heavy armor (Endurance, Willpower) is still 9–12 above average.

**Warns:**
- spark vs Null at T8 (62.5);
- *Trample* and *Sturdy* a little weak in a duel (49 and 51);
- one School gap of 6.4 at T5.

## 6. Next: the gear pass

The levers, all within "gear values stay":
- Heavy weapons: Weighty at 2 tokens, plus a tool (a hit knocks the target [OFF-BALANCE]);
- Heavy armor: a cost (no Reactions, or no free Move);
- Light weapons: a smaller Flurry.

The same auto-tuner as Sim 18 can search these levers to bring every Calling within ±5.

# B.R.U.T.A.L. Playtest Sim 6: full characters, Callings, parties, mobs and bosses

**Date:** 2026-11-01 · **Rules:** v3.3 with the Callings (Appendix E)
**Scripts:** `brutal_sim6.py` (engine), `sim6_run.py` (builds), `sim6_final.py` (final run), `sim6_charts.py`.
**Charts:** `sim6/1_callings_heatmap.png`, `2_encounters.png`, `3_replay.png`, `4_usage.png`.

## What the sim models now

- **Full characters:** all 12 stats; HP = Vit + Fort + Will; Stamina and Focus pools; Battery = 10 − Holding Fees.
- **Gear from §12.2:** the right weight, value and fee for every stat's weapon and armor. Light weapons Flurry (the second strike at Disadvantage) and Heavy weapons cost 2 tokens.
- **Callings:** the combat-relevant Arms/Armor, Edge and Technique ranks of all 24, ranks 1–4 at T2/5/8/11. That's about 80 abilities. Reactions are one a round, and tier-reducing Reactions are saved for hits of Minor or worse.
- **Spark and Null casting** (v3.3), the shared Chaos Tracker, Desperate Strike and Defensive Collapse, the Zero State, bleeding, and statuses (Weakened, Stiff, Stunned, Staggered, Off-Balance, Prone).
- **Not modeled:** movement, positioning and cover. Multi-target Techniques hit 1–3 adjacent foes at random. Non-combat abilities aren't modeled either.

**The hero party (4):**

| Hero | Offense | Defense | Path |
|---|---|---|---|
| Bulwark | Pike (Endurance) | Bulwark (Endurance) | Null |
| Duelist | Duelist (Finesse) | Dodger (Reflex) | spark |
| Hunter | Hunter (Awareness, bow) | Watcher (Awareness) | Null |
| Aether-Spark | Aether-Blade (Knowledge) | Ward-Cloak (Knowledge) | spark caster |

**The rival party (4):**

| Rival | Offense | Defense | Path |
|---|---|---|---|
| Breaker | Breaker (Might) | Anchor (Might) | Null |
| Knife-Dancer | Knife-Dancer (Reflex) | Dodger (Reflex) | spark |
| Executioner | Executioner (Willpower) | Penitent (Willpower) | Null |
| Ravager-Spark | Ravager (Vitality) | Hide (Vitality) | spark caster |

**Sanity check:** the party against an exact copy of itself wins 50–52% at every tier.

## 1. Every Calling against the same fighter without it (chart 1)

Each Calling was tested in a duel against an identical fighter (same stats and gear) who lacks it. 50% means the Calling does nothing; the target is 55–75%.

**Before fixes, these broke the game:**

| Calling | Win rate | Why |
|---|---|---|
| Pike | 98–99% from Rank 2 | Shield-Bash leaves the foe [STAGGERED] (defense = Armor Value only) every turn, plus Grind stacking to +3 |
| Executioner | 84–93% | Judgment (+1 tier against any injured foe) plus a permanent Condemn |
| Aether-Blade | 79–84% | Weak Point: +2 on every attack for 1 Focus |
| Shade R4 | 98% | Turn the Blade dealt the whole miss margin back |
| Hide R4 | 98% | Troll Blood healed a Minor every round |
| Reckoner and Peacock R3+ | 94–97% | Their Focus-paid "drop one tier" Reactions were free for fighters, who never spend Focus otherwise |

**After the fixes below,** nothing is over 82%, and most Callings sit at 55–78%.

**Still weak (a buff pass is needed next):**
- **Hunter and Watcher** (Awareness), at 48–54%. The duel test is melee-only, so the Hunter's bow abilities are partly invisible here.
- **Gallant** (50–61%).
- **Aether-Blade** after its nerf (50–55%).
- **Knife-Dancer R1–3** (42–48%). See finding 4.
- **Anchor, Furnace-Hand and Penitent at Rank 1** (47–50%). Their Rank 1 abilities rarely come up in a fight.

## 2. Encounters (chart 2; win % for the hero party, after fixes)

| Encounter | T2 | T5 | T8 | T11 |
|---|---|---|---|---|
| 6 soldiers (full NPCs, 1½ per hero) | 99 | 91 | 74 | 99 |
| 10 soldiers (2½ per hero) | 26 | 1 | 0 | 66 |
| **12 mooks** (drop on Minor, 3 per hero) | **65** | **51** | **58** | 100 |
| 16 mooks (4 per hero) | 5 | 2 | 4 | 98 |
| Boss, *old* rule (T+3, 2× HP, 1 turn per 2 heroes) | 99 | 100 | 89 | 100 |
| **Boss, *new* rule (T+2, 3× HP, 1 turn per hero)** | **62** | 85 | **53** | 20 |
| Spark boss, new rule | 69 | 71 | 62 | 77 |
| Boss (2× HP) + 4 soldier guards | 28 | 21 | 9 | 42 |
| Rival party, same tier | 21 | 40 | 26 | 25 |

**Finding 1: numbers kill.** Full-statted soldiers are a cliff: 1½ per hero is easy, and 2½ per hero is a wipe. **Mooks** (foes who drop on any Minor or worse) give a smooth dial: 3 per hero is a hard fight and 4 per hero is deadly. **Proposed: add the mook rule.**

**Finding 2: the Sim 5 boss rule is too soft now that heroes have Callings.** A boss at T+3 with 2× HP dies in 4–5 rounds. **Proposed: a boss is the party's tier +2, has 3× HP and takes one turn per hero.** That lands at 53–85% through T8. At T11 the boss reaches T12 and Rank 4, and it's much too strong (20%). At the top tiers, use T+1.

**Finding 3: a boss with full soldiers as guards is brutal** (9–42%). The heroes chew through the guards while the boss swings twice a round. Guidance: guards should be **mooks**, or the boss should drop to 1× HP.

**The rival party wins about 3 fights in 4.** It's a matchup, not a bug: the rivals carry two of the strongest Callings (Executioner, Ravager), and the heroes carry the two weakest (Hunter, Watcher). It should even out after the buff pass.

**Finding 4: going first is a small disadvantage** (45/55 in a mirror duel). The first to act spends tokens and then defends with an emptier Battery, so Defensive Collapse hits them first. That makes the Knife-Dancer's *First In* (+2 Speed) a trap. **Proposed:** *First In* becomes "+2 Speed, and you may hold your action until any later point in the round."

## 3. Proposed rule changes (v3.4, for the author's sign-off)

| # | Calling | Change | Tested result |
|---|---|---|---|
| 1 | Pike | **Grind** caps at +1 (from the second round on the same foe). **Shield-Bash:** strike at −1; on a hit the foe is [OFF-BALANCE] (not [STAGGERED]); not twice in a row. | 98% → 76–78% |
| 2 | Executioner | **Judgment** only against a foe below half health. **Condemn:** +1 on your next attack against that foe, once per foe per scene. | 84–93% → 65–82% |
| 3 | Aether-Blade | **Weak Point:** once per foe per scene. | 79–84% → 50–55% (now needs a buff) |
| 4 | Ravager | **Rend** doesn't stack [BLEEDING]: it's a status, not a counter. | 76% → 69–72% |
| 5 | Chain-Fist | **Pain Is Fuel:** +1 on your next attack after you take a Minor or worse. **Hammer-Blow:** +1, not +2. **Gut Punch** (1 S): a normal strike, and on a Minor or worse the foe is also [STUNNED]. | R1 39% → 60%; R3–4 85% → 70–78% |
| 6 | Shade | **Turn the Blade:** the attacker takes a Graze, or a Minor if they missed by 5 or more. | R4 98% → 72% |
| 7 | Hide | **Troll Blood:** once per scene, at a Refresh, heal one Minor. | R4 98% → 82% |
| 8 | Reckoner, Peacock | A Focus-paid Reaction that drops an injury's tier costs **+1 Stamina**, and works against weapon attacks **once per scene**. Against Effects and Composure attacks it works as written. | 94–97% → 63–69% |
| 9 | Knife-Dancer | **First In:** +2 Speed, and you may hold your action. | (finding 4) |
| 10 | GM rules | **Mooks** drop on Minor or worse. **Bosses** are party tier +2 (T+1 at T9+), have 3× HP and take one turn per hero. | Section 2 |

## 4. What fires in play (chart 4)

At T8, party vs boss + guards, the most-used abilities are Sundering Blow (9.8 a fight), Aimed Shot (6.7), Wrecking Swing (5.2), Dodge (3.2), Shield-Bash (2.5) and Turtle (2.1). Several Techniques never came up, because their triggers are rare in a fight with no positioning: Execution, Phalanx, Earthbreaker, Volley and Spark-Jolt.

## Still to test

- Positioning and Zones, which would make the Hunter, Pike reach and Shade hiding count.
- Social combat (Gallant, Peacock, Reckoner vs Composure).
- A buff pass for the weak Callings: Hunter, Watcher, Gallant, Aether-Blade, Knife-Dancer, and the Rank-1 defenses.

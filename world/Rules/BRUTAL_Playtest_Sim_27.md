# B.R.U.T.A.L. Playtest Sim 27: the same day, replayed under v4.10

**Date:** 2026-11-12 · **Rules:** Draft v4.10 · **Method:** as Sims 25–26. A GM (Claude) ran four **fresh** player agents through "The Toll at Cinder Ford". The agents knew nothing of earlier runs and could read only the Rules Digest, the party page and their own sheet. The full log is in `Table_Test_Pack/gm/Sim27_rulings.md`, and every roll is in `Sim27_rolls.log` (46 rolls).

## 1. What was new in v4.10
- **Doubling Fee:** each extra job a stat does in your loadout costs energy.
- **Techniques are paid by what they do:** bodies cost Stamina, minds cost Focus.
- **Persuasion** is a skill check whose Difficulty is the target's current Composure. An ask against the target's orders can't be won by Persuasion.
- **One voice:** one speaker per target per round; the others give Advantage.
- **Giving up runs on nerve:** a foe looks for a way out at its last-legs Composure, or after a Major or Critical if it fails a Nerve check.
- **Foe Mind defense** uses the better of the Anchor's stat or Willpower.

## 2. How the day went

| | Run 2 (v4.7) | Run 3 (v4.10) |
|---|---|---|
| Ford | Pell wounded into giving way (a Critical Doubt) | **Two Persuasion checks.** The toll was won. The "look in the box" was his orders, so the party found an ask that fit them: an Avian's sworn truth. **The price** was naming the D-Dust, which brought on the ambush. |
| Lane fight | 3 bravos dropped, 2 died | **None**: the deal held |
| Meadow | 3 foes broken by words, 1 shot | **5 rounds.** 1 foe dropped by a Critical and **stabilized by Wick**. Gallow failed a Grief Shock and called a truce, and the fight ended in a Persuasion deal: "yes, and more". |
| Foes dead | 2 | **0** |
| Heroes hurt | Tesh (a Minor) | Kestrel (a Critical cut to a Minor), Tesh (two Grazes) |
| Composure damage dealt by words | most of the day's damage | **none** (1 hostile attack failed, 1 missed) |

**Fun (mean of 4 players):**

| Run | Ford | Waymarker | Meadow fight | Meadow deal |
|---|---|---|---|---|
| Run 3 | **4.0** | 3.0 | **3.0** | **5.0** |
| Run 2 | 3.5 | 3.75 | 4.4 (one scene) | — |

Every player scored the meadow deal a 5. The fight split by build: Kestrel 4, Wick 3, Tesh 3, Harrow 2.

## 3. What v4.10 fixed

- **Talk is a skill again, not a weapon** (4 of 4 players). "It feels right." "Against orders" gave the day's best puzzle: Kestrel reframed the ask so it *met* Pell's orders. Nobody was wounded into a deal.
- **Softening works, and it feels earned.** Gallow's failed Grief Shock lowered her Composure from 14 to 10. That turned "Hard" into "Standard", and the closing deal landed at a margin of 10. Wick called the hostile route "a real moral cost," which is the intent.
- **One voice ended the dog-pile** (4 of 4: "good and clean"). Every player chose Wick as the speaker without being told to, so it rewards the build that invested in talking. Two pressings of Pell at once became one roll, and it failed.
- **Foe Mind defense (better of Anchor stat or Willpower) mattered.** Wick's hostile Persuade on Gallow missed by 1. Under v4.9 it would have hit.
- **Paying for Techniques by what they do is intuitive** (4 of 4). It made Tesh's Stamina matter, maybe too much (see §4.4).
- **The fight ended through nerve and mercy, not attrition.** No foe died, and the leader chose to stop. That's the "Words aren't weapons" fight the author wanted.

## 4. What's still wrong

### 4.1 Melee characters idle in a ranged fight (the biggest finding)
In 5 rounds, **Harrow and Tesh made no attack rolls at all.** Harrow: "my sheet was decoration" (again, as in Sim 26). Tesh: "a guardian at Speed 9 meant mostly watching."
- **Ready can't answer reach.** A glaive at 2 spaces beats a maul or chain at 1. A Ready can't include a step, so the slow fighter can never meet the charge.
- **Under the Bow pins the slow and the big.** It's d12 + Reflex or Intuition against 12, and both melee heroes have 3–4 there. Four of the six Under the Bow checks failed. It cut both ways, though: Gobbet flinched once too.
- **The long-range standoff drags.** Rounds 1–2 had 10 attacks and 1 Graze: bows at the band past, half cover, and active defenses everywhere.

**Options (the author's call):**
1. **A Ready may include a 1-space step** into reach (Harrow's suggestion; I ruled it in play once).
2. **An intercept Ready:** "when a foe attacks an ally next to you, take the attack yourself" (Tesh's suggestion). This gives defender builds a job against reach and ranged attackers.
3. **Under the Bow at 10 + weapon value − 2** (the Difficulty lowered by 2), or let a Charge ignore it.

My recommendation: **1 and 2.** They give melee characters something to do without touching the archers.

### 4.2 The Doubling Fee taxes magic nobody casts
The fee did its job on paper: Kestrel paid 6 Focus and Wick 6 Stamina for their four-job stats. But:
- **Kestrel never cast once.** Lux was dead weight again, as in Sim 26 §4.4: "the bow is +2 and Balanced; the Bolt and Light-Lance are worse." She paid 6 Focus for a School she didn't use, and her Focus sat untouched all day anyway (8 of 8).
- Wick called the fee "brutal" for "a coherent concept" (a life-spark in organic armor with bone knuckles).
- Harrow (3 Stamina) and Tesh (1 Focus) called theirs fair.

**Options:**
- (a) Leave it. It's the price of a one-stat build.
- (b) **The Path job doesn't count:** your School or Pillar is your class and is never "doubling".
- (c) Fix the real problem in §4.3, so the Path is worth its cost.

### 4.3 Spark Strikes still lose to a bow (unfixed from Sim 26)
v4.9 made the Bolt and T1 Strikes basic (no base cost), but a Bolt is d12 + stat with no gear value. A Medium bow is d12 + stat + 2, with Balanced, so the bow wins every time. **Suggestion:** a spark's Strike adds its **tier** as a value (T2 = +2), or carries a rider a weapon can't (Light-Lance's "no cover" applying to its own roll).

### 4.4 Guard is a trap against strong shooters
Kestrel held her active defense for Gobbet and took an arrow on her Guard of 9. A +9 bowman then hits on any roll, with an average margin of 6.5 (a Major). It was a Critical before reductions. Her words: "'Take it on Guard' is a trap choice against anything +9 or better." **Option:** Guard = defense stat + armor value **+ 3** (about half a die). Otherwise, put a warning in the digest.

### 4.5 Smaller findings
- **Last legs by nerve never fired.** The only ugly wound (a Critical) dropped its target outright. **Untested;** the next run needs foes who survive a Major.
- **Dying is still one failure for 12-Health foes** (Sim 26 §4.2 unchanged). Gobbet would have died on his first failed roll.
- **Tesh is starved.** He has a 4-Stamina floor, and after one doubled Move and two Grazes he was at 1 Stamina in round 4. Slip the Word (Focus) carried him.
- **Ready is a Reaction** (the digest says so; the GM got it wrong in round 2). It makes overwatch and self-defense compete: Kestrel gave up a shot to save herself. Players found the choice real, but **the rulebook should say it in bold.**
- **Shock (the type's pair) and the Nerve check (Fortitude or Willpower) are easy to mix up.** The GM did. Either name the Nerve check "a Fear Shock" or put both on the GM tracker.

## 5. Rules gaps found in run 3
Rulings are in the log. The **repeat** gaps, asked by fresh players in all three runs, should go into the book now:
- **Scanning or spotting** is a check (ruled: d12 + half Perception vs Stealth guard).
- **Box encumbrance and carried loads** (ruled: free on the road; Disadvantage on Reflex and Finesse when fighting with it on).
- **Effects with no printed cost, range or beat** (Wick: "print it on every line").

**New gaps:**
- **Body cover** (ruled: a creature at least a size bigger gives half cover).
- **Under the Bow:** does "in range" include the band past (ruled yes)? Does a 1-space shift trigger it (ruled no)? Does it apply during a truce (ruled no)?
- **Spot It** isn't a reduction, so it stacks with a tier drop; you may see its roll before choosing the reduction.
- **Ready and reach weapons.**
- **Vigor Salts** can't exceed your day's energy.
- **A social attack declared in the round a fight starts** counts if it resolves before the first hostile act.
- **Hostile pressure and Persuasion on one target in one round:** the attack resolves first.
- **"Against orders"** needs a line: the GM judges what the orders actually require.
- **A technical-truth answer to a "tell the truth" price.**
- **Goods and labour as payment.**
- **Stale text:** "Awe" on Steady Nerve.

**GM errors:**
- Ready ruled not a Reaction (wrong);
- high ground forgotten for two rounds;
- the Grief Shock first rolled with the wrong stats.

A **GM tracker sheet** is now the top table-side need (third run running).

## 6. Recommended next changes (for the author)
1. **Melee in ranged fights:** a Ready may include a 1-space step, and add an intercept Ready for guardians (§4.1).
2. **Doubling Fee and the Path:** decide whether the Path counts as a job (§4.2). Pair it with a reason to cast (§4.3).
3. **Guard:** +3, or a warning (§4.4).
4. **Write the repeat gaps into the book** (§5), and print cost, range and beat on every Effect line.
5. **A GM tracker sheet** for pools, reactions, dying clocks, Nerve numbers and cover/high ground.
6. Next session: foes who can survive a Major (to test Nerve), and a melee-first scene (a bridge, a tavern) to see whether Harrow and Tesh get to play.

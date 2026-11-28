# B.R.U.T.A.L. Playtest Sim 19: Tools, not buffs (v4.0)

**Date:** 2026-11-08 · **Rules:** v4.0 · **Supersedes:** Sim 18's Toughness.

## 1. The brief

The author's direction:

> Abilities aren't number boosts ("I level up and add +1 to my rolls"). An ability is an action or reaction that does something you can't do normally, or saves your bacon when it all goes wrong. Getting more health is weird: how do you train to take more injuries? Any buff or debuff is just Advantage or Disadvantage.

Decisions taken with the author:
- **Scope:** everything (Callings, traits, statuses, situations, draughts, Effects, ships).
- **Health:** fixed at creation.
- **Advantage:** never stacks; any Advantage and any Disadvantage cancel.
- **Gear values:** stay. A bigger axe hits harder; that's the world, not a buff.

## 2. The new rule (§1.5)

**Numbers come from three places only:**
- your stats;
- your gear's values;
- the tokens you spend in the moment (Effort and Power on a working).

**Everything else is Advantage or Disadvantage.**
- Advantage on your defense means the attacker rolls with Disadvantage, so it works on your Guard too. Disadvantage on your defense gives the attacker Advantage.
- **Injury tiers stay**, but only where they come from a setup or a risk: an ambush, a wound-up shot, a held foe, a *Haymaker* that leaves you [OFF-BALANCE] if it misses. Those are what happens, not bonuses.

## 3. What changed

| Area | Number buffs converted | Examples |
|---|---|---|
| Callings (Appendix E) | 66 cells, plus 24 new Rank-2 tools | *Turtle*, *Dodge* and *Flinch*: the attack is at Disadvantage. *Riposte*: strike back as a Reaction. *Titan's Heft*: a Heavy weapon in one hand. *Iron Hug*: whoever grapples you is grappled. *Change Places*: swap spaces with your target. |
| Health | *Stamina Wall* (+2 HP), Sturdy (+4 HP), Toughness | HP is set at creation. *Plate-Sleep*; *Sturdy* means you can't be knocked [PRONE]. |
| Situations (Part Five) | 8 | Flanking, high ground and charging give Advantage. Into melee, past range and partial cover give Disadvantage. |
| Statuses, Shock, Composure injuries | 9 | [OFF-BALANCE]: your next defense is at Disadvantage. [ENRAGED]: Advantage on Might attacks. |
| Draughts, ambient chaos | 7 | Red Swill: Advantage on Might attacks. A Breach: Disadvantage on everything. |
| Traits, Pillars | 8 | *Trample* knocks the charged foe [PRONE]. *Stitch*: the patient's next injury drops one tier. |
| Ships (Part Fourteen) | 22 | Helm, gun and drive modifiers. Hull Value and Handling stay as ship stats. |

## 4. The simulator

- **v4 mode**, now the default (`BRUTAL_V3=1` restores the old engine):
  - every perk and situational modifier on either side becomes Advantage or Disadvantage on the attacker's roll, with any of each cancelling;
  - only stat, gear value and spent tokens stay numeric;
  - Effects roll the same way: a defender's edge puts the working at Disadvantage.
- **Health is fixed at creation** for built characters. GM foes keep their table HP.
- **Converted perks the engine models:** *Vein-Seeker* (bleed, no tier), *Exact Cut* (no tier), *Trample*, *Sturdy*.
- **Not yet modeled:** the 24 new Rank-2 tools. Most are positioning, utility or out-of-fight tools the engine doesn't see.
- **Fixed:** a broken import line from this pass that had stopped the Calling check from running.

## 5. Results

**The game still works.** Deep bench: **35 pass, 7 warn, 15 fail**. All 15 fails are choice-balance checks; every core goal passes:
- mirrors 45–52;
- spark vs Null duels 48–51 at every tier;
- duels last 5–6 rounds;
- party vs 6 soldiers 80, vs 8 soldiers 26;
- teamwork edge +20;
- a third of beaten foes flee;
- ambient chaos and ships in band.

Warns:
- "the winner limps away" at T5 (24, band 25+);
- three charms a hair over their limit (15–16);
- the lone archer against a brute (29.5, band 30+);
- *Sturdy* is now a little weak in a duel (51) and *Grip* a little strong (64).

**One thing broke, and was retuned: bosses.** With hero HP fixed at about 15 while a boss kept growing, the T5 boss won 82% (heroes 18%).

| Boss rule | T2 | T5 | T8 |
|---|---|---|---|
| Old: party +1 tier, 3× HP | 39 | 16 | 8 |
| **New: the party's tier, 2.5× HP (T1–4), 1.5× (T5+)** | **56** | **40** | **56** |

**Balance between choices is back to where it was before Toughness.** Calling spread (best − worst win rate):

| | T2 | T5 | T8 |
|---|---|---|---|
| Offense Callings | 20 | 22 | 45 |
| Defense Callings | 27 | 25 | 35 |
| Schools (Sim 18 probe) | 28 | 32 | 52 |
| Pillars (Sim 18 probe) | 43 | 41 | 62 |

Toughness was what had evened them out, and it's gone. Leaders and laggards at T8:
- **Strongest:** the Pike (Endurance Offense) +14, the Gallant (Charm Offense) +19, the Bulwark (Endurance Defense) +19.
- **Weakest:** the Ravager (Vitality Offense) −26, the Watcher (Awareness Defense) −17.
- **Paths at T8:**
  - Mass School +25 and Lex School −27;
  - the Dervish (Motus Pillar) +28 and the Commander (Aura Pillar) −35.

## 6. Next: balance through tools

The levers that are still allowed:
- **Token costs** (1 S → 2 S);
- **how often:** once per round, once per scene, once per foe;
- **which Rank** a tool sits at;
- **swapping in a stronger or weaker tool.**

The plan: the same auto-tuner as Sim 18, with those levers in place of numbers, aiming at ±5 again. After that, the Tree of Being traits, Origins and gear, as planned.

**Open question for the author:** stats still rise +1 when a Growth Bar fills, and stats add to rolls. That's the one "level up, +1 to rolls" left in the game. Keep it (it's slow, and it's earned in play), or freeze stats too and let growth be only new tools?

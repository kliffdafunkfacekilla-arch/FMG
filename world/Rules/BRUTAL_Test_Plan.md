# B.R.U.T.A.L. Test Plan: how to test the whole game

**Date:** 2026-11-08 · **Applies to:** rules v3.14 and later

The 14 playtest sims so far each answered one question. That found real problems, but it had two gaps:
- nothing checked that a fix in one place didn't break something already tuned;
- the parts of the game the engine never plays were never tested at all.

This plan closes both gaps with **five layers**, from cheap and automatic to slow and human.

---

## Layer 1: The test bench (every rules change, automatic)

```
python3 brutal_testbench.py quick    # 200 fights a check, a few seconds
python3 brutal_testbench.py          # 800 fights a check, about 20 seconds
python3 brutal_testbench.py save     # same, and the result becomes the new baseline
```

It writes `Testbench_Report.md` with three parts:
1. **Design goals:** each of the author's briefs as a number with a target band, marked PASS, WARN or FAIL.
   - "Outnumbered is deadly" → the party vs 8 soldiers wins 5–40%.
   - "The winner limps" → 25–60% of winners carry a Major.
   - Sparks and Nulls even at every tier → 45–55%.
   - Mirror fights even.
   - Fights 3–7 rounds.
   - Teamwork pays.
   - Composure breaks people.
   - No charm decides a fight.
   - Ambient chaos is a nuisance.
   - Ships are even and last several rounds.
2. **Drift:** every number against the saved baseline. Anything that moved more than 5 points is flagged ⚠, even if it still passes. That's how you catch a fix in one corner quietly breaking another.
3. **Rulebook lint:** text problems a human misses.
   - Section references that point nowhere.
   - Status tags that aren't defined.
   - Two things with the same name.
   - What's still marked Draft.

**The habit:** change a rule, run `quick`, read the FAILs and ⚠s, then run `save` once you're happy. The first baseline was saved on 2026-11-08 (v3.14): **22 pass, 1 warn, 2 fail.**
- The warn: T2 winners are only lightly hurt (24% carry a Major).
- The two fails: ambient chaos at personal scale (Sim 14 §3).

**What it already caught on day one:**
- the [IMMOBILIZE] typo;
- the never-defined [SICKENED];
- five names used twice: **Beloved** (Aura T10 and a Charm Calling perk), **Heave** (Mass T7 and a Might Calling perk), **Iron Will**, **Thunderclap** and **Slip the Current**. These need the author's choice.

## Layer 2: A targeted sim for every new mechanic

Any new rule (a charm, a Technique, an Effect) gets a short sim before it loses its ◆ Draft mark. Sim 14 is the template:
- **With vs without:** the same party and the same foes, with only the new thing added. Report the uplift in win %, at three tiers, against a crowd, a rival party and a boss.
- **Costing variants:** test the rule as written and one or two variants of how it's paid for (Sim 14: the free Mind beat vs "costs your attack"). The cost usually matters more than the effect.
- **Who would actually use it:** run it in the hands of the character it's meant for, and of one it isn't (Sim 14: a caster throwing charms made the party worse).
- **Then add one line to the test bench** (a band for the new thing) so it's guarded from then on.

**Target for one-use items:** +0 to +15 points against a crowd. Above that, it decides fights.

## Layer 3: Close the engine's blind spots

> **Update, 2026-11-08 (Playtest Sim 15):** gaps 1–6 below are now in the engine:
> - every School and Pillar Effect, read straight from the rulebook;
> - the wheel;
> - location decks, positioning and the Clash;
> - the Tree of Being traits;
> - a working day.
>
> Their numbers are in the test bench. `python3 brutal_testbench.py deep` re-runs them, which takes a few minutes; the other modes read the last saved results. Gap 7 (progression, the economy) and everything social or exploratory are left for the table: see `BRUTAL_Table_Tests.md`.

The original list, in the order they were tackled:

The test bench's coverage table shows what the engine plays: **35 of 83 sections fully, 19 in part, 29 not at all.** The gaps that matter most, ranked by how much they could break the balance:

| # | Gap | Why it matters | How to add it |
|---|---|---|---|
| 1 | **Each Effect and Null Pillar** (Appendix B, C) | The engine casts a generic "damage Effect". The 144 spark Effects and the Null Pillars are untested one by one, so one broken T7 could hide for months. | An Effect table in code: delivery, grip or hurl, injury or tag. Then a matrix of each School at T2/T5/T8 vs a fixed foe, banded like the Callings. |
| 2 | **The wheel and counterweights** (§8.8, primes §12.3) | Effects that can't touch, or that wreck, change spark-vs-spark fights completely. | Tag each fighter's School and armor prime; apply the untouched and wrecked rules. |
| 3 | **Positioning and the Clash** (§5.7, §5.8) | Engagement, cover and reach drive "tactics beat numbers". The engine has no map. | A simple Zone track (near / engaged / far), parting strikes, and the Clash on a tie. |
| 4 | **Location decks** (§5.6) | The lasting cost of wounds ("the winner limps"). | Draw the card on a Minor or worse and apply its lockout. |
| 5 | **Tree of Being traits** (Part Four) | 40-odd traits, never simulated. Any of them could be a trap or an "always take". | Each trait vs no trait in a duel, as for the Callings (Sim 6). |
| 6 | **A day, not a fight** (Part Ten, §10.3, draught crashes) | Attrition across 2–4 fights is where healing, rest and chems really matter. | Chain battles with the Come-Down and rest rules between them. |
| 7 | Progression (§11.1–11.2), the economy (§14.8) | Pacing, not balance. | A campaign model: pips per session, prices against income. Lower priority. |

Each gap, once closed, adds its own checks to the test bench.

## Layer 4: Table tests (what a sim can't judge)

A sim tells you the odds. It can't tell you whether a rule is clear, quick at the table, or fun. Four short scripted one-shots, each about an hour, each aimed at sections the engine doesn't cover:

1. **"The Alley" (novel Ch5):** a fox with an awl against two attackers in a dark passage, with the watch coming.
   - Tests: positioning, the location decks, Composure in a first kill, Grounding, the near miss.
2. **"The Magister's Office" (Ch6–7):** a social scene with no combat.
   - Tests: Props and Anchors, the twelve social attacks, unopposed checks (§1.4), Upbringing.
3. **"Under the Slips" (Ch7):** a chase and a hide, with a charm stall's worth of gear.
   - Tests: Stealth vs Perception, charms and [CUT], ambient chaos, the Come-Down.
4. **"The Tempering Crossing":** a barge or skiff fight on the river.
   - Tests: ship rules at small scale, Noise, drift, skimming.

**Keep a log sheet for every session:**
- **Lookups:** each time anyone opened the book, and why.
- **Time per round:** time three rounds.
- **"Wait, what?":** every rule someone misread.
- **Fun:** a 1–5 score for each scene.
- **Tags in play:** the GM tallies every status tag used.

Rules that are looked up three times or misread twice get rewritten, whatever the sims say.

## Layer 5: The novel as a test

The novel is canon, so every on-page use of a rule is a test case. For each one, write down what the rules say should happen and check that the text agrees. Examples:
- Clary's Mass lean in Ch1 and Ch2, and her nosebleed after "two in two days".
- The charm that took the deckhand's fingers (a [CUT] natural 1).
- Jax's faint Vita healing.
- Kog's heat-eye.

When the novel and the rules disagree, the author decides which one changes. Keep these in `Novel_Revision_Notes.md`.

---

## The routine

| When | Do |
|---|---|
| Any rules edit | Test bench `quick` |
| A new mechanic | A Layer 2 sim, then add its band to the test bench, then `save` |
| A version number goes up | Test bench full + `save`; note the result in Appendix D |
| Every month or so | Close one Layer 3 gap |
| When there's a group | One Layer 4 table test |

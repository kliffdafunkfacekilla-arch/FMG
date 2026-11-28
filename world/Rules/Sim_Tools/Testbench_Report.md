# B.R.U.T.A.L. Test Bench Report

**Rules:** v4.5 · **Run:** 2026-11-08 21:01 · **Fights per check:** 800 · **Time:** 25s

## 1. Design goals

**54 pass, 2 warn, 2 fail.** Drift is the change since the saved baseline (⚠ = more than 5 points).

| Check | Result | Target | Status | Drift | Why this target |
|---|---|---|---|---|---|
| mirror T2 | 49.2 | 45–55 | **PASS** | -2.6 | A side and its copy are even (fairness) |
| spark vs Null duel T2 | 50.4 | 45–55 | **PASS** | +0.8 | Sparks and Nulls even at every tier (Sim 4) |
| mirror T5 | 46.8 | 45–55 | **PASS** | -2.3 | A side and its copy are even (fairness) |
| spark vs Null duel T5 | 49.0 | 45–55 | **PASS** | -2.0 | Sparks and Nulls even at every tier (Sim 4) |
| mirror T8 | 48.1 | 45–55 | **PASS** | -0.1 | A side and its copy are even (fairness) |
| spark vs Null duel T8 | 50.8 | 45–55 | **PASS** | -4.1 | Sparks and Nulls even at every tier (Sim 4) |
| winner Major+ T2 | 59.2 | 25–60 | **PASS** | +20.0 ⚠ | "The winner limps away" (Sim 8 brief) |
| duel rounds T2 | 4.0 | 3–7 | **PASS** | +1.0 | "Quick, deadly and tactical" (Sim 8 brief) |
| winner Major+ T5 | 55.6 | 25–60 | **PASS** | +15.4 ⚠ | "The winner limps away" (Sim 8 brief) |
| duel rounds T5 | 5.0 | 3–7 | **PASS** | +1.0 | "Quick, deadly and tactical" (Sim 8 brief) |
| party vs 6 soldiers T5 | 77.2 | 55–90 | **PASS** | +10.0 ⚠ | An even-ish fight the heroes should usually win |
| party vs 8 soldiers T5 | 25.1 | 5–40 | **PASS** | +5.7 ⚠ | "Being outnumbered is deadly" (Sim 9 brief) |
| Voice party vs 8 soldiers T5 | 40.5 |  | **·** | +5.5 ⚠ |  |
| teamwork edge T5 (Voice − plain) | 15.4 | 5–40 | **PASS** | -0.2 | "Smart teamwork wins fights" (Sim 9 brief) |
| boss (§13.2 table), T5 | 56.8 | 40–75 | **PASS** | +11.4 ⚠ | A boss is a hard but fair fight |
| foes who flee, vs 6 soldiers T5 | 15.0 | 10–60 | **PASS** | +5.3 ⚠ | "Composure matters as much as health" (Sims 9-10) |
| charm uplift: Sun-Seal | 4.8 | -2–15 | **PASS** | +2.7 | A one-use charm helps but never decides a fight (Sim 14) |
| charm uplift: Tangle-Bag | 2.7 | -2–15 | **PASS** | -1.3 | A one-use charm helps but never decides a fight (Sim 14) |
| charm uplift: Lead-Weight | 4.7 | -2–15 | **PASS** | +3.5 | A one-use charm helps but never decides a fight (Sim 14) |
| charm uplift: Rot-Gourd | 8.7 | -2–15 | **PASS** | +1.6 | A one-use charm helps but never decides a fight (Sim 14) |
| charm uplift: Mist-Vial | 9.1 | -2–15 | **PASS** | +0.7 | A one-use charm helps but never decides a fight (Sim 14) |
| charm uplift: Thunder-Charm | 10.9 | -2–15 | **PASS** | +3.2 | A one-use charm helps but never decides a fight (Sim 14) |
| spark vs Null duel T5, Surging air | 54.5 | 35–55 | **PASS** | +4.0 | Ambient chaos is "a nuisance, not a catastrophe" (v3.13) |
| spark vs Null duel T5, Breach air | 24.8 | 20–50 | **PASS** | -2.7 | Inside a Chaos Zone Nulls earn their keep, but sparks can still win |
| ship mirror (Survey-Hulls) | 47.2 | 42–55 | **PASS** | +0.8 | Ship mirror even (Sims 12-13: 47/47) |
| ship fight rounds | 7.0 | 4–10 | **PASS** | +0.0 | Ship fights last several rounds (Sim 13: 7) |
| Callings (Offense): worst gap from the mean T2 | 7.0 | 0–6 | **FAIL** | +1.4 | No Calling better than the rest: within ±5 of the mean, +1 for sampling noise (Sim 18) |
| Callings (Offense): worst gap from the mean T5 | 4.4 | 0–6 | **PASS** | +0.6 | No Calling better than the rest: within ±5 of the mean, +1 for sampling noise (Sim 18) |
| Callings (Offense): worst gap from the mean T8 | 5.7 | 0–6 | **PASS** | +1.2 | No Calling better than the rest: within ±5 of the mean, +1 for sampling noise (Sim 18) |
| Callings (Defense): worst gap from the mean T2 | 6.5 | 0–6 | **WARN** | -0.7 | No Calling better than the rest: within ±5 of the mean, +1 for sampling noise (Sim 18) |
| Callings (Defense): worst gap from the mean T5 | 3.3 | 0–6 | **PASS** | -0.9 | No Calling better than the rest: within ±5 of the mean, +1 for sampling noise (Sim 18) |
| Callings (Defense): worst gap from the mean T8 | 3.9 | 0–6 | **PASS** | -0.3 | No Calling better than the rest: within ±5 of the mean, +1 for sampling noise (Sim 18) |
| Schools: worst gap from the mean T2 | 2.6 | 0–6 | **PASS** | +0.0 | No School better than the rest: within ±5 of the mean, +1 for sampling noise (Sim 18) |
| Schools: worst gap from the mean T5 | 6.7 | 0–6 | **WARN** | +0.7 | No School better than the rest: within ±5 of the mean, +1 for sampling noise (Sim 18) |
| Schools: worst gap from the mean T8 | 2.7 | 0–6 | **PASS** | -2.4 | No School better than the rest: within ±5 of the mean, +1 for sampling noise (Sim 18) |
| Pillars: worst gap from the mean T2 | 4.0 | 0–6 | **PASS** | +1.5 | No Pillar better than the rest: within ±5 of the mean, +1 for sampling noise (Sim 18) |
| Pillars: worst gap from the mean T5 | 8.0 | 0–6 | **FAIL** | +1.0 | No Pillar better than the rest: within ±5 of the mean, +1 for sampling noise (Sim 18) |
| Pillars: worst gap from the mean T8 | 3.3 | 0–6 | **PASS** | +0.6 | No Pillar better than the rest: within ±5 of the mean, +1 for sampling noise (Sim 18) |
| School spread: party vs 6 soldiers T5 (best − worst) | 12.7 | 0–30 | **PASS** | +2.0 | Your School shouldn't decide the fight (Sim 15) |
| weakest School: party vs 6 soldiers T5 | 68.7 | 50–100 | **PASS** | +4.0 | Every School pulls its weight in a party (Sim 15) |
| Pillar spread: party vs 6 soldiers T5 (best − worst) | 8.7 | 0–30 | **PASS** | +1.3 | Your Pillar shouldn't decide the fight (Sim 15) |
| School spread: party vs 6 soldiers T8 (best − worst) | 2.0 | 0–30 | **PASS** | -2.7 | Your School shouldn't decide the fight, at high tiers too |
| Pillar spread: party vs 6 soldiers T8 (best − worst) | 0.7 | 0–30 | **PASS** | -6.0 ⚠ | Your Pillar shouldn't decide the fight, at high tiers too |
| Null minus spark: median duel T8 | -4.0 | -15–15 | **PASS** | -4.5 | Sparks and Nulls even once both use their real Effects (Sim 15) |
| wheel: breaking edge (points) | 17.8 | 3–20 | **PASS** | -1.6 | Breaking a Power is a real edge, not a lock (§8.8) |
| wheel: most one-sided counterweight pair | 31.0 | 0–40 | **PASS** | -1.0 | Counterweights fight with steel (§8.8, v3.16): what's left is gear, not an exploit |
| spark School vs Null Pillar, median duel T5 | 48.8 | 40–60 | **PASS** | +1.9 | Sparks and Nulls even, School against Pillar (Sim 16) |
| spark School vs Null Pillar, median duel T8 | 49.4 | 40–60 | **PASS** | -12.5 ⚠ | Sparks and Nulls even, School against Pillar (Sim 16) |
| tactics: party vs 8 soldiers T5 | 34.3 | 5–40 | **PASS** | +13.6 ⚠ | "Being outnumbered is deadly", with positioning on |
| tactics: lone archer vs brute T2 | 49.5 | 30–60 | **PASS** | +19.3 ⚠ | A lone archer can still fight a brute (§5.7) |
| tactics: Clashes per party fight T5 | 1.6 | 0.3–2.5 | **PASS** | +0.2 | The Clash happens, but not every exchange (§5.8) |
| trait: Trample (T2 duel) | 52.8 | 50–62 | **PASS** | +3.0 | A trait is an edge, never a win (Part Four) |
| trait: Sturdy (T2 duel) | 50.8 | 45–62 | **PASS** | -2.7 | A Maneuver trait (Balance and shoves aren't modeled in a duel: about 50 expected) |
| trait: Withdraw (T2 duel) | 53.7 | 50–62 | **PASS** | +1.4 | A trait is worth taking (Part Four) |
| trait: Grip (T2 duel) | 54.5 | 50–62 | **PASS** | +6.0 ⚠ | A trait is an edge, never a win (Part Four) |
| trait: Fury (T2 duel) | 53.2 | 50–62 | **PASS** | -1.6 | A trait is an edge, never a win (Part Four) |
| trait: Flight archer vs swordsman T5 | 34.0 | 30–70 | **PASS** | -1.0 | Flight is strong, but rocks still fly (Part Four) |
| day: three light fights won T5 | 93.7 | 60–98 | **PASS** | +0.4 | A day of light fights (one foe fewer than the party) is survivable (Part Thirteen) |
| day: three party-sized fights won T5 | 55.3 | 30–70 | **PASS** | +7.0 ⚠ | Three even-sized fights in a day is a gamble (Part Thirteen) |

## 2. Rulebook lint

- **Section references (§x.y) that point nowhere:** none
- **Status tags used but not defined in Appendix A:** none
- **Names used for more than one Effect or Technique:** 4: feint; pin; reckoning; ride the leak
- **Sections still marked Draft:** 11: 1.4 Unopposed checks ◆ Draft; Step 9: Upbringing ◆ Draft; Step 12: Crew Role ◆ Draft; 5.6 The location decks ◆ Draft; 7.2 The Chaos Tracker ◆ Draft; 7.6 Blowout ◆ Draft (v2, from the author's ruling of 2026-10-31); 7.7 Ambient chaos: the world pushes back ◆ Draft (v3.13, author's direction); 10.3 Rest ◆ Draft; 12.5 Charms, chems and salves ◆ Draft (v3.14); 14.8 Ships as a crew's asset ◆ Draft (prices are placeholders for the author); Appendix A: Status tags ◆ Draft

## 3. What the engine covers

**44 of 83 sections simulated, 18 in part, 21 not at all.** The "not at all" sections can only be tested at the table.

| § | Section | Engine |
|---|---|---|
| 1.1 | 1.1 What you need | ✔ simulated |
| 1.2 | 1.2 The single roll | ✔ simulated |
| 1.3 | 1.3 Reading the Net Margin | ✔ simulated |
| 1.4 | 1.4 Unopposed checks | ✘ table only |
| 1.5 | 1.5 Advantage and Disadvantage | ✔ simulated |
| 1.6 | 1.6 Natural results | ✔ simulated |
| 2.1 | 2.1 The V12 scale | ✔ simulated |
| 2.2 | 2.2 Body and Mind | ✔ simulated |
| 2.3 | 2.3 Derived stats | ✔ simulated |
| 2.4 | 2.4 Energy: your day's Stamina and Focus | ✔ simulated |
| Part Three | Part Three: Making a Character | ◐ in part |
| Part Four | Part Four: The Tree of Being | ◐ in part |
| 4.1 | 4.1 Frame (size and build) | ✘ table only |
| 4.2 | 4.2 Covering (what lies between you and the world) | ✘ table only |
| 4.3 | 4.3 Limbs (how you grip and touch) | ✘ table only |
| 4.4 | 4.4 Gait (how you move) | ✘ table only |
| 4.5 | 4.5 Senses (how you take the world in) | ✘ table only |
| 4.6 | 4.6 Instinct (your ancestors' habit) | ✘ table only |
| 4.7 | 4.7 Temper (the animal at your core) | ✘ table only |
| 4.8 | 4.8 The known peoples | ✘ table only |
| 4.9 | 4.9 The crew of the *Wager*, as recipes | ✘ table only |
| 5.1 | 5.1 The 3-Beat Pulse | ◐ in part |
| 5.2 | 5.2 Round order | ✔ simulated |
| 5.3 | 5.3 Making an attack | ✔ simulated |
| 5.4 | 5.4 Injury tiers | ✔ simulated |
| 5.5 | 5.5 Gear values | ✔ simulated |
| 5.6 | 5.6 The location decks | ✔ simulated |
| 5.7 | 5.7 Positioning | ◐ in part |
| 5.8 | 5.8 The Clash | ✔ simulated |
| 5.9 | 5.9 Starvation and the Zero State | ◐ in part |
| 5.10 | 5.10 Fear, morale and breaking | ✔ simulated |
| Part Six | Part Six: Composure Combat | ✔ simulated |
| 6.1 | 6.1 The six kinds of Composure injury | ✔ simulated |
| 6.2 | 6.2 The twelve social attacks | ◐ in part |
| 7.1 | 7.1 The Chaos Number | ✔ simulated |
| 7.2 | 7.2 The Chaos Tracker | ✔ simulated |
| 7.3 | 7.3 Glitches | ✔ simulated |
| 7.4 | 7.4 Wild Resonance | ✘ table only |
| 7.5 | 7.5 Overreach and the cost of the spark | ◐ in part |
| 7.6 | 7.6 Blowout | ◐ in part |
| 7.7 | 7.7 Ambient chaos: the world pushes back | ✔ simulated |
| 8.1 | 8.1 Schools and Effects | ✔ simulated |
| 8.2 | 8.2 Casting an Effect | ✔ simulated |
| 8.3 | 8.3 Grip and hurl | ✔ simulated |
| 8.4 | 8.4 The tracks: Chaos and the Hollow | ✔ simulated |
| 8.5 | 8.5 Overreach: Channelling and Letting Go | ✘ table only |
| 8.6 | 8.6 Track and time | ◐ in part |
| 8.7 | 8.7 Sparks and Nulls: the balance | ✔ simulated |
| 8.8 | 8.8 The wheel | ✔ simulated |
| 8.9 | 8.9 Folk grades, tells and primes | ◐ in part |
| 9.1 | 9.1 Null traits | ◐ in part |
| 9.2 | 9.2 Your Pillar | ✔ simulated |
| 9.3 | 9.3 Slipping | ✘ table only |
| 9.4 | 9.4 The core-strap | ✘ table only |
| 10.1 | 10.1 The Come-Down | ◐ in part |
| 10.2 | 10.2 The treatment ladder | ◐ in part |
| 10.3 | 10.3 Rest | ◐ in part |
| 11.1 | 11.1 Mastery pips | ✘ table only |
| 11.2 | 11.2 Growth Bars | ✘ table only |
| 11.3 | 11.3 Attribute milestones *(retired in v3.3)* | ✔ simulated |
| 11.4 | 11.4 Callings: the offense and defense tracks | ✔ simulated |
| 12.1 | 12.1 How gear works | ✔ simulated |
| 12.2 | 12.2 The twelve gear groups | ✔ simulated |
| 12.3 | 12.3 Prime gear | ✘ table only |
| 12.4 | 12.4 Mind gear: Props and Anchors | ✔ simulated |
| 12.5 | 12.5 Charms, chems and salves | ✔ simulated |
| 13.1 | 13.1 What people know (GM) | ✘ table only |
| 13.2 | 13.2 Building foes: the three-card stack | ◐ in part |
| 13.3 | 13.3 Running chaos | ✘ table only |
| 14.1 | 14.1 What a ship is | ✔ simulated |
| 14.2 | 14.2 Noise: the ship's composure | ✔ simulated |
| 14.3 | 14.3 Stations: the crew at work | ◐ in part |
| 14.4 | 14.4 Ship combat | ✔ simulated |
| 14.5 | 14.5 Drive actions: working the coils | ✔ simulated |
| 14.6 | 14.6 Ship damage | ✔ simulated |
| 14.7 | 14.7 Sky travel | ◐ in part |
| 14.8 | 14.8 Ships as a crew's asset | ✘ table only |
| 14.9 | 14.9 Example: the *Write Wager* | ✘ table only |
| 14.10 | 14.10 Aerotime: the law of the sky | ✔ simulated |
| Appendix A | Appendix A: Status tags | ◐ in part |
| Appendix B | Appendix B: The Null Pillars | ✔ simulated |
| Appendix C | Appendix C: The spark Schools | ✔ simulated |
| Appendix E | Appendix E: The Callings | ✔ simulated |

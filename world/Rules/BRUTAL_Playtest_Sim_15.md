# B.R.U.T.A.L. Playtest Sim 15: Everything the engine never played

**Date:** 2026-11-08 · **Rules:** v3.15 (the Sim 14 fixes are in)
**Scripts:**

> **⚠ Corrected in Sim 16.** Seven engine bugs made sparks look much weaker than they are: Nulls never Overshot, casters had no mind gear, casters threw zero-Effort workings, the counterweight check was one-sided, "loses its reactions" was too strong, the Sponge's hazard passive was misread, and flanking double-counted. On the corrected engine:
> - the Null-over-spark duel lead at T8 is **5 points, not 54**;
> - School against Pillar, sparks win a median **34% at T5 and 44% at T8**.
>
> The Lex, healing, counterweight, Challenge and trait findings below still held, and were fixed in v3.16. See `BRUTAL_Playtest_Sim_16.md`.
- `effects_lib.py` reads Appendix B and C straight from the rulebook.
- `sim15_effects.py` plays every School and Pillar.
- `sim15_tactics.py` adds location decks, positioning and the Clash.
- `sim15_traits_day.py` covers the Tree of Being traits and a working day.

400–1,000 fights per cell.

Until now the engine cast one generic "damage Effect" for every spark, Nulls never used their Pillars at all, and there was no map, no Clash and no location cards. Sim 15 adds all of it. Every number below is new.

> **How far to trust it.** The rules are now played as written, but the *players* are simple: each caster picks the best-looking Effect it knows each turn, with no deep plan. A clever player will do better with the control Schools than this does. So treat a big gap as a real warning, and a small one as noise.

---

## 1. The 144 spark Effects and 144 Null Effects

**The Effects were read straight from the rulebook text.**
- Of the spark Effects, **79 do something in a fight**: 76 read straight from the text (injuries, tags, heals, buffs, passives and reactions) and 3 hand-read special cases. The other 65 work outside a fight (reading, building, Region workings).
- Of the Null Effects, **75 do something in a fight**: 57 read from the text and 18 hand-read special cases (jams, goads, multi-strikes, rallies, free turns). The other 69 are utility.
- So the engine now plays every Effect that matters in a fight.

### 1a. Each spark School

Columns:
- **Duel:** the School's caster against a T-matched sellsword. For reference, the old generic caster won 31/35/37% at T2/T5/T8.
- **Party:** the School's caster takes the Aether-Spark's place against 6 soldiers.

| School | Duel T2 | Duel T5 | Duel T8 | Party T2 | Party T5 | Party T8 |
|---|---|---|---|---|---|---|
| Anumis | 2 | 11 | 9 | 33 | 66 | 32 |
| Mass | 14 | 12 | **54** | 48 | 71 | **92** |
| Omen | 6 | **62** | 33 | 50 | **94** | 56 |
| Motus | 6 | 9 | 29 | 61 | 80 | **96** |
| Vita | **67** | 39 | 30 | **90** | 74 | 32 |
| Aura | 8 | 4 | 6 | 30 | 56 | 14 |
| Ratio | 20 | 26 | 36 | 68 | 89 | 78 |
| Ordo | 44 | 26 | 8 | 80 | 60 | 40 |
| Lux | 8 | 8 | 2 | 64 | 73 | 42 |
| Flux | 43 | 11 | 3 | 70 | 82 | 26 |
| Nexus | 25 | 14 | **66** | 62 | 71 | 68 |
| **Lex** | **0** | **1** | **0** | 43 | **32** | **8** |

**Findings:**
1. **The Schools are far apart.** At T5, a party wins 32–94% against the same 6 soldiers depending only on its caster's School. A gap that wide means a player's School choice decides fights.
2. **Power arrives in cliffs, not a curve.** A School is weak until the tier where it gets its first strong damaging Effect, then it jumps:
   - Mass at T7, The Well (an Area with a fixed Major);
   - Nexus at T7, Core-Heat ("cook a man in his armor", a Major on Touch);
   - Omen at T4, Decay plus [BRITTLE].

   Between those tiers the caster is mostly swinging a weapon.
3. **Lex can't hurt anyone until T9.** Every Lex Effect from T1 to T8 is a grip control (Forbid, Command, Edict, Verdict) or a rule. Lex is 0% in duels and makes the party *worse* than having no fourth member. **Aura** is close behind: its only attack (T2 Dissonance) hits Composure.
4. **Grip Schools are blank against Nulls by design (§8.3).** Half the soldiers are Nulls, so Lex, Aura and most of Omen's tags simply slide off. That's canon, but it makes those Schools a trap in a fight.
5. **Vita is the opposite problem at T2–T5.** Quicken heals a whole Minor (4 capacity) for 1 Focus, so a Vita caster wins duels by out-healing the damage.

### 1b. Each Null Pillar

The Pillar Null fights with its weapon and uses Pillar Effects when they're better.

| Pillar | Duel T2 | Duel T5 | Duel T8 | Party T2 | Party T5 | Party T8 |
|---|---|---|---|---|---|---|
| Saboteur (Anumis) | 38 | 54 | **93** | 44 | 86 | 72 |
| Wrangler (Mass) | 33 | 40 | 80 | 55 | 92 | 73 |
| Harrier (Omen) | 54 | 41 | 73 | 42 | 60 | 88 |
| Dervish (Motus) | 50 | 54 | 80 | 46 | 90 | 77 |
| **Medic (Vita)** | 65 | **91** | **98** | 60 | 82 | 44 |
| Commander (Aura) | 53 | 2 | 8 | 52 | 52 | 38 |
| Trapwright (Ratio) | 35 | 43 | 49 | 82 | 92 | 89 |
| Sponge (Ordo) | 65 | 71 | 75 | 60 | 81 | 56 |
| Executioner (Lux) | 11 | 18 | 22 | 38 | 90 | 39 |
| Ghost (Flux) | 46 | 61 | 58 | 50 | 92 | 29 |
| Sunderer (Nexus) | 50 | 30 | 78 | 53 | 76 | 51 |
| **Vanguard (Lex)** | 28 | 33 | 20 | 26 | **99** | **99** |

**Findings:**
1. **Nulls are much stronger than sparks once both use their real Effects.**
   - Median duel at T8: Nulls 74%, sparks 19%.
   - Median party result at T5: Nulls 88%, sparks 72%.

   The old "Sparks and Nulls are even at every tier" (Sim 4) only held because neither side used real Effects. A Null's Pillar Effects ride on top of its weapon, never Glitch, and are mostly Touch injuries with riders.
2. **The Medic out-heals everything.** Bone-Set (T4) heals a Major for 1 Focus, so a T5 Medic wins 91% of duels. Healing is priced like a cantrip.
3. **Vanguard's *The Challenge* (T4) is the strongest Effect in the game.** "Every enemy in the area must attack you, or take a Minor Composure injury." At T5 and T8 the party wins **99%** against 6 soldiers: the Vanguard soaks everything while the others kill.
4. **The Commander and the Executioner are weak in a fight.** The Commander is pure support. The Executioner's best Effects need range and hidden targets the engine can't give it.

### 1c. The wheel (§8.8): every School against every School at T5

- **Mirror matches** average 49%, as they should.
- **Breaking works, a little.** A School beats the School it breaks by an average of **10 points** more than its usual result. The size swings from −28 to +64, because School strength swamps the wheel.
- **The counterweight rule can be exploited.** "An Effect can't injure a creature who is casting its counterweight this round." A *control* caster can cast every round and never injure anyone, so it stays immune to its counterweight's injuries while its tags still land. Results:
  - Omen vs Lux: **100 / 0**.
  - Motus vs Flux: **96 / 4**.
  - Vita vs Nexus: **98 / 2**.

  **Fix:** the immunity should cut both ways. While a creature is protected by its counterweight, its own Effects can't touch that caster either. Or limit it to the round's first casting.
- **Overall strength at T5** (row average against all twelve Schools):
  - Vita 73, Omen 69, Anumis 65, Aura 65, Ratio 60;
  - Ordo 47, Motus 46, Lux 45, Flux 44, Mass 43;
  - Nexus 33, **Lex 7**.

---

## 2. Location decks, positioning and the Clash

The same fights were run with each new layer on alone, then all three together.

| T5 | Engine before | + location decks | + positioning | + the Clash | All three |
|---|---|---|---|---|---|
| Duel (Might vs Finesse) | 61 | 61 | 66 | 63 | 65 |
| Lone archer vs brute | 11 | 12 | 8 | 12 | 8 |
| Party mirror | 51 | 55 | 52 | 55 | 57 |
| Party vs 6 soldiers | 80 | 79 | 74 | 84 | 80 |
| Party vs 8 soldiers | 21 | 24 | 19 | 27 | 22 |
| Winners carrying a Major+ (party vs 6) | 10% | 10% | 10% | 11% | 12% |

**Findings:**
1. **Location decks hardly change a fight.** Cards flip only on a Major or worse, and fights end soon after the first Majors. The death spiral the rules describe (§5.6) is real but arrives too late to matter. What the decks do is make the *aftermath* hurt: the face-down Minors at the Come-Down. That's the "winner limps" the author wants, so keep them.
2. **Positioning makes being outnumbered deadlier, as the brief asks.**
   - Flanking (+1) fired 9–14 times a fight when the party faced soldiers.
   - At T2, the party vs 6 soldiers drops from 61% to 48%. At T8, from 59% to 48%.
3. **Positioning is hard on archers.** Shooting into melee (−2) and shooting while engaged (Disadvantage) fire constantly. A lone archer against a brute drops from 58% to 33% at T2. Archers need a party to hide behind, which is fine. But the −2 into melee applies to *every* shot at a foe your own Bulwark is holding, which is the archer's whole job.
   - **Suggestion:** shooting into melee is −2 only on a miss by 2 or less, which then hits the ally. Or −1.
4. **The Clash happens about once a fight** (0.7 to 1.6 times) and its six stances win about equally often (Trick slightly most). It adds a little drama and moves no balance numbers. Keep it as written.

---

## 3. Tree of Being traits

Each trait was given to a T2 or T5 duelist and played against the same duelist without it. 50 means the trait does nothing.

| Trait | T2 | T5 | Verdict |
|---|---|---|---|
| **Trample** (Hooves) | **83** | **61** | Too strong: a free extra strike whenever you move through a foe's Zone |
| Grip (Pincers) | 60 | 59 | Strong but fair |
| Fury (Fierce) | 56 | 54 | Fine |
| Bright Warning | 54 | 55 | Fine |
| Thick Hide | 53 | 52 | Small |
| Scaled / Carapace / Bark (unarmored brawler) | 60 | 60 | Fine (only when you wear no armor) |
| Natural Weapons (brawler) | 64 | 59 | Fine |
| Sturdy (+2 HP) | 48 | 50 | **Worthless:** +2 is half a Minor |
| Living Wall, Wide Eyes, Pack-Sense, Bristle | 47–53 | 48–51 | Do nothing in a duel. Even outnumbered 2 vs 3, Wide Eyes and Pack-Sense add only +1 |
| **Withdraw** (Shell) | **43** | **42** | **A trap:** +2 defense isn't worth losing your next beat |
| Flight (archer vs swordsman, who throws rocks at +0) | 13 | 41 | Strong at T5: it nearly doubles a grounded archer (23) |

**Suggestions:**
- **Trample:** once per *scene*, not once per round.
- **Sturdy:** +4 HP (a Minor's worth).
- **Withdraw:** you can't *move* on your next beat, but you can still attack.
- **Wide Eyes and Pack-Sense:** leave them alone. They're only felt in a big melee, which this sim can't fully stage.

---

## 4. A working day (Part Ten)

The party fights three times in a row, with the Come-Down, a short rest and Field Treatment in between.

| | T2 | T5 | T8 |
|---|---|---|---|
| Three fights vs **6 soldiers**: whole day won | 0% | 0.2% | 0% |
| … chance to win the *second* fight | 2% | 8% | 2% |
| Three fights vs **4 soldiers**, no consumables | 64% | 91% | 75% |
| … with chems, salves and 2 Sun-Seals | **84%** | **95%** | **85%** |

**Findings:**
1. **One even fight is a whole day.** Winning against 6 soldiers costs the party about two heroes down, and nobody wins the next fight with two. That's "combat is the last resort" working as intended. But GMs need to be told plainly: **budget one hard fight a day**, or a hard fight and two easy ones.
2. **Consumables matter more over a day than in one fight.** Across three light fights they add +4 to +20 points to finishing the day. That's where their price should be set.
3. **Field Treatment between fights changes almost nothing.** What kills the second fight is heroes who are *down*, not Minors on the ones still standing. Healing that brings a hero back from the Zero State between fights (the Medic's T6 *Up and At Them*, a Proper Treatment) is what changes a day.

---

## 5. Decisions for the author

**Big (balance):**
1. **Give every spark School a damaging Effect by T2–T3, and smooth the cliffs.**
   - Lex needs one most: e.g. T1 *Forbid* also deals a Psychic Graze, and T3 *The Edict* becomes a Psychic injury on the Zone.
   - Aura needs a T3 Spirit injury to *HP or* Composure.
2. **Bring Null Pillars and spark Schools closer.** The simplest lever is cost: a Pillar Effect that rides on a strike costs **2 Stamina** rather than 1 Focus, so it taxes the weapon economy.
3. **Healing costs more:**
   - healing a Major costs at least **3 Focus** (base plus 2 Effort);
   - healing works once per patient per round;
   - a healer can't heal themself on the same beat they're hit.
4. **The counterweight exploit:** while you are protected by your counterweight, your Effects can't harm that caster either.
5. **The Challenge** (Vanguard T4) affects one target, or the whole Zone only at T8.

**Small:**

6. **Shooting into melee:** −1, or −2 that hits the ally on a near miss.
7. **Trample** once per scene. **Sturdy** +4 HP. **Withdraw** lets you attack.
8. **Add a GM line to Part Thirteen:** one hard fight a day.

Nothing above is in the rulebook yet. These are your calls. The test bench (§6 of the Test Plan) now watches every one of these numbers.

# B.R.U.T.A.L. Playtest Sim 31: Thornhollow Burns, under v4.14

**Date:** 2026-11-14 · **Rules:** Draft v4.14 · **Method:** as in Sims 25–30. A GM (Claude) ran the same four player agents as Sim 30. They saw only the Rules Digest, the party page and their own sheet. Each started the scene from their Sim 30 Come-Down state, with no rest.

**Its job:** the first fight the party should **leave and lose**. The scene:
- **The barn** was burning: a Graze each round from round 2.
- **The hound** hunted the slowest hero carrying something.
- **Two loads:** an old badger with a broken leg and the strongbox had to be carried.
- **The way out** was open: an orchard, a one-wide hedge-tunnel and the militia at the ford.
- **Mother Silt** offered a deal: leave the box and walk.

**The foes** were all card stacks:
- Silt (veteran leader, Resolve 6);
- six cutthroats (rank-and-file, Resolve 4);
- four torch-hirelings (Resolve 2);
- a sump-hound (fanatic, Resolve 8, 12 cards).

The log is `Table_Test_Pack/gm/Sim31_rulings.md`, and the rolls are in `Sim31_rolls.log`.

## 1. What happened
- **All four chose to leave in their very first reply**, before any roll. The retreat finally read as possible.
- **Who carried what:** Tesh carried Brannoc, Kestrel the box. Harrow, on 1 Stamina with a locked leg, held the burning doorway to cover them.
- **Round 2:**
  - Wick hit a torch-bearer.
  - Tesh's Ready wrapped a cutthroat.
  - A cutthroat landed a **Critical** on Harrow; Hearth-Coat cut it to a Major.
  - Harrow Braced against Silt with his last Stamina and was **Spent**, the first time in any sim.
  - **Silt's Command** gave a cutthroat a free strike, which tied into a Clash.
  - Kestrel broke for the hedge. A parting knife's Minor became a Graze through **Wick's Mend stacked on top of her own reduction** (new in v4.14).
- **Round 3:**
  - Harrow won the held Clash. Press beat the cutthroat's Disengage, which the foe had played on its best stat at −2, the first use of the fallback.
  - **Kestrel's Overwatch and Tesh's Ready took 10 of the hound's 12 cards before it bit.**
  - Then the party came apart. Slip the Weight plus Wick's Mend took a Major on Harrow down to a Graze. **Silt's boathook then dropped him** (he was on 1 Health).
  - **Silt's Command dropped Kestrel**, who had already spent her one reduction.
  - **Tesh failed two Grief Shocks** and fell from Composure 9 to 1.
- **Round 4:**
  - Wick screamed "**TAKE IT!**" and stabilized Harrow.
  - Tesh dropped the hound, carried Brannoc to Kestrel and stabilized her.
  - A cutthroat took the box. Silt whistled her hound back: "That's the price."
- **The party lost the box. Nobody died. Brannoc lived.**
- **Fun:** Harrow 3, Kestrel 4, Wick 4, Tesh 4 (mean **3.75**). Every player called losing "**play, not failure**."

## 2. What worked

| Rule | Verdict |
|---|---|
| **The retreat** | **Fixed.** The open orchard, the lanterns at the ford and Silt's stated price made leaving the obvious choice. "Losing on terms we'd already been offered felt fair." "The strongbox for two lives." The party chose the price themselves. |
| **Spent** | **It bites.** Harrow was Spent from round 2. "Every choice became Move *or* Brace, never both." He reasoned his way to Mind stances in the Clash to dodge the Disadvantage. Harsh, but readable. |
| **Ally help is extra (v4.14)** | **It fixed the waiting healer.** Wick's Mend stacked twice, turning a Minor and a Major into Grazes. "The best moment of the fight: real teamwork." "The held Mind beat felt active rather than idle." |
| **The bill with debt** | **It lingers.** Harrow owes 9 against a 7-Stamina day, and Kestrel is 3 short. "Harsh but readable, and I like that it lingers." |
| **Deck-as-life against a monster** | **The big beast came apart in one exchange**: Overwatch plus a Ready took 10 of its 12 cards. Visible cards helped: "'no jaws, no legs' told me the hound was safe to let go." |
| **The Clash fallback** | **Used by a foe on its first chance**, and both of Harrow's picks were reasoned ("being Spent, it has to be a Mind stat"). |
| **Foe motive** | Silt wanted the box, not blood. The moment it was given up, the fight ended. |

## 3. What's still wrong

### 3.1 Two heroes dropped in one round (3 of 4)
Four attacks went at Harrow and three at Kestrel. After each hero's one reduction and one active defense, everything else hit **Guard**, and a hit on Guard is a sure hit. Kestrel: "one reduction and one active defense against three attacks." It was "sudden, not unfair" (Wick), but sharp. **Options:**
- (a) **A second active defense a round** when three or more foes attack you, or when you're flanked by three.
- (b) **Ganging up** gives the attackers Advantage, but each attacker after the second is at −2 (crowding).
- (c) Leave it, because it makes the chokepoint matter. Kestrel: "My own mistake: I stopped at the hedge mouth instead of going into the one-wide tunnel."

### 3.2 Leaders' extra attacks are invisible (Kestrel)
"I didn't know Silt could **Command** a free strike. Being killed by an attack I couldn't count against is the one thing that felt unfair." **Fix:** a Command-type card is always visible ("a commander's voice"), and the digest says that leaders can give their crew extra actions.

### 3.3 Spent's hidden Disadvantage on defense (Harrow)
A Might-armor active defense is a Body roll, so while Spent it rolls at Disadvantage. That's what dropped Harrow, and "the digest never spells it out." **Options:**
- active defenses roll normally while Spent: "they're free, and they're the last thing a drained character has";
- or say it plainly in the Spent bullet.

### 3.4 Second Wind gave nothing (Harrow)
His only once-per-scene ability spent at the time was **Hearth-Coat**, a Being trait, not a Technique. "A Major landed and the rule just didn't apply." **Fix:** Second Wind restores a once-per-scene **trait or Technique**. If none is spent, you get 1 energy back.

### 3.5 Grief Shocks stack (Tesh)
Two allies fell in one round, so Tesh rolled two Grief Shocks and went from 9 to 1 Composure "without a blade touching" him. "Thematically right, but it stacks." **Options:**
- one Shock of each type a round;
- or the second Shock of a round is only a Graze.

### 3.6 Healing can't touch the bill (Wick)
"The bill is what actually hurt my friends." **Option:** after the fight, **Field Treatment** (a kit and an hour) also cuts a patient's owed energy by 2, or a healer may pay up to 2 of an ally's owed Stamina from their own Focus.

### 3.7 Smaller findings
- **Health notation** (Harrow, and the GM): "HP 9/13" read as current out of max when 9 was the *reduced* max. Both of us missed that his Major took him to 1/1. **Sheet fix:** "Health 9 (max 9 now; 13 unwounded)."
- **Cap debt at one day's pool?** (Harrow). The fire's environmental Graze adding owed Stamina felt like "double-dipping."
- **Downed allies:** a stabilized ally can still be hit. Wick proposed that finishing a downed foe takes a deliberate Body beat, so cruelty is a choice.
- **Keep Your Distance** belongs on the bow's gear line, not only under Positioning (Kestrel forgot it). The same goes for every gear-granted action.
- **Debt off your next rest:** these are raw tokens, taken from what the rest restores (answering Kestrel).
- **Pay:** Brannoc paid them. It was in his lap, and he lived.

## 4. GM errors and gaps

**GM errors:**
- **Harrow's Health:** I let his Major read as 5/5, not 1/1, for a round. I caught it at the start of round 3.
- **Owed Focus:** Composure injuries owe **Focus**. I left Tesh's Grief Minors' 4 F off his bill (he ends at F 1).
- **Star miscount:** I credited Tesh with two Stars; he had one.

**Gaps:**
- **Spent and a locked leg:** ruled you can still Move, but only half a Zone.
- **Carrying by size:** ruled you can carry a smaller creature alone; one your size needs Might 5+; a bigger one needs two carriers.
- **A Spent hero in a tied Clash:** ruled the Stamina goes on the bill.
- **Attacking while locked in a held Clash:** ruled the Clash is the exchange.
- **Mend as a reduction** costs the patient no Stamina.
- **The shakes:** they can't take you below 1 Composure.
- **A hit on a stabilized downed hero:** restarts the count? This is still open.
- **One chain holds one creature.**

## 5. Recommended next changes (for the author)
1. **Make extra attacks visible:** Command-type cards are public, and the digest says so (§3.2).
2. **Spent:** decide whether active defenses roll normally, and say it in the digest either way (§3.3).
3. **Second Wind:** a trait or Technique, or else 1 energy (§3.4).
4. **Grief stacking:** one Shock of each type a round (§3.5).
5. **Ganging up:** decide between (a), (b) and (c) (§3.1).
6. **The healer and the bill:** Field Treatment cuts owed energy (§3.6).
7. **Clerical:**
   - the Health notation on sheets;
   - gear-granted actions on gear lines;
   - the shakes floor at 1;
   - Mend costs the patient nothing;
   - carrying by size;
   - Spent with a locked leg;
   - downed-hero hits.
8. **Next test:** the long view. Run a **5-session campaign sim** to check growth pacing (Stars and Painful Lessons per session) and multi-day energy debt. Or a **boss fight**, since bosses are still on Health and untested under the new rules.

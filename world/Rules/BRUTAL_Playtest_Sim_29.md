# B.R.U.T.A.L. Playtest Sim 29: Night Rain on the Hollin Road, under v4.11

**Date:** 2026-11-13 · **Rules:** Draft v4.11 (with the Sim 28 patches) · **Method:** as in Sims 25–28. A GM (Claude) ran four player agents, who could read only the Rules Digest, the party page and their own sheet.

**The scene:** a night ambush in the rain, Chaos 4, on open road with a flooded ditch and a hedge-gap. The foes were five Weir-Rats:
- three stoat cutthroats (Health 13, Nerve 11, Parry blades);
- a badger bruiser (Health 18, ringmail Guard 9);
- a weasel leader with a heavy crossbow (Health 14, Nerve 8, a Medium Anchor).

**Its job** (Sim 28 §5.6) was to finally test, in play:
- the bill at the Come-Down;
- the intercept Ready;
- Painful Lessons;
- planted plate;
- ally React Effects;
- one mover per shooter.

The full log is `Table_Test_Pack/gm/Sim29_rulings.md`, and every roll is in `Sim29_rolls.log` (98 rolls).

## 1. What happened
- **Seven rounds:** six of fighting and one of triage. It was the longest fight in these tests and the first the party had to grind.
- **Heroes hurt:** every hero but Tesh took hits:
  - Harrow: 2 Minors, a Major Mended to a Minor, and a lost Clash;
  - Kestrel: 3 Minors, all reduced to Grazes;
  - Wick: 3 Minors.
- **Foes down:**
  - **C1:** dropped by Harrow; Wick stabilized him mid-fight.
  - **The leader:** dropped by Kestrel; Wick stabilized him at 2 rounds left.
  - **C2:** a Critical put her face-down in the flooded ditch (a −2 a round count); Wick reached her at 4.
  - **C3:** yielded after a failed Nerve check. Harrow's Leverage had thrown him into the ditch, and then Kestrel shot him.
  - **The badger:** dropped by Harrow's Critical; Tesh stabilized him.
- **Nobody died, on either side.** That makes 13 foes spared in a row across Sims 27–29.
- **Fun (mean of 4):** 4.0 (4 / 4 / 4 / 4). That's the highest fight score since Sim 26, and every player gave the same score.

## 2. What the test confirmed

| Rule | Verdict | Players |
|---|---|---|
| **The bill at the Come-Down** | **Works.** All four called it fair and preferred it to paying at the hit. "I could keep healing all fight." "Watching the owed tokens grow… drove real choices." Two heroes ended at 0 Stamina and one at 2: "the fight cost me something." | 4 of 4 |
| **The intercept Ready** | **Works.** It fired twice and protected Wick and Harrow. "Strong but fair… made me feel like a tank." Firing **before** the roll is correct (the GM's narration was loose). | 3 of 3 who commented |
| **Planted plate** | **Works, maybe too well.** "It decided my whole fight. I never moved once." It suits a slow guardian, but such a guardian can't go to anyone. | Tesh |
| **Ally React Effects** | **Fixed the waiting healer.** Wick Mended twice and still had Thick Skin ready. The Mind-beat cost was "felt". | Wick |
| **One mover per shooter** | **Works.** "One stoat got through once, one flinched, which felt right." The archer's limit became her Stamina, not a wall of flinches. | Kestrel |
| **The dying countdown** | **The fallen are the objective.** Three counts at once (4, 6, and 6 in deep water) gave Wick "a real decision." The quarter shout landed. | 4 of 4 |
| **Painful Lessons** | **Mixed.** "A consolation that grows into a reward." Harrow: when a natural 1 still hits, it "felt like a joke". | 2 of 2 |
| **Nerve check** | **The first failure ever rolled** (C3, 9 vs 11). It ended his fight cleanly. | — |
| **The Clash** | **The first one ever rolled.** "Clear, fun because of the tension," but Press with your best stat is the obvious pick. | Harrow |

## 3. What's still wrong

### 3.1 Foes won't quit (the biggest finding)
The fight went to the last foe standing. Two Shocks were failed and C3 failed a Nerve check, yet the badger fought on, grappled, one-armed and at 6 of 18 Health, with his leader dying and two friends down. The problems:
- **A rank-and-file foe at Composure 12, with last legs at 3, needs three failed Shocks to break.**
- **Nerve 8 with a Medium Anchor can't be failed** (the leader: d12 + 8 vs 8).

Harrow: "they held one or two rounds too long." The GM wanted them to yield by round 4.

**Options:**
1. **Last legs at ½ Composure for rank-and-file** (¼ stays for veterans).
2. **A failed Shock costs a Nerve check** on top of the Composure loss.
3. **"Leader down" is an automatic last-legs trigger** for hirelings and rank-and-file.
4. **No Anchor on the Nerve check**, or veterans at Nerve 10.

*My pick: 3 plus 4. It's simple, it reads true, and it keeps Nerve meaningful.*

### 3.2 Light armor stacks three reductions
Kestrel turned every Minor into a Graze (Roll With It, Weatherproof, Mirror-Flash), so "I never took a real wound… that may be too easy." The rule is one reduction per hit, but a light-armored character has a different reduction for each hit. **Option:** Covering traits and armor reductions share a once-a-round limit, or a reduction used this round can't be used again until the next.

### 3.3 Parry cancels earned Advantage every round
Harrow's Advantage (from the foe's miss, and later Off-Balance) was cancelled by the stoat's Parry blade every round. "I missed the same stoat twice on straight rolls." **Options:** a Heavy weapon ignores Parry, or Parry applies only to the first attack each round *from that attacker*. (It currently counts attacks from anyone.)

### 3.4 Going broke has no teeth
The bill stops at 0, so "there's no real threat of going into debt" (Kestrel). **Option:** any bill left after you hit 0 becomes a **Fatigue** level (Disadvantage on the next day's first check of that pool), or it carries to the next rest's recovery.

### 3.5 Reaction timing when several hits land at once
Three heroes were hit at once, and their reactions collided. Wick's Mend went to a hit Harrow had already reduced. **Wick's fix:** whoever is hit picks their own reducer first; then the healer picks from the hits nobody has reduced. Put it on the GM tracker.

### 3.6 "Your next Mind beat" is unclear (2 of 4)
A React late in round 2 ate Wick's round-3 Mind beat. **Wording:** "uses your Mind beat this round if it's unspent; otherwise next round's."

### 3.7 Smaller findings
- **The bill and the energy pool are two shrinking numbers** (Harrow: "fiddly"). The sheet needs an "after the Come-Down" line (Wick).
- **Stabilizing is pricey for a healer:** three stabilizes cost Wick 6 energy. A field kit could make it 1 energy.
- **Painful Lesson on a natural 1 that still hits:** award it only when the roll fails (Harrow).
- **Shield-Kin breaking only after your own turn:** a slow tank attacks late almost for free (Tesh). That's probably intended. Watch it.
- **The Clash stances:** a fighter picks Press with their best stat every time. Consider stances that read the foe's stance (rock-paper-scissors) rather than stat picks.

## 4. GM errors and gaps
**GM errors:**
- **Rain vs Weatherproof:** in round 1 I ruled that Weatherproof means rain doesn't trouble Kestrel, then applied rain Disadvantage to her bow in round 5. (The result didn't change: the roll was straight either way.)
- **A tied grab:** I ruled that margin 0 on Tesh's re-grab did nothing. The digest says margin 0 is a **Clash**. Tesh caught it.
- **The re-grab's cost:** a Grab costs 1 S, so Tesh ends at S 2, not 3.
- **A forgotten Adrenaline Shock:** I nearly skipped Harrow's on his maul (caught and re-rolled; logged in round 2).
- **The intercept narration:** "triggered, but he missed" should have been "fired; you take the attack; it missed you."

**Gaps, for the book or the digest:**
- **Grapple upkeep:** holding is free; a held foe can break free (Might vs the holder's Might or Fortitude) or attack only the holder; stepping away releases the hold. Also: can a chain re-Wrap with a strike instead of a 1 S Grab?
- **Margin 0 on a non-damage action** (a Grab, a shove, an Effect): Clash, or nothing?
- **Is an involuntary push a "Move"** for Brace or planted plate? (Ruled no.)
- **A Leverage or shove into deep water:** what's the hazard?
- **Does "the next hit on Harrow is +1 tier"** (from a lost Clash) expire? It hung for three rounds.
- **The tracker needs:**
  - an "Adrenaline Shock pending" box;
  - an "owed after the Come-Down" column;
  - the one-injury-at-a-time reaction order.

## 5. Recommended next changes (for the author)
1. **Make foes quit:** "leader down" automatically puts hirelings and rank-and-file on their last legs, and no Anchor on the Nerve check (§3.1).
2. **Light armor:** cap the stacked reductions (§3.2).
3. **Parry:** first attack each round *from that attacker*, or Heavy weapons ignore it (§3.3).
4. **Debt past 0:** a Fatigue consequence (§3.4).
5. **Clerical:**
   - reaction order on simultaneous hits;
   - "Mind beat this round, or next";
   - grapple upkeep and the margin-0 rule for non-damage actions;
   - the Painful Lesson trigger only on a failed roll;
   - the tracker additions.
6. **Later (the author's note):** look at the deck-as-life foe system. It could replace Composure counting for mooks altogether, which is the root of §3.1.
7. **Next test:** a fight where the party is outnumbered and must **retreat**. It would test debt past 0, foes that quit when a leader falls, and a running fight.

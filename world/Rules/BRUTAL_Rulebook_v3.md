# B.R.U.T.A.L.

### The Shatterlands Roleplaying Game: Core Rulebook (Draft v5.2)

*Bodies, Resources, Under Tension, Always Leaking.*

> **About this draft.** This rulebook is built from the author's B.R.U.T.A.L. Engine notes and the decisions logged in `BRUTAL_Engine_Review.md`. Rules marked **◆ Draft** were written to fill gaps the notes left open. They need the author's sign-off. Everything else is the author's design, restated for play.
>
> **v3.1 (2026-11-01):** Body and Mind now mean the same thing in the rules and the lore. Body: Mass, Ordo, Flux, Motus, Vita, Nexus (and their stats). Mind: Ratio, Anumis, Omen, Lux, Aura, Lex.
>
> **v3 (2026-11-01): one casting system for both paths.** Sparks and Nulls are both casters. Each learns Effects from a School, casts them with **Effort** (Focus: precision) and **Power** (Stamina: force), and carries a matching risk: Chaos and blowout for sparks, the Hollow and Unmooring for Nulls. Part Eight, Part Nine and Appendices B and C were rewritten; see the end of Appendix E.
>
> **v2.1 (2026-11-01):** muskets confirmed; the Anomaly costs, the blowout trigger, the Null's defense against magic and the Sunderer were retuned after Playtest Sim 3. See the end of Appendix E.
>
> **What changed in v2 (2026-11-01).** v2 brings the rules into line with the canon as it stood at the end of the first novel draft, and adopts the playtest fixes. Every change is listed in **Appendix E**. In short:
> - **The Powers:** the new wheel, the counterweights, the kingdom partners and the twelve primes (`claude/The_Twelve_Powers_Canon.md`).
> - **Nulls don't dampen magic.** The Null Path was rebuilt around "nothing to grip".
> - **Blowouts:** the author's 2026-10-31 ruling (random, many times stronger, never the same twice).
> - **Combat:** the fixes from Playtest Sims 1 and 2 (capacity 3/6/10, now 4/8/12 in v3.6; Desperate Strike, Defensive Collapse, and the heavy-gear fix).
> - **Language:** modern-sounding names were replaced with words a person of 1650 would use.
>
> **Canon.** The novel *The Write Wager* is canon. The game is set in Ostraka in the years around 1650 A.W. Ordinary people know the twelve Powers, the flows, the moons and Shadowfall. They do **not** know about dragons, the Magistars or what the Groves really are. GM-only material is marked **GM**.

---

## Part One: The Core Roll

### 1.1 What you need

- **d12s.** Several per player. Everything is rolled on a d12.
- **Energy tokens or cards.** Two colors: Stamina (S) and Focus (F). Each player needs about 30 of each.
- **The Body deck** of 12 location cards (§5.6). Composure injuries use types instead (§6.1).
- **A Chaos die:** one d12, set aside for the GM.
- A character sheet and a map divided into **Zones**.

### 1.2 The single roll

Every contested moment in the game is settled by **one opposed roll**: a sword stroke, an argument, a chase across rooftops, a lie told to a customs clerk.

> **Attacker:** 1d12 + Stat + Weapon Value
> **Defender:** 1d12 + Stat + Armor Value
> **Attacker's total − Defender's total = Net Margin**

- **The stat** comes from your gear. Every weapon belongs to one stat's weapon group, and every armor to one stat's armor type (§12). Swing a greatsword and you roll Might. Wear full plate and you defend with Endurance.
- **Weapon Value and Armor Value** add to the roll and nothing else. A bigger weapon makes a high margin more likely, and with it a worse injury. Heavier armor makes "no injury" more likely. Gear never adds or subtracts damage directly.
- **Without gear,** the GM names the stat that fits the approach and the value is +0.

**Active defense and Guard** *(v3.4)*. You don't roll against every attack.
- **Several strikes, one defense** *(v3.8)*. When one attack makes several strikes at the same foe (a Flurry, *Savage*, *Death of a Thousand*), the foe defends **once**: one roll or its Guard, and that total stands against every strike.
- Each round you have **one active defense**: a rolled defense, as above.
- Every other attack that round hits your **Guard**: **your defense stat + Armor Value**, with no die.
- **You choose.** When an attack comes at you, decide **before the attacker rolls** whether to spend an active defense on it or take it on your Guard. Save the roll for the blow that matters.
- **A hit on your Guard is a sure hit; your armor decides how bad** *(v4.11, author's ruling)*. Against your Guard, the attacker's own die is close to the damage: an equal foe almost never misses, and averages a Major. That's the price of letting a blow through. **Heavy armor** makes the Guard worth taking; in leathers, letting someone hit you should hurt.
- **More active defenses** come from your Defense Calling: **one more at Rank 2** and **another at Rank 4** (§11.4), except in Heavy armor (§12.1). Some abilities give more.
- **Defense edges work on your Guard too.** Anything that puts an attack on you at Disadvantage (cover, *Turtle*, *Dodge*) works whether you roll or take it on your Guard: the attacker rolls with Disadvantage either way.

*Why: fewer dice, and crowds become dangerous. Four foes on one hero means one roll and three hits on the Guard (Playtest Sim 7).*

### 1.3 Reading the Net Margin

| Net Margin | Result |
|---|---|
| **Below 0** | The defender wins. A parry, a dodge, a lie that doesn't land. Nothing happens to them. |
| **Exactly 0** | **Clash.** The two sides lock together (§5.8). |
| **1 or more** | The attacker wins. The margin sets the severity of the injury (§5.4). |

Damage isn't rolled. The margin **is** the damage.

### 1.4 Unopposed checks ◆ Draft

When nobody pushes back (climbing a cliff, reading a cipher, steering a barge through rapids), roll **1d12 + Stat + Tool Value** against a Difficulty:

| Difficulty | Target |
|---|---|
| Easy | 8 |
| Standard | 11 |
| Hard | 14 |
| Extreme | 17 |
| Legendary | 20 |

The margin works the same way as in a contest. A margin of 1–2 is a partial success (you do it, at a cost). A margin of 7 or more is an exceptional success.

**Any stat, if you can say how** *(v5.1, author's ruling)*. There are no skill ranks. **Say how you're doing it, and the stat follows the method.**

- **Getting answers out of a prisoner:**
  - **Might:** pain, or the threat of it.
  - **Logic:** catching the lie in his story.
  - **Charm:** making him want to tell you.
  - **Intuition:** reading the flinch.
  - **Knowledge:** naming his guild, his family, his debts.
- **The GM sets the Difficulty by how well the method fits.** A clever approach can lower it, a stretch raises it, and nonsense simply doesn't work.
- **Advantage comes from who you are:** your Upbringing tag, a Being trait, a Calling's Edge.
- **The method has consequences.** Each stat's pressure deals its own Composure type (§6.2): Might brings Fear, Logic brings Doubt. *How* you broke him shapes what he does next.

### 1.5 Advantage and Disadvantage

- **Advantage:** roll 2d12 and keep the higher.
- **Disadvantage:** roll 2d12 and keep the lower.
- **They never stack.** You have Advantage or you don't. Three reasons to have it are still one Advantage.
- **They cancel.** Any Advantage and any Disadvantage on the same roll, however many of each, make a straight roll.
- **Defending.** Advantage "on your defense" means the attacker rolls with Disadvantage, and Disadvantage on your defense means the attacker rolls with Advantage. That way it works on a rolled defense and on your Guard alike (§1.2).

**Every edge is Advantage; every handicap is Disadvantage** *(v4.0)*. No ability, trait, Effect, draught, status or situation adds or subtracts a number to a roll, a defense, a derived stat or your health. Numbers come from only three places:
- your **stats**;
- your **gear's values** (Weapon, Armor, Anchor, Tool, Hull);
- the **tokens you spend** in the moment (Effort and Power on a working, §8.2).

Abilities are **tools**: things you can do that others can't, reactions that save you when it goes wrong, and Advantage or Disadvantage where a knack or a handicap applies.

### 1.6 Natural results

- **Natural 12:** a **Star** if the roll succeeds (§11).
- **Natural 1:** a **Painful Lesson** if the roll **failed** and you survive the scene: a growth pip, like a Star (§11).
- **A Chaos match:** on a roll that uses a Power, a natural result that matches the Chaos Number can trigger a Glitch (§7.3).

---

## Part Two: The Chassis

### 2.1 The V12 scale

Every character has twelve stats rated from 1 to 12 *(v5.1: the author's definitions)*.

| Rating | What it means |
|---|---|
| **1** | The bare minimum to have the stat at all |
| **2** | Poor or weak, a real lack (an atrophied muscle) |
| **3** | You have it, with no skill in it: the everyday villager |
| **4** | Noticeable. A natural who uses it well: the one who always solves the puzzle, or is just faster than everyone |
| **5** | Practiced. Self-taught or self-made: an expert |
| **6** | Trained to mastery: the great leaders who wield power across the world |
| **7–12** | The stuff of stories, rising to divine intervention |

An everyday villager is all **3s** (36 points). A starting hero has **48**, with stats from 2 to 6: **no stat starts above 6**. A veteran reaches about 60, with one or two stats at 8–9; 10 and above is legend.

### 2.2 Body and Mind

| Body (Physical Hardware) | Mind (Cognitive Protocols) |
|---|---|
| **Might:** force, mass, raw strength | **Knowledge:** stored facts, recall, lore |
| **Endurance:** attrition, holding, shielding | **Logic:** calculation, structure, engineering |
| **Finesse:** precision, sabotage, sleight | **Awareness:** perception, overwatch, aim |
| **Reflex:** speed, reaction, skirmish | **Intuition:** instinct, luck, pattern-sense |
| **Vitality:** biology, recovery, life force | **Charm:** influence, presence, resonance |
| **Fortitude:** survival, stance, lockdown | **Willpower:** resolve, authority, grit |

> **Body and Mind are the same split as the Powers** *(v3.1, author 2026-11-01: the lore was re-sorted to match)*. Each stat is one Power's attribute. **Body** stats belong to the Body Powers (Might: Mass, Endurance: Ordo, Finesse: Flux, Reflex: Motus, Vitality: Vita, Fortitude: Nexus), the Powers of matter. **Mind** stats belong to the Mind Powers (Logic: Ratio, Knowledge: Anumis, Intuition: Omen, Awareness: Lux, Charm: Aura, Willpower: Lex), the Powers of meaning. Strength, Dexterity and Constitution are Body attributes; Intelligence, Wisdom and Charisma are Mind. Each Kingdom's pair is one of each.

### 2.3 Derived stats

Every derived stat uses three stats in a **2 : 1** mix of Body and Mind *(rebuilt in v4.2, Playtest Sim 22)*. Three rules hold the table together:
- **Every stat feeds exactly two derived stats.**
- **No two stats share a derived stat more than once.** All 24 pairings are different.
- **Every stat feeds one pool and one sense.** The four pools (Health, Composure, Stamina, Focus) are what you spend and what you lose. The four senses (Perception, Speed, Stealth, Balance) are how you move through a scene. No stat feeds two pools.

**Health is fixed at creation** *(v4.0)*. Your body is your body. Raising Vitality, Fortitude or Intuition later doesn't raise your HP: nobody trains to take more stab wounds. You get harder to kill through **tools** (reactions that turn a blow, armor, *Unbroken*, *Shrug It Off*), not more meat. The other derived stats follow your stats as they grow.

| Derived | Formula | Use |
|---|---|---|
| **Health (HP)** | Vitality + Fortitude + Intuition, **set at creation** | Physical injury capacity. Instinct and luck keep you alive |
| **Composure (CMP)** | Willpower + Awareness + Endurance | Mental trauma capacity. You can't be spooked by what you saw coming |
| **Stamina (S)** | Might + Reflex + Charm | Maximum physical resource pool |
| **Focus (F)** | Logic + Knowledge + Finesse | Maximum mental resource pool. Precision is focus |
| **Perception** | Awareness + Intuition + Finesse | Declaration order. 14+ spots environmental tags for free |
| **Speed** | Reflex + Vitality + Logic | Resolution order, how far a Move takes you, your **Dodge** against Areas, traps and blasts, and chases (§5.7). A quick body and a quick read |
| **Stealth** | Knowledge + Charm + Endurance | Opposes Perception to stay unseen. Knowing the routine, blending in, patience |
| **Balance** | Might + Fortitude + Willpower | Your **Footing** against shoves, pulls, Prone and Off-Balance. You won't be moved |

**Senses in a roll** *(v4.5)*. A sense adds three stats, so it's used at **half** (round down) when it meets a die:
- **A roll against your sense** must beat its **guard: half the sense + 5**. Speed's guard is your **Dodge**; Balance's is your **Footing**. *(Speed 15 gives Dodge 12; Speed 21 gives Dodge 15, about what an active defense averages.)*
- **When you roll a sense** (a chase, hiding, a search), roll d12 + half the sense against the other side's guard, or against a Difficulty.
- Turn order and declaration order still use the full sense.

### 2.4 Energy: your day's Stamina and Focus ◆ rewritten in v4.4

Stamina and Focus are tracked as tokens (or cards). Each is **the energy you have for the whole day**, from waking to sleeping.

- **Your energy:** your **Stamina minus the Holding Fees on your physical gear**, and your **Focus minus the fees on your mental gear**, both less any **Doubling Fee** (Part Three, v4.10). Never less than 4. Your loadout is the energy you spend just carrying your gear, staying alert and getting through the day; the rest is yours for the moments that matter.
- **What's free:** moving, a **basic strike** with your weapon, and your **active defenses**. You can always swing a sword and guard yourself.
- **What costs energy:** anything beyond the basics. Calling **Techniques** and Reactions, **workings** (a spark's Effects, a Null's Pillar Effects), a **Flurry's second strike**, social attacks, and other special actions. Each shows its cost. A Technique is paid from the pool of what it does: bodies cost Stamina, minds cost Focus (Appendix D, v4.10).
- **No refresh in a fight.** What you spend is spent.
- **Recovery is simple:**
  - an hour's rest restores **a quarter** of each pool;
  - a night's rest restores **all of it**, shredded tokens too.
  - rest brings back lost Health and Composure the same way, but never capacity lost to injuries (§10.3, v4.7).

  Restoring items and skills (Vigor Salts, Mind-Balm, a Commander's *Rally*) are worth their price.
- **Shredded tokens** (§5.4) are energy lost for the day. **Adrenaline runs up the bill and the Come-Down collects it** *(v4.11, author's ruling)*: in the fight, a hit only adds tokens to what you owe; you pay them all when the fighting stops (§10.1). The day still costs what it costs; the fight just doesn't spiral on every scratch.
- **Running on empty:** with a pool at 0 you can still move, swing and guard, but your rolls that pool would pay for are at Disadvantage: Stamina for Body rolls, Focus for Mind rolls.

Physical gear charges its Holding Fee to Stamina. Mental gear charges its fee to Focus.

*v4.4, the author's design (Playtest Sim 23): fights are draining and deadly back to back. One hard fight can empty a party; a second the same day is a gamble.*

---

## Part Three: Making a Character ◆ rewritten in v5.1

*The author's design: you build an animal, rung by rung, the way the Quickening of the Wild grew every people out of beasts; then you choose how you were raised, how you fight, and what Power you carry.*

| # | Step | What you pick | Stat |
|---|---|---|---|
| 1 | **Kingdom** | 1 of 6 | Sets your base array (38) |
| 2–7 | **The Ladder of Being** | 6 rungs, alternating Body and Mind, 6 options each | +1 at each rung (6) |
| 8 | **Upbringing** (your Defense Calling) | 1 of 12 | +1 |
| 9 | **Training** (your Offense Calling) | 1 of 12 | +1 |
| 10 | **Power** (your School or Pillar, at T2) | 1 of 12, spark or Null | +1 |
| 11 | **Second Power** (a second track of the same kind, at T1) | 1 of 12 | +1 |

**That's 10 stat points on a base of 38, so 48.** The Verb Ring, Crew Role (moved to the ship rules) and the separate Loadout step are gone. Your gear comes from your picks.

> **Quick build** *(v5.1, author's ruling)*: skip steps 1–7. Pick one of the **36 ready-made peoples** in §4.4 (bear-kin, raccoon-kin, owl-kin, oak-folk...): its Kingdom and whole Ladder are already chosen, with the stats worked out (44 points). Then make your four Life picks (steps 8–11), put their four points, and you're done. A ready-made people is exactly what you'd get building it rung by rung, so you can swap one rung if your animal needs it.

### The cap is built in
- **The ladder** raises each stat at most once, because every stat appears on exactly one rung.
- **The four Life points** go on **four different stats, none of them above 6 afterward**. The point isn't tied to the option you picked, so it never limits which Calling or Power you take.
- So **no stat starts above 6 (mastery) or below 2.** Nobody needs to check.
- **The Doubling Fee** still prices specialists whose weapon, armor, Path, Prop and Anchor stack on one stat.

### Step 1: Kingdom
Every Kingdom has the same shape:
- **its pair stats at 5**, a gift of the Kingdom: practiced from birth;
- **their counterweights at 2**;
- **everything else at 3**.

The pair and its counterweights always share a classic attribute, so two of your rungs become a dilemma: **push the 5 to 6 (mastery), or patch the 2 to 3.**

| Kingdom | Strong (5) | Weak (2) | Your dilemma rungs | Feature |
|---|---|---|---|---|
| Mammal | Might, Knowledge | Endurance, Logic | Order, Temperament | *Hearth-Kin* |
| Insect | Endurance, Logic | Might, Knowledge | Order, Temperament | *Six-Legged Stance* |
| Reptile | Fortitude, Willpower | Vitality, Charm | Genus, Species | *Cold Blood* |
| Plant | Vitality, Charm | Fortitude, Willpower | Genus, Species | *Rooted* |
| Aquatic | Reflex, Intuition | Finesse, Awareness | Variant, Family | *Water-Born* |
| Avian | Finesse, Awareness | Reflex, Intuition | Variant, Family | *The Truth Geas* |

**Kingdom features** (every member has them):

| Kingdom | Feature | Effect |
|---|---|---|
| Mammal | **Hearth-Kin** | Once per scene, Advantage on a check to help an ally who shares your Zone. |
| Reptile | **Cold Blood** | Ignore one [FATIGUED] or [STIFF] each scene. |
| Aquatic | **Water-Born** | Hold your breath for an hour; swimming costs no extra Move. |
| Avian | **The Truth Geas** | You **cannot lie**, and the whispers (which are lies) find no grip on you: Advantage on defense against them. You may mislead with technical truths, if you were taught the art. |
| Insect | **Six-Legged Stance** | You can't be knocked down, and you carry twice the load before [FATIGUED]. |
| Plant | **Rooted** | Once per scene, you can't be moved against your will for a round. |

### Steps 2–7: the Ladder of Being

The options and traits for every Kingdom are in **Part Four**.

| Rung | Half | Classic | Its pair | What it decides |
|---|---|---|---|---|
| **Order** | Body | Strength | Might / Endurance | Body plan and bulk: built for power, or built to last |
| **Family** | Mind | Wisdom | Awareness / Intuition | Your senses, and **who your people are** |
| **Genus** | Body | Constitution | Fortitude / Vitality | Your covering: hard armor, or living toughness |
| **Species** | Mind | Charisma | Charm / Willpower | Your instinct: the pack and the display, or the territory and the will |
| **Variant** | Body | Dexterity | Finesse / Reflex | Limbs and gait: clever claws, or quick feet |
| **Temperament** | Mind | Intelligence | Knowledge / Logic | The mind at your core: what you know, or how you reason |

- **Each rung's 6 options** are 3 for each stat of its pair. Your pick raises its stat by 1 and gives its trait.
- **Only Family narrows:** its options depend on your Order. Everything else is one table per Kingdom (Genus, Species, Variant) or one table for everyone (Temperament).
- **Your Order and Family name your people** (bear-kin, monitor-kin, falcon). The other four rungs say what kind of bear you are.
- **Health** is still fixed at creation, as Vitality + Fortitude + Intuition. Most heroes come out at **10–14**.

---

### Steps 8–11: the Life picks

Each pick gives its **track**, its **gear** and **+1 to a stat** (four different stats in all, none above 6).

**8. Upbringing: your Defense Calling (T2), its armor, and a tag**

The armor's **weight is fixed** (L Light +1, M Medium +2, H Heavy +3; §12.1–12.2). Its stat is the Calling's.

| Upbringing | Defense Calling | Armor | Tag (Advantage on non-combat checks where it plainly applies) |
|---|---|---|---|
| Laborer | the Anchor (Might) | Band, scale or ringmail (M) | [HAULING] |
| Soldier | the Bulwark (Endurance) | Full plate (H) | [DRILL] |
| Smuggler | the Shade (Finesse) | Camouflage (L) | [CONTRABAND] |
| Courier | the Dodger (Reflex) | Clothing (L) | [ROUTES] |
| Herbalist | the Hide (Vitality) | Organic armor (M) | [REMEDIES] |
| Forge-Hand | the Furnace-Hand (Fortitude) | Forge leathers (M) | [FURNACE] |
| Surveyor | the Ward-Cloak (Knowledge) | Warded robes (L) | [SURVEY] |
| Artificer | the Reckoner (Logic) | Chainmail (M) | [MACHINES] |
| Scout | the Watcher (Awareness) | Leather and hides (L) | [WILDS] |
| Drifter | the Hunch (Intuition) | Spirit wards (L) | [ROADS] |
| Courtier | the Peacock (Charm) | Ornate attire (L) | [SOCIETY] |
| Penitent | the Penitent (Willpower) | Reinforced plate and chains (H) | [DEVOTION] |

**9. Training: your Offense Calling (T2) and its weapon.** Pick **melee or ranged**; the weight comes with the weapon (§12.2). A pair (dual knives, twin blades) is one weapon and one job.

| Training | Offense Calling | Melee | Ranged |
|---|---|---|---|
| Breaker | Might | Heavy bludgeon or greatsword (H) | Heavy crossbow (H) |
| Pike | Endurance | Shield and polearm (H) | Fire-pots (H) |
| Duelist | Finesse | Dueling blade (M) | Hand crossbow or darts (L) |
| Knife-Dancer | Reflex | Dual knives (L) | Throwing knives (L) |
| Ravager | Vitality | Natural weapons or bone-gauntlets (L) | Alchemic grenades (M) |
| Chain-Fist | Fortitude | Fist and chain (M) | Returning projectiles (M) |
| Aether-Blade | Knowledge | Aether-blade or spark-rod (M) | Thrown spears or clockwork (M) |
| Surgeon | Logic | Precision tools and surgical blades (L) | Nets, bolas, impact spears (L) |
| Hunter | Awareness | Hook or axe (M) | Bow (M) |
| Whirlwind | Intuition | Flail or morning star (M) | Boomerang or chakram (L) |
| Gallant | Charm | Whip or scepter (L) | Musket or hand-cannon (H) |
| Headsman | Willpower | Executioner's cleaver or censer (H) | Fire-arrows (H) |

**10–11. Power and Second Power:** below.

**Ranks and tiers.** A Calling (or School, or Pillar) is a track of **tiers 1–12**. It gains a **rank** at T2, T5, T8 and T11, so **Rank 1 is T2**: you start every track you pick here at Rank 1 (the second Power at T1, before its first rank).

---

#### Power and Second Power (steps 10–11)

Choose **one** Power: any of the twelve, as a spark or a Null *(v5.1, author's ruling: any Power, whatever your Kingdom)*. It comes with its **focus**: a spark's prime-metal charm (§12.3), or a Null's core-strap (§9.4). A focus is **Light, has no fee and takes no slot**. You don't need it in hand to cast: it's your tell made solid, a keepsake the GM can hang a story on. One focus, even with a second Power. **+1 to any stat** (the Life points, below).

In Ostraka **everyone is either a spark or a Null**, about half and half. There is no third kind.

**A School (the spark).** You carry a spark of one Power: a gift, a hunger and a danger. You cast **Effects** that bend your Power (Part Eight). Pick a School; its governing stat is set (see the table below). You start at **T2** in that School, which folk would call **a feeler** (see the folk grades in §8.9).

> In 1650, a spark is a secret worth keeping. "A talent gets you drafted. A fever gets you chained." The Ember Keepers take spark-born cubs in the Hegemony, the Covenant hunts them, and the cartels' press-gangs buy them. Every spark-user has a **tell**: a small involuntary sign the GM and player agree on. Clary's is that loose objects roll toward her.

**The Null Path.** You have no spark. The whispers can't reach you, and you are blind to one Power, which is a working in its own right. You cast **Effects** from that **Pillar** (Parts Eight and Nine). Pick a Pillar; you start at **T2** in it.

**Second Power (step 11):** take **T1** in one other track of the same kind (a second School for a spark, a second Pillar for a Null). Its Effects cost double tokens, and its **T1 Strike costs 1 Focus** (it has no Bolt; §8.1). **+1 to any stat.**

**Tier cap:** a track can never be higher than its governing stat.

The table runs in **wheel order** (§8.2).

| Power | Nature | Stat | Prime | Spark School | Null Pillar |
|---|---|---|---|---|---|
| Anumis | Mind | Knowledge | Tin | Pattern | The Saboteur |
| Mass | Body | Might | Lead | Weight | The Wrangler |
| Omen | Mind | Intuition | Jet | Consequence | The Harrier |
| Motus | Body | Reflex | Quicksilver | Motion | The Dervish |
| Vita | Body | Vitality | Silver | Life | The Medic |
| Aura | Mind | Charm | Amber | Resonance | The Commander |
| Ratio | Mind | Logic | Copper | Relation | The Trapwright |
| Ordo | Body | Endurance | Quartz | Holding | The Sponge |
| Lux | Mind | Awareness | Electrum | Revelation | The Executioner |
| Flux | Body | Finesse | Gold | Change | The Ghost |
| Nexus | Body | Fortitude | Iron | Bond | The Sunderer |
| Lex | Mind | Willpower | Lodestone | Will | The Vanguard |

### Gear, the Doubling Fee and derived stats

**Your gear comes from your picks** *(v5.1)*: your Upbringing's armor, your Training's weapon (melee or ranged), your Power's focus, plus a field kit, rope or the like, and **12 silver**. Mind gear (a Prop, an Anchor) is optional, bought from your coin.

**What 12 silver buys** ◆ Draft (placeholder prices for the author): a field kit 2 · rope 1 · 20 arrows or bolts 1 · a Light Prop or Anchor 3, Medium 6 · Clotting Moss 2 · Vigor Salts 3 · a week's food 2 · a night at an inn 1. A field kit, the rope and your Power's focus are free at creation.

You have **six slots**: three **physical** (armor, weapons, kit) and three **mental** (Props, Anchors, foci; §12.4).

- Each piece has a weight: **Light (+1, no fee)**, **Medium (+2, fee −2)** or **Heavy (+3, fee −3)**.
- Light physical gear (weapons and armor) has no fee *(v4.5)*. Light Props have no fee; Light Anchors cost 1 Focus.
- Physical fees come off your Stamina energy, and mental fees come off your Focus energy.

**The Doubling Fee** *(v4.10, author's ruling)*. Lean on one habit for everything and it wears you out. *Heavy armor, a heavy weapon and a Mass spark all tax your Might; every job you hang on one stat strains that one part of your body or mind. A body and mind used in balance is the most efficient way to equip, train and live. Your Path counts like any other job (author, v4.11): powers strain you like gear does. Your Callings follow your weapon and armor, so they're already counted.* Your loadout gives your stats five **jobs**:

| Job | The stat that fills it |
|---|---|
| **Weapon** (physical attack) | the stat of any weapon you carry |
| **Armor** (physical defense) | your armor's stat |
| **Path** (casting) | your School's or Pillar's stat (a second track at T1 counts too) |
| **Prop** (social attack) | your Prop's stat |
| **Anchor** (social defense) | your Anchor's stat |

A stat's **first job is free**. Each further job **on the same stat** adds to your fees:

| Job on one stat | Extra fee | Total for that stat |
|---|---|---|
| 2nd | +1 | 1 |
| 3rd | +1 | 2 |
| 4th | +2 | 4 |
| 5th | +2 | 6 |

*(v4.11, Playtest Sim 28: the curve was +1/+2/+3/+4 (totals 1/3/6/10), and focused builds paid up to half their energy. Flattened so the principle holds and a focused build is costly, not crippling.)*

- The fee comes off the energy of the **stat's own nature**, not the gear's: a Body stat's from Stamina, a Mind stat's from Focus. *(A Prop on Finesse pays its doubling from Stamina, though the Prop's own Holding Fee comes off Focus.)* The floor of 4 energy still holds.
- Two weapons of the same stat are still one job. A bare hand or a bare face (no Prop, no Anchor) fills no job.
- It's a flat fee, not a multiplier, so Light gear (no Holding Fee) pays it like any other.
- **What it does:** an iconic double (the hammer-and-Mass spark, the brute in ringmail with a maul) costs 1. Putting everything on one stat costs 6. Spreading your jobs costs nothing. *(Playtest Sim 26: one stat at 8 doing attack, defense, casting and both social jobs made the strongest builds at the table.)*

Then work out the eight derived stats (§2.3) and your day's energy (§2.4), and write down your fighting numbers:
- **Attack:** d12 + your weapon's stat + its value (Light +1, Medium +2, Heavy +3).
- **Active defense:** d12 + your armor's stat + its value; **Guard** is the same without the die (§1.2).
- **Mind defense:** d12 + your Anchor's stat + its value; with no Anchor, your bare Willpower.

### Your cards ◆ new in v5.1 (Draft, author's idea)

*Board-game thinking for a roleplaying game: every rule a hero carries sits on a card in front of them, the way foes already sit on cards (§13).*

At the end of creation, pull your cards from the **starter deck** (174 cards, print-and-play):

| Deck | Your cards | Count |
|---|---|---|
| **People** (green) | your Kingdom feature and your six traits | 7 |
| **Calling** (red, blue) | your Offense and Defense Calling, Rank 1 | 2 |
| **Power** (purple: spark; grey: Null) | a spark's Bolt, T1 and T2, or a Null's Pillar card, T1 and T2; plus your second Power's T1 | 4 |
| **Gear** (brown) | your weapon and your armor | 2 |

- **A card holds the whole rule.** Its cost, delivery, how to cast it, and what every status it names does are printed on it. The sheet keeps your numbers; the cards keep your rules. If a card and the book ever disagree, the book wins and the card gets reprinted.
- **Once per scene? Turn it sideways** when you use it, and straighten it when the scene ends (once a round: at the start of your turn). Nobody has to remember what's been used.
- **Growing** adds cards: a new rank, a new tier, a new piece of gear. *(The higher-rank and higher-tier cards are still to come.)*
- **Box 7 of the sheet** can just say "see cards".

### Worked examples

**Harrow, bear-kin** (Mammal: Might 5, Knowledge 5; Endurance 2, Logic 2)

| Step | Pick | Stat |
|---|---|---|
| Order | Great Beasts (*Massive*) | Might 5 → **6** |
| Family | Bears (*Nose and tongue*) | Intuition 3 → 4 |
| Genus | Thick fur (*Insulating*) | Fortitude 3 → 4 |
| Species | Pack | Charm 3 → 4 |
| Variant | Claws | Finesse 3 → 4 |
| Temperament | Curious | Knowledge 5 → **6** |
| Upbringing | Laborer: the Anchor, ringmail, [HAULING] | Fortitude → 5 |
| Training | Breaker: a maul | Intuition → 5 |
| Power | Null: the Wrangler (Pillar of Mass) | Vitality → 4 |
| Second Power | Null: the Medic (T1) | Willpower → 4 |

**The result:**
- **Stats:** Might 6 · End 2 · Fin 4 · Ref 3 · Vit 4 · Fort 5 | Know 6 · Log 2 · Awa 3 · Int 5 · Cha 4 · Will 4 = **48**
- **Health:** 4 + 5 + 5 = **14**
- **Doubling Fee:** 2. Might does three jobs (maul, ringmail, Wrangler).

**Kestrel, falcon** (Avian: Finesse 5, Awareness 5; Reflex 2, Intuition 2)
- **Ladder:** Raptors (*Broad*: Might 4) → Falcons (*Keen eyes*: Awareness **6**) → Oiled feathers (*Slick*: Vitality 4) → Sentinel (Willpower 4) → **Wings** (Reflex 3) → Cunning (Logic 4).
- **Life picks:** Scout (the Watcher, leathers) · Hunter (a longbow) · spark of **Lux** · second School Ratio (T1). Her points go to Finesse **6** · Intuition 3 · Knowledge 4 · Charm 4.
- **The result:** **48**. Health 4 + 3 + 3 = **10**: fragile, as an archer should be. Doubling Fee 2 (Awareness: bow, leathers, Lux).

---

### Where heroes go from here: growth targets *(author's ruling)*

| Stage | Total | Peaks |
|---|---|---|
| Villager | 36 | all 3s |
| Starting hero | **48** | two 6s at most (master) |
| Veteran | **about 60** | one or two at **8–9** |
| Legend | beyond | **10+**: the stuff of stories |

*Growth Bars and Stars (Part Eleven) need tuning to hit these: about +12 points from start to veteran. That's for the campaign sim.*

---

## Part Four: The Ladder of Being ◆ rewritten in v5.1

### 4.1 The 36 traits (written once; every Kingdom uses them)

Every option, in every Kingdom, carries one of these traits. A Mammal's *Thick fur* and an Insect's *Waxy cuticle* are the same rule in a different skin.

**Order (Strength): body plan**

| Stat | Trait | Rule |
|---|---|---|
| Might | **Massive** | 2×2 spaces, can't fly. *Living Wall:* Advantage to shove and to hold your ground against anything smaller. |
| Might | **Broad** | *Sturdy:* Advantage on Balance and against shoves. You carry a downed ally at full Move. |
| Might | **Powerful** | *Brute:* Advantage to lift, break and force. Your shoves push 2 spaces. |
| Endurance | **Long** | *Coil:* Advantage to grapple, and your grapples reach 2 spaces. |
| Endurance | **Small** | *Underfoot:* Advantage to hide and to slip past a foe. You can't wield Heavy weapons. |
| Endurance | **Rangy** | *Tireless:* forced marches, hard labor and a night without sleep cost you nothing extra. Advantage against exhaustion. |

**Family (Wisdom): senses**

| Stat | Trait | Rule |
|---|---|---|
| Awareness | **Keen eyes** | *Far-Sight:* read faces and detail at long range, and see well in dim light. Nothing in your line of sight surprises you. |
| Awareness | **Ears and echo** | *Echo:* hear the shape of a room and find things in total darkness. Darkness never gives you Disadvantage. |
| Awareness | **Heat-sense** | *Heat-Sight:* see warm bodies through smoke, dark and leaves. Nothing warm surprises you. |
| Intuition | **Nose and tongue** | *Scent-Memory:* track by scent, and know a creature you've smelled before. Nothing that passed in the last hour surprises you. |
| Intuition | **Tremor-sense** (whiskers, feet, lateral line) | *Tremor:* feel movement through ground or water in your Zone, even unseen. Nothing touching the ground near you surprises you. |
| Intuition | **Hackles** | *Danger-Sense:* you feel hostile intent nearby. Advantage to notice ambushes and traps, and an ambush never surprises you. |

**Genus (Constitution): covering. Every option: once per scene, an injury on you drops one tier. Plus:**

| Stat | Trait | Plus |
|---|---|---|
| Fortitude | **Armored** | Falling debris and blasts are only a Graze to you. |
| Fortitude | **Bristling** | A creature that grapples you, or hits you bare-handed, takes a Graze. |
| Fortitude | **Insulating** | Ordinary cold, wet and wind never harm or slow you. |
| Vitality | **Living** | Advantage against poison and disease. |
| Vitality | **Slick** | Advantage to escape any grapple. |
| Vitality | **Hearty** | A day without food or water costs you nothing. |

**Species (Charisma): instinct, with an edge in a fight and one out of it**

| Stat | Trait | In a fight | Out of a fight |
|---|---|---|---|
| Charm | **Pack** | A foe an ally is engaging counts as flanked for you. | Advantage when you Help. |
| Charm | **Display** | Once per scene, read a foe's intent: the GM tells you its next move. | Advantage to read a creature's mood, and a hostile act from someone you've spoken with can't surprise you. |
| Charm | **Flock** | While an ally is next to you, the first attack on you each round has Disadvantage. | Advantage to blend into a crowd. |
| Willpower | **Guardian** | *Shield-Kin:* attacks on an ally next to you roll with Disadvantage while you haven't attacked on your own turn (a counter-strike, a Readied strike or an intercept doesn't break it). | Advantage to protect, escort or hold a place. |
| Willpower | **Ambusher** | Your first attack on a foe that hasn't acted yet this fight has Advantage. | Advantage to wait unseen and to set a trap. |
| Willpower | **Sentinel** | You're never surprised; on an ambush, you act as normal. | Advantage on watches and lookouts. |

**Variant (Dexterity): limbs and gait**

| Stat | Trait | Rule |
|---|---|---|
| Finesse | **Hands** | Use tools and Light items with any limb. Advantage on fine work: locks, knots, stitching. |
| Finesse | **Claws and jaws** | A Light natural weapon you never drop. You dig through soil at half Move. |
| Finesse | **Climber** | Climb at full Move. You can't fall from anything you could climb. |
| Reflex | **Runner** (*Avian and some Insects: **Wings***) | **Runner:** once a round, a Move covers two Zones of open ground. **Wings:** you fly at your Move. |
| Reflex | **Swimmer** (*Aquatic: **Strider***) | **Swimmer:** swim at full Move, and hold your breath for an hour. **Strider** (for Aquatics, who already swim): you walk on land at full Move and never dry out. |
| Reflex | **Leaper** | A standing leap crosses 2 spaces of any ground, or over a foe. Advantage on your Dodge against Areas. |

**Temperament (Intelligence): the mind at your core. One table for every Kingdom**

| Stat | Trait | Rule |
|---|---|---|
| Knowledge | **Curious** | Once per scene, Advantage on a check to learn, recall or investigate. |
| Knowledge | **Forager** | Once per scene, ask the GM one card or weakness of a foe you can see. Advantage to find food, water, herbs and shelter. |
| Knowledge | **Old Blood** | Advantage on Madness Shocks. Once per scene, the GM gives you one true fact about a place or a creature. |
| Logic | **Cunning** | Once per scene, in a Clash, see your foe's stance before you pick yours. |
| Logic | **Builder** | A Body beat makes half cover from what's around you. Advantage to build, dig and repair. |
| Logic | **Wary** | When you're surprised, act as normal. Once per scene, ignore one Anxiety injury. |

---

### 4.2 The six ladders

**Orders are build only** *(v5.1, author's ruling)*: bulk and body plan, so they give Might or Endurance. A hunter's speed and precision come from **Variant** (Reflex: Runner, Leaper; Finesse: Claws, Hands) and its instinct from **Species** (Pack, Ambusher). A grey wolf is *Runners* + *Long legs* + *Pack*; a fox is *Runners* + *Claws* + *Cunning*.

Each table lists a Kingdom's **Orders** (rung 1) and, for each Order, its six **Families** (rung 2): the peoples. Each Family is three Awareness senses (eyes · ears · heat), then three Intuition senses (nose · tremor · hackles).

#### Mammal (base: Might 5, Knowledge 5; Endurance 2, Logic 2)
| Order (trait, stat) | Eyes (Awa) | Ears (Awa) | Heat (Awa) | Nose (Int) | Tremor (Int) | Hackles (Int) |
|---|---|---|---|---|---|---|
| **Great Beasts** (Massive, Might) | Lions and tigers | Elephants | Great apes | **Bears** | Rhinos | Hippos |
| **Hoofed** (Broad, Might) | Deer and antelope | Horses | Camels | Swine and boar | Cattle and bison | Goats and rams |
| **Bruisers** (Powerful, Might) | Baboons | Kangaroos | Ratels | Badgers | Wolverines | Devils |
| **Long-Bodies** (Long, End) | Leopards | Lynxes | Ferrets | Martens | Weasels and stoats | Mongooses |
| **Small-Kin** (Small, End) | Squirrels and monkeys | Bats | Hedgehogs | Rats and mice | **Raccoons** | Hares |
| **Runners** (Rangy, End) | Cheetahs | Jackals and fennecs | Hyenas | **Canids** (wolf, dog) | Foxes | Wild dogs |

- **Genus:** Tough hide (Armored) · Quills (Bristling) · Thick fur (Insulating) · Thick skin (Living) · Sleek coat (Slick) · Fat-layer (Hearty)
- **Species:** Pack · Display (crest and voice) · Herd (Flock) · Guardian · Stalker (Ambusher) · Lookout (Sentinel)
- **Variant:** Hands · Claws · Climber · Long legs (Runner) · Webbed feet (Swimmer) · Leaper

#### Reptile (base: Fortitude 5, Willpower 5; Vitality 2, Charm 2)
| Order | Eyes | Ears | Heat | Nose | Tremor | Hackles |
|---|---|---|---|---|---|---|
| **Giants** (Massive, Might) | Iguana-kin | Tuatara-kin | Basilisk-lizards | Komodo-kin | Crocodilians | Gila-kin |
| **Shelled** (Broad, Might) | Snapping turtles | Soft-shells | Sea-turtles | Box turtles | Tortoises | Terrapins |
| **Monitors** (Powerful, Might) | Lace-monitors | Water-monitors | Tegus | **Monitor-kin** | Perenties | Savannah-monitors |
| **Serpents** (Long, End) | Whip-snakes | Burrowing snakes | Pit-vipers | Boas | Sea-snakes | Cobras |
| **Small-Scales** (Small, End) | Chameleons | Night-geckos | Horned lizards | Skinks | Geckos | Gliding skinks |
| **Amphibians** (Rangy, End) | Frogs | Toads | Poison-frogs | Newts | Caecilians | Salamanders |

- **Genus:** Shell and scutes (Armored) · Spiked scales (Bristling) · Basking hide (Insulating) · Regrowing skin (Living) · Slick skin (Slick) · Fat tail (Hearty)
- **Species:** Basking colony (Pack) · Frill-display · Clutch (Flock) · Guardian · Ambusher · Sentinel
- **Variant:** Sticky pads (Hands) · Jaws · Climber's claws · Sprinter (Runner) · Swimmer · Hopper (Leaper)

#### Avian (base: Finesse 5, Awareness 5; Reflex 2, Intuition 2)
| Order | Eyes | Ears | Heat | Nose | Tremor | Hackles |
|---|---|---|---|---|---|---|
| **Great Walkers** (Massive, Might; flightless) | Ostriches | Emus | Cassowaries | Moa-kin | Terror-fowl | Peafowl |
| **Raptors** (Broad, Might) | **Falcons** | Owls | Kites | Vultures | Harriers | Eagles |
| **Fowl** (Powerful, Might) | Geese | Swans | Turkey-kin | Pheasants | Fowl | Guinea-fowl |
| **Waders** (Long, End) | Herons | Bitterns | Storks | Ibises | Spoonbills | Cranes |
| **Songbirds** (Small, End) | Crows and ravens | Thrushes | Wrens | Sparrows | Starlings | Cardinals |
| **Ocean-Wanderers** (Rangy, End) | Albatrosses | Frigatebirds | Terns | Petrels | Penguins (flightless) | Shearwaters |

- **Genus:** Hard-quilled plumage (Armored) · Spurs and hackles (Bristling) · Down (Insulating) · Hardy flesh (Living) · Oiled feathers (Slick) · Fat reserves (Hearty)
- **Species:** Flock (Pack) · Display · Colony (Flock) · Guardian · Stooper (Ambusher) · Sentinel
- **Variant:** Grasping feet (Hands) · Talons and beak (Claws) · Clinging claws (Climber) · **Wings: flight** (Runner; not Great Walkers or Penguins) · Paddle feet (Swimmer) · Hopper (Leaper)

#### Aquatic (base: Reflex 5, Intuition 5; Finesse 2, Awareness 2)
| Order | Eyes | Ears | Heat | Nose | Tremor | Hackles |
|---|---|---|---|---|---|---|
| **Leviathans** (Massive, Might) | Orcas | Sperm-whales | Elephant seals | Whale-kin | Walrus-kin | Narwhals |
| **Armored** (Broad, Might) | Mantis-shrimp | Snapping-shrimp | Horseshoe-crabs | Lobsters | Crabs | Hermit-crabs |
| **Great Fish** (Powerful, Might) | Groupers | Drum-fish | Gar-pikes | Shark-kin | Rays | Sturgeons |
| **Eels** (Long, End) | Squid | Sea-snakes | Electric eels | Moray-kin | Lampreys | Conger-kin |
| **Small Fry** (Small, End) | Reef-fish | Seahorses | Cuttlefish | Catfish | Minnow-kin | Pufferfish |
| **Sea-Wanderers** (Rangy, End) | Seals | Dolphin-kin | Marlins | **Otters** | Octopus-kin | Salmon-kin |

- **Genus:** Plates and shell (Armored) · Spines (Bristling) · Blubber (Insulating) · Regrowing skin (Living) · Slick mucus (Slick) · Oil-rich flesh (Hearty)
- **Species:** School (Pack) · Colour-display · Pod (Flock) · Guardian · Lurker (Ambusher) · Sentinel
- **Variant:** Tentacles or pincers (Hands) · Jaws (Claws) · Clinging suckers (Climber) · Driving tail (Runner, in water) · **Strider** (walks on land) · Breacher (Leaper, out of the water)

#### Insect (base: Endurance 5, Logic 5; Might 2, Knowledge 2)
| Order | Eyes | Ears | Heat | Nose | Tremor | Hackles |
|---|---|---|---|---|---|---|
| **Great Beetles** (Massive, Might) | Tiger-beetles | Stag-beetles | Fire-beetles | Dung-beetles | Rhino-beetles | Bombardiers |
| **Armored** (Broad, Might) | Shield-bugs | Crickets | Kissing-bugs | Roach-kin | Pill-bugs | Ladybugs |
| **Brutes** (Powerful, Might) | Mantises | Camel-spiders | Assassin-bugs | Hornets | Scorpions | Ant-lions |
| **Many-Legged** (Long, End) | Jumping spiders | Harvestmen | Velvet-worms | Millipedes | Wolf-spiders | Centipedes |
| **Small-Kin** (Small, End) | Dragonflies | Moths | Silk-worms | Flies | Weaver-spiders | Widows |
| **Hive** (Rangy, End) | Wasps | Bees | Fire-ants | Ant-kin | Termites | Honey-ants |

- **Genus:** Chitin shell (Armored) · Stinging hairs (Bristling) · Waxy cuticle (Insulating) · Moulting skin (Living) · Polished carapace (Slick) · Fat-body (Hearty)
- **Species:** Hive (Pack) · Warning colours (Display) · Swarm (Flock) · Guardian · Ambusher · Sentinel
- **Variant:** Fine forelegs (Hands) · Mandibles or pincers (Claws) · Climbing hooks (Climber) · **Wings: flight** (Runner; not Great Beetles) · Water-striders (Swimmer) · Jumper (Leaper)

#### Plant (base: Vitality 5, Charm 5; Fortitude 2, Willpower 2)
| Order | Eyes | Ears | Heat | Nose | Tremor | Hackles |
|---|---|---|---|---|---|---|
| **Great Trees** (Massive, Might) | Watch-pines | Whisper-aspens | Sun-oaks | Sylvan ancients | Iron-woods | Old oaks |
| **Stout** (Broad, Might) | Aloes | Succulents | Desert cacti | Baobabs | Mangroves | Thorn-trees |
| **Thorned** (Powerful, Might) | Roses | Nettles | Burning-bush | Briars | Hawthorns | **Iron-brambles** |
| **Vines** (Long, End) | Morning-glories | Ivies | Stranglers | Creepers | Root-runners | Climbing roses |
| **Small Growth** (Small, End) | Moon-blossoms | Ferns | Sun-blossoms | Berry-bushes | Mosses | Drifters (seed-folk) |
| **Fungi** (Rangy, End) | Glow-caps | Puffballs | Bracket-folk | Mushrooms (the Reliance) | Mycelium-kin | Corpse-lilies |

- **Genus:** Hardwood (Armored) · Thorns (Bristling) · Bark (Insulating) · Rising sap (Living) · Waxy leaves (Slick) · Fleshy stems (Hearty)
- **Species:** Grove (Pack) · Blossom-display · Thicket (Flock) · Guardian · Strangler (Ambusher) · Sentinel
- **Variant:** Tendrils (Hands) · Thorned boughs (Claws) · Climbing vines (Climber) · Wind-borne seeds (Runner: a drifting two Zones) · Water-roots (Swimmer) · Spring-seed (Leaper)

---

### 4.3 Canon characters
The *Wager*'s crew (Jax, Hazard, Clary, Kog, Pippen, Leaf) were written as recipes for the v3 Tree of Being. **To be rebuilt on the Ladder** (author's review); their old recipes are in the v5.0 archive.

---

### 4.4 Ready-made peoples (the quick build) ◆ new in v5.1
*One per Order, six per Kingdom. Each is the whole Ladder already picked: write down the stats and the traits (rules in §4.1, plus your Kingdom's feature), then go to the Life picks. Totals are 44 before the Life picks' 4 points.*

- **\*Health** is before the Life picks (Vitality + Fortitude + Intuition); a Life point on one of those raises it.
- **Each rung shows its trait and the stat it raised** (+Might, +Intuition...): copy them into box 1 of the sheet, and the stats into box 2.
- **Bold 6s** are already at the cap: your Life points go elsewhere.
- **Plays as** is a hint, not a rule. Any Upbringing, Training and Power fits any people.

#### Mammal (feature: *Hearth-Kin*)

| People | Ladder (trait, stat raised) | Stats (everything else is 3) | Health* | Plays as |
|---|---|---|---|---|
| **Bear-kin** | Great Beasts (Massive, +Might) → Bears (Nose and tongue, +Intuition) → Thick fur (Insulating, +Fortitude) → Guardian (+Willpower) → Claws (+Finesse) → Forager (+Knowledge) | **6:** Might, Knowledge · 4: Finesse, Fortitude, Intuition, Willpower · 2: Endurance, Logic | 11 | the wall, the hauler |
| **Horse-kin** | Hoofed (Broad, +Might) → Horses (Ears and echo, +Awareness) → Thick skin (Living, +Vitality) → Herd (Flock, +Charm) → Long legs (Runner, +Reflex) → Wary (+Logic) | **6:** Might · 5: Knowledge · 4: Reflex, Vitality, Awareness, Charm · 2: Endurance | 10 | the courier, the charger |
| **Badger-kin** | Bruisers (Powerful, +Might) → Badgers (Nose and tongue, +Intuition) → Tough hide (Armored, +Fortitude) → Guardian (+Willpower) → Claws (+Finesse) → Builder (+Logic) | **6:** Might · 5: Knowledge · 4: Finesse, Fortitude, Intuition, Willpower · 2: Endurance | 11 | the digger, the stubborn brawler |
| **Leopard-kin** | Long-Bodies (Long, +Endurance) → Leopards (Keen eyes, +Awareness) → Sleek coat (Slick, +Vitality) → Stalker (Ambusher, +Willpower) → Climber (+Finesse) → Cunning (+Logic) | 5: Might, Knowledge · 4: Finesse, Vitality, Awareness, Willpower | 10 | the ambusher, the assassin |
| **Raccoon-kin** | Small-Kin (Small, +Endurance) → Raccoons (Tremor-sense, +Intuition) → Fat-layer (Hearty, +Vitality) → Pack (+Charm) → Hands (+Finesse) → Cunning (+Logic) | 5: Might, Knowledge · 4: Finesse, Vitality, Intuition, Charm | 11 | the thief, the fixer |
| **Wolf-kin** | Runners (Rangy, +Endurance) → Canids (wolf) (Nose and tongue, +Intuition) → Thick fur (Insulating, +Fortitude) → Pack (+Charm) → Long legs (Runner, +Reflex) → Forager (+Knowledge) | **6:** Knowledge · 5: Might · 4: Reflex, Fortitude, Intuition, Charm · 2: Logic | 11 | the tracker, the pack fighter |

#### Reptile (feature: *Cold Blood*)

| People | Ladder (trait, stat raised) | Stats (everything else is 3) | Health* | Plays as |
|---|---|---|---|---|
| **Crocodile-kin** | Giants (Massive, +Might) → Crocodilians (Tremor-sense, +Intuition) → Shell and scutes (Armored, +Fortitude) → Basking colony (Pack, +Charm) → Swimmer (+Reflex) → Cunning (+Logic) | **6:** Fortitude · 5: Willpower · 4: Might, Reflex, Logic, Intuition · 2: Vitality | 12 | the river terror |
| **Tortoise-kin** | Shelled (Broad, +Might) → Tortoises (Tremor-sense, +Intuition) → Shell and scutes (Armored, +Fortitude) → Guardian (+Willpower) → Jaws (Claws, +Finesse) → Old Blood (+Knowledge) | **6:** Fortitude, Willpower · 4: Might, Finesse, Knowledge, Intuition · 2: Vitality, Charm | 12 | the elder, the unbreakable |
| **Monitor-kin** | Monitors (Powerful, +Might) → Monitor-kin (Nose and tongue, +Intuition) → Shell and scutes (Armored, +Fortitude) → Guardian (+Willpower) → Climber's claws (Climber, +Finesse) → Wary (+Logic) | **6:** Fortitude, Willpower · 4: Might, Finesse, Logic, Intuition · 2: Vitality, Charm | 12 | the penitent guard (Tesh) |
| **Cobra-kin** | Serpents (Long, +Endurance) → Cobras (Hackles, +Intuition) → Regrowing skin (Living, +Vitality) → Frill-display (Display, +Charm) → Jaws (Claws, +Finesse) → Curious (+Knowledge) | 5: Fortitude, Willpower · 4: Endurance, Finesse, Knowledge, Intuition | 12 | the hypnotist, the grappler |
| **Chameleon-kin** | Small-Scales (Small, +Endurance) → Chameleons (Keen eyes, +Awareness) → Slick skin (Slick, +Vitality) → Ambusher (+Willpower) → Sticky pads (Hands, +Finesse) → Forager (+Knowledge) | **6:** Willpower · 5: Fortitude · 4: Endurance, Finesse, Knowledge, Awareness · 2: Charm | 11 | the spy, the sniper |
| **Frog-kin** | Amphibians (Rangy, +Endurance) → Frogs (Keen eyes, +Awareness) → Slick skin (Slick, +Vitality) → Basking colony (Pack, +Charm) → Hopper (Leaper, +Reflex) → Builder (+Logic) | 5: Fortitude, Willpower · 4: Endurance, Reflex, Logic, Awareness | 11 | the leaper, the swamp-guide |

#### Avian (feature: *The Truth Geas*)

| People | Ladder (trait, stat raised) | Stats (everything else is 3) | Health* | Plays as |
|---|---|---|---|---|
| **Cassowary-kin** | Great Walkers (Massive, +Might) → Cassowaries (Heat-sense, +Awareness) → Spurs and hackles (Bristling, +Fortitude) → Guardian (+Willpower) → Talons and beak (Claws, +Finesse) → Wary (+Logic) | **6:** Finesse, Awareness · 4: Might, Fortitude, Logic, Willpower · 2: Reflex, Intuition | 9 | the flightless killer |
| **Owl-kin** | Raptors (Broad, +Might) → Owls (Ears and echo, +Awareness) → Down (Insulating, +Fortitude) → Stooper (Ambusher, +Willpower) → Wings (Runner, +Reflex) → Old Blood (+Knowledge) | **6:** Awareness · 5: Finesse · 4: Might, Fortitude, Knowledge, Willpower · 2: Intuition | 9 | the night hunter, the sage |
| **Goose-kin** | Fowl (Powerful, +Might) → Geese (Keen eyes, +Awareness) → Hardy flesh (Living, +Vitality) → Guardian (+Willpower) → Wings (Runner, +Reflex) → Wary (+Logic) | **6:** Awareness · 5: Finesse · 4: Might, Vitality, Logic, Willpower · 2: Intuition | 9 | the gate-keeper, the bully |
| **Crane-kin** | Waders (Long, +Endurance) → Cranes (Hackles, +Intuition) → Oiled feathers (Slick, +Vitality) → Stooper (Ambusher, +Willpower) → Talons and beak (Claws, +Finesse) → Curious (+Knowledge) | **6:** Finesse · 5: Awareness · 4: Endurance, Vitality, Knowledge, Willpower · 2: Reflex | 10 | the patient duelist |
| **Raven-kin** | Songbirds (Small, +Endurance) → Crows and ravens (Keen eyes, +Awareness) → Hardy flesh (Living, +Vitality) → Flock (Pack, +Charm) → Wings (Runner, +Reflex) → Cunning (+Logic) | **6:** Awareness · 5: Finesse · 4: Endurance, Vitality, Logic, Charm · 2: Intuition | 9 | the schemer, the scout |
| **Petrel-kin** | Ocean-Wanderers (Rangy, +Endurance) → Petrels (Nose and tongue, +Intuition) → Fat reserves (Hearty, +Vitality) → Colony (Flock, +Charm) → Wings (Runner, +Reflex) → Forager (+Knowledge) | 5: Finesse, Awareness · 4: Endurance, Vitality, Knowledge, Charm | 10 | the sky-sailor |

#### Aquatic (feature: *Water-Born*)

| People | Ladder (trait, stat raised) | Stats (everything else is 3) | Health* | Plays as |
|---|---|---|---|---|
| **Orca-kin** | Leviathans (Massive, +Might) → Orcas (Keen eyes, +Awareness) → Blubber (Insulating, +Fortitude) → Pod (Flock, +Charm) → Driving tail (Runner, +Reflex) → Cunning (+Logic) | **6:** Reflex · 5: Intuition · 4: Might, Fortitude, Logic, Charm · 2: Finesse | 12 | the apex hunter |
| **Crab-kin** | Armored (Broad, +Might) → Crabs (Tremor-sense, +Intuition) → Plates and shell (Armored, +Fortitude) → Guardian (+Willpower) → Pincers (Hands, +Finesse) → Builder (+Logic) | **6:** Intuition · 5: Reflex · 4: Might, Fortitude, Logic, Willpower · 2: Awareness | 13 | the dock-hand, the wall |
| **Shark-kin** | Great Fish (Powerful, +Might) → Shark-kin (Nose and tongue, +Intuition) → Regrowing skin (Living, +Vitality) → Lurker (Ambusher, +Willpower) → Jaws (Claws, +Finesse) → Wary (+Logic) | **6:** Intuition · 5: Reflex · 4: Might, Vitality, Logic, Willpower · 2: Awareness | 13 | the bruiser who smells blood |
| **Eel-kin** | Eels (Long, +Endurance) → Electric eels (Heat-sense, +Awareness) → Slick mucus (Slick, +Vitality) → Sentinel (+Willpower) → Driving tail (Runner, +Reflex) → Old Blood (+Knowledge) | **6:** Reflex · 5: Intuition · 4: Endurance, Vitality, Knowledge, Willpower · 2: Finesse | 12 | the shock-caster, the grappler |
| **Puffer-kin** | Small Fry (Small, +Endurance) → Pufferfish (Hackles, +Intuition) → Spines (Bristling, +Fortitude) → Pod (Flock, +Charm) → Strider (Swimmer, +Reflex) → Curious (+Knowledge) | **6:** Reflex, Intuition · 4: Endurance, Fortitude, Knowledge, Charm · 2: Finesse, Awareness | 13 | the prickly survivor |
| **Otter-kin** | Sea-Wanderers (Rangy, +Endurance) → Otters (Nose and tongue, +Intuition) → Oil-rich flesh (Hearty, +Vitality) → School (Pack, +Charm) → Strider (Swimmer, +Reflex) → Forager (+Knowledge) | **6:** Reflex, Intuition · 4: Endurance, Vitality, Knowledge, Charm · 2: Finesse, Awareness | 13 | the river-rat, the trickster |

#### Insect (feature: *Six-Legged Stance*)

| People | Ladder (trait, stat raised) | Stats (everything else is 3) | Health* | Plays as |
|---|---|---|---|---|
| **Rhino-beetle-kin** | Great Beetles (Massive, +Might) → Rhino-beetles (Tremor-sense, +Intuition) → Chitin shell (Armored, +Fortitude) → Guardian (+Willpower) → Mandibles (Claws, +Finesse) → Wary (+Logic) | **6:** Logic · 5: Endurance · 4: Finesse, Fortitude, Intuition, Willpower · 2: Knowledge | 11 | the siege-breaker |
| **Roach-kin** | Armored (Broad, +Might) → Roach-kin (Nose and tongue, +Intuition) → Fat-body (Hearty, +Vitality) → Swarm (Flock, +Charm) → Wings (Runner, +Reflex) → Forager (+Knowledge) | 5: Endurance, Logic · 4: Reflex, Vitality, Intuition, Charm | 11 | the survivor of everything |
| **Mantis-kin** | Brutes (Powerful, +Might) → Mantises (Keen eyes, +Awareness) → Polished carapace (Slick, +Vitality) → Ambusher (+Willpower) → Mandibles (raptorial arms) (Claws, +Finesse) → Cunning (+Logic) | **6:** Logic · 5: Endurance · 4: Finesse, Vitality, Awareness, Willpower · 2: Knowledge | 10 | the duelist, the ambusher |
| **Jumping-spider-kin** | Many-Legged (Long, +Endurance) → Jumping spiders (Keen eyes, +Awareness) → Stinging hairs (Bristling, +Fortitude) → Warning colours (Display, +Charm) → Jumper (Leaper, +Reflex) → Curious (+Knowledge) | **6:** Endurance · 5: Logic · 4: Reflex, Fortitude, Awareness, Charm · 2: Might | 10 | the leaper, the showman |
| **Weaver-kin** | Small-Kin (Small, +Endurance) → Weaver-spiders (Tremor-sense, +Intuition) → Moulting skin (Living, +Vitality) → Sentinel (+Willpower) → Fine forelegs (Hands, +Finesse) → Old Blood (+Knowledge) | **6:** Endurance · 5: Logic · 4: Finesse, Vitality, Intuition, Willpower · 2: Might | 11 | the trapper, the artisan |
| **Bee-kin** | Hive (Rangy, +Endurance) → Bees (Ears and echo, +Awareness) → Waxy cuticle (Insulating, +Fortitude) → Hive (Pack, +Charm) → Wings (Runner, +Reflex) → Builder (+Logic) | **6:** Endurance, Logic · 4: Reflex, Fortitude, Awareness, Charm · 2: Might, Knowledge | 10 | the worker, the healer |

#### Plant (feature: *Rooted*)

| People | Ladder (trait, stat raised) | Stats (everything else is 3) | Health* | Plays as |
|---|---|---|---|---|
| **Oak-folk** | Great Trees (Massive, +Might) → Old oaks (Hackles, +Intuition) → Hardwood (Armored, +Fortitude) → Guardian (+Willpower) → Tendrils (Hands, +Finesse) → Old Blood (+Knowledge) | 5: Vitality, Charm · 4: Might, Finesse, Knowledge, Intuition | 12 | the ancient, the wall |
| **Cactus-folk** | Stout (Broad, +Might) → Desert cacti (Heat-sense, +Awareness) → Fleshy stems (Hearty, +Vitality) → Sentinel (+Willpower) → Spring-seed (Leaper, +Reflex) → Wary (+Logic) | **6:** Vitality · 5: Charm · 4: Might, Reflex, Logic, Awareness · 2: Fortitude | 11 | the desert-walker |
| **Bramble-folk** | Thorned (Powerful, +Might) → Iron-brambles (Hackles, +Intuition) → Thorns (Bristling, +Fortitude) → Thicket (Flock, +Charm) → Thorned boughs (Claws, +Finesse) → Cunning (+Logic) | **6:** Charm · 5: Vitality · 4: Might, Finesse, Logic, Intuition · 2: Willpower | 12 | the thorn-fighter |
| **Ivy-folk** | Vines (Long, +Endurance) → Ivies (Ears and echo, +Awareness) → Waxy leaves (Slick, +Vitality) → Strangler (Ambusher, +Willpower) → Climbing vines (Climber, +Finesse) → Builder (+Logic) | **6:** Vitality · 5: Charm · 4: Endurance, Finesse, Logic, Awareness · 2: Fortitude | 11 | the climber, the strangler |
| **Moon-blossom-folk** | Small Growth (Small, +Endurance) → Moon-blossoms (Keen eyes, +Awareness) → Rising sap (Living, +Vitality) → Blossom-display (Display, +Charm) → Wind-borne seeds (Runner, +Reflex) → Curious (+Knowledge) | **6:** Vitality, Charm · 4: Endurance, Reflex, Knowledge, Awareness · 2: Fortitude, Willpower | 11 | the charmer, the healer |
| **Mushroom-folk** | Fungi (Rangy, +Endurance) → Mushrooms (the Reliance) (Nose and tongue, +Intuition) → Fleshy stems (Hearty, +Vitality) → Grove (Pack, +Charm) → Tendrils (Hands, +Finesse) → Forager (+Knowledge) | **6:** Vitality, Charm · 4: Endurance, Finesse, Knowledge, Intuition · 2: Fortitude, Willpower | 12 | the network, the forager |

**Want another animal?** Build it on the Ladder (§4.2). A lion is *Great Beasts* + *Lions*; a fox is *Runners* + *Foxes*. Nothing in the quick build is extra or different.

---

## Part Five: The Round and Combat

> **How combat is meant to play** *(author, 2026-11-01)*
>
> - **The world is trying to kill you.** The game isn't about tanking through a fight. It's about being smart and skilled enough to survive.
> - **Open combat is the last resort.** Tactics and threat negation come first: avoiding the fight, ambushing, breaking the enemy's nerve, talking them down, taking away what makes them dangerous.
> - **Being outnumbered is deadly.** A team that fights smart (positions, focuses, covers each other, picks its moment) wins fights a stronger team would lose.
> - **Composure matters as much as health.** Seeing a friend fall, a Critical wound or a death shakes you. Abilities should attack the mind as often as the body, and a broken enemy is as finished as a dead one.
> - **Injuries aren't shrugged off.** They last for days and they leave marks.
> - **A fight is only as deadly as it needs to be:** enough to make you afraid to die, never so much that beating an enemy stops being fun.

### 5.0 The fight on one page ◆ new in v5.0

*Everything a table needs to run a fight. The rest of Part Five explains and adds edge cases; you don't need it to play.*

1. **The round.** Everyone declares (lowest Perception first), then acts in Speed order. Each turn: a **Move**, a **Body** beat and a **Mind** beat. A Move crosses one Zone.
2. **Attacking.** d12 + stat + weapon against the target's **active defense** (one rolled defense a round) or its **Guard** (defense stat + armor, no die). Advantage: roll two, keep the higher. Any Advantage plus any Disadvantage is a straight roll.
3. **The margin is the wound.** 0: a **Clash** (pick a stance in secret; d12 + your best stat; a stance that beats theirs has Advantage). 1: **Graze**. 2–5: **Minor**. 6–9: **Major**. 10+: **Critical**. Each hit can drop **one tier from your abilities and one from a friend's**.
4. **Wounds.** A wound lowers your **maximum** Health at once. Its energy cost is **owed** and paid when the fight ends.
5. **One Reaction a round:** a Ready (a Body beat held for a trigger: a charger, a foe reaching a friend, an intercept), a defense Technique, or a Ward.
6. **Foes are stat cards** (§13.2). Body cards are its Health, Nerve cards its Composure. A hit turns Body cards face-down (Minor 1, Major 2, Critical 3); a turned card's stat counts as 1. Fear turns Nerve cards (a Major on it, a friend dropping, fire or magic: 1 each; the leader falling: all, for the hired and the rank-and-file). No Body cards: down. No Nerve cards: it breaks. **Name its cards; show it when it wavers.**
7. **Heroes' nerve.** Something terrible happens (a friend drops, a monster): roll a **Shock**, one a round. A fail costs Composure.
8. **Down.** At 0 Health you're dying: **6 rounds**, said aloud each round. A friend next to you stabilizes you (1 S + 1 F). **Dropped by a Critical** is a mortal wound: the hired and the rank-and-file die; heroes, veterans and leaders have 1 round (a hero's **Death's Door**: d12 + any stat you can say how vs 10 makes it 3).
9. **Running dry.** A pool at 0 leaves you **Spent** until you rest: no abilities from that pool, Disadvantage on its attacks and checks. You still defend normally.
10. **After the fight (the Come-Down):** pay what you owe, turn over hidden wound cards, take the shakes. Talk is free in a fight, and a broken foe (no Nerve cards) takes an offer of quarter.

### 5.1 The 3-Beat Pulse

A round is **about six seconds**: everyone's turn happens in that span. Every turn, each character gets three beats:

| Beat | Covers | Paid with |
|---|---|---|
| **Move** | Crossing a Zone, climbing, swimming, shifting a space | Free |
| **Body** (Stamina Action) | Strikes, grapples, martial tactics, physical labor | Stamina tokens |
| **Mind** (Focus Action) | Casting Effects, overwatch, aether-tech, social attacks, reading a room | Focus tokens |

A **basic strike** and your **active defenses** are free *(v4.4)*; a social attack, an Effect or a Technique costs energy (§2.4). Effects cost 1 Focus plus whatever Effort and Power you pour in (Part Eight). **You make at most one attack a turn** (§8.2).

**Doubling a beat.** You may give up one beat to take another of a different kind. For example, skip your Body beat and take a second Mind beat, or skip your Mind beat to sprint with two Moves. Doubling costs **1 energy** from the doubled track's pool *(v4.4)*: Stamina for a Body or Move beat, Focus for a Mind beat. Pushing yourself is tiring.

### 5.2 Round order

1. **No refresh** *(v4.4)*: energy is daily (§2.4). Bleed and other ongoing effects that cost tokens tick now.
2. **Information Phase.** Characters **declare** their actions in order of Perception, **lowest first**. The sharp-eyed declare last and get to react to what they've heard.
3. **Execution Phase.** Actions **resolve** in order of Speed, **highest first**. Ties: players choose their order among themselves; between a hero and a foe, higher Reflex goes first *(v4.7)*. **If your target is gone** *(v4.8)*: when your declared target has fallen, broken, fled or surrendered before your turn, you may **redirect your whole action**, its Move included, to any foe you can now reach, or hold it at no cost. The round is meant to feel simultaneous: you declared at the same moment everyone else did, and you adjust to what you see as it happens.
   - **"Any reactions?"** *(v4.7)*. When an attack hits, the GM names the tier **before** applying it and asks. Now is when the target uses an injury-reducer (*Roll With It*, a Ward, a Hide trait) or a counter (*Riposte*, *Take One, Give One*). Once the injury is applied, the window is closed.
4. **End.** Statuses that last "until end of round" fall away.

**Surprise:** a side that wins Stealth against Perception before the fight takes a full free round.

### 5.3 Making an attack

- Choose a target and pay the token.
- **Attacker:** d12 + weapon's stat + Weapon Value.
- **Defender:** d12 + armor's stat + Armor Value.
- Subtract to get the **Net Margin**.

### 5.4 Injury tiers

| Net Margin | Tier | Capacity cost | Energy owed (paid at the Come-Down) | Effect |
|---|---|---|---|---|
| 1 | **Graze** | 0 | 1 | No wound, but a near miss: **−2 Composure** (Part Six). No card drawn. |
| 2–5 | **Minor** | 4 | 2 | **Adrenaline Shock** (Disadvantage on your next roll; it lapses at the end of your next turn if you haven't rolled, v4.7). Draw 1 location card **face-down**. |
| 6–9 | **Major** | 8 | 4 | **Bleed** (lose 1 S or F token at the start of each of your turns). Draw 1 location card **face-up**. |
| 10+ | **Critical** | 12 | 6 | **Staggered**. Draw 1 location card face-up; the part is **destroyed** until Proper Treatment. Needs stabilizing (1 S + 1 F from an ally on an execution beat). |

Physical attacks hit **HP** and draw from the **Body deck**. Composure injuries hit **Composure** and take the **type** their source names (§6.1).

- **Capacity cost** comes off your HP or Composure **maximum** until the injury heals.
- **Reductions: one of yours, one of a friend's** *(v5.0; replaces the v4.12–v4.15 rules)*. However many abilities could turn an injury down a tier (a Ward, *Roll With It*, a Hide trait, *Mountain*), **each hit can drop one tier from your own abilities and one from a friend's** (a *Mend the Blow*, a Ward on you): two at most. Your once-per-scene and once-a-round limits do the rest. A Mend costs the patient nothing.
  - *Why the per-round limit went (Playtest Sims 29–31):* it stopped a light-armored archer stacking reductions, but it also left a ganged-up hero with nothing after the first hit (Sim 31: two heroes dropped in one round), and it needed three more rules to patch (ally help, Pressed hard, Second Wind). The once-per-scene limits on the abilities themselves already stop the stacking.
- **When several heroes are hit at once:** one injury at a time; each hero picks first, then friends.
- **Shredded tokens** are energy lost for the day (§2.4). Body injuries shred **Stamina**; Composure injuries shred **Focus** *(v4.7)*.
- **The bill comes at the Come-Down** *(v4.11, author's ruling)*. In the heat of a fight you don't feel it: pain goes unnoticed and you don't start limping until you stop to catch your breath. So **a hit doesn't take your tokens in the fight.** Note the shred on your sheet as **owed** (Graze 1, Minor 2, Major 4, Critical 6, Stamina for the body, Focus for the mind) and pay the whole bill at the Come-Down (§10.1). If another fight starts before you've had a breather, the bill comes due at your first pause.
  - **What still bites at once:** the **capacity** (your maximum drops: that's how close to death you are), a Minor's **Adrenaline Shock**, a Major's **Bleed** (a token a turn: you can see the blood), and **Major and Critical cards**, which turn face-up now (§5.6). Nobody fights through a broken leg unnoticed; the death spiral starts with the Major, where fights should turn.
  - *Why: shredding on every hit was a death spiral from the first scratch, and it hit low-energy builds hardest (Playtest Sim 27: two Grazes left Tesh at 1 Stamina in round 4). Draining a foe with small hits is no longer a tactic; fights are won through capacity, Composure and nerve.*
- *v2:* capacity costs were raised from 1/3/5 to 3/6/10 (Playtest Sim 1).
- *v3.6:* every tier now starts one point of margin sooner, and costs are **4/8/12**. Duels last about 5 rounds instead of 7, and almost any clean hit draws blood (Playtest Sim 8).

### 5.5 Gear values

Weapon and Armor Values add to the roll only.

| Weight | Value | Holding Fee | Weapon rule |
|---|---|---|---|
| Light | +1 | 0 *(armor too, from v4.5)* | **Flurry:** a Body beat with a Light weapon makes **two strikes** against **one defense** *(v3.8)*. The second comes only if the first hits *(v4.1)*, and it costs **1 Stamina**: the first is a basic strike, the second is training *(v4.4)*. Flurry isn't doubling a beat, so it costs no extra. |
| Medium | +2 | −2 | **Balanced** *(v4.1; v4.14)*: when you miss **or only Graze**, your next attack on that foe has Advantage. **Parry** *(v4.4)*: with it in hand, the first melee attack on you each round rolls with Disadvantage. |
| Heavy | +3 | −3 | **Weighty:** a hit knocks the target [OFF-BALANCE] *(v4.1)*. A basic strike is free (§2.4), but a Heavy weapon can't Flurry or Parry. |

Holding Fees also shrink your day's energy (§2.4). Together these rules balance the weights. ◆ Draft (v2), tested in Playtest Sim 2:

| Matchup (equal stats) | v1 | v2 |
|---|---|---|
| Heavy vs Light | 87% / 13% | 48% / 52% |
| Heavy vs Medium | 71% / 29% | 55% / 45% |
| Medium vs Light | 72% / 28% | 43% / 57% |

### 5.6 The location decks ◆ Draft

Each deck has 12 cards. Shuffle a fresh deck for each combat.

**Body deck**

| Card | Tag locked |
|---|---|
| Head | [NEURAL] |
| Eyes | [VISUAL] |
| Throat | [VOCAL] |
| Left Arm | [1-ARM] |
| Right Arm | [1-ARM] |
| Left Leg | [BIPED] |
| Right Leg | [BIPED] |
| Chest | Lose 1 Stamina each round: it hurts to breathe |
| Gut | Bleed doesn't stop without a Combat Patch |
| Spine | Disadvantage on Balance |
| Tail/Wing/Fin | That Being trait is lost (if none: Graze only) |
| Glancing | No location |

**Mind injuries** don't use a deck *(v3.10)*. Every Composure injury has a **type** named by whatever caused it (Fear, Doubt, Anxiety, Rage, Grief or Madness); see §6.1.

**Lockouts:**
- A **locked** tag puts **Disadvantage** on every roll that needs it *(v5.0; it used to double energy costs)*. A locked **[BIPED]** also halves your Move: half a Zone.
- A **destroyed** part (a Critical card) disables those actions entirely.
- Losing both arm cards disables [1-ARM].

**Delayed resolution:**
- Minor cards stay **face-down** until the **Come-Down** after combat, applying only Adrenaline Shock. Shredded tokens wait for the Come-Down too (§5.4, v4.11).
- Major and Critical cards flip at once, so wounds start shutting fighters down mid-fight. This is the death spiral that ends battles.

**Escalation:** drawing a second card for a location you already hold escalates that injury one tier, up to Critical.

### 5.7 Positioning ◆ rewritten in v3.4

Positioning works at two scales. Use **Zones only** to run a fight in the mind's eye. Add **spaces** on a grid when exact placement matters.

**Zones and spaces**
- A **Zone** is a room, a deck, an alley, a slope: an area with a clear edge. A Zone is up to about **6 spaces** across.
- A **space** is one creature's footing, about two strides.
- **One Move beat** does **one** of two things *(v4.3, clarified in v4.7)*:
  - **crosses into the next Zone.** Anyone can, whatever their Speed. You can end anywhere on its near side, next to whatever stands there;
  - **or shifts within your Zone** by **1 space for every 5 Speed**: 1 space below Speed 10, 2 at 10–14, 3 at 15–19, 4 at 20+.
  - *Example: Tesh (Speed 9) crosses a meadow one Zone per Move, like everyone. Inside a Zone, though, he shifts only 1 space a beat, where Wick (Speed 15) shifts 3.*
- **Adjacent** includes diagonals *(v4.7)*.
- **Size:** a Tiny creature can share a space. A Massive one fills **2×2 spaces** and counts as adjacent to anything touching that block.

**Range bands**

| Band | Means | Who reaches it |
|---|---|---|
| **Engaged** | The next space | Every melee weapon; Touch Effects |
| **Reach** | Two spaces off | Polearms and whips; the Long frame |
| **Close** | Anywhere in your Zone | Thrown weapons; every ranged weapon |
| **Near** | An adjacent Zone | Light ranged weapons (darts, hand crossbows, throwing knives, chakrams); Ranged Effects |
| **Far** | Two Zones away | Medium ranged weapons (bows, thrown spears, returning weapons, grenades); Ranged Effects |
| **Distant** | Three or more Zones | Heavy ranged weapons (heavy crossbows, muskets, siege engines and fire-arrows) |

- Shooting **one band past** a weapon's reach is at **Disadvantage**. Two bands past is out of range.
- **Shooting into melee** (at a target engaged with someone else) is at **Disadvantage**. *Geometry* (the Surgeon) removes this.

**Engagement**
- You're **engaged** with every foe in a space next to you.
- **Leaving engagement:** when you move away from an engaged foe, it may make a **parting strike** as its Reaction (§11.4). *Slip*, *Light Feet* and the Clash's *Disengage* avoid this.
- **Shifting 1 space** while staying next to the foe doesn't provoke.
- **Ranged while engaged:** you can shoot, but at **Disadvantage**.
- **Keep Your Distance** *(v4.5)*: with a ranged weapon in hand, you can leave engagement by spending **1 Stamina** instead of drawing a parting strike. You give ground; they have to cross it again.

**Shooting a charger** *(v5.0; replaces Under the Bow)*. Crossing open ground at a shooter is dangerous because the shooter can **Ready**: "the first foe that comes at me across open ground." The shot comes before the charger arrives, and a hit of Minor or worse **stops its Move where it is**. One Ready, one charger; everyone else gets through. *(Under the Bow's check, flinch, wait-them-out and one-mover rules are gone: Sims 27–28 showed one archer could wall a bridge with it, or do nothing.)*

**Flanking**
- A foe is **flanked** when two of its enemies are next to it on opposite sides, or three are next to it anywhere.
- Attacks against a flanked foe have **Advantage**. *Wide Eyes*, *Eyes Behind* and *Pack-Sense* prevent it.

**Cover**

| Cover | Example | Effect |
|---|---|---|
| **Partial** (half) | A crate, a rail, a low wall, a friend's body | Ranged attacks and Areas against you roll with **Disadvantage** |
| **Full** | A wall, a closed hatch | Can't be targeted from that side; Areas still reach you if they fill your space |

**High ground:** striking down at a foe from above (a deck, a stair, a wagon) has **Advantage**. A flier aloft has the high ground on everyone below.

**Ground**
- **Difficult** (mud, scree, deep snow, a heaving deck): a Move beat covers only **1 space** or half a Zone.
- **Hazard spaces** ([HAZARD], [CORROSIVE], [VOLATILE], [UNSTABLE]) are in Appendix A.

**Forced movement**
- **Shove or pull:** a Body beat (1 S). Roll Might against the target's **Footing** (half Balance + 5). Win, and you move it **1 space**, +1 more for every 3 points of margin. Into a wall or another creature, it's also [OFF-BALANCE]. Off a ledge, it falls.
- **Trip:** the same roll; win and the target is [PRONE].

**Grappling**
- **Grab:** a Body beat (1 S). Roll Might or Finesse against the target's Might or Reflex. Win, and the target is [GRAPPLED].
- **[GRAPPLED]:** the target can't Move away, and it's at Disadvantage on attacks against anyone but you. You can still attack it, at **Advantage**. While you hold it, your Move drags it with you at half speed.
- **Breaking free:** a Body beat. The target repeats the roll against you and wins on a tie.
- **Holding is free** *(v4.12)*: no beat and no token each round. A held foe can try to break free, or attack: you normally, anyone else at Disadvantage ([GRAPPLED], §16). **You let go** if you Move away without dragging it, take an intercept elsewhere, are knocked [PRONE] or [STUNNED], or choose to.
- **Grabbing it back:** a Grab (1 S), or a hit with anything that grapples on a hit (*Wrap*, *Lockjaw*) at no cost.
- **A tie on a Grab, shove or trip** (a margin of exactly 0) is a **Clash** (§5.8), as with attacks *(v4.12)*. Only breaking free wins on a tie.
- **A tie at range** *(v4.14)*: when attacker and target aren't within reach of each other, nobody can lock, so a margin of 0 is a **near miss: a Graze.**

**Hiding**
- To become [HIDDEN] you need **cover or darkness** and a Move or Body beat. Roll d12 + half your **Stealth** against each foe's Perception guard (half Perception + 5).
- You stay hidden until you attack, shout, or step into the open. **Attacking from hiding** is at **Advantage**, and the target can't use a Reaction against it.

**Take your time (Aim)** *(v4.7)*. Instead of attacking this turn, you line up the shot or set your feet: give up your attack (you may still shift and defend). **Your next attack, next round, has Advantage**, with a bow, a blade or a maul alike. Against a target in half cover, the Advantage cancels the cover's Disadvantage: patience beats cover. The aim is **spoiled** if you take an injury, or make a full Move into another Zone, before you strike.

**Charging and readying**
- **Charge:** move at least 2 spaces in a straight line, **or cross into the next Zone straight at the foe**, and strike in the same turn, at **Advantage**. A doubled Move counts. Until your next turn, attacks on you have Advantage too.
- **Ready:** give up your Body beat to name a trigger ("the first foe to come through the hatch"). When it happens, take that Body action at once. It counts as your Reaction for the round.
  - **Step to meet it** *(v4.11, author's ruling)*. If you haven't used your Move this turn, your Ready may include a **1-space step** to bring the trigger into reach. It spends your Move. *A maul can now answer a glaive that swings from 2 spaces.*
  - **"Attacking" means on your own turn** *(v4.11, author's ruling)*. Anything that lasts "while you haven't attacked" (Shield-Kin and the like) is broken only by an attack you make on your own turn. A counter-strike, a Readied strike or an intercept doesn't break it.
  - **Intercept** *(v4.11, author's ruling)*. A Ready's trigger may be **"a foe attacks an ally next to me."** When it fires, you take that attack instead: it comes at you, against your active defense or your Guard, as you choose. It's the guardian's job: plate and a shield make it worth doing. *(Playtest Sim 27: the party's two melee builds made no attack in five rounds against bows and a glaive.)*

**Area attacks and Effects**
- An **Area** fills everything within **1 space of a point** (or a whole Zone at T7+, or where an ability says so).
- **The attack rolls against everyone's Dodge** *(v4.3, fixed in v4.5)*: the attacker's total must beat half your Speed + 5, with no die on your side, as a shove rolls against Footing. Traps, blasts, falling stone and collapsing decks work the same way. Partial cover puts the attack at Disadvantage. *Dive Clear* (the Dodger) gets you out.
- **Chases, races and breaking away** are Speed checks: d12 + half Speed, opposed, or against a Difficulty (§1.4).

### 5.8 The Clash

When the Net Margin is **exactly 0**, both fighters lock together.

1. Each side **secretly** picks one of six **stances**. Reveal together, and the GM names both aloud ("you Pressed; it Maneuvered").
2. **Stances beat stances** *(v4.13, author's ruling)*. Each stance beats two others, loses to two, and is even with one. **The side whose stance beats the other's rolls with Advantage.** Even stances, and **the same stance on both sides** *(v4.14)*, roll straight.
3. Roll off: **d12 + your best stat** *(v5.0)*. Weapon and Armor Values don't count. The stance doesn't change your number; it changes who has Advantage and what happens.
4. **The winner's stance** delivers its effect. **The loser's stance** applies its vulnerability to the loser.
5. A tie means the Clash continues next round, and both sides pay **1 S + 1 F** each round it holds. Pick again each round.

| Stance | Beats | Winner delivers | Loser suffers |
|---|---|---|---|
| **Press** | Trick, Disengage | Moves 1 space forward and lands a Minor injury | Overcommits: +1 tier on the next hit they take (until the end of their next turn) |
| **Trick** | Disengage, Hold | Bypasses guard: the next hit ignores Armor Value | Bluff exposed: [STUNNED], loses their next Body beat |
| **Disengage** | Hold, Feint | Parting strike (Graze) and leaps 1 space back | Thrown back 1 space into terrain: [OFF-BALANCE] |
| **Hold** | Feint, Maneuver | Strikes from a fixed stance (Minor) and anchors | Anything they were channeling detonates: [HAZARD] on their space |
| **Feint** | Maneuver, Press | Swaps spaces with the target | [STAGGERED]: the next strike against them is unopposed |
| **Maneuver** | Press, Trick | Shifts 1 space and lands a flanking strike (Minor) | Steps straight into the line: takes a Graze |

**Even pairs** (no Advantage): Press and Hold (strength against bracing), Trick and Feint (two liars), Disengage and Maneuver (both moving).

*The wheel, for the table:* **Press → Trick → Disengage → Hold → Feint → Maneuver → Press.** Each stance beats the next two around the wheel, and the one straight across is even.

- **Why** *(Playtest Sim 29)*: before v4.13 a stance only chose your stats, so every fighter picked the stance with their best stat and the secret pick hid nothing. Now a brute who always Presses can be read and beaten by a Feint, and sometimes the right call is a stance with your weaker stat.
- **GM tip: habits.** Give a foe a favorite stance (a bruiser Presses, a duelist Feints) and use it about half the time. Players who watch a foe learn its habit. *Read the Room* (Cunning) sees the stance before you pick, and is now worth a great deal.

- *Why one stat (v5.0):* tying stances to stat pairs trapped lopsided builds in one stance (Sim 30) and took a fallback rule to fix. Now every fighter rolls their best and the guess is the whole game.

Hiding which stance you picked is the game within the game.

### 5.9 Starvation and the Zero State

- **Spent** *(v4.4; v5.0)*: a pool at 0 leaves you **Spent** in it until you rest. **Spent in Stamina:** no Techniques, Effort or Reactions that cost Stamina, and **Disadvantage on your Body attacks and checks**. You can still Move, make a basic strike, and **defend normally**. **Spent in Focus:** the same for Focus and Mind. Workings need their energy, or overreach (§8.5). If the bill at the Come-Down is more than you have, you go to 0, and that's all: being Spent until you rest is the price. *(The rest-debt rule of v4.12–v4.15 is gone.)*
- **Zero HP** means **Neutralized** (down, dying, dismantled). **Zero Composure** means a **Psychic Break** (catatonia, fugue, fragmentation). While in the Zero State, you have no active defense: attacks hit your **Armor Value alone** *(v3.4)*.
- **The dying countdown** *(v4.11, author's ruling)*. Dropping to 0 Health is the worst condition a body can be in. You're down and out of the fight, and you don't get back up on your own.
  - **You have 6 rounds** (about half a minute). The count drops by 1 at the end of every round. At 0, you die.
  - **A mortal wound** *(v5.1, author's ruling)*: when the blow that drops you is a **Critical**, there's no six-round count. **Hirelings and rank-and-file die.** Heroes, veterans and leaders have **1 round**: a friend already next to you can stabilize you, or you die at the end of the round.
  - **Death's Door** (heroes only): when a mortal wound lands, roll **d12 + any stat you can say how** against **10** (Willpower to refuse it, Vitality to hold the blood in, Charm to make someone come back for you). On a success your clock is **3 rounds**, not 1.
  - **The GM says it aloud every round:** "Gobbet is down: 4 rounds."
  - **Treatment stops it.** An ally next to you **stabilizes** you (a Body beat, 1 S + 1 F; **with a field kit, 1 token of either** *(v4.12)*), or a healing working reaches you. You stay down, out of the fight but alive, until the fight ends; then Proper Treatment (§10.2) gets you back on your feet.
  - **More damage speeds it up.** A hit on someone who's down: a Graze or Minor takes **1 round** off the count, a Major **2**, and a Critical kills. Finishing someone is easy; that's the point. **A hit on someone who's been stabilized** starts the count again at 6, less the hit's cost *(v4.15)*.
  - **No help means death.** No roll saves you. Only somebody else can.
  - **After the fight** the count keeps running. Most of the fallen who nobody reaches die where they lie.
- **Zero Composure works the same way:** a **Psychic Break**, out of the fight, with its own 6-round count. An ally who **grounds** you (a Body beat, 1 S + 1 F: a hand on the shoulder, a slap, your name said hard) or a Rally stops it. At 0 the break becomes lasting: a Critical-type Composure injury of the type that broke you, until Proper Treatment.
- *Why (v4.11): the old Adrenaline checks needed a 12 on the first roll, so a 12-Health creature died about 92% of the time on its first turn down, while a lucky few leapt back up mid-fight. The countdown gives everyone the same window for a friend to reach them, makes the fallen an objective, and keeps down meaning down.*
---

### 5.10 Fear, morale and breaking ◆ new in v3.7

Every fight is also a fight for nerve. **Composure is a second health bar**, and it runs out the same way.

**Shock.** When something terrible happens where you can see it, you resist: roll **d12 + the better stat of that injury type's pair + your Anchor Value** (§6.1). On **less than 10**, take a **Composure Minor** of that type.
- **One Shock a round** *(v5.0)*, whatever the cause. If two allies fall in the same round, you roll once. *Sim 31: two friends dropping took a penitent from Composure 9 to 1 in one round without a blade touching him.*

| Trigger | Type | The roll |
|---|---|---|
| An ally drops into the Zero State | **Grief** | — |
| An ally takes a Critical injury | **Fear** | Advantage |
| An ally dies | **Grief** | Disadvantage |
| A monster, a blowout, an Anomaly, the impossible | **Madness** | Disadvantage |
| You're ambushed or surprised | **Anxiety** | — |
| Your leader breaks, flees or falls *(v4.7)* | **Fear** | — |

*Veterans rarely fail; green troops often do.*

**Foes break when their Nerve is gone** *(v5.2; Resolve became the Nerve cards)*. Nobody runs at the first scratch, and nobody gives up because of a sum on their Health. **A foe's Nerve cards are its composure** (§13.2): **Hireling 1, Rank-and-file 2, Veteran or Leader 3.** Foes don't roll Shocks. Things just **turn their Nerve cards face-down**:

| What happens | Nerve cards turned |
|---|---|
| It takes a Major or worse; a friend beside it drops; fire, magic or a monster turns on it | **1** each |
| A Composure injury lands on it | Graze 0, Minor 1, Major 2, Critical 3 |
| **Its leader goes down** (drops, breaks, flees or yields) | **all of them**, for Hirelings and Rank-and-file |

- **No Nerve cards face-up:** a foe looks for a way out: flight, surrender, begging, playing dead. A **Sworn** fanatic never does.
- **The GM shows it** at half its Nerve cards or fewer ("the stoats keep glancing at Rusk").
- **Health doesn't decide it.** A foe with two Body cards left and its Nerve intact fights on; one that took a Major and saw its friend drop may run while it still can.
- **A hero on their last legs** (Composure at a quarter or less, rounded down) is told so by the GM. What a hero does is the player's choice: nobody forces a hero to run. Heroes roll Shocks; foes don't. Heroes only make the Shocks in the table above.
- **Both roads count.** An ugly wound breaks a foe's will to stay as surely as a threat does. Blades and words both end fights.

**Breaking.** At **0 Composure**, you **break**: a Psychic Break (§5.9).
- **A foe that breaks** flees, surrenders, freezes or begs, as the GM likes. It's **out of the fight**, alive. A broken enemy is as finished as a dead one, and it costs no blood.
- **A hero who breaks** is out of the fight too: frozen, fleeing or sobbing behind a barrel. **Grounding** (Part Six) is the way to hold on.
- **Bosses don't break from Shock,** but social attacks still reach them.

**Dread (type)** *(v3.8, typed in v3.10)*. Many Techniques carry **Dread**, with a type in brackets: a hit that reaches **Major or worse** also deals a Composure injury of that type, one tier lower (a Major brings a Minor; a Critical brings a Major). Seeing your own body opened is its own wound.

**Social attacks** *(v3.10)*. Each stat has **one** dedicated Composure attack, made with its Prop (§6.2). It's mainly for social scenes. In a fight, Composure is worn down **only** by what happens and by the riders on Techniques and Effects (v4.8). The six Mind Defense Callings (Ward-Cloak, Reckoner, Watcher, Hunch, Peacock, Penitent) add their **Rank** to your Shock rolls.

**Words aren't weapons** *(v4.8, author's ruling)*. Once steel is out, nobody is argued, flattered or shouted into breaking. **In a fight, Composure damage comes only from combat effects:**
- **Dread** on Techniques, and **Shock** (§5.10);
- **near misses** (Grazes) and the **typed riders** of Callings (*Taunt*, *Humiliate*, *Grand Gesture*, *Sentence*, and the rest: a Technique that makes a social attack is a combat effect);
- **Effects** that deal Composure injuries (Aura's *Dissonance*, Lex's Commands and the like).

The plain social attacks of §6.2 (Persuade, Intimidate, Command, Argue and the rest, on a Mind beat) are for **hostile** scenes **before steel is drawn**: the standoff at the ford, the interrogation after. A deal, a haggle or a favor is **Persuasion** (§6.3) and wounds nobody *(v4.10)*. In a fight, **talk is still free**: you can shout an offer of quarter or a warning, and a foe on its last legs (above) may take it. But it doesn't wound.

**Threat negation: the better ways to win.**
- **Don't fight:** sneak, bribe, misdirect, go around. Combat is the last resort.
- **Strike first:** an ambush gives a full free round (§5.2).
- **Break them:** drop the leader or the biggest one first. Every fall forces Shock rolls, and a crowd that breaks runs.
- **Take away the threat:** disarm, destroy the cannon, cut the bridge, put out the lamp.
- **Offer a way out:** a foe on its **last legs** (below) will usually take a chance to surrender or flee. Let them.
- **Leave:** disengage behind cover and run. Living to try again is a win.

*Playtest Sim 9: with Shock and breaking, four T2–T5 heroes against 2 soldiers each go from 1–11% wins to 40–54%. About 1 foe in 5 runs instead of dying. Veteran foes (T8+) rarely break, so a fight against them is still a death-trap.*

## Part Six: Composure Combat ◆ rewritten in v3.9

Words, sights and nerves cut too. **Composure is fought for exactly like health:** the same opposed roll, the same Net Margin and injury tiers (§5.4), the same active defense and Guard (§1.2). It hits **Composure** instead of HP, and every Composure injury has a **type** (§6.1).

Composure combat isn't a separate mode. It runs alongside every fight. The near-miss, the friend who falls, the brute who snaps a spear one-handed, the scarred veteran who doesn't blink: all of it lands on Composure while blades land on flesh.

**Two arenas** *(v4.8)*. **Out of a fight** (a parley, an interrogation, a standoff before anyone draws), words are the weapons: the social attacks below, with Props and Anchors. **Not every talk is a fight, though** *(v4.10)*: haggling, bargaining, asking a favor and a bluff at a bored gate use **Persuasion** (§6.3), one roll that wounds nobody. Composure damage is for **hostile** talk: interrogation, intimidation, breaking a standoff, moving someone against their will. **In a fight**, words aren't weapons. Composure is worn down only by combat effects (§5.10): Dread, Shock, near misses, typed Calling riders and Composure Effects. A social standoff turns into a fight the moment someone strikes, draws on someone, or casts a hostile working.

**Mind gear** (§12.4). Every stat has a **Prop** and an **Anchor**, the Composure versions of a weapon and an armor.
- A **Prop** is how you get into someone's head. It isn't magic: it's an item, a token, a stance, a scent, a noise, anything that makes your opponent *see something about you*.
- An **Anchor** keeps you steady. It focuses or grounds you: a worry-stone, a breathing count, a title you can stand behind, the bite of a strap.

**The Mind attack** *(out of a fight, v4.8)*. Spend your **Mind beat** (1 Focus) on your stat's social attack (§6.2). It counts as your one attack for the turn, and deals that attack's type.

> **Attacker:** d12 + the Prop's stat + Prop Value
> **Defender (active):** d12 + the Anchor's stat + Anchor Value
> **Defender (Guard):** the Anchor's stat + Anchor Value

- **One voice** *(v4.10)*: when several of you pressure the **same target** in a round, one speaks and the others back them up, which gives the speaker **Advantage**. It's one attack on that target per round, however many of you join in. The same goes for a gang leaning on one hero. Pick different targets, or keep at one over several rounds.
- **Active Mind defense:** you get **one active Mind defense a round**, separate from your Body one, and your Defense Calling's extra active defenses apply to both (§1.2). Choose which Mind attacks to roll against, before the attacker rolls.
- **Bare words or a bare face:** with no Prop or Anchor, the GM names the stat that fits the approach (Charm to persuade, Willpower to intimidate, Logic to argue, Intuition to bluff) and the value is +0.
- **Reach** *(v4.7)*: a social attack reaches anyone who can hear and see you clearly, up to **2 Zones**.
- **A tie** (a margin of 0) on a social attack is a **stalemate**: nothing lands. The Clash is for bodies.
- **Talk is free.** Words without a Mind beat and Focus are roleplay: they can open a door, but they don't wound. To get a yes from someone who isn't your enemy, it's **Persuasion** (§6.3). To push someone who refuses to move, it's a social attack.
- **Anchors steady you against Shock:** add your Anchor Value to every Shock roll (§5.10).

**What Composure injuries do.** They use the injury table (§5.4): capacity comes off Composure, tokens are owed from Focus (paid at the Come-Down, v4.11), and the tiers carry over. A Minor gives Disadvantage on your next roll, and so on.
- **No random cards:** a Composure injury takes the **type** its source names, and that type says what it does (§6.1).
- **At 0 Composure you break** (§5.10).

**The near miss.** A **Graze** is a blade that missed by a hair. It does no harm to the body, but it costs **2 Composure** of **Anxiety** *(v3.9)*.

**Grounding:** when you take Composure damage, you may instead take a **Graze or Minor physical injury** you inflict on yourself (a fist into a wall, the bite of a penitent strap). It absorbs the Composure hit and clears [STUNNED] or [CONFUSED].

### 6.1 The six kinds of Composure injury ◆ new in v3.10

Composure breaks in different ways. Intimidation brings fear; persuasion brings doubt; a near miss frays the nerves; a jeer stings the pride; a friend's death brings grief; the whispers bring madness. **Every rule, Technique and Effect that deals Composure damage names its type.**

Each type has a **Body–Mind pair** (one of the six Kingdom pairs):
- **You resist it with the pair.** A Shock roll uses the better of the two stats.
- **Anchors of either stat protect better:** Advantage to defend against that type.
- **You can Ground it** (a self-inflicted physical injury, below) only with a Body action that uses the pair's Body stat.

| Type | Pair | What it is | Sources |
|---|---|---|---|
| **Fear** | Fortitude + Willpower | Threat, horror, the will to stand | Intimidation, Commands, Dread on big hits, an ally's Critical |
| **Doubt** | Endurance + Logic | Being argued, persuaded or tricked out of your purpose | Argument, persuasion, a good bluff, a feint |
| **Anxiety** | Reflex + Intuition | Nerves, panic, the loss of inner calm | Near misses (Grazes), startles, ambush, being watched |
| **Rage** | Might + Knowledge | Pride stung; knowing yourself enough to keep your temper | Mockery, goading, humiliation, being disarmed or tripped |
| **Grief** | Vitality + Charm | Loss, despair, the bonds that break | An ally falling or dying, failure, hopelessness |
| **Madness** | Finesse + Awareness | Losing hold of what's real: hallucination, the whispers | Monsters, blowouts, Anomalies, the whispers, forbidden truths, omens |

**What each type does.** A Minor gives the usual Adrenaline Shock (Disadvantage on your next roll); its lingering effect shows at the Come-Down, as with Body cards. A Major takes effect at once. A Critical is the worst of it, and leaves a mark until Proper Treatment.

| Type | Minor (shows at the Come-Down) | Major (now) | Critical (now) |
|---|---|---|---|
| **Fear** | A flinch: Disadvantage on your first roll against that kind of foe next scene | [SHAKEN]; Disadvantage on attacks against the source | [TERRIFIED]: your Move goes away from the source, and you can't attack it |
| **Doubt** | Second thoughts: you can't use your Temperament trait next scene | Hesitation: you lose your next Mind beat and can't Ready | You concede: stand down, agree, or let the GM redirect one of your actions |
| **Anxiety** | Sleepless: no benefit from your next night's rest beyond restoring your energy | Jumpy: Disadvantage on Perception, and you can't Ready or hold your action | [FUGUE] for a round: freeze, bolt or lash out at the nearest thing |
| **Rage** | A grudge: Disadvantage on any social roll with the source until it's settled | [ENRAGED]: [LOGICAL] locked, Advantage on Might attacks, and you must attack the source | Berserk: no active defenses at all until the source falls or the next round ends |
| **Grief** | Mourning: lose 2 Focus, and you can't recover Focus by a short rest until you've had a quiet day | No ally's Rally, Effect or Help can benefit you this scene | You give up: no Body beats for a round, and you won't attack again unless you're attacked |
| **Madness** | A crack in the world: the GM may describe one small false thing to you next scene | A hallucination: the GM adds one false thing to the scene, and you believe it | The whispers take hold: [COMPELLED] by the whispers (the GM) for a round. A fixed delusion lasts until Proper Treatment |

*Nulls can't hear the whispers: they're immune to Madness that comes from the whispers (but not to what their own eyes see). Avians, bound by the Truth Geas, get Advantage against it.*

### 6.2 The twelve social attacks ◆ new in v3.10

Each stat has **one** dedicated Composure attack, made with its Prop (or bare-handed at +0). It's used **out of a fight** (v4.8: in a fight, only Techniques and Effects that make one count). It's a full attack: your Mind beat and 1 Focus, against the target's active Mind defense or Guard. It deals the type shown.

| Stat | Attack | Type | What it looks like |
|---|---|---|---|
| Might | **Intimidate** | Fear | The snapped spear, the looming bulk, the fist through the table |
| Endurance | **Wear Down** | Grief | You will not stop; they slowly understand they can't win |
| Finesse | **Mock** | Rage | The flourish, the smile, the knife walked over the knuckles |
| Reflex | **Startle** | Anxiety | The snapped fingers, the feint, the pebble at the ear |
| Vitality | **Lament** | Grief | The wound shown, the dead child's shoe, the cost laid bare |
| Fortitude | **Goad** | Rage | "Is that all?": the scar shown, the hand held in the flame |
| Knowledge | **Forbidden Truth** | Madness | The relic, the thing they shouldn't have been told |
| Logic | **Argue** | Doubt | The ledger, the proof, the hole in their story |
| Awareness | **Unsettle** | Anxiety | "I see you": the stare from the dark, the glint, the flash |
| Intuition | **Omen** | Madness | The mask, the black feather, their fortune read aloud |
| Charm | **Persuade** | Doubt | Regalia, incense, the reasonable voice and the open hand |
| Willpower | **Command** | Fear | The bell, the writ, the name that must be obeyed |


### 6.3 Persuasion: a yes without a wound ◆ new in v4.10

Most talk isn't a fight. You want a better price, a night's lodging, the gate opened, the clerk to look the other way. You aren't trying to hurt anyone, so nobody takes Composure damage. *(Playtest Sims 25–26: wounding a toll-keeper into a deal felt wrong, and four heroes dog-piling one man with social attacks broke him in a round.)* Persuasion is a skill check; their Composure only sets how hard it is.

**One roll, one speaker.** The one doing the talking rolls **d12 + the stat that fits the approach + a Prop's value** if a Prop fits (Charm to charm, Logic to argue the numbers, Intuition to bluff, Knowledge to cite the law or custom, Willpower to insist). It's an unopposed check (§1.4).

**Their Composure is the Difficulty** *(author's ruling)*. The Difficulty is the target's **current Composure**. A calm merchant at Composure 14 is a Hard sell; rattle him down to 10 and he's close to Standard. Composure runs about 10–17, so it sits on the usual ladder (§1.4).
- **Softening them up works, but it's hostile.** A social attack (§6.2) first lowers their Composure and so the Difficulty, but they know they were pushed. An intimidated man says yes and remembers you; the GM can make that cost you later.

**What you ask.** A small ask, a real offer, a favor owed or a shared enemy gives **Advantage**. An ask against their interest, or a story they have reason to doubt, gives **Disadvantage**. An ask against their **orders or their duty** can't be won by Persuasion at all: that takes pressure (§6.2).

**Helping.** The others don't roll. An ally who adds something real (a fact, a coin on the table, a nod at the right moment) gives the speaker **Advantage**; Advantage doesn't stack, so four voices are still one roll.

| Margin | Result |
|---|---|
| **7 or more** | **Yes, and more:** a better price, a friend, a door left open for later. |
| **3 to 6** | **Yes.** |
| **0 to 2** | **Yes, for a price.** They name it: a fee, a favor, a promise, a risk you take on. |
| **Below 0** | **No.** The same pitch won't move them again this scene; it takes new leverage. |

- **It's free.** Talk costs no Focus and no beat. One try per pitch.
- **When it turns hostile,** it stops being Persuasion. To make someone do what they've refused, to frighten them, to break their nerve, or to get answers they won't give, use the social attacks (§6.2) and Composure.
- **A group** gets one speaker here too (One voice, Part Six): the rest give Advantage.
- **Avians can't lie.** An Avian's bluff is technical truths, and the GM judges whether it holds.

---

## Part Seven: Chaos

Chaos is the thirteenth: raw and unmade, the stuff the twelve Powers are ground out of. Every working of a spark pushes the world a little toward it. Nulls neither push nor pull: chaos simply finds nothing in them to grip.

### 7.1 The Chaos Number

At the start of each scene, the GM rolls the **Chaos die** (d12) and leaves it showing. Its face is the **Chaos Number**, and it names the Power that's leaking. The numbers follow **the wheel** (§8.2):

| 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Anumis | Mass | Omen | Motus | Vita | Aura | Ratio | Ordo | Lux | Flux | Nexus | Lex |

**Under a flow** ◆ Draft (v2): when the scene sits under a trunk flow (Port Sunder lies under Ordo's; the Caldera's forges under Nexus's), the GM may set the Chaos Number to that flow's Power instead of rolling. The land shows it: frost out of season, wind that never drops, slopes that slump.

### 7.2 The Chaos Tracker ◆ Draft

The Tracker runs from **0 to 12** ticks.

**Adding and removing ticks:**

| Cause | Ticks |
|---|---|
| Sparks cast Effects this round | **+1 a round**, however many sparks cast *(v3.3)* |
| Any spark pours in more than 6 Effort and Power this round | +2 instead |
| A spark Glitches | +1 more |
| Some Wild Resonance results | +2 or +3 |
| A blowout | +3 |
| **Dead water:** two counterweight Effects meet and cancel (§8.8) | −1 |
| **A quiet round:** a full round passes with no spark casting in the scene | −1 |

*Casting is counted per round, not per caster: chaos is drawn to Power in use, and three sparks working at once draw it no faster than one. Glitches, Wild Resonance and blowouts still add their own ticks. (v3.3, from Playtest Sim 5: without this, three sparks lost to three Nulls 36/64.)*

The Tracker can't go below 0. **Nulls never add or remove ticks** (v2: canon says Nulls don't dampen magic).

**Thresholds:**

| Ticks | State | Glitch window |
|---|---|---|
| 0–3 | **Calm** | None *(v3)* |
| 4–7 | **Restless** | Exact match |
| 8–11 | **Surging** | Match ±1 |
| 12 | **Breach** | See below |

- **Restless:** sparks show their tells openly.
- **Surging:** a surge is coming through. Dragonstone sings, aether-tech sputters (its rolls are at Disadvantage), and **overchannelling now risks a blowout** (§7.5).
- **Breach:** the Zone becomes a **Chaos Zone**. Apply *The Perfect Storm* (result 12 on the table in §7.4), reroll the Chaos Number, and reset the Tracker to 6.

**Shadowfall** ◆ Draft (v2): for its thirteen days the flows slow almost to a stop. Every spark's Effect costs 1 more Stamina token, the Tracker starts every scene at 0, and seals and wards of every Power are easier to push or hold (Advantage on the roll, §8.8). Only in Shadowfall does the thirteenth sign, **the Whisper**, show in the Shatter.

### 7.3 Glitches

Only a roll that uses a Power can Glitch: a spark's Effect, an aether-tech device, a charm or a relic. *(v2: v1 let any roll Glitch.)* When such a roll shows a natural number inside the **Glitch window**, a **Glitch** happens:

- the Tracker gains +1;
- the GM rolls on the **Wild Resonance** table;
- the result centers on the action that glitched.

**Nulls never Glitch,** because nothing in their rolls is a Power. A Glitch effect that reaches a Null **passes over them**: it finds nothing to grip and leaves the Null untouched. It doesn't jump to anyone else.

### 7.4 Wild Resonance

| d12 | Type | Effect |
|---|---|---|
| 1 | Resonance | **Kinetic Reversal:** the actor takes Disadvantage on their next roll; the target gains Advantage. |
| 2 | Whiff | **Elemental Swap:** the target is unharmed; the space becomes [CORROSIVE] or [VOLATILE]. |
| 3 | Resonance | **Slingshot:** the actor and the target swap places. |
| 4 | Whiff | **Vocal Echo:** the target is unharmed; the Zone is [MUTE] for 1 round. |
| 5 | Dud | **Colour-Turn:** colors invert. +2 ticks. |
| 6 | Resonance | **Friction Loss:** the actor slides 2 Zones back; the ground becomes [UNSTABLE]. |
| 7 | Resonance | **Backlash:** the actor takes a Minor Composure injury; the target becomes [CONFUSED]. |
| 8 | Whiff | **Lodestone Pull:** all loose metal within 1 Zone flies 1 space toward the target. |
| 9 | Whiff | **Sudden Rot:** the target is unharmed; the actor's weapon becomes [BRITTLE]. |
| 10 | Dud | **Masonry Turns:** every exit from the Zone becomes [BRITTLE]. +2 ticks. |
| 11 | Resonance | **Echo:** the nearest corpse's last motion replays as a phantom strike on the closest creature, then fades. |
| 12 | Catastrophe | **The Perfect Storm:** everything in the Zone falls [PRONE] and is [EXPOSED]. +3 ticks. |

### 7.5 Overreach and the cost of the spark

Channelling Chaos, aether fever, brittleness and the full cost ladder now live with casting, side by side with the Null's (§8.5). Blowout stays here.

### 7.6 Blowout ◆ Draft (v2, from the author's ruling of 2026-10-31)

Pushing past the limit is dangerous on its own, and chaos is drawn to Power in use and corrupts what it touches. A blowout is the two together: **a random effect, many times stronger than the Power that was being used, and usually nothing like it.** No two are the same.

When you blow out:
1. The working is lost, and you take a **Critical** injury (Body deck).
2. The Tracker gains +3.
3. Roll a d12 on the table. **Strength** is your **Power Scale × 3** (at least 6): it sets rounds, spaces or the number of creatures, as the entry says.
4. **Never the same twice:** if the result has already happened in this campaign, roll again or let the GM invent one in the same spirit.

| d12 | Blowout | Effect |
|---|---|---|
| 1 | **Glass** | You crystallise. Roll a d12 and need 10+. Fail: you are glass from head to foot, a Luck Statue, and you're out of the story. Succeed: it stops partway, and one limb (draw a Body card) stays glass for good: that part is destroyed, but you sense flows by touch (Advantage on reading them) for the rest of your life. |
| 2 | **Stone** | As Glass, but stone, and anyone touching you when it happens shares it to the wrist. |
| 3 | **Ash** | You burn without flame. Everything within 1 space takes a Major fire injury. Your ash, if it comes to that, stays warm for a month. |
| 4 | **Upfall** | Weight turns over in the Zone for Strength rounds: everything unanchored falls *up* and hangs. Falls in either direction can kill. |
| 5 | **Bloom** | Every living thing in the Zone grows wrong. Each creature gains or loses one Being trait (GM's choice) until Proper Treatment, and the Zone is [HAZARD] with overgrowth. |
| 6 | **Stillness** | The Zone freezes solid. Every creature in it is [IMMOBILIZED] for Strength ÷ 3 rounds and takes a Minor cold injury. |
| 7 | **Rot** | A season's decay in a heartbeat. Every made thing in the Zone becomes [BRITTLE], metal rusts through, and food spoils. |
| 8 | **The Ring** | A sound like the world struck with a hammer. Everyone in the Zone takes a Minor sonic injury and is deaf ([MUTE]) for Strength rounds. Glass breaks for a mile. |
| 9 | **Flash** | White light. Everyone who can see you is [BLINDED] for Strength rounds, and every shadow in the Zone is burned onto the wall behind it, permanently. |
| 10 | **Melt** | Stone and metal soften to slurry. The Zone is [UNSTABLE] for the scene, and every armor in it loses 1 value for good. |
| 11 | **Arc** | Lightning jumps to every worked metal and prime in the Zone. Each creature wearing or holding one takes a Major shock injury. |
| 12 | **Unmade** | Everything in your space forgets what it is. You vanish from the scene. You come back only on a natural 12 on a d12, rolled once, at the GM's chosen moment, and nobody can say where you were. |

**Partway.** Any blowout you survive leaves a mark that stays, as a permanent lattice in the bone. It aches, and it sharpens your feel for the flows. Write it on your sheet as a mark. It also earns a Painful Lesson pip (§11.1).

---

### 7.7 Ambient chaos: the world pushes back ◆ Draft (v3.13, author's direction)

Chaos isn't only something sparks make. Stray, natural chaos energy leaks from flows, Chaos Zones and the Tracker's own climb, and it gets into everything: hands slip, ropes fray, dice of every kind roll a little wrong. **The scene's chaos state now costs everyone something on their checks.**

| State | Every check | Power checks | A ship's Noise floor (§14.2) |
|---|---|---|---|
| **Calm** (Tracker 0–3, clear sky) | — | — | — |
| **Restless** (4–7, or along a flow) | — | can't gain Advantage | +1 |
| **Surging** (8–11, or across a flow, or a Chaos Zone's edge) | — (aboard ship: can't gain Advantage) | **Disadvantage** | +2 |
| **Breach** (12, or inside a Chaos Zone) | **Disadvantage** (on foot and aboard) | **Disadvantage** | +4, and +1 Noise a round |

- **Power checks** are rolls that use a Power: a spark's Effect, aether-tech, a charm or charm-shot, a relic, and anything a ship's drive does (drift checks aside, that means every **Maneuver** and **Evade**: the helm rides the drive, §14.2).
- **On foot, chaos presses on every roll only in a Breach** *(v3.15, Playtest Sim 14)*. Pressing every roll in Surging air made an even spark-vs-Null duel lopsided. Aboard ship it presses sooner: a deck rides the drive.
- **Nulls ignore the "every check" column** on their own rolls. Chaos finds nothing in them to grip, the same as a Glitch. They still take the Power-check penalty when they work a drive, fire charm-shot or use aether-tech: the penalty is in the Power, not the person.
- They come on top of Glitch windows (§7.2): a Surging scene is harder to act in and more likely to Glitch.

*In the sky, the lane sets the state (§14.7): a clear high lane is Calm, flying along a flow is Restless, crossing one is Surging, and a Chaos Zone is a Breach. Tested at ship scale only (Playtest Sim 13): inside a Chaos Zone, a ship fight lasts 3 rounds instead of 7, and a Common drive with sparked crew wins 25–28% against a Closed-Loop Null core. Personal-scale combat isn't simulated yet.*

## Part Eight: Casting ◆ rewritten in v3

Everyone in Ostraka is a spark or a Null, and **both are casters**. A spark *bends* a Power. A Null is *blind* to a Power, and that blindness is a working in its own right. Both learn **Effects** from a **School**, cast them the same way, pay the same two pools and carry the same kind of risk. They differ in reach, in who their risk falls on and in what can touch them (§8.7).

### 8.1 Schools and Effects

- **Your School** is one Power. Sparks call it a School; Nulls call it a Pillar. Its governing stat is fixed (the Power table, Part Three).
- **Tiers 1–12.** Your tier in the School can never be higher than its stat (the tier cap).
- **Effects** are the workings you know. Each School lists twelve, **one per tier** (Appendix B for Nulls, Appendix C for sparks). **You know every Effect at or below your tier.** Higher tiers unlock stronger Effects.
- **A second School** may be taken at T1 only. Its Effects cost double tokens.
- **Passives** are always on and cost nothing.
- **Strikes are basic** *(v4.8)*. Your **Bolt** and your **T1 Strike Effect** (sparks and Nulls alike) are your basic attack, as a sword stroke is a fighter's: **no base cost**. Effort and Power still cost tokens, a spark's cast still ticks the Chaos Tracker (a Null's, the Hollow) and can still Glitch. *Playtest Sim 26: with basic strikes free and spells at 1 Focus, a spark archer never cast at all.*
- **The Bolt** *(v3.16, Playtest Sim 15)*. Every spark also knows their School's **Bolt**, a T0 Effect: *Ranged, (hurl)*, an injury of the School's damage type (Lex: Psychic, Aura: Spirit, and so on). Like a T1 Strike it has **no base cost**; Effort and Power cost as usual. **Only your first School's Bolt:** a second School gives no Bolt, and its T1 Strike costs **1 Focus** (double nothing would be nothing). It gives every School something that hurts from the first day, so a Lex or Aura spark isn't helpless against a Null.
- **What a Bolt does that a bow can't** *(v4.11, author's ruling)*. A bow has its value (+2) and Balanced; a Bolt has three things of its own:
  - **Silent.** No twang, no flash, no arrow left behind. A hidden caster stays hidden after a Bolt (a bow shot gives you away).
  - **Elemental.** It deals the School's damage type, which matters against creatures that resist or fear it.
  - **A status on a hit** (Graze or better), by element:

  | School | Element | On a hit |
  |---|---|---|
  | Anumis | Arcane | [CONFUSED] |
  | Mass | Force | [OFF-BALANCE] |
  | Omen | Necrotic | **Jinxed:** its next roll is at Disadvantage |
  | Motus | Sonic | [SLOWED] |
  | Vita | Poison | [WEAKENED] |
  | Aura | Spirit | [SHAKEN] |
  | Ratio | Shock | **Disarmed:** it drops what it holds |
  | Ordo | Cold | [STIFF] |
  | Lux | Radiant | **Dazzled:** its next attack is at Disadvantage |
  | Flux | Acid | **Corroded:** its armor's weight rule (Parry, the first-attack edge, Advantage after a miss) is gone until it spends a Body beat scraping it clean |
  | Nexus | Fire | **Burning** ([BLEEDING]: a token a turn until a beat is spent putting it out) |
  | Lex | Psychic | **Compelled to face you:** its next attack must be at you, if it can reach |

  *Playtest Sims 26–27: with a bow at +2 and Balanced, a Lux spark never cast all day.*

### 8.2 Casting an Effect

1. **Choose an Effect you know.** It tells you its **delivery** (below) and what it does.
2. **Spend its beat.** Casting takes your **Mind beat**. Effects marked *Touch* may use your Body beat instead. Effects marked *React* can be cast out of turn; they use **your Mind beat this round if it's still unspent, otherwise next round's** *(wording v4.12)*. **A React Effect that only helps an ally** (a Ward on a friend, *Mend the Blow* on a friend) **doesn't use your one Reaction** *(v4.11, Playtest Sim 28)*: it still costs its Focus and a Mind beat (this round's if unspent, otherwise next round's), so a healer can hold a Ready and still catch a friend's wound.
3. **Pay the base cost:** **1 Focus** (none for your Bolt or your first track's T1 Strike, §8.1).
4. **Pour in Effort and Power** if you want a stronger working. The total of the two can't be more than your tier.
   - **Effort** (Focus, 1 token per point) is **precision**: aim, reach and staying power.
   - **Power** (Stamina, 1 token per point) is **force**: how hard, how big, how far.
5. **Mastery** *(free points)*: every cast, you get **tier ÷ 3** points (round down) of Effort or Power for free. That's 0 at T1–2, 1 at T3–5, 2 at T6–8, 3 at T9–11 and 4 at T12.
6. **Roll**, if the Effect targets someone: **d12 + School stat + Effort spent on aim**, against the target's defense. Read the Net Margin as usual, then add any Power spent on force.
7. **Add to your track:** +1 tick, or +2 if Effort + Power came to more than 6 (§8.4).

**What Effort buys** (Focus):

| Spend | Effect |
|---|---|
| 1 per point, up to 3 | **Aim:** +1 to the roll |
| 2 | **Another target** (Ranged and Touch Effects) |
| 1 | **Duration:** one step longer on the time table (§8.6) |
| 1 | **Control:** choose who in an Area is spared |

**What Power buys** (Stamina):

| Spend | Effect |
|---|---|
| 1 per point, up to 3 | **Force:** +1 to the Net Margin on a hit (the injury, a push or a throw gets worse) |
| 1 | **Reach:** Ranged reach +1 Zone, or Area radius +1 space; 3 for a whole extra Zone |
| 1 per step | **Size:** one step up in weight moved, volume changed or wall built (a person, a cart, a house, a ship) |

**Healing** *(v3.16)*. Healing a **Major** injury costs **2 Effort on top of the base** (3 Focus in all, before Mastery). A creature can be healed by an Effect **once a round**, however many healers it has.

**The body pays** *(v4.6)*. A healing working doesn't make flesh from nothing: it drives the patient's own body to knit at a hundred times its pace. That burns the patient's strength.
- **The patient spends Stamina:** **2** to knit a Minor, **4** to knit a Major, on top of the healer's Focus. A patient without the Stamina can't be knit; the working just stops a Bleed.
- **It's still a wound:** a healed injury gives back its capacity, but it stays on the treatment ladder (§10.2) as a **knitted wound** until it gets the treatment it would have needed (Field Treatment for a Minor, Proper Treatment for a Major). If a **Major or worse** lands on the same location before then, the knitted wound **tears open** too, and its capacity is lost again. *Magic buys you time, not health.*
- **What it can't do:** regrow what's gone. A lost eye, hand or wing stays lost.
- **Mundane healing doesn't pay this price.** A Medic's stitches, a kit or a surgeon's work cost the patient no Stamina and leave no knitted wound, but they're slow (Part Ten). Fast healing costs the body; slow healing costs time.

*In the fiction: a healed fighter is hungry, shaking and short of breath. Jax's slow Vita "costs him hunger and exhaustion" and "can't regrow what's gone".*

**Deliveries:**

| Delivery | Reach |
|---|---|
| **Touch** | A creature or thing in your space, or the next one |
| **Ranged** | One target you can see, within 2 Zones |
| **Area** | Everything within 1 space of a point within 2 Zones. At T7+ a whole Zone, **unless the Effect injures** *(v3.17)*: an injuring Area grows only by Power spent on Reach. |
| **Self** | You |
| **Ally** | One willing creature you can touch or see |
| **React** | Cast out of turn, in answer to the trigger the Effect names |
| **Region** | T11–12 only. A valley, a city or a stretch of coast, for a season or more |

**One attack a turn** *(v3, from Playtest Sim 4)*. You may make **one attack** each turn: a damaging Effect **or** a weapon strike (a Flurry counts as one). Your other beats can still move, defend, or cast Effects that don't attack (Self, Ally, utility). Without this rule, a caster's three attacks a turn ended fights in two rounds, and luck decided them.

**Example: Clary, Mass spark, T4, casts *Pin*** (Ranged; on a hit the target is [PRONE] and held).
- She pays 1 Focus, and Mastery gives her 1 free point (4 ÷ 3).
- She spends 2 Effort on another target and 1 Power on force. That's 3 of her 4.
- She rolls d12 + Might 5 against each thug's defense.
- **Cost:** 3 Focus and 1 Stamina, and the Chaos Tracker goes up by 1.

### 8.3 Grip and hurl

Every Effect that touches another creature either **grips** or **hurls**:
- **Grip:** it works on the creature's own body, mind, will, luck or pattern. Examples: a command, a charm, a jinx, healing, a mutation, making *them* heavy.
- **Hurl:** it throws something real at them, or changes the world around them. Examples: fire, cold, lightning, force, acid, light, sound, ice on the floor, a thrown cart.

Appendix C marks each spark Effect *(grip)* or *(hurl)*. Null Effects almost all hurl, because a Null works on their own body and on what they hold.

**Nulls and their two inert Powers** *(v4.9, author's ruling)*. A Null isn't slippery to all magic. They are **inert to two Powers**: the one their Pillar is blind to, and **its counterweight** (§8.8). A Mass-blind Wrangler is inert to Mass and to Ordo. A Lex-blind Vanguard is inert to Lex and to Aura.
- **Against those two Powers,** grip Effects (help or harm) roll at the Null's **Advantage**, and the Null shakes off any status they leave at the start of their turn. Hurled Effects of those Powers still land. Their own Pillar's Power they can also slip (T2) and, at T10, ignore outright.
- **Every other Power reaches a Null normally,** harmful or helpful. A Vita spark heals a Vanguard as well as anyone.
- **The weakness.** Like a spark, a Null has a Power that breaks theirs (§8.8). Effects of that Power against a Null are **+1 tier**: the Wrangler (Mass) takes Anumis workings one tier harder. *A Null knows what can't touch them, and what goes straight through.*

### 8.4 The tracks: Chaos and the Hollow

Every cast pushes on something.

**Sparks push the world: the Chaos Tracker** (scene-wide, shared, Part Seven).
- Every spark's casting fills it.
- A Glitch from it can catch any spark in the scene.

**Nulls push themselves: the Hollow** (personal, one per Null). The further a Null goes into their blindness, the less of the world reaches them.
- Each Null keeps their own Hollow track, 0–12.
- It gains ticks exactly as the Chaos Tracker does.
- It drops by 1 at the end of any round in which that Null cast nothing.

| Ticks | Chaos (sparks) | Hollow (a Null) | Mishap window |
|---|---|---|---|
| 0–3 | Calm | **Present:** the world is full. | none *(v3: Calm no longer glitches)* |
| 4–7 | Restless: tells show openly | **Faint:** colours and sounds dull. Your two inert Powers can't reach you at all, harmful or helpful (v4.9). | match ±0 |
| 8–11 | Surging | **Grey:** you can't feel pain or taste. Disadvantage on Charm and Intuition. | match ±1 |
| 12 | Breach | **Hollow:** roll for Unmooring at once (§8.5). Then the track resets to 8. | — |

**Mishaps.** On a cast inside your mishap window (the d12 against the Chaos Number), the working goes wrong:
- **A spark Glitches:** roll on Wild Resonance (§7.4).
- **A Null Overshoots:** roll on the Overshoot table below.

Either way the track gains +1 more.

**Overshoot** (Nulls):

| d12 | Overshoot | Effect |
|---|---|---|
| 1–2 | **Too far** | You go further than you meant: 2 spaces past your mark, or the throw lands on the wrong target. |
| 3–4 | **Numb hands** | You drop what you're holding. |
| 5–6 | **Slipped** | The Effect lands on you as well as the target, or instead of it if it couldn't. |
| 7–8 | **Faded** | Allies can't see or hear you until your next turn. Neither can enemies. |
| 9–10 | **Cold through** | Disadvantage on your next roll, and a Minor Composure injury. |
| 11 | **Lost the thread** | Your next cast costs double. |
| 12 | **Gone grey** | +3 Hollow. |

### 8.5 Overreach: Channelling and Letting Go

When a pool is empty you can still cast, by **overreaching**:
- **A spark Channels Chaos**, opening themselves to raw chaos.
- **A Null Lets Go**, stepping further out of the Power than is safe.

Casting an Effect of **T11 or T12** is always overreach.

Roll the Chaos die, and count the distance round the die to the Chaos Number:

| Result | Spark (Channelling) | Null (Letting Go) |
|---|---|---|
| Inside your mishap window | The Effect works free, with double Effort and Power | The same |
| Miss by 6, while your track is 8+ | **Blowout** (§7.6) | **Unmooring** (below) |
| Miss by 5 or 6 otherwise | Wild Resonance on you, and **aether fever** | Overshoot on you, and **the numbness** |
| Anything else | The Effect works free, at its base | The same |
| Every time | +1 to your track | The same |

**The cost ladders, side by side:**

| Step | Spark | Null |
|---|---|---|
| 1. Touch | A taste of burnt copper; the world dulls for a moment | The world goes faint for a moment, like a held breath |
| 2. Work | Tokens | Tokens |
| 3. Fever / numbness | **Aether fever:** a Critical Composure injury (nosebleed, purple vision) | **The numbness:** a Critical Composure injury (the world goes grey, no taste, no warmth) |
| 4. Brittleness / hollowing | A second fever before a long rest: bones go brittle | A second numbness before a long rest: lose one sense or one feeling until Proper Treatment |
| 5. Blowout / Unmooring | A random Power effect, many times stronger | You step out of the world and can't step all the way back |

**Unmooring** ◆ Draft (v3). When you come unmoored:
- you take a Critical Composure injury;
- roll a d12. Strength is your **tier × 3** (at least 6);
- never the same twice in a campaign.

| d12 | Unmooring | Effect |
|---|---|---|
| 1 | **Unseen** | For Strength days no one can see you, friends included. Light passes through you. |
| 2 | **Unweighted** | For Strength hours you weigh nothing and drift. You can't push, strike or stand your ground. |
| 3 | **Unheard** | For Strength days no sound you make reaches anyone, and no sound reaches you. |
| 4 | **Untouching** | For Strength rounds you pass through everything. You can't hold, open or strike anything. |
| 5 | **Unmoving** | You stop. For Strength rounds nothing can move you and you can't move. |
| 6 | **Unremembered** | Everyone in the Zone forgets you were ever there. Allies remember you again after Strength hours. |
| 7 | **Unfelt** | You feel no pain for good. The GM keeps your HP and injuries secret from you. |
| 8 | **Unwritten** | Names and contracts slide off you. You can't be bound by any oath, and you can't swear one. Lasts Strength days. |
| 9 | **Unlit** | No shadow and no reflection, for good. Mirrors, lenses and scrying never show you. |
| 10 | **Unlucky** | Luck stops counting you. Your natural 12s and natural 1s become 6s for Strength days. |
| 11 | **Uncounted** | Time skips you. You lose Strength hours: you're simply elsewhere, later, and can't say how. |
| 12 | **Gone** | You step out of the world. You come back only on a natural 12 on a d12, rolled once, when the GM chooses. |

**Partway:** any Unmooring you survive leaves a mark that stays (a cold patch, a dull sense, a face people forget). It earns a Painful Lesson pip.

### 8.6 Track and time

| Tier | Lasts | Tier | Lasts |
|---|---|---|---|
| T1 | 1 second | T7 | 24 hours |
| T2 | 1 round | T8 | 3 days |
| T3 | 1 minute | T9 | 1 week |
| T4 | 10 minutes | T10 | 1 month (48 days) |
| T5 | 1 hour | T11 | 1 season (144 days) |
| T6 | 8 hours | T12 | 1 Reckoning (589 days) |

An Effect lasts as long as its own tier says, and Effort can lengthen it one step per point.

### 8.7 Sparks and Nulls: the balance

| | **Spark** | **Null** |
|---|---|---|
| **Reach** | Wide: Ranged, Area and Region Effects that move the world | Close: Touch, Self and React Effects, plus whatever a Null can throw, catch or walk through |
| **Helping others** | Strong: heals, buffs, shared senses (grip) | Weak: only by doing (carrying, shielding, calling targets) |
| **Being helped** | Fully | Fully, except by their two inert Powers (v4.9) |
| **Resisting magic** | Counterweights can't touch each other; the Power that breaks yours is +1 tier | Inert to two Powers (their own and its counterweight): grip of those rolls at their Advantage. The Power that breaks theirs is +1 tier (v4.9) |
| **The whispers** | Vulnerable | Immune |
| **Being found** | A tell on big workings; the census tray finds you | No tell; the tray shows nothing |
| **Risk** | **The Chaos Tracker:** shared. Your casting puts every spark in the scene at risk. | **The Hollow:** personal. Only you pay, and you pay in yourself. |
| **Worst case** | Blowout: it hurts the room | Unmooring: it takes you out of the room |
| **Charms and relics** | Can use and fill charms; relics speak to you | Charms and relics go dark in your hand. You can carry them safely. |
| **Cores** | A core can glitch under you | The safest Core-Master; the core-strap (§9.4) |

### 8.8 The wheel

Spark and Null Schools alike sit on the wheel (canon):

> **Anumis → Mass → Omen → Motus → Vita → Aura → Ratio → Ordo → Lux → Flux → Nexus → Lex**

| Power | Breaks | Broken by | Counterweight | Partner |
|---|---|---|---|---|
| Anumis | Mass | Lex | Ratio | Mass |
| Mass | Omen | Anumis | Ordo | Anumis |
| Omen | Motus | Mass | Lux | Motus |
| Motus | Vita | Omen | Flux | Omen |
| Vita | Aura | Motus | Nexus | Aura |
| Aura | Ratio | Vita | Lex | Vita |
| Ratio | Ordo | Aura | Anumis | Ordo |
| Ordo | Lux | Ratio | Mass | Ratio |
| Lux | Flux | Ordo | Omen | Flux |
| Flux | Nexus | Lux | Motus | Lux |
| Nexus | Lex | Flux | Vita | Lex |
| Lex | Anumis | Nexus | Aura | Nexus |

- **Breaking:** an Effect used against an effect, ward, creature or prime of the Power it breaks gains **+1 Injury Tier**, or shatters one ward outright.
- **Counterweights can't harm each other.**
  - **Counterweight Effects can't touch each other at all** *(v3.16)*: no injury, no tag, no help, whether or not either side is casting. Counterweights who fight do it with steel. It can't touch a ward or prime of its counterweight either. *(v3.15 let a control caster stay immune by casting every round, and win 98–2.)*
  - When counterweight Effects meet, they cancel into dead water: −1 from each caster's track.
- **Push and hold:** a spark can push or hold a seal of its counterweight. A Grove seal is a T12 working.
- **Partner Workings:** two casters of a Kingdom's pair can combine one Effect. It works for two sparks or two Nulls, but not one of each.
  - The Working casts at **the sum of both tiers** (max 12), and Mastery comes from that sum *(v3.3)*.
  - Each pays half the tokens, rounded up.
  - They roll once with Advantage.
  - The working adds to the tracks once.
  - *It uses both casters' attacks for the turn. In return it hits as hard as two separate casts with a quarter of the mishaps: the safe way to do big magic (Playtest Sim 5).*

### 8.9 Folk grades, tells and primes

| Folk grade | Tiers |
|---|---|
| a feeler | T1–2 |
| handy | T3–4 |
| a hand | T5–6 |
| a heavy hand | T7–8 |
| a storm | T9–12 |

Ordinary people grade **Nulls** too, in their own words: steady (T1–4), deep (T5–8), and hollow (T9–12, said with a shiver).

- **Tells** (sparks only): every spark's tell shows on any cast while Chaos is Restless or worse, and on any Effect of T5+.
- **The census tray** holds all twelve primes in twelve wedges. A spark's palms stir her own wedge. A Null's stir nothing at all, which is how the Covenant counts them.
- **Primes:**
  - A prime conducts its own Power.
  - It's wrecked by the Power before it on the wheel.
  - Its counterweight can't touch it.
- **Charms:** a spark can store one Effect of T1–4 in a prime charm and release it later as a free Mind beat. A charm fails (is spent with no effect) on a Glitch.
- **Prime-faced armor** turns any injury from its counterweight's Effects into a Graze at most.
- **Channelling takes on the prime.** From declaring a cast to the start of your next turn, a spark's body behaves like her prime:
  - her counterweight's Effects can't touch her;
  - the Power that breaks hers gains +1 Injury Tier against her.

---

## Part Nine: The Null Path

A Null has no spark. **Their own Power finds nothing in them to grip** (v4.9: that Power and its counterweight; the rest reach them), and **Nulls don't dampen magic**: a spark beside a Null works as well as anywhere. A Null casts from a Pillar using the same rules as a spark (Part Eight). Their Effects are listed in Appendix B.

### 9.1 Null traits

- **Deaf to the Whispers:** immune to the whispers.
- **Inert** *(v4.9)*: to your Pillar's Power and its counterweight. Grip Effects of those two roll at your Advantage, and you shake off their statuses at the start of your turn. Every other Power reaches you normally, helpful or harmful. The Power that breaks yours hits you +1 tier (§8.3).
- **Clean Conduit:** your rolls never Glitch, and Glitches, Wild Resonance and blowouts that reach you pass over you.
- **No Fever:** you never take aether fever, brittleness or crystallisation. Your cost is the Hollow (§8.4).
- **Clean Hands:** you can carry raw dragonstone, open a core or hold a relic safely. A relic of the Fair Folk goes dark in your hand, and charms go dark too, so you can't use them. As Core-Master, a core never glitches on your rolls.
- **Unseen by the tray:** no tell, and nothing for a census to find.

### 9.2 Your Pillar

Choose a Pillar from the Path table: the Saboteur (Anumis), the Wrangler (Mass), the Harrier (Omen), and so on. Its governing stat and wheel place are the same as the spark School of that Power.

### 9.3 Slipping

Every Null Pillar's T2 Effect lets you **slip** an Effect of your own Power aimed at you. At T10 you are immune to your Pillar's Power outright. Its counterweight's grip rolls at your Advantage (§9.1). Every other Power reaches you as normal.

### 9.4 The core-strap

A Null strapped to an open core is a clean conduit. Once per scene, a strapped Null can take a core's discharge, or a backlash coming up a flow, through their body and out into a prime sink or empty ground, without injury. It costs all their energy in both pools, adds +4 Hollow, and leaves them [WINDED]. *This is what Pippen did on the Wager's core-strap at the Notch.*

---

## Part Ten: Healing and the Come-Down

### 10.1 The Come-Down

When the fight ends, adrenaline drains away:

1. Flip every face-down Minor card and apply its location effect. *This is when you find out how badly you're hurt.*
2. **Pay the bill** *(v4.11)*: lose every token you owe from the fight's injuries (§5.4). *This is when you start limping.* A pool that hits 0 leaves you **Spent** (§5.9); anything you couldn't pay comes off your next rest *(v4.12)*. Your energy does **not** come back with the Come-Down; that takes rest (§2.4).
3. Roll for any [FATIGUED] or [SLEEP] effects.
4. **The shakes** *(v3.6; v4.7: only the shaken)*. Everyone who **took a Composure injury in the fight (a near miss's Graze counts), or an injury of Minor or worse,** takes a **Composure Graze** (Anxiety). A fight you came through untouched leaves no shakes. **The shakes never take you below 1 Composure** *(v4.15)*. Anyone who dropped a thinking creature takes a **Composure Minor of Grief** as well, unless they're hardened to it (a *Penitent* at Rank 2+, or a Willpower of 9+). Nobody celebrates. They sit down, or they're sick, or they shake.

### 10.2 The treatment ladder

Every wound climbs this ladder:

**Fresh Wound → Combat Patch → Field Treatment → Proper Treatment → Scarred**

| Step | What it takes | What it does |
|---|---|---|
| **Combat Patch** | A kit or Medic T1, during combat | Stops Bleed. Lets a Critical patient be moved. |
| **Knitted** *(v4.6)* | A healing working (§8.2), in or out of combat | Restores the injury's capacity now, at the patient's Stamina. It still needs its Field or Proper Treatment, and a Major or worse to that location tears it open. |
| **Field Treatment** | A kit and an hour, after combat | Heals Grazes and Minor injuries. Restores their capacity. |
| **Proper Treatment** | A healer, a bed and days of rest (Major: 3 days; Critical: 12 days) | Heals Major injuries. Critical injuries become **Scarred**. |
| **Scarred** | — | Capacity is restored. The mark is permanent. A destroyed part may stay lost (a missing eye, a dead hand) at the GM's and player's choice. Surviving a Critical adds a segment to the Growth Bar of the stat most involved (§11.2). |

### 10.3 Rest ◆ Draft

- **Short rest** (an hour): a quarter of each energy pool returns, and a quarter of the **Health and Composure** you've lost *(v4.7)*.
- **Long rest** (a night): all your energy returns, shredded tokens too, and all your Health and Composure.
- **Rest never restores capacity lost to injuries.** A wound's capacity comes back only when the wound is treated (§10.2), or knitted (§8.2). Rest brings back what was spent and shaken: Grazes, near misses, the shakes.


---

## Part Eleven: Stars and Painful Lessons

There's no experience-point counter. You grow by surviving.

### 11.1 Mastery pips

Every track (a spark School or a Null Pillar) has **3 pip boxes**. You earn a pip three ways:

- **Star:** a natural 12 on a roll that **succeeded**, using that track or your gear of that track's stat. A Star on a roll no track of yours governs (a social attack in a stat with no Calling of yours, a bare-handed check) fills **one segment of that stat's Growth Bar** instead *(v4.10)*.
- **Painful Lesson** *(called a Scar before v4.11; players kept reading it as harm)*: a natural 1 on a roll that **failed**, in a scene you **survived** *(v4.12: a natural 1 that still hits teaches nothing)*. It's a reward, like a Star: you learn the hard way.
- **Survivor:** awarded by the GM when the crew lives through a truly lethal encounter. Put it in any track.

When all three boxes are full, clear them and raise the track **one tier**. A track can't pass its governing stat (the tier cap), so pips earned on a capped track wait in their boxes until the stat grows.

### 11.2 Growth Bars

Each of your 12 stats has a **5-segment Growth Bar**. A segment fills when:

- one of your tracks governed by that stat gains a tier, or
- you survive a Critical injury that the stat was involved in (GM's call), or
- you roll a Star that no track of yours could take (§11.1, v4.10).

When the bar is full, clear it and raise the stat by **+1**, up to 12. (Health stays as it was at creation, §2.3.)

### 11.3 Attribute milestones *(retired in v3.3)*

The old milestone perks at stat 6 and 9 now live in the **Edge** branches of the Callings (Appendix D). Raising a stat raises the cap on its Callings, so a high stat still opens the old perks, now through play.

### 11.4 Callings: the offense and defense tracks ◆ new in v3.3

Schools and Pillars are what you can *work*. **Callings** are what you can *do*: how you fight, guard, hunt and hold. Every stat has two:

- **An Offense Calling**, built around that stat's weapons (§12.2): how you hurt people.
- **A Defense Calling**, built around that stat's armor or status: how you stay standing.

That makes 24 Callings. Each works like a class in other games.

**Tiers.** A Calling is a track like a School: tiers 1–12, capped by its stat. It grows by mastery pips (§11.1):
- A **Star** on an attack with that stat's weapon goes to the Offense Calling.
- A Star on a defense with that stat's armor goes to the Defense Calling.
- When a Star could feed a School or Pillar too, you choose which one gets it.

**Starting Callings.** At creation, your **Upbringing** gives your Defense Calling and your **Training** your Offense Calling, both at **T2** (Part Three, v5.1).

**Three branches, four ranks.** Every Calling has three branches. Each branch gains a rank at **T2, T5, T8 and T11**.

| Branch | What it is | Works with |
|---|---|---|
| **Arms** (Offense) or **Armor** (Defense) | Mastery of that stat's gear: a tool that only works with it. Rank 2 also brings **Lighter Load**: that stat's gear has its Holding Fee cut by 1 (minimum 0), and your energy is worked out again. | Only that stat's gear |
| **Edge** | Always on: a knack. Something you can do that others can't, or Advantage where the knack applies. Never a number. | Any gear |
| **Technique** | An action you choose to take. Offense Techniques are attacks: each counts as your one attack for the turn and costs the tokens listed. Defense Techniques are **Reactions**. | Any gear |

**Active defenses.** Every Defense Calling grants **one extra active defense a round at Rank 2**, and **another at Rank 4** (§1.2). A T11 Bulwark rolls against three attacks a round; everything else hits their Guard.

**Reactions.** You may make **one Reaction a round**. It costs no beat; you pay its energy when the trigger happens. A Defense Technique is a Reaction unless it says otherwise.
- **A Ready that never fires leaves your Reaction free** *(v4.11)*: using another Reaction instead cancels the Ready.
- **A React Effect that only helps an ally isn't a Reaction** (§8.2): it costs Focus and your next Mind beat.
- **What counts as your one attack a turn** *(v4.11)*: a weapon strike on your turn, a Ready strike, a Bolt or damaging Effect, or a social attack. **Not** your attack: a Technique's free strike (a counter-strike, *Overwatch*), a parting strike, or Flurry's second strike.
- **A Readied basic strike costs nothing**; only Techniques and Effects cost energy.

**Mind Callings in social combat.** The Callings of Knowledge, Logic, Awareness, Intuition, Charm and Willpower work against Composure as well as health. Their "weapons" include Props and their "armor" includes Anchors (§12.4).

*Callings replace v1–v3's Gear Mastery table. Its five perks are now Rank 4 Arms or Armor perks: Cleave (Might), Vein-Seeker (Finesse), Flow State (Reflex), Invulnerable (Endurance) and Evasion (Reflex).*

---

## Part Twelve: Gear

### 12.1 How gear works

- Each of the 12 stats has its own **armor type**, **melee type** and **ranged type**.
- The weapon you swing sets your attack stat. The armor you wear sets your defense stat.
- Values follow weight: Light +1 (no fee), Medium +2 (fee −2), Heavy +3 (fee −3). Light gear, weapons and armor alike, costs you no energy to carry *(v4.5)*.
- **The Doubling Fee** *(v4.10)*: each extra job you give one stat (weapon, armor, Path, Prop, Anchor) costs energy (Part Three).
- **Armor weight is a trade** *(v4.1, Playtest Sim 20)*. Heavier armor turns more blows; lighter armor lets you meet more of them:
  - **Light armor:** the first attack on you each round rolls with Disadvantage: you see it coming. From Rank 2 of your Defense Calling, you also get one more active defense a round (§1.2). And **Roll With It** *(v4.5)*: once a round, when you take a Minor injury, you can spend **1 Stamina** to make it a Graze. You twist with the blow and pay for it in breath, not blood. Light armor costs no energy to wear, so you have the breath to spare.
  - **Medium armor:** when an attack misses you, your next attack on that foe has Advantage.
  - **Heavy armor:** its value. But plate is slow to turn: the first attack on you each round has Advantage **unless you didn't Move this turn** *(v4.11: planted in plate, you're ready for it)*, and your Defense Calling's extra active defenses (Rank 2 and Rank 4) don't apply in it *(v4.2)*.
  - *Tested in Playtest Sim 21: with these, no weight class wins more than about 5 points above or below the others.*

### 12.2 The twelve gear groups

| | Stat | Armor | Melee | Ranged |
|---|---|---|---|---|
| A | Might | Band/Scale/Ringmail (M) | Heavy Bludgeons & Greatswords (H) | Heavy Crossbows & Artillery (H) |
| B | Endurance | Full Plate (H) | Shields & Polearms (H) | Fire-Pots & Naphtha Siphons (H) |
| C | Finesse | Camouflage Gear (L) | Dueling Blades (M) | Hand Crossbows & Darts (L) |
| D | Reflex | Clothing/Utility (L) | Dual Knives & Twin-Blades (L) | Throwing Knives (L) |
| E | Vitality | Organic Armor (M) | Natural Weapons & Bone-Gauntlets (L) | Alchemic Grenades & Vials (M) |
| F | Fortitude | Forge Leathers & Hazard Gear (M) | Fist & Chain Weapons (M) | Returning Projectiles (M) |
| G | Knowledge | Robes & Warded Cloaks (L) | Aether-Blades & Spark-Rods (M) | Thrown Spears & Clockwork Weapons (M) |
| H | Logic | Chainmail (M) | Precision Tools & Surgical Blades (L) | Nets, Bolas & Impact Spears (L) |
| I | Awareness | Leather & Hides (L) | Hooks & Axes (M) | Bows (M) |
| J | Intuition | Spirit Wards & Charms (L) | Swinging Weapons: Flails & Morning Stars (M) | Boomerangs & Chakrams (L) |
| K | Charm | Ornate Attire (L) | Whips & Scepters (L) | Muskets & Hand-Cannon (H) |
| L | Willpower | Reinforced Armor & Penitent Chains (H) | Executioner's Cleavers & Censers (H) | Siege Engines & Fire-Arrows (H) |

**Canon notes:**
- **No steam power, no modern machines.** Aether-tech is charged dragonstone feeding coils and plates of the primes; everything else is muscle, wind, water and springs.
- Firearms exist (author, 2026-11-01): muskets and hand-cannon, rare and costly in 1650. Crossbows still rule the river.
- Clockwork (spring-driven) weapons come out of the Iron Caldera.
- Aether-tech gear rolls at Disadvantage while the Chaos Tracker is Surging (§7.2).

### 12.3 Prime gear ◆ new in v2

Any piece of gear can be **faced or wired with a prime**: a silver-chased gauntlet, a quartz-studded shield, a lodestone-weighted censer. It costs about double, and it changes how Effects treat it (§8.9):
- **Untouched:** an Effect of the prime's **counterweight** can't touch it. Prime-faced armor turns any injury from that Power into a Graze at most.
- **Wrecked:** an Effect of the Power **before** the prime's Power on the wheel makes it [BROKEN] on a hit.
- **Charm:** a small piece of prime can hold one stored working (§8.9).

| Prime | Faced gear can't be touched by | Is wrecked by |
|---|---|---|
| Tin (Anumis) | Ratio | Lex |
| Lead (Mass) | Ordo | Anumis |
| Jet (Omen) | Lux | Mass |
| Quicksilver (Motus) | Flux | Omen |
| Silver (Vita) | Nexus | Motus |
| Amber (Aura) | Lex | Vita |
| Copper (Ratio) | Anumis | Aura |
| Quartz (Ordo) | Mass | Ratio |
| Electrum (Lux) | Omen | Ordo |
| Gold (Flux) | Motus | Lux |
| Iron (Nexus) | Vita | Flux |
| Lodestone (Lex) | Aura | Nexus |

---

### 12.4 Mind gear: Props and Anchors ◆ new in v3.9

Mind gear goes in your three **mental slots**. It works exactly like physical gear:
- **Values:** Light +1, Medium +2, Heavy +3.
- **Holding Fees** come off **Focus** (Light Props have no fee, like Light weapons).
- **The Prop's stat** is your Mind attack stat; **the Anchor's stat** is your Mind defense stat.

None of it is magic. A Prop makes the other side *see something*. An Anchor keeps *you* together.

| Stat | Prop (attack) | Wt | Social attack (type) | Anchor (defense) | Wt |
|---|---|---|---|---|---|
| Might | **Feats & Trophies:** snapping a spear one-handed, a bent bar, a mounted skull | M | Intimidate (Fear) | **Planted Stance & Grip-Wraps:** feet set, a wrapped haft to squeeze | M |
| Endurance | **Drums & War-Chants:** the rhythm that says "we don't stop" | H | Wear Down (Grief) | **Breath-Count & Marching Cadence** | L |
| Finesse | **Flourishes:** a knife walked over the knuckles, blade-play, a coin trick | L | Mock (Rage) | **Poise & Forms:** a fencer's posture, a dancer's set | L |
| Reflex | **Feints & Flinch-Bait:** sudden starts, snapped fingers, a thrown pebble | L | Startle (Anxiety) | **Worry-Stones & Fidgets:** a knot to work, a string of beads | L |
| Vitality | **Mementos & Blood-Price:** the wound you took for them, a dead friend's token | M | Lament (Grief) | **Herb Pouches & Smelling Salts:** a scent that clears the head | L |
| Fortitude | **Scars & Self-Wounding:** showing old wounds, a hand held in the flame | M | Goad (Rage) | **Penance Straps & Bite-Sticks:** pain that grounds | M |
| Knowledge | **Relics & Forbidden Texts:** the anatomical trophy, the page no one should read | M | Forbidden Truth (Madness) | **Litanies & Memory-Palaces:** reciting the tables | L |
| Logic | **Ledgers & Proofs:** the figures, the diagram, the hole in their story | L | Argue (Doubt) | **Scholar's Tomes & Credentials:** the binder, the ledger, the licence | M |
| Awareness | **Flash-Powders & Lenses:** glints, flashes, a stare from the dark | L | Unsettle (Anxiety) | **Hoods & Blinkers:** narrowing the world to the task | L |
| Intuition | **Masks & Omens:** a bone mask, a black feather left on the pillow, a fortune read aloud | M | Omen (Madness) | **Lucky Tokens & Prayer-Knots** | L |
| Charm | **Regalia & Incense** | M | Persuade (Doubt) | **Titles & Pedigree** | M |
| Willpower | **Banners, Bells & Writs:** the Mandate's chain-bell, a death-warrant | H | Command (Fear) | **Reputation & Mandate:** a name that has to be lived up to | H |

*Canon notes: Kog's ring-and-hammer brand works as a Might Prop on anyone who knows the Heart Forge. Clary's binder is a Logic Anchor. Pippen's ledger is a Logic Anchor and, held up at the right moment, a Logic Prop.*

### 12.5 Charms, chems and salves ◆ Draft (v3.14)

Small, cheap, one use. They are sold by apothecaries, temples and back-lane stalls, not general stores.

**Market charms** are stored workings (§8.9): a spark's T1–4 Effect sealed in a scrap of prime, a clay seal or a strip of inked sigil. Breaking, burning or throwing it releases the working as a free Mind beat. **It is not your attack:** you still make your attack that turn *(v3.15, Playtest Sim 14: if it cost the attack, a status charm was worse than none)*. A caster gains nothing by carrying charms; her own Effects are better. Like any Power roll, a charm can Glitch. In a Null's hand a charm goes dark (§8.7).

| Charm | Power (prime) | Use | Effect |
|---|---|---|---|
| **Sun-Seal** | Lux (electrum) | Thrown | A flash in a Zone: [BLINDED] for 1 round. |
| **Thunder-Charm** | Motus (quicksilver) | Thrown | A crack like a beam going: a **Startle** (Anxiety) Composure attack on up to 2 creatures in the Zone. No body injury. *(v3.15; 2 targets in v3.16)* |
| **Tangle-Bag** | Vita (silver) | Thrown | Vines erupt: [IMMOBILIZED]; the Zone becomes difficult terrain. |
| **Lead-Weight** | Mass (lead) | Thrown | The Zone's floor drags: [PRONE] and [SLOWED]. |
| **Mist-Vial** | Flux (gold) | Thrown | A cloud that blocks sight and masks sound for 3 rounds. |
| **Rot-Gourd** | Omen (jet) | Thrown | [POISONED] cloud; a Graze to each creature that ends a turn in it. |
| **Damper** | Ordo (quartz) | Held | Puts out one fire, or keeps one cold thing cold for a day. |
| **Mending Strip** | Ordo (quartz) | Touch | Fixes one [BROKEN] tool or fitting. |
| **Paper Bird** | Motus (quicksilver) | Spoken | Flies a short spoken message to a named person within a day's walk. |
| **Whisper-Strip** | Aura (amber) | Burned | Ask the wind one question; the GM gives one local rumour, true or nearly. |
| **Warding Glyph** | Nexus (iron) | Placed | A door or step that burns anyone but you (Fire injury). |

**[CUT] charms.** Cheap charms are often cut with blackstone (canon 09, 10), the black powder that looks like D-Dust and is dead to magic. A cut charm fails on a Glitch as usual. **On a natural 1 the blackstone goes off in your hand:** a Minor Fire injury to that hand, and the charm is spent. Nobody at the stall will be surprised.

**Chems and draughts.** Brewed, not cast, so Nulls can use them. Drinking a draught or salts takes a **Body beat** (it isn't your attack) *(v4.7)*. Only one may be active at a time; a second makes you [POISONED]. Every draught has a crash after the scene. Sump-Kin chems are sold by **purity grade** (canon 10): a noble's grade halves the crash's length, and a worker's grade doubles it.

| Draught | Boost (one scene) | Crash (an hour) |
|---|---|---|
| **Red Swill** | Advantage on Might attacks; immune to [TERRIFIED] | [FATIGUED] |
| **Owl-Sight** | Low-light vision; Advantage on Awareness checks | [BLINDED] in daylight |
| **Leech-Blood** | Restores 4 capacity (a Minor's worth) at the start of each of your next 3 turns *(v3.15)* | Ravenous: eat, or take a Graze |
| **Sage's Tea** | Advantage on Logic checks; +1 Mastery point on each cast this scene *(v3.15)* | No casting |
| **Ghost-Water** | Advantage on Stealth | Disadvantage on Charm |
| **Aether-Clear** | Halts Corruption Sickness (canon 10); can't undo a full change | None. Costly; the Avians control the supply. |

**Salves and kits** (fit the treatment ladder, §10.2):
- **Clotting Moss:** counts as a kit for a Combat Patch; stops [BLEEDING].
- **Vigor Salts:** regain 3 Stamina, up to your day's limit *(v4.4)*.
- **Mind-Balm:** regain 2 Focus, up to your day's limit.
- **Spirit-Wine:** clears [SHAKEN] and heals one Graze of Composure.

## Part Thirteen: For the GM

### 13.1 What people know (GM)

Keep your players' characters inside what a person of 1650 could know:

- **Everyone knows:**
  - the twelve Powers and their **primes** (lead, tin, jet and the rest);
  - that everyone is a spark or a Null, and the folk grades, tells and fever;
  - the moons and Shadowfall, and that charts expire at every Meander;
  - that twelve flows run from **anchors** to **the Verge**.
- **Folklore only:** the Fair Folk and the White Moon, the starless band, the Long Year, crusts left for the Grey.
- **Nobody knows** (except the Grey Wardens, who don't mingle): what sleeps under the anchors, the Magistars, the old Dominion. Ruins are "old-make", and their machines are rarely even recognized as machines.

### 13.2 Building foes: stat cards ◆ rewritten in v5.2 (author's design)

*A foe is a row of cards, built the way a hero climbs the Ladder: one card for each part of it. The number of cards is how tough it is, and every wound turns a card face-down, so you can see it weaken.*

**A foe is four kinds of card:**

| Card | What it is | Its pile is the foe's... |
|---|---|---|
| **Rank** (1) | Mook, Hireling, Rank-and-file, Veteran, Leader or Monster: how many cards it gets, the value range, its Anchor | stake |
| **Body cards** | A Body stat with its value and a part: Might (arms), Endurance (back), Finesse (hands), Reflex (legs, wings or fins), Vitality (blood), Fortitude (hide) | **Health** |
| **Nerve cards** | A Mind stat with its value and a part: Willpower (will), Charm (voice), Awareness (eyes), Intuition (gut), Logic (plan), Knowledge (head). A foe's **skilled actions and powers** sit on its Nerve cards: tuck a Calling, Power or trait card under one | **Composure** |
| **Gear cards** | The same weapon and armor cards the heroes use (§12.2, the Gear deck) | kit |

**Building one** (about a minute):
1. **Pick its Rank** (the table below).
2. **Deal its Body and Nerve cards.** Choose them to fit the fiction (a stoat cutthroat: Finesse, Reflex, Fortitude, Might) or shuffle the deck and flip, re-dealing any card outside the Rank's value range. A foe can have two cards of one stat (two arms, a second pair of legs).
3. **Give it gear:** a weapon that uses one of its Body (or Nerve) stats, armor, or neither (a beast's hide is its Fortitude card).
4. **Tuck abilities under Nerve cards:** a Calling's Rank 1, a Power's T1, a trait like *Pack* or *Ambusher*. One per Nerve card at most. More cards, more tricks.

| Rank | Body | Nerve | Values | Anchor | Notes |
|---|---|---|---|---|---|
| **Mook** | 1 | 1 | 3–4 | none | out on any Minor or worse |
| **Hireling** | 2 | 1 | 3–5 | Light (+1) | |
| **Rank-and-file** | 4 | 2 | 4–6 | Light (+1) | the party's equal, one for one |
| **Veteran** | 5 | 3 | 5–7 | Medium (+2) | |
| **Leader** | 5 | 3 | 5–7 | Medium (+2) | one Nerve card is a **Command**, always visible; when the leader goes down, its side's Hirelings and Rank-and-file lose all their Nerve |
| **Monster** | 6–10 | 2 | 6–8 | Heavy (+3) | one Body card per size step past a person |

**Its numbers are the heroes' numbers.** A foe attacks with **d12 + the weapon's stat + the weapon's value**, defends with **d12 (or Guard) + the armor's stat + its value**, and casts with **d12 + the Power's stat**. **A stat it has no card for uses its lowest face-up card of that half** *(author's ruling)*: a Body stat with no card uses its lowest face-up Body card, a Mind stat its lowest face-up Nerve card. A one-card mook rolls any Body check on that one card; a cutthroat with Finesse 6, Reflex 6, Fortitude 4 and Might 4 has Endurance 4 and Vitality 4. Its **Speed** is Reflex + Vitality + Logic, worked out once when it's built.

**Wounds turn cards face-down:**
- **A body injury:** Graze 0 (its riders still land), **Minor 1, Major 2, Critical 3** Body cards. The GM picks at random among the face-up Body cards (or **aim**, below).
- **A Composure injury:** Graze 0, **Minor 1, Major 2, Critical 3** Nerve cards, chosen at random.
- **Fear** turns one Nerve card for each: it takes a Major or worse; a friend beside it drops; fire, magic or a monster turns on it. **Its leader going down** turns all of them, for Hirelings and Rank-and-file.
- **A face-down card is out.** Its stat counts as **1** (or the best other face-up card of that stat), and the stats it was covering fall to the next-lowest face-up card, and its part fails: no legs, half Move; no wings, it falls; no eyes, it's [BLINDED]; no voice, no orders. **A tucked ability goes with its Nerve card.**
- **No Body cards face-up:** the foe is **down**, and the dying count starts (§5.9; a Critical that drops it is a mortal wound).
- **No Nerve cards face-up:** the foe **breaks**: it runs, yields, begs or plays dead. It takes an offer of quarter.
- **Fanatics** (the sworn, the zealous, a cornered beast): one Nerve card is **Sworn**. Fear never turns Nerve cards on a fanatic, and it never breaks: it fights until it's down. Composure injuries still turn its other Nerve cards and take its tricks.

**Aim at a card.** Name a card you can see (its sword arm, its legs, its wings, its blade, its armor) and attack at **Disadvantage**. On a hit of Minor or worse, that card is the first to turn. Aiming at a **Gear** card disarms it or ruins the armor: the weapon is gone (it fights bare, value +0) or the armor's value is gone.

**Cards you can see are public.** When a foe appears, the GM names its visible cards in the fiction ("a long knife, quick legs, forge leathers"), and says how many face-up cards it has left when asked. Tucked abilities stay hidden until used, but **a Command is always visible**. When a foe is down to **half its Nerve cards or fewer**, the GM shows it ("the stoats keep glancing at Rusk").

**What the GM tracks:** nothing but the cards. Turn them as they fall.

**Example: a stoat cutthroat** (Rank-and-file)

| Card | Value | Part | Notes |
|---|---|---|---|
| Body: Finesse | 6 | hands | its knife stat |
| Body: Reflex | 6 | legs | Speed: Reflex 6 + Vitality 4 (lowest Body) + Logic 4 (lowest Nerve) = 14 |
| Body: Fortitude | 4 | hide | its armor stat |
| Body: Might | 4 | arms | |
| Nerve: Intuition | 5 | gut | tucked: *Ambusher* (its first attack on a foe that hasn't acted has Advantage) |
| Nerve: Willpower | 4 | will | Mind Guard: Willpower 4 + Light Anchor 1 = 5 |
| Gear: Dueling Blade | +2 | | attack d12 + 6 + 2; Balanced, **Parry** |
| Gear: Forge Leathers | +2 | | defense d12 + 4 + 2; **Guard 6** |

*A Minor turns one Body card. If it's the Finesse card, the cutthroat now stabs at d12 + 1 + 2. Aim at its legs, and it can't run.* Two hard hits and a friend falling beside it, and it bolts with half its Body cards still up.

**Example: a river croc** (Monster, a cornered beast, so **Sworn**): Body: Vitality 8 (jaws), Vitality 6 (blood), Might 7 (tail), Fortitude 7 (scutes), Endurance 6 (back), Reflex 5 (legs). Nerve: Intuition 6 (gut, tucked: *Ambusher*), Sworn. **Beasts use the Gear deck too:** its jaws are *Natural Weapons* (Vitality, Light): it bites at d12 + 8 + 1 and can Flurry. Its scutes stand in as *Forge Leathers* (Fortitude, Medium): Guard 7 + 2 = 9. Turn the jaws card and it bites with its other Vitality card, at d12 + 6 + 1.

**Bosses** *(v3.8, retuned in Playtest Sim 10; still on Health and Composure until boss cards are tested)*. A lone foe meant to face the whole party is a **boss**. It takes **one turn per hero**, spread through the round, and gets back **1 Stamina and 1 Focus** on each turn. Bosses don't break from Shock, though Mind attacks and Dread still reach them.

| Party tier | Boss tier | Boss HP | Four heroes win |
|---|---|---|---|
| T1–4 | party +3 | 2× | about 50% |
| T5–7 | party +2 | 2× | about 55% |
| T8–12 | party +1 | 2× | about 45% |

*v4.1 (Playtest Sim 20): **a boss must be a Rank above the party.** Every Calling now has the same tools at each Rank, so tier and HP alone don't make a boss: a boss one Rank up, with its signature and once-a-round tools, does. Heroes' health doesn't grow with tier (§2.3).*

**Rank-and-file foes** *(v4.1)*. Soldiers, guards and raiders are built at **the party's tier**: the same Calling Ranks as the heroes. Six of them are a fair fight for four heroes (about 70%); eight are deadly (about 25%). Use mooks for bigger crowds.

- **Guards:** give a boss **mooks** as guards, not full soldiers.

**Mooks** *(v3.4)*. Rank-and-file foes can be **mooks**: a mook is out on any **Minor injury or worse** (a Graze still costs them tokens). Mooks let you field crowds.

**Foes come prepared** *(v4.7, author's ruling)*. Anyone who means to fight carries something to steady their nerve. Every foe has a **Mind Anchor** (§12.4) as well as armor:

| Foe | Anchor | Example |
|---|---|---|
| Rank-and-file, mooks | **Light** (+1) | a lucky token, a breath-count, a gang tattoo |
| Leaders, veterans, sergeants | **Medium** (+2) | a title, a reputation, grip-wraps worn smooth |
| Fanatics, bosses, the possessed | **Heavy** (+3) | a writ, a god's name, the Mandate's chain |

Their Mind defense is d12 + **the better of the Anchor's stat or their Willpower** + the Anchor's value, and their Mind Guard is that stat + value *(v4.10: a Charm Anchor no better than bare Willpower changed nothing, Playtest Sim 26)*. Without one, a bare Willpower of 3 is a Guard nobody can miss (Playtest Sim 25).

*The old Sim 11 foe-count table (v3.9) is retired. Use the v4.2 guide above: a light fight is one foe fewer than the party; party-sized is a coin flip; one and a half per hero is deadly.*

- **One hard fight is a day** *(v3.16, Playtest Sim 15)*. Winning an even fight costs a party about two heroes down, and almost no party wins a second even fight the same day. Budget **one hard fight a day**, or one hard fight and two light ones. A **light fight** is one foe fewer than the party: three soldiers for four heroes *(v4.2)*. A day of three light fights is survivable (about 95%), and it's where chems and salves earn their price. Three fights against groups the party's own size is a coin flip (about 50%).

### 13.3 Running chaos

- Roll the Chaos Number when a scene starts, and **show it**. Players should feel the window narrowing as they spend their sparks.
- A crew of Nulls will never see a Glitch of their own: their rolls use no Power. A cult rite at a seal with three spark-users will Breach.
- **Against a Null, know their Power** *(v4.9)*. A Null shrugs off their own Power and its counterweight, and takes the Power that breaks theirs one tier harder. A party that learns what the Null is blind to knows what to throw at them. Let players find this out, then let them use it.
- Blowouts should be rare and remembered. If one happens every session, the Tracker is running too hot: let quiet rounds bleed it down.
- **Ambient chaos (§7.7) is the world's thumb on the scale.** Announce the state when it changes ("the air's Surging: your workings are at Disadvantage"). It rewards crews who pick where they fight, and it's why Nulls are worth their weight aboard a ship.

---

### 13.4 Table rulings ◆ new in v4.11 (Playtest Sims 25–27)

**These are rulings, not rules to learn** *(v5.0)*. Fresh players asked them in playtests; a GM can answer any of them on the spot. Nobody needs to read this section before playing.

**Seeing and moving**
- **Spotting and searching** is a check: d12 + **half your Perception** against a hidden creature's Stealth guard (half its Stealth + 5), or against a Difficulty for a thing. Knacks for noticing give Advantage.
- **High ground:** striking or shooting down from a rise has Advantage. It often cancels a band-past or cover Disadvantage.
- **A body as cover:** a creature at least one size bigger than you, between you and a shooter, gives you half cover against that shooter only.
- **Carried loads:** a heavy load (a strongbox, a wounded friend) costs nothing on the road. Setting it down is free as part of a Move. Fighting with it still on gives Disadvantage on Reflex and Finesse rolls. A Massive hauler can carry a body and a box at a walk.
- **Carrying by size** *(v4.15)*: you can carry a creature smaller than you alone; one your own size takes Might 5 or more; a bigger one takes two carriers. A Small hero can't carry a strongbox.

**Reactions and timing**
- **A Ready is your Reaction.** Ready, Defense Techniques, React Effects (Wards) and counter-strikes all share your one Reaction a round.
- **"Any reactions?" stays open until the injury is applied.** You may see your extra defense roll before choosing a tier drop.
- **An extra active defense (Spot It and the like) isn't a reduction.** It changes the margin, so it combines with one tier drop.
- **Adrenaline Shock** goes on your next roll of any kind, a defense roll included.
- **One attack a turn** includes a Bolt: a Bolt and a Readied strike in the same turn can't both happen.

**Effects with nothing printed**
- A working costs **1 Focus** base (a Bolt or T1 Strike: nothing; §8.1). **Ranged** means two Zones; **Touch**, an adjacent space. A **React** Effect uses your one Reaction.
- **Restoratives** (Vigor Salts, Mind-Balm) refill up to your day's energy, never above it. Drinking one is a Body beat; you can hand one to an ally.

**Talk**
- **A social attack declared in the round a fight starts** still counts if it resolves (Speed order) before the first hostile act.
- **Hostile pressure and Persuasion at one target in one round:** resolve the attack first; the pitch then faces their Composure after it.
- **"Against orders"** means what the orders actually require. An ask that meets them (a sworn truth instead of a look) is fair Persuasion.
- **A price can be paid in goods or work** if the other side takes them. A technical truth offered to pay a "tell me the truth" price is a refusal.
- **The GM tells players a band** (Easy, Standard, Hard), not the target's Composure.

**More from Sim 28**
- **A standoff before the first swing is out of a fight** until someone strikes, draws on someone, or casts a hostile working.
- **Half of a 1-space Move rounds up:** a flinch never roots you completely.
- **A flinched charge isn't a charge** (no strike, no Advantage on attacks at it).
- **Dying in deep water:** the count drops 2 a round until someone pulls you out. **Hauling** someone out is a Might check against Standard.
- **You can stabilize someone you're grappling.**
- **The Doubling Fee is set at dawn:** losing a piece of gear mid-day changes it only at your next rest.

**Nerve**
- **Shock** uses the injury type's stat pair (§6.1), and only heroes roll it. Foes lose Nerve cards instead (§5.10).
- **A foe you dropped who is stabilized and lives** isn't a kill at the Come-Down.

**More from Sim 29**
- **Parry stops one attack a round,** the first melee attack from anyone. Against a parrying foe, **let a friend swing first** to draw it; then your attack comes in clean.
- **An involuntary push isn't a Move** (for Brace, planted plate, a Ready's trigger).
- **A Ready or intercept fires on its trigger, before the attack roll.** You can't wait to see the roll.
- **Thrown into deep water** (a ditch in flood, a weir): [PRONE], and the dying count drops 2 a round for anyone downed there.
- **"Your next hit is +1 tier" from a lost Clash** lasts until the end of your next turn.
- **Weather that a trait ignores** (Weatherproof in rain) doesn't count toward Advantage or Disadvantage for that hero at all.

## Part Fourteen: Airships ◆ new in v3.11 (Draft)

> *"A drive is raw chaos, and it answers the souls and moods of the sparked aboard."* (Article 5.2)

A ship is a crew's home, their livelihood and their way out. These rules cover what a ship **is** (§14.1–14.2), how the crew **works** her (§14.3), how she **fights** (§14.4–14.6), how she **travels** (§14.7), and how a crew **gets and keeps** one (§14.8). Canon sources: *The Anatomy of the Aether-Skiff* (Article 5.2), *Aether-Tech*, and the novel.

### 14.1 What a ship is

A ship has no stats of her own for skill. **Her crew is her skill.** She has a frame, a drive and a temper:

| Ship stat      | What it is                                                                                 |
|----------------|--------------------------------------------------------------------------------------------|
| **Class**      | Her size and job, set by her coil count (§14.8)                                            |
| **Hull**       | Her health capacity. It takes injuries like a body (§14.6).                                |
| **Hull Value** | Her armor (+1 to +3), set by the hull material                                             |
| **Handling**   | +1 to −2 on helm rolls; small hulls turn, big ones don't                                   |
| **Coils**      | Which primes are seated in her drive. **Each coil lets the drive make one Power** (§14.5). |
| **Drive**      | Common or Closed-Loop. Sets her **Noise floor**                                            |
| **Noise**      | Her composure: how far the drive's work drifts from what was intended (§14.2)              |
| **Lanes**      | How high she can climb: low, middle or high                                                |
| **Stations**   | Helm, Navigator, Core, Hull, Voice, and one per gun                                        |
| **Cargo**      | Hold space, in loads                                                                       |

**Scale.** A personal weapon against a hull drops **two tiers** (a sword can't sink a ship; a fire-pot might set one alight). Ship guns against a person rise **one tier**.

### 14.2 Noise: the ship's composure

A drive channels the dragonstone's raw chaos into a coil and **forces** it to become one Power, to do one thing: lift, thrust, turn, hold. **Noise is the interference**: how far the result drifts from what was meant. It acts as the ship's Composure.

**The Noise track** runs **0–12**. It never drops below the drive's **floor**: **0 for a Closed-Loop drive, 2 for a Common drive**.

**What raises Noise:**

| Cause                                                                                                                                   | Noise      |
|-----------------------------------------------------------------------------------------------------------------------------------------|------------|
| A **sparked** crew member aboard takes a Composure **Minor** of **Fear, Anxiety or Rage** (Grief, Doubt and Madness don't feed a drive) | +1         |
| …a **Major** of those types                                                                                                             | +2         |
| …a **Critical**, or any sparked crew member **breaks**                                                                                  | +3         |
| A spark works an Effect aboard                                                                                                          | +1         |
| A **hull hit** of Minor or worse: the coils shake *(v3.13)*                                                                             | +1         |
| A **Coil** or **Core** card from ship damage (§14.6)                                                                                    | +1 or +2   |
| **Ambient chaos** (§7.7): Restless, Surging or Breach air raises the **floor** by +1, +2 or +4; a Chaos Zone also adds                  | +1 a round |
| **Skimming a flow** (§14.4)                                                                                                             | +2         |
| **Overdrive:** the limiter off, or a drive action pushed past the coil's rating                                                         | +2         |
| Shadowfall                                                                                                                              | +1 a round |

*Nulls don't feed Noise. Their fear is their own. This is why the core is Null-run.*

**What lowers Noise:**

| Cause                                                   | Noise                                  |
|---------------------------------------------------------|----------------------------------------|
| **Ground the Ship:** the Voice's station action (§14.3) | −1, or −2 on a Minor-or-better success |
| A **quiet round:** no drive action and nobody hurt      | −1                                     |
| The **Core-Master's Settle** action (§14.3)             | −1                                     |
| Clear air: an hour with no Noise added                  | back to the floor                      |

**The drift check.** Every **drive action** (§14.5), and **every Maneuver and Evade** *(v3.13: the helm rides the drive)*, rolls a **d12 drift die**. If it comes up **equal to or under the current Noise**, the work drifts. How far it fell under decides how badly:

| Drift die vs Noise                  | What happens                                                                                                                                                                                            |
|-------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Equal to Noise                      | **Weak:** the action works at half effect (round down).                                                                                                                                                 |
| 1–3 under                           | **Drift:** it works, but slides one step round the wheel to the next Power (a lift becomes a lurch of momentum; a hold becomes a slow change of state). The GM describes it.                            |
| 4–6 under                           | **Bleed-wash:** it fails, and the unshaped Power sheds over the deck. The Zone it hits is [HAZARD] for a round, and everyone there takes a Graze.                                                     |
| 7+ under, or a 1 while Noise is 10+ | **Surge:** it fails, Noise +2, and the core bucks. The Core-Master must stand to the strap (§14.3) or the ship takes a **Core** card. At Noise 12, a surge is a **Blowout** (§7.6) centred on the core. |

**At the helm** *(v3.13)*: a Maneuver or Evade that comes up **Weak** or **Drift** is at **Disadvantage**. On a **Bleed-wash** or **Surge**, an Evade fails (use the Guard) and a Maneuver is at −2, as well as the result's own effect.

*Noise is to a ship what the Chaos Tracker is to a spark: the higher it climbs, the more of what you do goes somewhere you didn't mean it to.*

**A nuisance, not a catastrophe** *(author's intent, v3.13)*. In an ordinary fight Noise climbs to 2–6. It costs you a botched maneuver or a failed Evade now and then, an edge your enemy gets and you can take back by managing it. Surges and Blowouts belong to the bad sky: flows, Chaos Zones, Shadowfall, overdrive, and charm-shot pouring raw Power onto a hull (fewer than 1 fight in 20 sees one, Playtest Sim 13). Ways to manage Noise: a Null core, a Closed-Loop drive, a Voice, the Core-Master's *Settle*, a quiet round, and an **overflow coil** (§14.8).

**Charge** *(v3.13)*. Skimming a flow (§14.4) and an overflow coil (§14.8) can store raw power as **Charge**. The core holds **1 Charge** (an overflow coil holds 3). Spend a Charge to make one drive action, Maneuver or Evade that needs **no drift check**: the power is already shaped.

### 14.3 Stations: the crew at work

In a ship scene, every hero takes a **station** and acts on their own turn, with their own beats, stats, Callings and gear. **Changing stations** costs your Move beat (two if it's the length of the ship). An empty station does nothing; the ship just keeps going.

| Station       | Crew Role         | Stats                | Station actions                                                                                                                                                                                                                                                                                                                                                  |
|---------------|-------------------|----------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Helm**      | Pilot             | Reflex, Intuition    | **Maneuver** (Body): an opposed helm roll for position (§14.4). **Evade** (Reaction): the ship's active defense against one attack. **Ram**, **Skim the Flow**, **Come Alongside**, **Break Off**.                                                                                                                                                               |
| **Navigator** | Navigator         | Awareness, Knowledge | **Read the Air** (Mind, Awareness or Knowledge **vs 10**): find a flow, an updraft or a pocket of calm; on a success the Helm gains +2 next roll, and the Helm may **Skim** a flow. **Work the Noise Plates** (Body): +1 Hull Value for a round, or slip a flow (no Noise from it this round). **Read the Rig** (Mind): name what the jitter-rig says is coming. |
| **Core**      | Core-Master       | Logic, Fortitude     | **Drive actions** (§14.5). **Settle** (Mind): Noise −1. **Stand to the Strap** (Reaction): take a surge into yourself instead of the ship (a Null takes nothing; a spark takes a Composure Major of Anxiety and a Burn). **Pull the Limiter** (overdrive, §14.2).                                                                                                |
| **Hull**      | Shipwright        | Logic, Knowledge     | **Damage Control** (Body, vs 10): stop a Breach, clear a Fire, unjam a gun, pry off a Lodestone line (vs 12). **Patch** (Body, out of the fight's thick): heal a Minor hull injury. **Shore Up** (Reaction): one hit on the ship drops a tier.                                                                                                                   |
| **Voice**     | Voice (Whisperer) | Charm, Intuition     | **Ground the Ship** (Mind): roll Charm or Intuition against **10 + Noise ÷ 2**; success lowers Noise. **Steady the Crew** (Mind): one crew member clears a Composure Minor or gets +2 on a Shock roll. **Hail** (Mind): a social attack on the other ship's crew (§6.2), at Near range or closer.                                                                |
| **Guns**      | anyone            | the gun's stat       | **Fire** (Body): an attack with that emplacement (§14.4). One gunner per gun.                                                                                                                                                                                                                                                                                    |
| *(any)*       | Bosun             | Might, Endurance     | **Haul** (Body): rigging, ballast, grapnel lines; the Helm's next Maneuver has Advantage. **Repel Boarders** (normal combat).                                                                                                                                                                                                                                            |
| *(any)*       | Surgeon           | Vitality, Knowledge  | Normal healing; **Stabilize** at any station.                                                                                                                                                                                                                                                                                                                    |
| *(any)*       | Purser            | Knowledge, Charm     | **Dump Ballast or Cargo** (Body): Advantage on one climb. **Signal** (Mind): flags and lamps; parley, bluff a licence, **strike the colors** or fly the **distress hoist** (§14.10).                                                                                                                                                                                |

**Crew Role Breakpoints** (§14.3a) apply at your own station. A Pilot at the helm has Advantage on Maneuver rolls once any of their tracks reaches T4.

**Callings work aboard.** A Hunter or Breaker on the guns uses their Arms branch; a Dodger at the helm can add their extra active defenses to **Evade**; a Peacock or Gallant at the Voice station uses their Edges on **Hail**.

### 14.3a Crew roles ◆ Draft *(moved here from character creation in v5.1)*

Most campaigns put the characters on one hull, as the *Write Wager*'s crew were. Choose a role. Once **any** of your tracks reaches **T4**, you gain the role's two **Breakpoints** (these fill in the spec's "Tier 4 breakpoints"):

- **Talent:** permanent Advantage on the role's signature checks.
- **Survival:** once per combat, you may double a beat for free.

| Role | Signature checks | In the novel |
|---|---|---|
| Pilot | The helm, reading wind and current, evasive flying (Reflex, Intuition) | Jax |
| Navigator | Charts, flows, weather, position, memory (Awareness, Knowledge) | Hazard |
| Shipwright | The hull, repairs, carpentry, and the survey readings (Logic, Knowledge) | Clary |
| Core-Master | The dragonstone core, the cradle, the limiter (Logic, Fortitude) | Kog |
| Purser | Money, ledgers, provisions, bribes, contracts (Knowledge, Charm) | Pippen |
| Voice | Talking, morale, reading a room, the crew's spirits (Charm, Intuition) | Leaf |
| Bosun | Hauling, rigging, boarding fights (Might, Endurance) | — |
| Surgeon | Wounds, poisons, fever (Vitality, Knowledge) | — |

*A Null makes the safest Core-Master: the core finds nothing in a Null to grip (§9.1).*

What each role does at its station, aboard and in a ship fight, is in **§14.3**.

### 14.4 Ship combat

**Range bands** in the sky:

| Band          | Means                                                         |
|---------------|---------------------------------------------------------------|
| **Alongside** | Hulls touching or grappled. Boarding, rams, pistols.          |
| **Close**     | A stone's throw. Every gun, thrown fire-pots, boarding lines. |
| **Near**      | Within hail. Most guns.                                       |
| **Far**       | Heavy crossbows, artillery, siege engines.                    |
| **Distant**   | Signals only. Far guns reach it as a long shot (below).       |

**Position.** Each round, the helms of every ship that wants to close or open the range roll a **Maneuver**: d12 + Pilot's Reflex or Intuition + Handling (Advantage from a Navigator's *Read the Air* or a drive action). The winner moves the range one band either way, or takes the **weather gauge** (above, or up-sun): its guns have Advantage this round. Win by 6+ and you may do both.

**Firing.** A gunner rolls **d12 + the gun's stat + the gun's Weapon Value** against the target ship's defense:
- **Active (Evade):** d12 + the target Pilot's Reflex + Handling + Hull Value. Each ship gets **one Evade a round**, plus the Pilot's Defense Calling extras. **One Evade covers a volley** *(v3.13)*: the Evade roll is the ship's defense against *every* gun one enemy ship fires at her this round. Extra Evades cover extra enemy ships. *(A pilot dodges a broadside, not a bolt. Without this, three ballistae beat two 96% of the time; with it, 77%.)* The Evade takes a drift check (§14.2).
- **Guard:** the Pilot's Reflex + Hull Value, with no die.
- **No one at the helm:** the Guard is just the Hull Value.

**Long shot** *(v3.13)*. Any gun may fire **one band past its range at Disadvantage**. *(Short guns could never catch a ship that kept its distance: swivels won 39% against ballistae, now 50%.)*

**Ship guns** *(v3.12, author's ruling)*. Three families of gun fly the skies.

- **Spring guns** (ballistae, scorpions, spring-throwers) are the commonest: cheap, **silent**, and their bolts can carry a **line**.
- **Blackstone guns** (swivels, bombards) are **loud** and hit hard. Blackstone is a naturally occurring black powder. It looks like D-Dust and is dead to magic, but it burns, and it blows.
- **D-Dust charm-shot** isn't a gun at all: it's ammunition. Sigils in Dusted Ink turn a bolt, stone or ball into a stored working. It's dear.

| Gun                            | Family     | Stat             | Value | Range | Notes                                                                                                                           |
|--------------------------------|------------|------------------|-------|-------|---------------------------------------------------------------------------------------------------------------------------------|
| **Scorpion** (light ballista)  | Spring     | Might            | +2    | Near  | One crew. Silent. Can fire a line.                                                                                              |
| **Ballista**                   | Spring     | Might            | +3    | Far   | Silent. **Tether** (below). The commonest ship gun in the sky.                                                                  |
| **Spring-Thrower** (onager)    | Spring     | Might            | +3    | Far   | Throws stone, pots or kegs. A stone hits the target's deck Zone too.                                                            |
| **Fire-Pot Siphon**            | Spring     | Endurance        | +3    | Close | On a hit: a **Fire** on the target.                                                                                             |
| **Siege Engine & Fire-Arrows** | Spring     | Willpower        | +3    | Far   | On a hit, the target's deck crew make a Shock roll (Fear).                                                                      |
| **Swivel Gun**                 | Blackstone | Charm            | +2    | Near  | **Grapeshot:** everyone in the target's deck Zone takes a Graze. That's 2 Composure of Anxiety each, the near misses. **Loud.** |
| **Bombard** (long gun)         | Blackstone | Charm            | +3    | Far   | +1 tier against a hull. **Reload:** fires every other round, unless a second crew loads. **Loud.** **Misfire.**                 |
| **Copper Discharge**           | Drive      | Logic (the Core) | +2    | Near  | A drive action (§14.5). Lightning down the target's rigging; Shock roll (Anxiety).                                              |

**Tether** (ballista or scorpion, line loaded). On a hit, instead of an injury, you fix a line to the target: a hull, a wreck, a beast or a falling crate.
- **Boarding:** the next round the ships are Alongside, unless the target's Helm wins a Maneuver at Disadvantage, or someone cuts the line: a Body beat at the bow, Might or Finesse **vs 10** *(v3.13)*. Whoever cuts doesn't fire their gun that round.
- **Towing:** a tethered ship or wreck moves with yours. Your Maneuvers can't gain Advantage while you tow.
- **Salvage:** haul cargo, stone or crew up from a wreck or a fall. One load a round, by a Bosun's *Haul*.
- **Grapple fight:** a tethered enemy can't Break Off until the line is cut.

**Loud** (blackstone). Every shot gives away where you are to anything within a few miles. It leaves a smoke-bank: partial cover around your own ship for a round. A sparked crew that isn't used to it (anyone without a gunner's Calling) makes a Shock roll (Anxiety) the first time their own gun fires.

**Misfire** (blackstone). On a **natural 1**, the gun bursts. Its crew take a Minor injury, and your own ship takes a **Fire** card at that emplacement. In wet weather or the high lanes, damp blackstone misfires on a 1 or 2.

**Blackstone aboard.** Kegs in the hold are a risk. If your ship draws a **Hold** or **Fire** card while carrying blackstone, the GM rolls a d12: on 1–3 it goes up, for a Major hull injury and a Fire in the hold. And never stow it by the core. A blackstone fire against a live heart is +3 Noise and a drift check at once.

**D-Dust charm-shot.** A bolt, stone or ball inked with a sigil carries one stored working of one Power. Load it into any spring gun or bombard. On a hit, it does the gun's normal injury, plus the charm's effect, plus **+1 Noise on the target ship** as the raw Power lands on her coils. Firing it doesn't feed your own drive; a Null can fire it. On a **natural 1** it breaks in the breech: bleed-wash on your own deck.

**Every charm is worth loading** *(v3.13, rewritten)*. Tested against plain ballistae, each charm wins 53–71%. Rows marked ✱ changed in v3.13.

| Charm (Power) | Effect on a hit (plus the gun's injury and +1 Noise on the target)                                                           |
|---------------|------------------------------------------------------------------------------------------------------------------------------|
| **Mass** ✱    | **Crush:** +2 Hull damage.                                                                                                   |
| **Nexus** ✱   | **Aether-fire:** it burns **1 Hull a round** and gives everyone in the Zone a Graze until Damage Control puts it out, at Disadvantage. |
| **Ordo** ✱    | **Frost:** rigging and vanes lock. She **can't Evade** next round, and her next Maneuver is at Disadvantage.                           |
| **Flux** ✱    | **Rot:** her Hull Value −1 until repaired. Doesn't stack.                                                                    |
| **Ratio** ✱   | **Lightning:** a Shock roll (Anxiety) for her deck crew, and her guns fire at Disadvantage next round.                       |
| **Lux** ✱     | **Flare:** her gunners are at Disadvantage next round, and she burns bright enough to be tracked at night for an hour.       |
| **Lex** ✱     | **Lodestone:** as a Tether, but it **can't be cut** or broken by a Maneuver. Damage Control vs 12 pries it off.              |
| **Motus** ✱   | **Kick:** she spins. She **can't Maneuver** next round.                                                                      |
| **Omen** ✱    | **Ill-luck:** her next drift check is at Disadvantage, and the next hit on her draws **two** Ship cards.                     |
| **Vita** ✱    | **Overgrowth:** a **Rigging** card at Major (every Maneuver at Disadvantage until it's cut clear).                                     |
| **Aura** ✱    | **The wrong note:** a Shock roll (Madness) for her deck crew, and her Voice can't Ground the Ship next round.                |
| **Anumis** ✱  | **Unmaking:** the hull forgets its strength. This hit ignores her Hull Value.                                                |

*Charm-shot is legal under Aerotime (§14.10). It's stored work, not Power used aboard. But pouring it into a ship whose drive is already screaming (Noise 9+) is a hair from Rabid.* *Charm-shot obeys grip and hurl (§8.3): all of it hurls. Counterfeit charm-shot (blackstone dressed as D-Dust) behaves like a blackstone round and adds no effect, and the gunner won't know until it fires.*

**Ammunition costs** *(placeholders for the author)*: bolts and stones are cheap and reusable from a wreck; blackstone is a modest cost per shot; charm-shot is dear (a sigil-wright's work and a pinch of real D-Dust each).

**Ramming** *(rewritten v3.13)*. At Close range, the Helm rolls a Maneuver against the target's Helm (both take drift checks). Every class has a **Mass** (§14.8).
- **On a win by margin M:**
- The target takes a hull hit at **M + 2 + (your Mass − her Mass)**, plus fittings: a Coil-Cutter's repulsion field +2, a *Snap Turn* +2.
- You take a hit at **M − (your Mass − her Mass)**.
- A Major or worse on the target is always a **Keel** card.
- Then you're Alongside, or Close if neither ship wants to board.
- **On a loss,** you overshoot. The range opens to Near and she takes the weather gauge.
- A ship with a Keel Major can't ram.

*Tested (Sim 13): two equal hulls ramming each other is mutual wreckage (47/43, with 10% both crippled). A heavier Sky-Barque wins 58%; a Coil-Cutter built for it wins 64%.*

**Collisions** ◆ Draft *(v3.13, untested)*. When a ship hits something by accident (a crag, a wreck, a beast, another hull in a fog bank), she takes a hit at a margin set by her speed:

| Speed    | Margin |
|----------|--------|
| Drifting | 2      |
| Cruising | 5      |
| Racing   | 8      |
| Falling  | 10     |

- Add **+2 for each Mass** the obstacle has over her (a mountain counts as Mass 8).
- The Helm may roll vs 10 (vs 12 in Surging air or at night) to make it a **glance**: half the margin, rounded down.
- When two ships collide, both take the hit, each adjusted by the other's Mass. A Major or worse is a Keel card.

**Skim the Flow** *(v3.13, author's direction)*. Where a flow runs (along one, across one, or at a Chaos Zone's edge), a Helm can ride it like a current.
- **First, Read the Air** (vs 10). The Navigator rolls, or the Pilot at Disadvantage if there's no Navigator.
- **On a success,** the skim gives this Maneuver **Advantage** and **Noise +2**, and the core gains **1 Charge** (§14.2). On a long leg, a skimmed leg burns no fuel-stone.
- **On a failure,** she's **into it**: Noise +4, and a drift check at once.

*Tested: the Wager skimming away from a cutter that tethers gets clear 74% of the time, against 45% without skimming. If both ships skim, it's 40%.*

**Boarding.** Alongside and grappled, crews cross by line, plank or wing. **Boarding is normal combat** (Part Five), on the decks as Zones. Ship Noise still runs: a sparked defender's fear can shake her own ship to pieces under her. A ship whose crew all break **strikes her colors**.

**Striking** *(v3.13)*. Under Aerotime (§14.10), a ship at risk of being rendered flightless strikes her colors before she falls: at **a quarter of her Hull or less**, a **Keel** Major, a **Core** Critical, or a fire she can't fight. The fight ends there. *(Tested: about 3 fights in 4 now end with a ship striking, and fights take 5 rounds instead of 7.)*

**Breaking off.** A Helm that wins a Maneuver at Far range or beyond may leave the scene.

### 14.5 Drive actions: working the coils

Each **seated coil** gives the Core station one **drive action**, worked by the Core-Master as a Body or Mind beat. Every drive action takes a **drift check** (§14.2).

| Coil (prime)    | Power  | Drive action                                                                                                                   |
|-----------------|--------|--------------------------------------------------------------------------------------------------------------------------------|
| **Lead**        | Mass   | **Lift / Drop:** climb or dive a lane; Advantage on a Maneuver that changes height. *(Every ship has one.)*                           |
| **Iron**        | Nexus  | **Drive:** thrust; Advantage on a Maneuver that closes or opens the range. *(Every ship has one.)*                                    |
| **Quicksilver** | Motus  | **Snap Turn:** her Maneuvers have Advantage for a round; a ram deals +2.                                                                        |
| **Quartz**      | Ordo   | **Hold Station:** the ship can't be moved by wind or flow; guns firing on her roll with Disadvantage for a round.                                          |
| **Gold**        | Flux   | **Slip:** the hull goes light and strange; the next attack on her is at Disadvantage.                                          |
| **Electrum**    | Lux    | **Flare / Dark:** a blinding flash (enemy gunners at Disadvantage), or douse her lights to vanish at night.                    |
| **Copper**      | Ratio  | **Discharge:** the copper gun (§14.4).                                                                                         |
| **Silver**      | Vita   | **Living Hull:** a grown hull (coral-chitin, iron-wood) heals a Minor hull injury.                                             |
| **Amber**       | Aura   | **The Hum:** the drive's note steadies the crew; everyone aboard has Advantage on Shock rolls for a round. *(Ironically, also +1 Noise.)* |
| **Jet**         | Omen   | **Foretell:** the Navigator rerolls one *Read the Air* or *Read the Rig*.                                                      |
| **Lodestone**   | Lex    | **Grapple:** pull an enemy hull at Close range Alongside, or hold her there (opposed Maneuver to break free).                  |
| **Tin**         | Anumis | **Mask the Wake:** no bleed-wash trail; she can't be tracked by her wash this leg.                                             |

**Overdrive.** Pull the limiter, and every drive action is doubled in effect, at +2 Noise each (Kog did this in Ch34).

**A spark at the Core** may also pour Effort and Power into a drive action, as with an Effect: it's a working. Every drive action they make adds +1 Noise, and they're open to surges (*Stand to the Strap* burns them).

### 14.6 Ship damage

Hits on a ship use the normal **Net Margin** and **injury tiers** (§5.4). Capacity comes off **Hull**. Every Minor or worse draws a card from the **Ship deck**:

| Card                | Minor (shows after the fight)                                   | Major (now)                                                                          | Critical (now: destroyed until a yard repairs it)                                    |
|---------------------|-----------------------------------------------------------------|--------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------|
| **Core**            | Housing cracked: Noise floor +1                                 | Noise +2; drift checks at Disadvantage                                               | The heart is loose: Noise +4, and every drive action surges on a drift               |
| **Coil**            | One coil (roll a d12 on the wheel) misreads: +1 Noise when used | That coil is out                                                                     | That coil is gone, and its Power sheds as **bleed-wash** every round (Hazard aboard) |
| **Keel**            | A groan: her Maneuvers can't gain Advantage                                            | Maneuvers at Disadvantage; no ramming                                                              | The back is broken: she can only go down                                             |
| **Noise Plates**    | Plates bent: the Navigator's Plates action is at Disadvantage             | No Plates; +1 Noise in any flow                                                      | Plates torn away: +1 Noise every round                                               |
| **Helm**            | Wheel stiff: Disadvantage on the first Maneuver next scene      | Steering lines cut: Maneuvers at Disadvantage, and no Evades, until fixed                                      | No steering: she goes where the wind goes                                            |
| **Rigging & Lines** | A line parts                                                    | A sail or vane down: every Maneuver at Disadvantage                                            | Fouled: the ship can't change range                                                  |
| **Deck**            | Splinters                                                       | Everyone in the struck deck Zone takes a Minor injury                                | A hole: the Zone is gone, and everyone in it is falling (Reflex to grab something)   |
| **Fire**            | Smouldering                                                     | **Fire:** a Graze to everyone in that Zone each round until Damage Control clears it | A blaze: Fire in two Zones, and +1 Noise a round from the crew's terror              |
| **Hold**            | Cargo shifted                                                   | Cargo lost overboard (one load)                                                      | Breach: half the cargo lost, Handling −1                                             |
| **Emplacement**     | Gun jammed                                                      | Gun destroyed                                                                        | Gun destroyed, and its crew take a Major                                             |
| **Jitter-Rig**      | Rig shaken: *Read the Rig* at Disadvantage                      | Rig dead: no warnings                                                                | The raw stone shatters: a Madness Shock roll for everyone on deck                    |
| **Glancing**        | No card                                                         | No card                                                                              | No card                                                                              |

**Sinking.** Most ships strike before this (§14.10). At **0 Hull** a ship is **crippled**: she falls one lane a round and can't climb. Every round after that, the Core-Master rolls d12: **10+** holds her where she is, anything else drops her another lane. Below the low lane, she's down. A Critical on the Core at 0 Hull is a **Blowout**.

**Repairs.** *Damage Control* stops a Fire or Breach mid-fight. *Patch* heals a Minor hull injury out of the action (an hour with tools). Majors need a dry-berth and a week; Criticals need a yard and a Meander.

### 14.7 Sky travel

The sky is cut into **lanes** by height: **low** (over the treetops, close to the flows; cheap and dangerous), **middle**, and **high** (above the cloud; far from the flows, safer, and ten times the fare). A ship can only fly the lanes her class allows (§14.8).

**The air's chaos** *(v3.13)*. Each lane has an ambient chaos state (§7.7). A high or middle lane in clear weather is Calm. Flying along a flow is Restless. Crossing a flow, or flying a Chaos Zone's edge, is Surging. Inside a Chaos Zone is a Breach. Ships that fight in a Chaos Zone die fast: a fight lasts 3 rounds instead of 7.

**Charts die.** Every chart expires at the turn of each **Meander**, as the flows swing. A **Phase-Chart** printed this Meander is **current**; anything older is **expired**.

**A journey** is made in **legs**: a day's flying, or the stretch between two landmarks. For each leg:

1.  **The Navigator rolls:** d12 + Awareness or Knowledge, with the chart (**Advantage if it's current, Disadvantage if it's expired**; a jitter-rig with a tine matching the flow ahead also gives Advantage), **against the leg's difficulty**:

| Leg                                          | Difficulty |
|----------------------------------------------|------------|
| High lane, clear weather                     | 6          |
| Middle lane                                  | 8          |
| Low lane, or along a flow                    | 11         |
| Across a flow, or a Chaos Zone's edge        | 14         |
| Into a Chaos Zone, or any lane at Shadowfall | 17         |

2.  **Read the margin:**

| Margin      | Result                                                                                                                                                |
|-------------|-------------------------------------------------------------------------------------------------------------------------------------------------------|
| 4+          | **Clean:** the leg is done, and you may make up a lost day.                                                                                           |
| 0–3         | **On course:** the leg is done.                                                                                                                       |
| −1 to −3    | **Slow:** the leg takes an extra day; spend supplies.                                                                                                 |
| −4 to −6    | **Off course:** an extra day, and roll on the encounter table.                                                                                        |
| −7 or worse | **Into it:** the ship blunders into the flow. Noise +4, and a drift check on the Core's next action. On an expired chart, this is how ships are lost. |

3.  **Supplies.** Each day aloft eats one **ration-load** for the crew. Each leg eats **fuel-stone** by class (§14.8).

4.  **Encounters.** On a natural 1 on the Navigator's roll, or when the result says so, roll a d12:

| d12 | Encounter                                                                                                          |
|-----|--------------------------------------------------------------------------------------------------------------------|
| 1   | A flow swings across the lane: the air turns Surging this leg (§7.7); skim it or ride it out                       |
| 2   | A storm wall: a Helm roll against 12, or a hull hit at margin 4                                                    |
| 3   | A **Compass** patrol cutter: show a licence, pay, run, or fight                                                    |
| 4   | **Free Sky Baronies** raiders, or a Barony toll-ship                                                               |
| 5   | An Avian lord's flight: the Truth Geas, questions, and their sky                                                   |
| 6   | Sky-grazers: a herd; Voltaic Fleece for the taking, or a stampede                                                  |
| 7   | A wreck below, or a **distress hoist** (§14.10): salvage, survivors, or bait (only a Rabid ship baits with an SOS) |
| 8   | Furnace-ticks on the housing (Common drives only): +1 Noise floor until cleared                                    |
| 9   | Bleed-wash in the lane: another ship passed this way (track it?)                                                   |
| 10  | A falling star: dragonstone coming down. Race for it                                                               |
| 11  | Calm, beautiful air: one Composure Minor healed for everyone                                                       |
| 12  | Something the jitter-rig has no tine for                                                                           |

### 14.8 Ships as a crew's asset ◆ Draft (prices are placeholders for the author)

**Classes** (Article 5.2):

| Class               | Coils | Hull | Mass | Handling | Lanes       | Crew | Cargo | Fuel-stone a leg | Example                                 |
|---------------------|-------|------|------|----------|-------------|------|-------|------------------|-----------------------------------------|
| **Deep-Diver**      | 1–2   | 24   | 2    | 0        | low         | 3    | 1     | ½                | Crack-Jack salvage boats                |
| **Scout / Courier** | 2–3   | 20   | 1    | +1       | all         | 3–4  | 1     | ½                | Sylvan Glider Couriers                  |
| **Coil-Cutter**     | 2–3   | 28   | 2    | +1       | low–middle  | 4–6  | 1     | 1                | Barony interceptors; ramming field (+2) |
| **Survey-Hull**     | 3–4   | 30   | 2    | 0        | low–middle  | 6    | 2     | 1                | The *Write Wager*                       |
| **Sky-Barque**      | 4     | 36   | 3    | 0        | all         | 8    | 3     | 1                | Noble cruisers                          |
| **Cargo Caravan**   | 4–6   | 60   | 4    | −2       | middle–high | 12+  | 12    | 3                | Compass freight hulls                   |
| **War Skiff**       | 5–7   | 80   | 5    | −2       | all         | 20+  | 4     | 4                | Avian Sovereign Barges                  |

**Hull materials:**

| Material                     | Hull Value | Notes                                                                |
|------------------------------|------------|----------------------------------------------------------------------|
| Treated timber & sheet metal | +1         | Cheap. **Flux-Rot:** in a Chaos Zone, a Minor hull injury every day. |
| Insect-shell                 | +1         | Light: Handling +1; flips in gales without ballast                   |
| Grown coral-chitin           | +2         | Stable: −1 Noise from flows and Chaos Zones. Coastal export, dear.   |
| Grown iron-wood (Sylvan)     | +3         | Light and hard; the dearest hull there is                            |
| Blood-resin plating          | +3         | Heavy: Handling −1, one lane lower                                   |

**Drives:**

| Drive                               | Noise floor | Notes                                                                                                       |
|-------------------------------------|-------------|-------------------------------------------------------------------------------------------------------------|
| **Common**                          | 2           | Loud and hot, and leaves a **bleed-wash** trail anyone can track. Furnace-ticks. A spark can run it, badly. |
| **Closed-Loop** (Wheel of Creation) | 0           | Silent, no wash. Needs all twelve coils on the wheel and a Null at the core. Rare; old-make or Heart Forge. |

*Counterfeit fuel: fuel-stone or D-Dust cut with blackstone raises a drive's Noise floor by 2 until the bad batch is burned out. That's the old blowout fraud (Article 5.5).*

**Fittings:**
- **Coils:** one per prime.
- **Jitter-rig tines:** iron, copper and quartz come standard; more can be added, one per prime.
- **Noise Plates.**
- **Guns:** one per emplacement; most hulls have 1–2, a War Skiff 6–10.
- **A limiter:** every drive has one.
- **Voltaic Fleece:** proof against ticks.
- **Overflow coil** *(v3.13, author's direction; rare, dear and imperfect)*. A thirteenth seat, off the wheel: a coil tuned to no Power, built to drink stray power and force it back to what was meant. Only a handful of sigil-wrights can tune one, and no two behave alike.
- **Drinking:** when a drift check comes up **Weak, Drift or Bleed-wash**, roll a d12. On **5+**, the coil drinks it: the action works as intended, and the coil gains 1 Charge (§14.2). It can't drink a Surge.
- **Holding:** it holds 3 Charge, and a full coil drinks nothing. **Vent** it (the Core-Master's Mind beat: Charge to 0, Noise +1), or spend the Charge.
- **Bursting:** a Major Core or Coil card while it holds Charge bursts it, and the Charge sheds as bleed-wash on deck.
- *Tested: worth 3–6 points in a fight. It halves the drifts and almost never needs venting. An edge, not a cure.*
- **Sigil-paste:** relaid every Meander.

**Getting a ship.** Almost nobody buys one outright. The *Wager* was a favor, a threat and a wager. Crews find hulls through debts, salvage, prizes, inheritances and patrons, and then the real costs begin.

**Keeping a ship, each Meander:** berth fees, fuel-stone, sigil-paste, crew shares, a **Compass licence** to fly the licensed sky, and **insurance** at the Fulcrum rate if the Bank holds her paper. An **unlicensed** ship can fly, but every Compass patrol is a fight or a chase, and no licensed harbor will berth her.

*Prices in **aethercoin** (the Fulcrum Bank's coin; D-Dust serves for petty barter) are for the author to set. Canon anchors: Pippen's 11,000-aethercoin debt is "a lot"; a small survey hull with core, licence, berth, fuel and insurance is a sum the crew can only laugh at (Ch21).*

### 14.9 Example: the *Write Wager*

|              |                                                                                                                                                                                                                                            |
|--------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Class**    | Survey-Hull, 60 ft, old-make; a cracked core after Shadowfall ("half a stone")                                                                                                                                                             |
| **Hull**     | 30 · **Hull Value** +1 (timber, rebuilt by Clary) · **Handling** +1 (Clary's work; "a high sweet sheer like a gull's wing")                                                                                                                |
| **Drive**    | **Closed-Loop**, old-make, a heart in a ring of twelve, so every coil is seated. Noise floor 0. The limiter has been off once.                                                                                                             |
| **Lanes**    | low–middle · **Cargo** 2 · **Guns** none                                                                                                                                                                                                   |
| **Stations** | Helm (Jax), Navigator (Hazard, in a shuttered cabin, by ear), Core (Kog; Pippen on the strap at need, being a Null), Hull (Clary), Voice (Leaf, the Sap-Harp rooted in the deck, playing the level note), Purser (Pippen, *Licence: none*) |
| **Notes**    | Unlicensed until Ch37. Her crew includes three sparks, so Leaf's harp earns its keep.                                                                                                                                                      |

### 14.10 Aerotime: the law of the sky ◆ new in v3.13 (author's ruling)

Nobody wrote it down and nobody needs to. **Aerotime** is the code every crew in the sky flies by, whatever its flag or company. It comes from two fears every crew shares: a **core blowout** the size of a ship's heart, and a ship **falling** out of the sky.

**1. No Power aboard.** No spark works an Effect aboard a ship in flight. Each one adds Noise, and a Glitch next to a live core is how hulls become craters. A crew's own sparks keep their hands still in the air. The only working tolerated aboard is the Core-Master's own, on the drive, and even that is frowned on outside an emergency. Charm-shot is allowed (§14.4): it's stored work, fired *off* the ship.

**2. Strike before you fall.** A captain whose ship is at risk of being rendered flightless **strikes her colors** (§14.4). The other ship is bound to accept:
- cease fire;
- take her **under capture**;
- **escort her to the ground**.

Prize custom decides the rest: cargo, ransom, the hull itself, the crew on parole. The crew of a struck ship isn't harmed.

**3. Answer the hoist.** A ship at risk of going down in a Chaos Zone flies the **distress hoist** and fires **signal shots**: three, then three. **Every ship that sees it helps, whatever its affiliation.** The truce holds until both ships are clear or on the ground. Rivals, enemies and even the Compass come.

**The brotherhood of the air.** Crews might be at war, or rival trade companies cutting each other's throats on price. But two crews in a tavern are tight as wombmates. In play, a crew member has **Advantage on social checks** with any airship crew to find a berth, news, a hand or a drink, unless one of the ships is Rabid.

**Rabid ships.** A captain who breaks Aerotime **rides the wind wrong**, and the ship is branded **Rabid**. Breaking it means:
- firing on a struck ship or a distress hoist; - refusing to strike, or refusing to escort a ship that has; - working Power aboard in a fight; - baiting with a false SOS; - leaving a falling ship to fall.

A Rabid ship is **hunted and killed on sight** by every crew that knows her. No harbor berths her, no truce covers her, and her crew's names travel faster than she does.

*Why the code holds: against an equal ship that keeps the code, a ship that won't strike wins 6 fights in 10 (Sim 13). Fighting to the end is an edge, and that edge is why every crew in the sky agrees to hunt down anyone who takes it.*

*How the novel plays under these rules:*
- **Ch29, the launch:** Hazard's *Read the Air* finds the updraft (+2), and Jax wins the Maneuver. The Compass cutter, a heavy hull in thin air, dumps ballast (the Purser's action) to climb.
- **Ch34–35, the backlash:** Kog pulls the limiter (overdrive), and Pippen stands to the strap as a Null and takes the surge into nothing. Leaf grounds the ship with the level note while Jax flies the backlash out over the rim.

## Appendix A: Status tags ◆ Draft

| Tag | Effect |
|---|---|
| **OFF-BALANCE** | Your next defense is at Disadvantage (the attacker rolls with Advantage). |
| **PRONE** | Your Move beat is spent standing up. Melee attacks against you gain Advantage. |
| **STAGGERED** | Your next defense is unopposed: your total is 0 + Armor Value. |
| **STUNNED** | You lose your next Body beat. |
| **SLOWED** | You lose your Move beat. |
| **IMMOBILIZED** | You can't Move at all. |
| **GRAPPLED** | You can't Move away from your grappler, and you're at Disadvantage on attacks against anyone else. Your grappler's attacks on you have Advantage (§5.7). |
| **EXPOSED** | Your armor's value doesn't count. |
| **BLEEDING** | You lose 1 token at the start of each of your turns until Patched. |
| **FATIGUED** | You lose 1 Stamina at the start of each of your turns. |
| **STIFF** | Disadvantage on Reflex and Finesse. |
| **WEAKENED** | Disadvantage on Might. |
| **BLINDED** | [VISUAL] is locked. |
| **SILENCED / MUTE** | [VOCAL] is locked. Mute applies to a whole Zone. |
| **MAIMED** | One location is destroyed (as a Critical card). |
| **BRITTLE** | The next hit on the item or structure breaks it. |
| **BROKEN** | The item is useless until repaired. |
| **HIDDEN** | You can't be targeted until found (Perception vs Stealth). |
| **SURPRISED** | You take no beats in round 1. |
| **CONFUSED** | Disadvantage on Mind rolls. |
| **SHAKEN** | Disadvantage on Willpower and Charm. |
| **TERRIFIED** | You must spend your Move moving away from the source. |
| **ENRAGED** | [LOGICAL] is locked; Advantage on Might attacks. |
| **FUGUE** | You act on the GM's prompt for 1 round. |
| **COMPELLED** | You must obey one command. |
| **WINDED** | No Body beats until the end of your next turn. |
| **DISEASED / POISONED** | You lose 1 Stamina at the start of each of your turns. A Field Treatment check clears it. |
| **HAZARD / CORROSIVE / VOLATILE / UNSTABLE** | Space tags. Entering or ending a turn there gives a Graze, or the GM's equivalent. Unstable ground also forces a Balance check. |


---

## Appendix B: The Null Pillars ◆ rewritten in v3

A Null's Effects come from being **blind to one Power**: ignoring it in their own body and in whatever they hold or touch. **They never switch a Power off for anyone else.** The Pillars run in wheel order. You know every Effect at or below your tier. Effort and Power buy from the standard menus (§8.2).

Every Pillar has the same two anchors:
- **T2 is the slip.** It's a React: when an Effect of your Pillar's Power targets you or catches you, roll opposed (d12 + Pillar stat + Effort, against the caster's roll). If you win, it finds nothing in you to grip, and you are unaffected. Everyone else it reaches is affected as normal.
- **T10 is the Hollow passive.** You're immune to your Pillar's Power outright.


**Every School and every Pillar is built to the same 12 tiers** *(v4.1)*. A spark and a Null get the same kind of Effect at the same tier; only the flavor and the tactic change.

| T | Slot | What every Path gets |
|---|---|---|
| 1 | **Strike** | An injury, plus a small rider |
| 2 | **Ward** | A Reaction: an attack or Effect on you (or, for sparks, an adjacent ally) is 1 tier lower. A Null slips its own Power outright |
| 3 | **Control** | One status, no injury |
| 4 | **Utility** | A tool for outside the fight |
| 5 | **Protect** | Passive: one kind of injury is 1 tier lower |
| 6 | **Area** | Up to 3 creatures, one roll each |
| 7 | **Move** | A movement or terrain trick |
| 8 | **Ally** | An ally gets a free action, a heal or a rally |
| 9 | **Big hit** | An injury +1 tier, against a target you've set up |
| 10 | **Mastery and chaos** | Sparks *ride the leak*: when the Chaos Number is your Power, your workings have Advantage and can't Glitch. Nulls are *Hollow* (immune to their Power) and make *dead air*: when the Chaos Number is their Power, Glitches in their Zone pass over everyone |
| 11 | **Field** | For 1 round, allies in an area all get one edge |
| 12 | **Miracle** | Story-scale. Once per arc |

**Grip and hurl follow the template too.** In every School, the Strike, Area and Big Hit are *hurled*, and the Ward, Control and Ally Effects *grip* (§8.3). *(v4.9) Against a Null, avoid their own Power and its counterweight, and reach for the Power that breaks theirs (§8.3).*

### The Saboteur: blind to Anumis (pattern) · Knowledge

| T | Effect | Delivery | What it does |
|---|---|---|---|
| 1 | The Flaw | Touch | Strike where a thing's pattern is weakest: an injury, and the target is [CONFUSED]. |
| 2 | Slip the Pattern | React | Slip an Anumis Effect. Against any other attack, its injury is 1 tier lower. |
| 3 | Unhinged | Touch | The target loses its reactions and is [CONFUSED] until its next turn. |
| 4 | The Override | Touch | Work any lock, trap or mechanism by hand and ear. Effort buys more at once. |
| 5 | Unpatterned Step | Passive | Injuries from hazards and traps are 1 tier lower. |
| 6 | Pull the Pins | Area | Strike up to 3 creatures or devices around you, one roll each: an injury, or [BROKEN] for a device. |
| 7 | Decisive Action | Self | Declare after everyone else this round, act first, and Move a full Zone. |
| 8 | The Blind Spot | Ally | Show an ally the gap: they take a free strike at once, and it can't be defended with a Reaction. |
| 9 | Called It | Touch | Against a target that acted as you named last round: your prepared counter lands. An injury, +1 tier. |
| 10 | Unread | Passive | The Hollow: immune to Anumis, and your stats, injuries and intentions can't be learned. **Dead air:** when the Chaos Number is Anumis, Glitches in your Zone pass over everyone. |
| 11 | Mapped | Area | For 1 round, allies in the area can't be targeted by traps, overwatch or Jinxes. |
| 12 | The Audit | — | Name a person or an order. The GM reveals one true weakness in it. Once per arc. |

### The Wrangler: blind to Mass (weight) · Might

| T | Effect | Delivery | What it does |
|---|---|---|---|
| 1 | Leverage | Touch | Grapple and throw, ignoring the target's size: an injury, and a push of 1 space. |
| 2 | Slip the Weight | React | Slip a Mass Effect. Against any other attack, its injury is 1 tier lower. |
| 3 | Pin Down | Touch | Bear the target to the ground: it's [PRONE] and grappled. |
| 4 | Overturn | Touch | Lift or overturn something no person should: a wagon, a statue, a cutter's prow. Power buys size. |
| 5 | Dead Lift | Passive | Injuries from falls, crushing and thrown things are 1 tier lower. |
| 6 | The Slam | Area | Strike up to 3 creatures around you, one roll each: an injury, as you swing one into the others. |
| 7 | Unweighted Leap | Self | Leap a whole Zone in any direction, carrying what you hold. |
| 8 | Catch and Throw | Ally | Throw an ally where they need to be: they Move a full Zone and take a free strike when they land. |
| 9 | Skyfall | Touch | Against a [PRONE] or grappled target: launch it and drive it down. An injury, +1 tier. |
| 10 | Weightless Hold | Passive | The Hollow: immune to Mass, and you ignore weight. **Dead air:** when the Chaos Number is Mass, Glitches in your Zone pass over everyone. |
| 11 | Zero Ground | Area | For 1 round, allies in the area can't be pushed, pulled or knocked down. |
| 12 | The Unmoored Load | Touch | Lift something that should never move (a ship, a fallen keep, a vault door) and set it down anywhere in the Zone. Once per arc. |

### The Harrier: blind to Omen (consequence) · Intuition

| T | Effect | Delivery | What it does |
|---|---|---|---|
| 1 | Feint | Touch | An injury, and the target's next roll is at Disadvantage. |
| 2 | Slip the Omen | React | Slip an Omen Effect. Against any other attack, its injury is 1 tier lower. |
| 3 | Weapon Jam | Ranged | The target's weapon or device jams: it's disarmed until it spends a beat to clear it. |
| 4 | Unforeseen | Self | For the scene, foresight, Jinxes and omens show nothing about you. |
| 5 | Unlucky for Some | Passive | Injuries from a foe's natural 11 or 12 are 1 tier lower. |
| 6 | The Accident | Area | Something gives way at the worst moment: up to 3 creatures in the area take an injury, one roll each. |
| 7 | Dumb Luck | Self | Stumble the right way: Move a full Zone, and every attack on you as you go is at Disadvantage. |
| 8 | Lucky Opening | Ally | An ally gets a lucky opening: they take a free action at once. |
| 9 | The Last Glitch | Touch | Against a target that rolled a natural 1–3 this round: its luck runs out. An injury, +1 tier. |
| 10 | Ill-Starred | Passive | The Hollow: immune to Omen. **Dead air:** when the Chaos Number is Omen, Glitches in your Zone pass over everyone. |
| 11 | Bad Day | Area | For 1 round, every foe in the area rolls with Disadvantage. |
| 12 | Fate's Blind Spot | — | Declare that one thing has already happened in your favour, by sheer luck. The GM must approve. Once per arc. |

### The Dervish: blind to Motus (momentum) · Reflex

| T | Effect | Delivery | What it does |
|---|---|---|---|
| 1 | Whirlwind | Touch | An injury, and a free 1-space shift. |
| 2 | Slip the Current | React | Slip a Motus Effect. Against any other attack, its injury is 1 tier lower. |
| 3 | Trip-Spin | Touch | Sweep the target's legs out from under it: [PRONE] and [OFF-BALANCE]. |
| 4 | Run the Wall | Self | Run across water, walls or a hanging rope for one Move. |
| 5 | Unowed | Passive | Injuries from parting strikes, falls and impacts are 1 tier lower. |
| 6 | The Tornado | Area | Strike up to 3 creatures around you, one roll each. |
| 7 | Frictionless | Self | Slide a full Zone, under gates and blades: you can't be stopped or [IMMOBILIZED] this round. |
| 8 | Slipstream | Ally | Pull an ally along in your wake: they take a free Move and a free strike at once. |
| 9 | Thousand Cuts | Touch | Against a target that's [OFF-BALANCE] or [PRONE]: a hundred blows in a breath. An injury, +1 tier. |
| 10 | Unceasing Step | Passive | The Hollow: immune to Motus, and you ignore difficult terrain. **Dead air:** when the Chaos Number is Motus, Glitches in your Zone pass over everyone. |
| 11 | Whirling Advance | Area | For 1 round, every ally in the area gains a free Move beat. |
| 12 | Between Heartbeats | React | Interrupt any action, at any time, with a full turn of your own. Once per arc. |

### The Medic: blind to Vita (life's pull) · Vitality

*A Medic heals with hands and craft, not grip. Medic healing works on Nulls and sparks alike at full strength, and as mundane healing it costs the patient no Stamina and leaves no knitted wound (§8.2).*
| T | Effect | Delivery | What it does |
|---|---|---|---|
| 1 | Pressure Point | Touch | Strike the nerve: an injury, and [WEAKENED]. |
| 2 | Slip the Bloom | React | Slip a Vita Effect. Against any other attack, its injury is 1 tier lower. |
| 3 | Choke Hold | Touch | The target can't breathe: [WINDED] until its next turn. |
| 4 | Bone-Set | Touch | Heal a Major limb injury, out of a fight. |
| 5 | Blood-Sense | Passive | Injuries from bleeding and poison are 1 tier lower, and you know the injuries of everyone in the Zone. |
| 6 | Sweep the Ward | Area | Strike up to 3 creatures around you, one roll each. |
| 7 | Stretcher-Run | Self | Move a full Zone carrying a downed ally, and no attack can reach them as you go. |
| 8 | Stitch | Ally | Stop a Bleed on an ally and heal one Minor injury. |
| 9 | Pull the Thread | Touch | Against a [BLEEDING] or [WEAKENED] target: you know just where. An injury, +1 tier. |
| 10 | Unfading | Passive | The Hollow: immune to Vita. **Dead air:** when the Chaos Number is Vita, Glitches in your Zone pass over everyone. |
| 11 | The Ward | Area | For 1 round, no ally in the area can drop below 1 HP. |
| 12 | Not Today | React | An ally who would die drops to 0 HP instead, stable, with no Critical added. Once per arc. |

### The Commander: blind to Aura (the Hum) · Charm

*A Commander leads by voice and example. Their Effects work on allies at full strength, because they aren't grip.*
| T | Effect | Delivery | What it does |
|---|---|---|---|
| 1 | Shield-Shove | Touch | Lead from the front: an injury, and you and an ally each shift 1 space. |
| 2 | Slip the Hum | React | Slip an Aura Effect. Against any other attack, its injury is 1 tier lower. |
| 3 | Stand Down | Ranged | Bark an order at a foe: it's [SHAKEN] and loses its next Move. |
| 4 | Formation | Area | Out of a fight, drill a crew: for the next scene, none of them can be [SURPRISED]. |
| 5 | Steady | Passive | Fear and Doubt injuries are 1 tier lower, for you and allies in your Zone. |
| 6 | The Charge | Area | Lead the charge: strike up to 3 creatures in reach, one roll each, as your allies surge with you. |
| 7 | Rally Point | Self | Move a full Zone to an ally, and they shift 1 space with you. |
| 8 | The Order | Ally | An ally makes a free strike at once. |
| 9 | Press the Gap | Touch | Against a target an ally hit this round: you strike where they opened it. An injury, +1 tier. |
| 10 | Unshaken | Passive | The Hollow: immune to Aura. **Dead air:** when the Chaos Number is Aura, Glitches in your Zone pass over everyone. |
| 11 | Hold Fast | Area | For 1 round, allies in the area ignore all Composure injury. |
| 12 | The Last Stand | Area | Until the end of next round, every ally in the scene acts with full beats, ignoring injury lockouts. Once per arc. |

### The Trapwright: blind to Ratio (cause and effect) · Logic

| T | Effect | Delivery | What it does |
|---|---|---|---|
| 1 | Snare | Touch | A trip-line in the strike: an injury, and the target is [SLOWED]. |
| 2 | Slip the Arc | React | Slip a Ratio Effect. Against any other attack, its injury is 1 tier lower. |
| 3 | Snare-Lock | Ranged | The line snaps tight: the target is [IMMOBILIZED] until it spends a beat to cut free. |
| 4 | Choke-Point | Touch | Barricade a door perfectly with whatever's at hand. |
| 5 | The Angles | Passive | Injuries from ranged attacks are 1 tier lower: you always stand where the angle is worst. |
| 6 | Dominoes | Area | One pull and the set goes off: up to 3 creatures in the area take an injury, one roll each. |
| 7 | Ricochet Step | Self | Bounce off the walls: Move a full Zone, round corners and over gaps. |
| 8 | Clear Angles | Ally | Line up an ally's shot: they take a free ranged strike at once, ignoring cover. |
| 9 | The Death Room | Area | Against a target that's [SLOWED] or [IMMOBILIZED]: it's in your kill-box. An injury, +1 tier. |
| 10 | Unsolvable | Passive | The Hollow: immune to Ratio. **Dead air:** when the Chaos Number is Ratio, Glitches in your Zone pass over everyone. |
| 11 | Kill-Box | Area | For 1 round, foes in the area can't shift or step without a Balance check. |
| 12 | The Perfect Board | — | Declare up to 3 traps already set anywhere you could have reached earlier in the session. Once per arc. |

### The Sponge: blind to Ordo (holding) · Endurance

| T | Effect | Delivery | What it does |
|---|---|---|---|
| 1 | Shoulder | Touch | Take the blow and give it back: an injury, and the target is pushed 1 space. |
| 2 | Slip the Cold | React | Slip an Ordo Effect. Against any other attack, its injury is 1 tier lower. |
| 3 | Wear Them Down | Touch | Hold the target in a grinding clinch: it's [WINDED] until its next turn. |
| 4 | Load-Bearer | Touch | Hold a collapsing ceiling or wall for the scene. |
| 5 | Shrug | Passive | Injuries from hazards, weather and cold are 1 tier lower. |
| 6 | Repel | Area | Shove outward: up to 3 creatures around you take an injury, one roll each, and are pushed 1 space. |
| 7 | Plough Through | Self | Walk a full Zone through a crowd or a wall of bodies; nothing you pass can stop you. |
| 8 | The Wall | Ally | Stand in front of an ally: they're in full cover from one side until their next turn. |
| 9 | The Monolith | Touch | Against a target that failed to hurt you this round: you give it everything back. An injury, +1 tier. |
| 10 | Unspent | Passive | The Hollow: immune to Ordo. **Dead air:** when the Chaos Number is Ordo, Glitches in your Zone pass over everyone. |
| 11 | Still Water | Area | For 1 round, allies in the area can't be moved or knocked down. |
| 12 | The Unbroken Line | Self | For 3 rounds you can't drop below 1 HP, and no foe passes you into the Zone behind you. Once per arc. |

### The Executioner: blind to Lux (seeing and being seen) · Awareness

| T | Effect | Delivery | What it does |
|---|---|---|---|
| 1 | Vitals | Ranged | An aimed shot or thrust: an injury, and the target is [OFF-BALANCE]. |
| 2 | Slip the Light | React | Slip a Lux Effect. Against any other attack, its injury is 1 tier lower. |
| 3 | Pin-Down | Ranged | A shot that keeps the target's head down: it loses its Move and can't leave cover. |
| 4 | Long Eye | Self | For the scene, double your range and see anything as if you stood a Zone closer. |
| 5 | Unseen Draw | Passive | Injuries from ranged attacks you can see coming are 1 tier lower. |
| 6 | Fan the Line | Area | Shoot up to 3 creatures in an area, one roll each. |
| 7 | Through the Crack | Self | Slip to any space you can see a line to within a Zone, through a gap you could pass a finger through. |
| 8 | Spotter | Ally | Call the shot: an ally takes a free strike at once, at Advantage. |
| 9 | Kill-Shot | Ranged | Against a target that hasn't seen you this round: an injury, +1 tier, and [BLEEDING]. |
| 10 | Unblinded Eye | Passive | The Hollow: immune to Lux, and you see through darkness, smoke, illusion and disguise. **Dead air:** when the Chaos Number is Lux, Glitches in your Zone pass over everyone. |
| 11 | Clear Sky | Area | For 1 round, no foe in the area can be [HIDDEN] or use cover against your allies. |
| 12 | One Shot | Ranged | One shot at any range you can see lands as a Critical. Once per arc. |

### The Ghost: blind to Flux (change of state) · Finesse

| T | Effect | Delivery | What it does |
|---|---|---|---|
| 1 | Surgical Strike | Touch | An injury, and a free 1-space shift. |
| 2 | Slip the Melt | React | Slip a Flux Effect. Against any other attack, its injury is 1 tier lower. |
| 3 | Nerve Pinch | Touch | The target is [SILENCED] and disarmed. |
| 4 | Disarticulate | Self | Slip through bars, chains or bonds. |
| 5 | Light Step | Passive | Injuries from falls, traps and pressure plates are 1 tier lower. |
| 6 | Through the Crowd | Area | Slip between up to 3 creatures around you, striking each, one roll each. |
| 7 | Glass Walk | Self | Sprint a full Zone across glass, ice or a sheer wall. |
| 8 | Open Doors | Ally | Draw an ally through a gap with you: they take a free Move and a free strike at once. |
| 9 | The Perfect Murder | Touch | Against an unaware target (it hasn't acted, or can't see you): an injury, +1 tier, silently. |
| 10 | Unheld | Passive | The Hollow: immune to Flux, and you can't be grappled, restrained or bound. **Dead air:** when the Chaos Number is Flux, Glitches in your Zone pass over everyone. |
| 11 | Leave No Trace | Area | For 1 round, allies in the area are [HIDDEN] whenever they're in any cover. |
| 12 | The Absent | Self | Vanish from the scene. No one can perceive, track or remember your passage until you strike. Once per arc. |

### The Sunderer: blind to Nexus (the bond) · Fortitude

| T | Effect | Delivery | What it does |
|---|---|---|---|
| 1 | Armor Crack | Touch | An injury, and the target's armor is [EXPOSED] until its next turn. |
| 2 | Slip the Heat | React | Slip a Nexus Effect. Against any other attack, its injury is 1 tier lower. |
| 3 | Snap | Touch | Crack the target's weapon or focus: it's disarmed until it spends a beat to draw another. |
| 4 | Demolition | Touch | Break an inanimate object or a piece of cover, whatever its strength. Power buys size. |
| 5 | Find the Seam | Passive | Injuries from weapons whose maker you know (or that you've seen strike) are 1 tier lower. |
| 6 | Shatter-Cleave | Area | Strike up to 3 creatures around you, one roll each. |
| 7 | Breach | Self | Go through a wall, a door or a barricade as part of a full-Zone Move: it's [BROKEN] behind you. |
| 8 | Fault Line | Ally | Show an ally the weak point: they take a free strike at once, and it ignores armor. |
| 9 | Ruin | Touch | Against a target whose armor is [EXPOSED] or [BROKEN]: an injury, +1 tier. |
| 10 | Unmade | Passive | The Hollow: immune to Nexus. **Dead air:** when the Chaos Number is Nexus, Glitches in your Zone pass over everyone. |
| 11 | Breaker's Round | Area | For 1 round, any made thing an ally in the area strikes breaks. |
| 12 | The Unmaking | Touch | Bring down a structure (a wall, a bridge, an engine, a forge-core) with one strike. Once per arc. |

### The Vanguard: blind to Lex (compulsion) · Willpower

| T | Effect | Delivery | What it does |
|---|---|---|---|
| 1 | The Glare | Touch | An injury, and the target must attack you on its next turn. |
| 2 | Slip the Word | React | Slip a Lex Effect. Against any other attack, its injury is 1 tier lower. |
| 3 | Kneel | Ranged | Your voice puts a foe down: it's [PRONE] and loses its next Move. |
| 4 | The Challenge | Ranged | Out of a fight, name a rival: they can't refuse a duel with you without losing face (Composure Minor). |
| 5 | Stone Nerve | Passive | Composure injuries from Fear and Rage are 1 tier lower. |
| 6 | No Quarter | Area | Strike up to 3 creatures in reach, one roll each; each must attack you on its next turn. |
| 7 | Close Ranks | Self | Move a full Zone to stand by an ally, and plant yourself: you can't be moved this round. |
| 8 | Shield-Wall | Ally | Take a hit meant for an adjacent ally; you defend against it at Advantage. |
| 9 | The Rebuke | Touch | Against a target that attacked someone other than you this round: an injury, +1 tier. |
| 10 | Unbound | Passive | The Hollow: immune to Lex. **Dead air:** when the Chaos Number is Lex, Glitches in your Zone pass over everyone. |
| 11 | Absolute Bastion | Area | For 1 round, foes in the area can target no one but you, and you defend against each at Advantage. |
| 12 | The Line | Area | Name a boundary. For 3 rounds, no foe crosses it without first beating you in a Clash. Once per arc. |

---

## Appendix C: The spark Schools ◆ rewritten in v3

The Schools run in wheel order. **You know every Effect at or below your tier.** Each table starts with your **Bolt** (T0): only your first School gives one, and Nulls have none. Each Effect is marked *(grip)* or *(hurl)* (§8.3). Unless an Effect says otherwise, Effort and Power buy from the standard menus (§8.2), and an injury is of the School's damage type.



*The 12-tier template is in Appendix B. Schools and Pillars share it.*



### Anumis: Pattern · Knowledge · Mind · Tin · Arcane

| T | Effect | Delivery | What it does |
|---|---|---|---|
| 0 | **Bolt** (first School only) | Ranged | Arcane injury; on a hit, [CONFUSED] *(hurl)*. No base cost; silent (§8.1). |
| 1 | Raw Pattern | Ranged | A lance of drawn light: Arcane injury, and [CONFUSED] on a Minor or worse *(hurl)*. |
| 2 | The Edit | React | When an attack or Effect hits you or an adjacent ally, edit its pattern: its injury is 1 tier lower *(grip)*. |
| 3 | The Plain | Ranged | Strip every status and working from one target, or leave it [CONFUSED] for a round *(grip)*. |
| 4 | Universal Lexicon | Self | Read any script or cipher, and understand any tongue, for the scene. |
| 5 | Warded Mind | Passive | Arcane injuries are 1 tier lower. |
| 6 | Unravel | Area | Arcane injury to up to 3 creatures in the area *(hurl)*. |
| 7 | Read Pattern | Self | Step along the pattern: Move to any space you can see within a Zone, through a locked door if the lock is in your sight. |
| 8 | The Remembering | Ally | Restore an ally to how they stood a moment ago: they lose one status and may take a free Move beat *(grip)*. |
| 9 | The Forgetting | Ranged | Against a [CONFUSED] target: it forgets what it is. Arcane injury, +1 tier *(hurl)*. |
| 10 | Ride the Leak | Passive | When the Chaos Number is Anumis, your workings have Advantage and can't Glitch: you read the leak like a page. |
| 11 | Masterkey | Area | For 1 round, allies in the area ignore locks, wards and [CONFUSED]. |
| 12 | Pattern-Edit | Touch | Permanently change one fact about one thing, or one property of every made thing of a kind across a region for a season. Once per arc. |

### Mass: Weight · Might · Body · Lead · Force

| T | Effect | Delivery | What it does |
|---|---|---|---|
| 0 | **Bolt** (first School only) | Ranged | Force injury; on a hit, [OFF-BALANCE] *(hurl)*. No base cost; silent (§8.1). |
| 1 | Heavy Hand | Touch | A crushing blow: Force injury, and [SLOWED] on a Minor or worse *(hurl)*. |
| 2 | Bear the Load | React | When an attack or Effect hits you or an adjacent ally, take its weight: its injury is 1 tier lower *(grip)*. |
| 3 | Pin | Ranged | The target is [PRONE] and can't stand until its next turn ends *(grip)*. |
| 4 | Lighten | Ally | The target weighs a tenth for the scene: carry anything, fall like a leaf *(grip)*. |
| 5 | Dense Form | Passive | Force injuries are 1 tier lower. |
| 6 | The Well | Area | Up to 3 creatures in the area are dragged together: Force injury, and pulled 2 spaces toward a point *(hurl)*. |
| 7 | Throw Yourself | Self | Fall sideways: leap a whole Zone in any direction, or walk a wall for one Move. |
| 8 | Weigh Them Down | Ally | An ally's next strike lands with your weight behind it: they strike at once, at Advantage *(grip)*. |
| 9 | The Swallowing | Ranged | Against a [PRONE] or pinned target: crushed toward nothing. Force injury, +1 tier *(hurl)*. |
| 10 | Ride the Leak | Passive | When the Chaos Number is Mass, your workings have Advantage and can't Glitch: the leak's weight is yours to lean on. |
| 11 | Become Mountain | Area | For 1 round, nothing can push, pull or knock down your allies in the area. |
| 12 | The Push and the Hold | Touch (a seal) | Lean on a seal of Ordo and push it over, or bear it level. Or shift a region's weight for a season. Once per arc. Sallow wanted Clary to push; she held. |

### Omen: Consequence · Intuition · Mind · Jet · Necrotic

| T | Effect | Delivery | What it does |
|---|---|---|---|
| 0 | **Bolt** (first School only) | Ranged | Necrotic injury; on a hit, **Jinxed:** its next roll is at Disadvantage *(hurl)*. No base cost; silent (§8.1). |
| 1 | Decay | Touch | Rot: Necrotic injury, and [WEAKENED] on a Minor or worse *(hurl)*. |
| 2 | Lucky Break | React | When an attack or Effect hits you or an adjacent ally, it slips: its injury is 1 tier lower *(grip)*. |
| 3 | Time-Steal | Ranged | The target loses its next Body or Mind beat ([STUNNED]) *(grip)*. |
| 4 | The Echo | Area | Replay a past moment of this place as a ghost-image. |
| 5 | Time-Anchor | Passive | Necrotic injuries are 1 tier lower, and aging can't touch you. |
| 6 | Hex | Area | Necrotic injury to up to 3 creatures in the area *(hurl)*. |
| 7 | Skip | Self | Step out of the moment: Move a full Zone, and nothing can strike you as you go. |
| 8 | Foreboding | Ally | Show an ally what's about to happen: they take a free Move or a free defense at once *(grip)*. |
| 9 | Doom | Ranged | Against a target that failed a roll this round: its time runs out. Necrotic injury, +1 tier *(hurl)*. |
| 10 | Ride the Leak | Passive | When the Chaos Number is Omen, your workings have Advantage and can't Glitch: you saw this leak coming. |
| 11 | Long Odds | Area | For 1 round, allies in the area reroll any natural 1. |
| 12 | Rewind | Area | The last round in this Zone didn't happen. Or turn a region's luck for a season. Once per arc. |

### Motus: Motion · Reflex · Body · Quicksilver · Sonic

| T | Effect | Delivery | What it does |
|---|---|---|---|
| 0 | **Bolt** (first School only) | Ranged | Sonic injury; on a hit, [SLOWED] *(hurl)*. No base cost; silent (§8.1). |
| 1 | Shove | Ranged | A punch of air: Sonic injury, and the target is pushed 1 space *(hurl)*. |
| 2 | Momentum Steal | React | When an attack or Effect hits you or an adjacent ally, take its force: its injury is 1 tier lower *(grip)*. |
| 3 | Friction | Ranged | The ground under the target goes slick: it's [OFF-BALANCE] and [SLOWED] for a round *(grip)*. |
| 4 | Shiver | Self | Vibrate through a wall up to 1 space thick. |
| 5 | Kinetic Battery | Passive | Sonic injuries, and injuries from falls and impacts, are 1 tier lower. |
| 6 | Thunder-Peal | Area | Sonic injury to up to 3 creatures in the area *(hurl)*. |
| 7 | Quickstep | Self or Ally | One extra Move beat this turn *(grip on an ally)*. |
| 8 | Wake-Ride | Ally | Put an ally in your wake: they take a free Move and a free strike at once *(grip)*. |
| 9 | Scatter | Ranged | Against a target that moved this round: torn apart by its own speed. Sonic injury, +1 tier *(hurl)*. |
| 10 | Ride the Leak | Passive | When the Chaos Number is Motus, your workings have Advantage and can't Glitch: you surf the leak. |
| 11 | Tailwind | Area | For 1 round, every ally in the area gains a free Move beat. |
| 12 | Stopped Clock | Area | All motion in the Zone stops for 1 round, except yours. Or turn a region's winds or rivers for a season. Once per arc. |

### Vita: Life · Vitality · Body · Silver · Poison

| T | Effect | Delivery | What it does |
|---|---|---|---|
| 0 | **Bolt** (first School only) | Ranged | Poison injury; on a hit, [WEAKENED] *(hurl)*. No base cost; silent (§8.1). |
| 1 | Bio-Shock | Touch | Poison injury, and [WEAKENED] on a Minor or worse *(hurl)*. |
| 2 | Mend the Blow | React | When an attack or Effect hits you or an adjacent ally, knit it as it lands: its injury is 1 tier lower *(grip)*. |
| 3 | Numb | Ranged | The target's limbs go dead: [STIFF] and [SLOWED] for a round *(grip)*. |
| 4 | Rewire | Self or Ally | Gills, night-eyes or a hide that counts as Light Organic armor, for the scene *(grip)*. |
| 5 | Second Heart | Passive | Poison injuries are 1 tier lower, and you're immune to disease. |
| 6 | Overgrowth | Area | Poison injury to up to 3 creatures in the area, as thorns burst up *(hurl)*. |
| 7 | Root-Run | Self | Pass through growing things as if they weren't there, and Move a full Zone through brush, vine or crop. |
| 8 | Quicken | Ally | Knit one Minor injury on an ally (the ally spends 2 Stamina, §8.2), or stop a Bleed *(grip)*. |
| 9 | Mutate | Ranged | Against a [BLEEDING] or poisoned target: its body turns on it. Poison injury, +1 tier *(hurl)*. |
| 10 | Ride the Leak | Passive | When the Chaos Number is Vita, your workings have Advantage and can't Glitch: the leak is only more life. |
| 11 | Hive-Link | Area | For 1 round, allies in the area share senses: none of them can be flanked or surprised. |
| 12 | New Kind | Touch | Permanently rewrite one of a creature's Being steps (monstrous by default), or overgrow a region for a season. Once per arc *(grip)*. |

### Aura: Resonance · Charm · Mind · Amber · Spirit

| T | Effect | Delivery | What it does |
|---|---|---|---|
| 0 | **Bolt** (first School only) | Ranged | Spirit injury; on a hit, [SHAKEN] *(hurl)*. No base cost; silent (§8.1). |
| 1 | Dissonance | Ranged | A jarring note: Spirit injury to Composure, and [SHAKEN] on a Minor or worse *(hurl)*. |
| 2 | Soothe | React | When an attack or Effect hits you or an adjacent ally, steady them: its injury is 1 tier lower *(grip)*. |
| 3 | Sever | Ranged | The target loses its next Mind beat, cut off from itself ([STUNNED] for Mind) *(grip)*. |
| 4 | Tether | Ally | Speak mind to mind for the scene *(grip)*. |
| 5 | Soul-Ward | Passive | Spirit and Psychic injuries are 1 tier lower. |
| 6 | Set the Mood | Area | Spirit injury to the Composure of up to 3 creatures in the area *(hurl)*. |
| 7 | Drift | Self | Pass through a crowd as if it weren't there: Move a full Zone, and nobody stops you. |
| 8 | The Chorus | Ally | An ally restores 1 Composure and takes a free action at once *(grip)*. |
| 9 | Thrall | Touch | Against a [SHAKEN] target: it breaks a little. Spirit injury to Composure, +1 tier *(hurl)*. |
| 10 | Ride the Leak | Passive | When the Chaos Number is Aura, your workings have Advantage and can't Glitch: the leak hums in your key. |
| 11 | The Zeitgeist | Area | For 1 round, allies in the area have Advantage against Composure attacks. |
| 12 | The Choir | Area | Hollow a crowd into one voice, or set a region's temper for a season. Once per arc. Always gives aether fever. |

### Ratio: Relation · Logic · Mind · Copper · Shock

| T | Effect | Delivery | What it does |
|---|---|---|---|
| 0 | **Bolt** (first School only) | Ranged | Shock injury; on a hit, **Disarmed:** it drops what it holds *(hurl)*. No base cost; silent (§8.1). |
| 1 | Galvanic Spark | Ranged | Shock injury, and [STIFF] on a Minor or worse *(hurl)*. |
| 2 | Grounding | React | When an attack or Effect hits you or an adjacent ally, ground it: its injury is 1 tier lower *(hurl)*. |
| 3 | Feedback Loop | Ranged | The target's nerves lock: [STUNNED] *(grip)*. |
| 4 | Wake the Works | Touch | Make a mechanism or aether-tech device run, or stop it dead. |
| 5 | Grounding Cage | Passive | Shock injuries are 1 tier lower. |
| 6 | The Chain | Area | Shock injury to up to 3 creatures, the arc jumping between them *(hurl)*. |
| 7 | Ride the Wire | Self | Travel along a conductor, a rail or a chain: Move to any space it touches within a Zone. |
| 8 | Primed Snare | Ally | Wire an ally's next move: they take a free strike at once, and it ignores cover *(grip)*. |
| 9 | The Lattice | Area | Against targets wearing or holding metal: the arc runs through every conductor. Shock injury, +1 tier *(hurl)*. |
| 10 | Ride the Leak | Passive | When the Chaos Number is Ratio, your workings have Advantage and can't Glitch: you've already solved the leak. |
| 11 | True Angles | Area | For 1 round, allies' ranged attacks and workings in the area ignore cover. |
| 12 | Perfect Prediction | Self | Learn a flow's next twelve readings, or make every mechanism in a region run to your design for a season. Once per arc. The Drake Ledger did it the slow way. |

### Ordo: Holding · Endurance · Body · Quartz · Cold

| T | Effect | Delivery | What it does |
|---|---|---|---|
| 0 | **Bolt** (first School only) | Ranged | Cold injury; on a hit, [STIFF] *(hurl)*. No base cost; silent (§8.1). |
| 1 | Frost-Touch | Touch | Cold injury, and [STIFF] on a Minor or worse *(hurl)*. |
| 2 | Hold Shape | React | When an attack or Effect hits you or an adjacent ally, hold them together: its injury is 1 tier lower *(grip)*. |
| 3 | Lock | Ranged | Ice binds the target's feet: [IMMOBILIZED] for a round *(grip)*. |
| 4 | Stillness | Area | Nothing in the area can change for the scene: fires stop, rot stops, water stands. |
| 5 | Unbreaking | Passive | Cold injuries are 1 tier lower. |
| 6 | Flash-Freeze | Area | Cold injury to up to 3 creatures in the area *(hurl)*. |
| 7 | Ice Road | Self | Freeze a path: you (and anyone behind you) cross water, mud or a gap of up to a Zone this round. |
| 8 | Ice Wall | Ally | Raise a wall beside an ally: they're in full cover from one side until their next turn *(hurl)*. |
| 9 | Shatter | Ranged | Against an [IMMOBILIZED] or [STIFF] target: it breaks like frost. Cold injury, +1 tier *(hurl)*. |
| 10 | Ride the Leak | Passive | When the Chaos Number is Ordo, your workings have Advantage and can't Glitch: you hold the leak still. |
| 11 | Winterborn | Area | For 1 round, allies in the area can't be moved or knocked down. |
| 12 | The Seal | Touch | Fix a thing in stasis for good, or freeze a region for a season. Or push or hold a seal of Mass. Once per arc. |

### Lux: Revelation · Awareness · Mind · Electrum · Radiant

| T | Effect | Delivery | What it does |
|---|---|---|---|
| 0 | **Bolt** (first School only) | Ranged | Radiant injury; on a hit, **Dazzled:** its next attack is at Disadvantage *(hurl)*. No base cost; silent (§8.1). |
| 1 | Light-Lance | Ranged | Radiant injury, and the target can't hide or take cover until its next turn *(hurl)*. |
| 2 | Mirror-Flash | React | When an attack or Effect hits you or an adjacent ally, flash it aside: its injury is 1 tier lower *(hurl)*. |
| 3 | Dazzle | Ranged | A white flare in the eyes: [BLINDED] for a round *(grip)*. |
| 4 | The Observer | Self | See any place you have ever stood, for a minute. |
| 5 | Mirror-Shield | Passive | Radiant injuries are 1 tier lower. |
| 6 | The Spotlight | Area | Radiant injury to up to 3 creatures in the area *(hurl)*. |
| 7 | Bend Light | Self or Ally | Become [HIDDEN] by bending light round the target, and Move while hidden *(grip on an ally)*. |
| 8 | Hard-Light | Ally | Shape light into a shield or a bridge for an ally: one attack on them this round rolls with Disadvantage, or they cross a gap *(hurl)*. |
| 9 | Absolute Truth | Ranged | Against a target you've revealed (found from [HIDDEN], or lit this round): the light finds every flaw. Radiant injury, +1 tier *(hurl)*. |
| 10 | Ride the Leak | Passive | When the Chaos Number is Lux, your workings have Advantage and can't Glitch: the leak shows you its seams. |
| 11 | Daybreak | Area | For 1 round, no foe in the area can be [HIDDEN], and illusions there fail. |
| 12 | Total Revelation | Region | Every hidden thing in a region is known, to everyone. Or light a region through Shadowfall. Once per arc. |

### Flux: Change · Finesse · Body · Gold · Acid

| T | Effect | Delivery | What it does |
|---|---|---|---|
| 0 | **Bolt** (first School only) | Ranged | Acid injury; on a hit, **Corroded:** its armor's weight rule (Parry, the first-attack edge, Advantage after a miss) is gone until it spends a Body beat scraping it clean *(hurl)*. No base cost; silent (§8.1). |
| 1 | Etch | Touch | Acid injury, and the target's armor is [EXPOSED] until its next turn on a Minor or worse *(hurl)*. |
| 2 | Fluid Form | React | When an attack or Effect hits you or an adjacent ally, flow round it: its injury is 1 tier lower *(grip)*. |
| 3 | Corrosion | Ranged | Eat through the target's grip: it drops what it holds, and its weapon is [BRITTLE] *(grip)*. |
| 4 | Permeability | Self | Pass through a thin wall or bars. |
| 5 | Acid Skin | Passive | Acid injuries are 1 tier lower. |
| 6 | Acid-Spit | Area | Acid injury to up to 3 creatures in the area *(hurl)*. |
| 7 | State-Change | Self | Turn the ground to mud behind you or glass ahead: Move a full Zone, and the space you leave is [UNSTABLE]. |
| 8 | Transmute | Ally | Turn an ally's bonds to water or their blade to something sharper: they're freed and take a free strike at once *(grip)*. |
| 9 | Universal Solvent | Ranged | Against a target whose armor is [EXPOSED] or [BROKEN]: it eats straight in. Acid injury, +1 tier *(hurl)*. |
| 10 | Ride the Leak | Passive | When the Chaos Number is Flux, your workings have Advantage and can't Glitch: change is change. |
| 11 | Shapeless | Area | For 1 round, allies in the area can't be grappled, held or bound. |
| 12 | Solvent Tide | Area | A flow-borne wave dissolves everything made in its path, or softens a region's stone for a season. Once per arc. |

### Nexus: Bond · Fortitude · Body · Iron · Fire

| T | Effect | Delivery | What it does |
|---|---|---|---|
| 0 | **Bolt** (first School only) | Ranged | Fire injury; on a hit, **Burning** ([BLEEDING]: a token a turn until a beat is spent putting it out) *(hurl)*. No base cost; silent (§8.1). |
| 1 | Burn | Touch | Fire injury, and the target's space is [HAZARD] until its next turn *(hurl)*. |
| 2 | Binding | React | When an attack or Effect hits you or an adjacent ally, bind the blow to the ground: its injury is 1 tier lower *(grip)*. |
| 3 | Fuse | Ranged | Weld the target's feet, or its weapon to its hand, or its hand to the wall: [IMMOBILIZED] or disarmed for a round *(grip)*. |
| 4 | Forge-Weld | Touch | Repair any metal thing perfectly, or fuse two things into one. |
| 5 | Overheat | Passive | Fire injuries are 1 tier lower. |
| 6 | Ignite | Area | Fire injury to up to 3 creatures in the area *(hurl)*. |
| 7 | Heat-Walk | Self | Walk through fire as if it were air: Move a full Zone through flame and smoke, unharmed. |
| 8 | Bond | Ally | Bind your strength to an ally's: they take a free strike at once, with Advantage *(grip)*. |
| 9 | Core-Heat | Touch | Against a target in metal armor or a [HAZARD] space: cook it in its own heat. Fire injury, +1 tier *(hurl)*. |
| 10 | Ride the Leak | Passive | When the Chaos Number is Nexus, your workings have Advantage and can't Glitch: you bond with the leak. |
| 11 | Living Furnace | Area | For 1 round, allies in the area are immune to fire and cold, and their weapons burn: each hit also makes the target's space [HAZARD]. |
| 12 | Vent | Area | Open a heat-vent from the deep flow (lasting, and never safe), or raise a region's heat for a season. Once per arc. |

### Lex: Will · Willpower · Mind · Lodestone · Psychic

| T | Effect | Delivery | What it does |
|---|---|---|---|
| 0 | **Bolt** (first School only) | Ranged | Psychic injury; on a hit, **Compelled to face you:** its next attack must be at you, if it can reach *(hurl)*. No base cost; silent (§8.1). |
| 1 | The Command | Ranged | A one-word command: Psychic injury, and [SHAKEN] on a Minor or worse *(hurl)*. |
| 2 | Forbid | React | When an attack or Effect hits you or an adjacent ally, forbid it: its injury is 1 tier lower *(grip)*. |
| 3 | The Edict | Ranged | Kneel: the target is [COMPELLED] to drop [PRONE] and stay down until its next turn *(grip)*. |
| 4 | The Contract | Touch | Bind an agreement between willing parties for the scene. |
| 5 | Sovereign | Passive | Psychic injuries are 1 tier lower. |
| 6 | The Verdict | Area | Psychic injury to up to 3 creatures in the area *(hurl)*. |
| 7 | Make Way | Self | Command the way open: Move a full Zone, and no one may stand in your path or strike you as you pass. |
| 8 | Oath-Hold | Ally | Command an ally: they take a free action at once, and nothing can make them stop it *(grip)*. |
| 9 | Heart-Stop | Ranged | Against a [SHAKEN] or [COMPELLED] target: the heart stops. Psychic injury, +1 tier *(hurl)*. |
| 10 | Ride the Leak | Passive | When the Chaos Number is Lex, your workings have Advantage and can't Glitch: the leak obeys you. |
| 11 | The Axiom | Area | Declare one rule for 1 round ("no drawn blades"). Any foe in the area who breaks it takes a Psychic Minor. |
| 12 | Oath-Price | Region | A broken oath anywhere in the region strikes its breaker at once, or one law binds every mind in it for a season. Once per arc. |

---

## Appendix D: The Callings ◆ new in v3.3

Twelve stats, two Callings each (§11.4). In every table:
- the four rows are Ranks 1–4, which open at **T2, T5, T8 and T11**;
- a Technique's cost is paid from the pool of **what it does**, not the Calling's nature *(v4.10)*: a strike, a shot, a physical defense, a Move or a clash of bodies costs **Stamina** (S); a social attack, a defense against a Composure attack, or clearing a status of the mind ([CONFUSED], [SHAKEN], [TERRIFIED], [COMPELLED], [FUGUE]) costs **Focus** (F). The tables show the pool. *(Before v4.10 either pool would do, so Mind-built fighters never spent Stamina and Body-built ones never spent Focus. Paying by the Calling's nature was tried in v4.1, and gave the Mind Callings a second pool; paying by the act gives nobody one.)*
- an Offense Technique counts as your one attack for the turn (a free strike doesn't), and a Defense Technique is a Reaction (one a round);
- **Arms/Armor Rank 2 also brings Lighter Load** (that stat's gear has its Holding Fee cut by 1);
- every Defense Calling also gives **one more active defense a round at Rank 2, and another at Rank 4** (§1.2);
- **Dread (type)** means a hit that reaches Major or worse also deals a Composure injury of that type, one tier lower (§5.10, §6.1).

**Every Calling is built to the same template** *(v4.1)*. The same kind of ability sits in the same slot in all 24; only the flavor and the tactic change. If one Calling's Rank 1 Technique is a free counter-strike, every Calling's is a free basic action on a trigger.

| Rank | Arms / Armor | Edge | Technique |
|---|---|---|---|
| **1 (T2)** | **Rider:** a hit with your gear also does one small thing (a shift, a push, a grapple, a disarm, a light status). Defense: something happens to a foe who attacks you in that armor | **Knack:** Advantage on one kind of non-combat check | **A free basic action on a trigger** (1 token; once per scene, **once a round from Rank 3**). Offense: a free strike. Defense: one more active defense, or a free Move |
| **2 (T5)** | **Gear tool:** something only that gear can do | **Fight edge:** your attacks have Advantage in one situation. Defense: attacks on you are at Disadvantage in one situation | Offense: **strike + one light status** (2 tokens). Defense: **shrug off a status** (1 token) |
| **3 (T8)** | **Setup payoff:** hits are +1 tier when your setup is met. Defense: an injury drops one tier when it's met | **Immunity:** to one status or situation | Offense: **strike two foes** (2 tokens). Defense: **protect an ally** (2 tokens) |
| **4 (T11)** | **Once a round:** one hit is +1 tier. Defense: one injury on you drops one tier | **Once a scene:** reroll one kind of roll | **Signature** (3 tokens, once a scene). Offense: strike every foe around you, with Dread and a status. Defense: an attack that would hit you misses |

**Every Offense Technique carries Dread** *(v4.1)* of its stat's type (§6.2: Might Fear, Endurance Grief, Finesse Rage, Reflex Anxiety, Vitality Grief, Fortitude Rage, Knowledge Madness, Logic Doubt, Awareness Anxiety, Intuition Madness, Charm Doubt, Willpower Fear). A fight is fought for nerve as much as blood.

**Light statuses** (what riders and Rank 2 strikes can leave): [OFF-BALANCE], [PRONE], [SLOWED], [STIFF], [WEAKENED], [BLEEDING], [SHAKEN], [CONFUSED], disarmed. The heavy ones ([STUNNED], [STAGGERED], [IMMOBILIZED], [WINDED], [TERRIFIED], [BLINDED]) come only from signatures and the Paths.
---

### Might

**Offense: the Breaker.** *Weight thrown through a target.* Gear: Heavy Bludgeons & Greatswords; Heavy Crossbows & Artillery.

| Rank | Arms | Edge | Technique |
|---|---|---|---|
| 1 | **Follow-Through:** a hit with a Might weapon also pushes the target 1 space. | **Heave:** Advantage on checks to lift, shove, break or force things open. | **Wide Swing** (1 S): once per scene (once a round from Rank 3), after you hit, make a free strike at a different foe in reach. |
| 2 | **Smash Through:** your Heavy weapon breaks a door, barricade or cart in one blow. | **Bone-Breaker:** your attacks on a [PRONE] or [OFF-BALANCE] foe have Advantage. | **Overhead** (2 S): strike. On a hit the target is also [PRONE]. |
| 3 | **Downward Blow:** your Might weapon hits on a [PRONE] foe are +1 tier. | **Iron Frame:** immune to [OFF-BALANCE]. | **Wrecking Swing** (2 S): strike two foes in reach, one roll each. |
| 4 | **Cleave:** once a round, one of your Might weapon hits is +1 tier. | **Second Swing:** once a scene, reroll a missed attack. | **Earthbreaker** (3 S, once a scene): strike every foe within 1 space, one roll each. Each hit carries **Dread (Fear)** and knocks the target [PRONE]. |

**Defense: the Anchor.** *Nobody moves what doesn't want to move.* Armor: Band, Scale & Ringmail.

| Rank | Armor | Edge | Technique (Reaction) |
|---|---|---|---|
| 1 | **Ringing Mail:** a melee attacker who misses you in Might armor is [OFF-BALANCE]. | **Dead Weight:** Advantage on checks to hold something still: a door, a rope, a struggling prisoner. | **Brace** (1 S; once per scene, once a round from Rank 3): when you're attacked and you didn't Move this turn, roll an active defense even if you've used yours. |
| 2 | **Iron Hug:** in Might armor, a foe who grapples you is grappled by you too. | **Shoulder In:** melee attacks on you by a foe who moved this turn roll with Disadvantage. | **Stand Fast** (1 S): end [PRONE] or [OFF-BALANCE] on yourself, or ignore a shove, pull or trip. |
| 3 | **Take It on the Plate:** while you didn't Move this turn, the first injury on you each round drops one tier. | **Unshakeable:** immune to [PRONE] and forced movement from anything your size or smaller. | **Bodyguard** (2 S): when an adjacent ally is attacked, the attack targets you instead. |
| 4 | **Mountain:** once a round, an injury on you drops one tier. | **Rooted:** once a scene, reroll a failed defense or Balance check. | **Immovable** (3 S, once a scene): an attack that would hit you misses, and until your next turn nothing passes your space. |

---

### Endurance

**Offense: the Pike.** *Reach, the wall of points, and the slow grind.* Gear: Shields & Polearms; Fire-Pots & Naphtha Siphons.

| Rank | Arms | Edge | Technique |
|---|---|---|---|
| 1 | **Keep Back:** a polearm or shield hit also pushes the target 1 space away. | **Long Haul:** Advantage on checks to march, row, dig or keep going without rest. | **Set Against Charge** (1 S): once per scene (once a round from Rank 3), when a foe moves into your reach, make a free strike at it. |
| 2 | **Reach:** your polearm strikes a foe 2 spaces away. | **Grind:** from the second round in a row you strike the same foe, your strikes on it have Advantage. | **Shield-Bash** (2 S): strike with your shield. On a hit the target is also [OFF-BALANCE]. |
| 3 | **Braced Point:** your polearm hits on a foe who moved into your reach this round are +1 tier. | **Unwearied:** immune to [FATIGUED] and [WINDED]. | **Hedge of Steel** (2 S): strike two foes in reach, one roll each. |
| 4 | **Skewer:** once a round, one of your polearm or Fire-Pot hits is +1 tier. | **Stubborn:** once a scene, reroll a failed roll to shove, hold or resist being moved. | **Phalanx** (3 S, once a scene): strike every foe in your reach, one roll each. Each hit carries **Dread (Grief)** and pushes the target 1 space. |

**Defense: the Bulwark.** *Plate and patience.* Armor: Full Plate.

| Rank | Armor | Edge | Technique (Reaction) |
|---|---|---|---|
| 1 | **Shell:** Grazes on you in Full Plate cost you no tokens. | **Plate-Sleep:** Advantage on checks to endure: forced marches, bad air, foul weather. | **Turtle** (1 S; once per scene, once a round from Rank 3): against one attack, roll an active defense even if you've used yours. You can't Move on your next turn. |
| 2 | **Bulwark Stance:** in Full Plate, ranged attacks can't pass your space to an ally directly behind you. | **Wall of Iron:** ranged attacks on you roll with Disadvantage while you didn't Move this turn. | **Breathe Through It** (1 S): end [WINDED], [FATIGUED] or [SLOWED] on yourself. |
| 3 | **Overlapping Plates:** in Full Plate, an injury from a Light weapon drops one tier. | **Iron Lung:** immune to smoke, gas and [WINDED]. | **Hold the Line** (2 S): one ally adjacent to you takes no injury from one attack; you take a Graze instead. |
| 4 | **Invulnerable:** once a round, an injury on you drops one tier. | **Last Out:** once a scene, while you're down, your dying count doesn't fall at the end of a round. | **Unbroken** (3 S, once a scene): an attack that would hit you glances off. It misses. |

---

### Finesse

**Offense: the Duelist.** *The point goes where the guard isn't.* Gear: Dueling Blades; Hand Crossbows & Darts.

| Rank | Arms | Edge | Technique |
|---|---|---|---|
| 1 | **Light Touch:** a dueling-blade hit also lets you shift 1 space without a parting strike. | **Sleight:** Advantage on checks to pick a pocket, palm a thing or cut a purse. | **Riposte** (1 S): once per scene (once a round from Rank 3), when a foe misses you in melee, make a free strike at it. |
| 2 | **Change Places:** after a dueling-blade strike, swap spaces with your target. | **Read the Guard:** after you hit a foe, your next attack on it has Advantage. | **Disarm** (2 S): strike. On a hit the target also drops its weapon. |
| 3 | **Through the Gap:** your dueling-blade hits on a disarmed or [OFF-BALANCE] foe are +1 tier. | **Untouchable Footwork:** immune to [OFF-BALANCE]. | **Double Touch** (2 S): strike two foes in reach, one roll each. |
| 4 | **Vein-Seeker:** once a round, one of your dueling-blade or dart hits is +1 tier. | **Second Intention:** once a scene, reroll a missed attack. | **Flèche** (3 S, once a scene): Move a full Zone and strike every foe you pass, one roll each. Each hit carries **Dread (Rage)** and leaves the target disarmed. |

**Defense: the Shade.** *Not being where the blow lands.* Armor: Camouflage Gear.

| Rank | Armor | Edge | Technique (Reaction) |
|---|---|---|---|
| 1 | **Blend:** while you're [HIDDEN] in camouflage, an attack that misses you doesn't reveal you. | **Blend In:** Advantage to hide in natural cover while wearing camouflage. | **Sidestep** (1 S; once per scene, once a round from Rank 3): after an attack on you, take a free Move beat. |
| 2 | **Shadow-Cloth:** in camouflage, hide in any dim light, even with no cover. | **Hard to Pin:** attacks on you by a foe you moved away from this turn roll with Disadvantage. | **Slip Free** (1 S): end a grapple, [IMMOBILIZED] or [SLOWED] on yourself. |
| 3 | **Fade:** while you're [HIDDEN], an injury on you drops one tier. | **Hard to Grab:** immune to grapples by anything your size or smaller. | **Pull Clear** (2 S): when an adjacent ally is attacked, swap places with them. The attack comes at you, at Disadvantage. |
| 4 | **Ghillie:** once a round, an injury on you drops one tier. | **Never Found:** once a scene, reroll a failed Stealth roll. | **Never There** (3 S, once a scene): an attack that would hit you misses, and you're [HIDDEN] if there's any cover in your space. |

---

### Reflex

**Offense: the Knife-Dancer.** *Two blades and no hesitation.* Gear: Dual Knives & Twin-Blades; Throwing Knives.

| Rank | Arms | Edge | Technique |
|---|---|---|---|
| 1 | **Paired:** with two Reflex blades in hand, your Flurry's second strike costs no Stamina *(v5.1; the old text had been made obsolete in v4.1)*. | **Quick Hands:** Advantage on checks to catch, snatch, juggle or throw something true. | **Quickdraw** (1 S): once per scene (once a round from Rank 3), when a foe enters your Zone, make a free strike or throw at it. |
| 2 | **Hidden Blade:** you always have one more knife. You can't be disarmed of your last blade. | **First In:** in round 1 of a fight, your attacks have Advantage. | **Hamstring Cut** (2 S): strike. On a hit the target is also [SLOWED]. |
| 3 | **Return Cut:** your knife hits on a foe you already hit this round are +1 tier. | **Hair-Trigger:** immune to [SURPRISED]. | **Fan of Knives** (2 S): throw at two foes in your Zone, one roll each. |
| 4 | **Flow State:** once a round, one of your knife hits is +1 tier. | **Blur:** once a scene, act first in a round, whatever the order. | **Death of a Thousand** (3 S, once a scene): strike every foe within 1 space, one roll each. Each hit carries **Dread (Anxiety)** and leaves the target [BLEEDING]. |

**Defense: the Dodger.** *Clothes, not armor, and never in the way.* Armor: Clothing & Utility.

| Rank | Armor | Edge | Technique (Reaction) |
|---|---|---|---|
| 1 | **Unencumbered:** in Clothing, an attack that misses you lets you shift 1 space. | **Tumble:** Advantage on checks to climb, jump, swing and land a fall. | **Dodge** (1 S; once per scene, once a round from Rank 3): against one attack, roll an active defense even if you've used yours. |
| 2 | **Light on Your Feet:** in Clothing, you climb and swim at full speed. | **Duck:** ranged attacks on you that you can see roll with Disadvantage. | **Kip-Up** (1 S): end [PRONE] or [OFF-BALANCE] on yourself. |
| 3 | **Roll With It:** in Clothing, an injury from a fall, a blast or an Area drops one tier. | **Catfall:** immune to falls of up to 6 spaces. | **Dive Clear** (2 S): pull an adjacent ally out of an Area or blast with you. Neither of you takes anything, and you both end [PRONE]. |
| 4 | **Evasion:** once a round, an injury on you drops one tier. | **Bullet Time:** once a scene, reroll a failed defense. | **Slip the Net** (3 S, once a scene): an attack that would hit you misses, and you take a free Move beat. |

---

### Vitality

**Offense: the Ravager.** *Tooth, claw, and the reek of the alchemist.* Gear: Natural Weapons & Bone-Gauntlets; Alchemic Grenades & Vials.

| Rank | Arms | Edge | Technique |
|---|---|---|---|
| 1 | **Rend:** a Natural Weapon hit that reaches Minor also leaves the target [BLEEDING]. | **Blood Scent:** Advantage on checks to track by scent or blood. | **Pile On** (1 S): once per scene (once a round from Rank 3), when an ally hits a foe adjacent to you, make a free strike at it. |
| 2 | **Claws:** climb wood, stone or a creature's hide at full speed with your Natural Weapons. | **Feral:** while you're below half health, your attacks have Advantage. | **Lockjaw** (2 S): strike. On a hit you also grapple the target. |
| 3 | **Maul:** your Natural Weapon hits on a grappled foe are +1 tier. | **Strong Stomach:** immune to [POISONED]. | **Savage** (2 S): strike two foes in reach, one roll each. |
| 4 | **Venom-Gland:** once a round, one of your Natural Weapon or Vial hits is +1 tier. | **Never Lets Go:** once a scene, reroll a failed grapple or a foe's escape (it rerolls, and keeps the worse). | **Frenzy** (3 S, once a scene): strike every foe within 1 space, one roll each. Each hit carries **Dread (Grief)** and leaves the target [BLEEDING]. |

**Defense: the Hide.** *Flesh that closes as fast as it opens.* Armor: Organic Armor.

| Rank | Armor | Edge | Technique (Reaction) |
|---|---|---|---|
| 1 | **Barbed Hide:** a creature that grapples you, or hits you bare-handed, takes a Graze. | **Quick Mend:** Advantage on Field Treatment checks. | **Thick Skin** (1 S; once per scene, once a round from Rank 3): against a melee attack, roll an active defense even if you've used yours. |
| 2 | **Shed:** in Organic Armor, tear free of a grapple or [IMMOBILIZED] as your Reaction, leaving a strip of hide behind. | **Scarred Hide:** attacks on you by a foe who already wounded you this scene roll with Disadvantage. | **Purge** (1 S): end [BLEEDING], [POISONED] or [DISEASED] on yourself. |
| 3 | **Knit:** in Organic Armor, the first Minor injury on you each scene becomes a Graze. | **Thick Blood:** immune to [BLEEDING]. | **Blood Bond** (2 S): touch an adjacent ally. Their next injury this round drops one tier, and you take a Graze. |
| 4 | **Second Skin:** once a round, an injury on you drops one tier. | **Troll Blood:** once a scene, while you're down, your dying count doesn't fall at the end of a round. | **Shrug It Off** (3 S, once a scene): an attack that would hit you misses. It skids off the hide. |

---

### Fortitude

**Offense: the Chain-Fist.** *What you hit stays hit.* Gear: Fist & Chain Weapons; Returning Projectiles.

| Rank | Arms | Edge | Technique |
|---|---|---|---|
| 1 | **Wrap:** a chain hit can also grapple the target. | **Iron Knuckles:** Advantage on checks to break, bend or hold things with your bare hands. | **Take One, Give One** (1 S): once per scene (once a round from Rank 3), when you're hit in melee, make a free strike at the attacker. |
| 2 | **Chain-Trip:** a Chain weapon reaches 2 spaces. | **Pain Is Fuel:** your attacks on the last foe who injured you have Advantage. | **Gut Punch** (2 S): strike. On a hit the target is also [WEAKENED]. |
| 3 | **Crushing Grip:** your hits on a foe you're grappling are +1 tier. | **Unstoppable:** immune to [STUNNED]: it becomes [SLOWED] for you. | **Boomerang Arm** (2 S): strike two foes in a line with a Returning Projectile, or two in reach with your fists, one roll each. |
| 4 | **Haymaker:** once a round, one of your fist or chain hits is +1 tier. | **Second Wind:** once a scene, reroll a failed roll to break free, hold on or stay standing. | **Hammer-Fall** (3 S, once a scene): strike every foe within 1 space, one roll each. Each hit carries **Dread (Rage)** and leaves the target [OFF-BALANCE]. |

**Defense: the Furnace-Hand.** *The forge taught you to stand in fire.* Armor: Forge Leathers & Hazard Gear.

| Rank | Armor | Edge | Technique (Reaction) |
|---|---|---|---|
| 1 | **Heat-Proof:** in Hazard Gear, fire and scalding give you no injury. | **Iron Stomach:** Advantage on checks against swallowed poison, disease and bad food. | **Grit** (1 S; once per scene, once a round from Rank 3): when an attack would leave you a status, roll an active defense against it even if you've used yours. |
| 2 | **Forge-Grip:** in Hazard Gear, you can grip red-hot metal, burning wood and live coals bare-handed. | **Stand In It:** attacks on you while you stand in a [HAZARD], [CORROSIVE] or [VOLATILE] space roll with Disadvantage. | **Shake It Off** (1 S): end one status on yourself other than [PRONE]. |
| 3 | **Smith's Apron:** in Hazard Gear, an injury from fire, acid or a blast drops one tier. | **Forge-Born:** immune to [BRITTLE] and [BROKEN] on your armor and weapon. | **Stand Between** (2 S): when an adjacent ally takes an injury, take it instead, one tier lower. |
| 4 | **Last Wall:** once a round, an injury on you drops one tier. | **Unbreakable:** once a scene, reroll a failed Shock check, or keep your dying count from falling at the end of a round. | **Anvil** (3 S, once a scene): an attack that would hit you rings off. It misses. |

---

### Knowledge

**Offense: the Aether-Blade.** *You know the dragonstone, and you know anatomy.* Gear: Aether-Blades & Spark-Rods; Thrown Spears & Clockwork Weapons.

| Rank | Arms | Edge | Technique |
|---|---|---|---|
| 1 | **Charged Edge:** an Aether-Blade hit on a metal-armored foe also leaves it [STIFF]. | **Know the Beast:** Advantage to recall what any creature or relic can do. | **Studied Strike** (1 S): once per scene (once a round from Rank 3), when a foe you've studied (watched for a round) attacks an ally, make a free strike at it. |
| 2 | **Spark-Light:** a Spark-Rod lights, heats or powers aether-tech by touch. | **Weak Point:** your attacks on a foe whose best stat you know have Advantage. | **Spark-Jolt** (2 S): strike with a Spark-Rod or Aether-Blade. On a hit the target is also [CONFUSED]. |
| 3 | **Clockwork Wind-Up:** spend a beat winding a Clockwork Weapon: its next hit is +1 tier. | **Seen It Before:** immune to [CONFUSED]. | **Arc Through** (2 S): strike two foes within reach, one roll each, the aether jumping between them. |
| 4 | **Anatomist's Cut:** once a round, one of your hits is +1 tier. | **Encyclopedic:** once a scene, reroll a failed Knowledge check, or ask the GM one true question about a foe. | **Overcharge** (3 S, once a scene): strike every foe within 1 space, one roll each. Each hit carries **Dread (Madness)** and leaves the target [CONFUSED]. |

**Defense: the Ward-Cloak.** *Learning is armor.* Armor: Robes & Warded Cloaks.

| Rank | Armor | Edge | Technique (Reaction) |
|---|---|---|---|
| 1 | **Warded Hem:** an Effect that misses you in a Warded Cloak leaves its caster [CONFUSED]. | **Book-Learned:** Advantage on Knowledge checks about places, history and relics. | **Foreknown** (1 S; once per scene, once a round from Rank 3): against an attack by a foe whose stats you know, roll an active defense even if you've used yours. |
| 2 | **Rune-Lining:** your cloak glows when an Effect is worked within a Zone of you. You can't be surprised by a working. | **Warding:** Effects aimed at you roll with Disadvantage while you wear a Warded Cloak. | **Cool Head** (1 F): end [CONFUSED] or [SHAKEN] on yourself. |
| 3 | **Counter-Ward:** an injury from an Effect whose School you've named this scene drops one tier. | **Clear Mind:** immune to [COMPELLED]. | **Shared Ward** (2 S): an Effect aimed at an ally in your Zone targets you instead, one tier lower. |
| 4 | **Layered Wards:** once a round, an injury on you drops one tier. | **Name It:** once a scene, reroll a failed defense against an Effect. | **Unwritten** (3 S, once a scene): an attack or Effect that would hit you misses. The ward takes it. |

---

### Logic

**Offense: the Surgeon.** *Exact, and exactly enough.* Gear: Precision Tools & Surgical Blades; Nets, Bolas & Impact Spears.

| Rank | Arms | Edge | Technique |
|---|---|---|---|
| 1 | **Nail Down:** a Precision Tool or Net hit also leaves the target unable to shift until its next turn. | **Calculated:** Advantage on checks to measure, plan, map or work out a mechanism. | **Checkmate** (1 S): once per scene (once a round from Rank 3), when a foe in your reach moves, make a free strike at it. |
| 2 | **Suture:** with a Precision Tool, Field Treatment takes no beat. | **Geometry:** your attacks on a foe who's engaged with an ally have Advantage, and you shoot into melee freely. | **Tangle** (2 S): throw a Net or Bola, or strike low. On a hit the target is also [SLOWED]. |
| 3 | **Clean Kill:** your hits on a [SLOWED], [IMMOBILIZED] or grappled foe are +1 tier. | **Cold Calculator:** immune to [CONFUSED] and [SHAKEN]. | **Ricochet** (2 S): strike two foes, one roll each: a bola wraps one and the other, or the blade flicks from one to the next. |
| 4 | **Exact Cut:** once a round, one of your hits is +1 tier. | **Already Solved:** once a scene, reroll a failed roll, or swap your place in the order with any other combatant's. | **Vivisect** (3 S, once a scene): strike every foe within 1 space, one roll each. Each hit carries **Dread (Doubt)** and leaves the target [STIFF]. |

**Defense: the Reckoner.** *You saw it coming three moves ago.* Armor: Chainmail; Anchor: Scholar's Tomes & Credentials.

| Rank | Armor | Edge | Technique (Reaction) |
|---|---|---|---|
| 1 | **Linked Rings:** in Chainmail, a blade that misses you is caught; the attacker drops it unless they win a Might check. | **Detached:** Advantage on checks to keep your head: to spot a lie, a trick or a forged paper. | **Calculated Guard** (1 S; once per scene, once a round from Rank 3): against an attack by a foe who attacked you last round, roll an active defense even if you've used yours. |
| 2 | **Measured Rings:** in Chainmail, partial cover counts as full cover for you. | **Pattern Read:** attacks on you by a foe using the same Technique or weapon as last time roll with Disadvantage. | **Fallacy** (1 F): end [CONFUSED] or [COMPELLED] on yourself. |
| 3 | **Angle of Least Harm:** an injury from a foe you've seen attack before drops one tier. | **Proof Against:** immune to [SURPRISED]. | **Foresight** (2 S): when an ally in your Zone is attacked, call it: the attack is at Disadvantage, and its injury drops one tier. |
| 4 | **Margin of Error:** once a round, an injury on you drops one tier. | **Second Look:** once a scene, reroll a failed defense. | **Saw It Coming** (3 S, once a scene): an attack that would hit you misses. You were already elsewhere. |

---

### Awareness

**Offense: the Hunter.** *Patience, a good eye and the right moment.* Gear: Hooks & Axes; Bows.

| Rank | Arms | Edge | Technique |
|---|---|---|---|
| 1 | **Hook:** a Hook hit also pulls the target 1 space, or off a ledge. | **Tracker:** Advantage to follow tracks and to find a [HIDDEN] foe. | **Overwatch** (1 S): once per scene (once a round from Rank 3), when a foe in your sight leaves cover or charges, shoot it. |
| 2 | **Throw the Axe:** an Axe can be thrown a Zone, and you can call it back to hand as a Move beat. | **Aimed Shot:** when you spent your Move aiming, your shot has Advantage. | **Hamstring** (2 S): strike with a Hook, Axe or arrow. On a hit the target is also [SLOWED]. |
| 3 | **Killing Shot:** a hit on a foe who hasn't acted yet this fight is +1 tier. | **Sleepless:** immune to [SURPRISED]. | **Double Shot** (2 S): shoot two foes in sight, one roll each. |
| 4 | **Long Draw:** once a round, one of your Bow or Axe hits is +1 tier. | **Steady Eye:** once a scene, reroll a missed ranged attack. | **Volley** (3 S, once a scene): shoot every foe in one Zone, one roll each. Each hit carries **Dread (Anxiety)** and leaves the target [SHAKEN]. |

**Defense: the Watcher.** *You heard it before it heard you.* Armor: Leather & Hides.

| Rank | Armor | Edge | Technique (Reaction) |
|---|---|---|---|
| 1 | **Quiet Leather:** in Leather & Hides, an attack that misses you shows you where it came from: you know the attacker's space even if it's [HIDDEN]. | **Light Sleeper:** Advantage on checks to notice: a sound in the night, a shape in the trees, a trap. | **Spot It** (1 S; once per scene, once a round from Rank 3): against a ranged attack, roll an active defense even if you've used yours. |
| 2 | **Hide-Cloak:** in Leather & Hides, lie still in wild ground as a Move beat and you're [HIDDEN]. | **Eyes Behind:** you can't be flanked, and attacks on you from behind or from hiding never gain Advantage. | **Clear Eyes** (1 S): end [BLINDED] or [SURPRISED] on yourself, or spot a [HIDDEN] foe in your Zone. |
| 3 | **Read the Strike:** an injury from a foe you saw coming this round drops one tier. | **Alert:** immune to [SURPRISED] and [BLINDED] by flash or smoke. | **Warn** (2 S): when an ally in your Zone is attacked, call it out: the attack is at Disadvantage, and its injury drops one tier. |
| 4 | **Weathered Hide:** once a round, an injury on you drops one tier. | **Sixth Sense:** once a scene, reroll a failed defense, or the GM warns you before a trap or ambush springs. | **Pre-empt** (3 S, once a scene): an attack that would hit you misses: you saw it in the attacker's shoulders. |

---

### Intuition

**Offense: the Whirlwind.** *The swing that comes from where you didn't look.* Gear: Flails & Morning Stars; Boomerangs & Chakrams.

| Rank | Arms | Edge | Technique |
|---|---|---|---|
| 1 | **Around the Guard:** a Flail hit also knocks aside the target's shield until its next turn. | **Hunch:** Advantage on checks to guess right: which door, which road, which man is lying. | **Off the Wall** (1 S): once per scene (once a round from Rank 3), when a foe moves out of your reach, make a free throw or Flail strike at it. |
| 2 | **Snag:** a Flail hit can catch the target's weapon instead of injuring it: it can't use it until one of you spends a beat. | **First Read:** your first attack on each foe each scene has Advantage. | **Spinning Chain** (2 S): strike with a Flail or Chakram. On a hit the target is also [PRONE]. |
| 3 | **Ricochet:** your thrown hits on a foe behind cover or round a corner are +1 tier. | **Unreadable:** immune to [CONFUSED] and to having your Technique read (*Pattern Read*, *Calculated Guard*). | **Chakram Arc** (2 S): throw at two foes in your Zone, one roll each. |
| 4 | **Endless Swing:** once a round, one of your Flail or thrown hits is +1 tier. | **Premonition:** once a scene, reroll any one die you rolled. | **Storm of Iron** (3 S, once a scene): strike every foe within 1 space, one roll each. Each hit carries **Dread (Madness)** and leaves the target [OFF-BALANCE]. |

**Defense: the Hunch.** *A tug at the back of the neck, and you've already moved.* Armor: Spirit Wards & Charms.

| Rank | Armor | Edge | Technique (Reaction) |
|---|---|---|---|
| 1 | **Charm-Bag:** in Spirit Wards, attacks you didn't see coming never gain Advantage on you. | **Gut Feel:** Advantage to sense a lie or an ambush. | **Flinch** (1 S; once per scene, once a round from Rank 3): against an attack you didn't see coming, roll an active defense even if you've used yours. |
| 2 | **Ward-Knot:** in Spirit Wards, you know who worked any Effect that targets you, and where they stand. | **Wrong-Foot:** melee attacks on you by a foe who missed you last round roll with Disadvantage. | **Twitchy** (1 F): end [SURPRISED], [TERRIFIED] or [FUGUE] on yourself. |
| 3 | **Sway:** an injury from an attack that wasn't your foe's first on you this scene drops one tier. | **Danger Sense:** immune to [SURPRISED]. | **Lucky for Two** (2 S): when an ally in your Zone is hit, turn the hit into a Clash. |
| 4 | **Lucky Charm:** once a round, an injury on you drops one tier. | **Fate's Pet:** once a scene, reroll a natural 1. | **Not There** (3 S, once a scene): an attack that would hit you misses. You moved before you knew why. |

---

### Charm

**Offense: the Gallant.** *Style is a weapon, and so is a hand-cannon.* Gear: Whips & Scepters; Muskets & Hand-Cannon. Prop: Regalia & Incense.

| Rank | Arms | Edge | Technique |
|---|---|---|---|
| 1 | **Crack:** a Whip hit also disarms the target of a Light weapon, or pulls it 1 space. | **Silver Tongue:** Advantage on checks to haggle, flatter and talk your way in. | **Taunt** (1 F): once per scene (once a round from Rank 3), when a foe in your Zone attacks an ally, make a free Mock (§6.2) at it. |
| 2 | **Smoke and Flash:** a Musket or Hand-Cannon shot can fill its target's space with smoke; ranged attacks into or out of it are at Disadvantage. | **Flourish:** your attacks on a foe you've hit with a Composure attack this scene have Advantage. | **Humiliate** (2 S): strike or shoot. On a hit the target is also [SHAKEN]. |
| 3 | **Grandstand:** your hits on a [SHAKEN] or disarmed foe are +1 tier. | **Grace Under Fire:** immune to [SHAKEN]. | **Thunderclap** (2 S): shoot or lash two foes, one roll each. |
| 4 | **Crowd-Breaker:** once a round, one of your hits is +1 tier. | **Magnetic Presence:** once a scene, reroll a failed Charm roll. | **Grand Gesture** (3 S, once a scene): strike or shoot every foe within 1 space (or every foe in the target's space, for a gun), one roll each. Each hit carries **Dread (Doubt)** and leaves the target [SHAKEN]. |

**Defense: the Peacock.** *No one strikes a face they admire.* Armor: Ornate Attire; Anchor: Titles & Pedigree.

| Rank | Armor | Edge | Technique (Reaction) |
|---|---|---|---|
| 1 | **Finery:** an attacker who misses you in Ornate Attire is [SHAKEN]: it looks foolish. | **Dress the Part:** Advantage on checks to pass as someone who belongs. | **Plead** (1 S; once per scene, once a round from Rank 3): against an attack, roll an active defense even if you've used yours, using Charm. |
| 2 | **Allies Everywhere:** in a settlement, once per scene someone steps in for you. | **Charming:** attacks on you by a foe you've spoken to this scene roll with Disadvantage. | **Compose Yourself** (1 F): end [SHAKEN] or [TERRIFIED] on yourself. |
| 3 | **Disarming Smile:** in Ornate Attire, an injury from a foe who hasn't hurt you before drops one tier. | **Unflappable:** immune to [TERRIFIED]. | **Deflect Blame** (2 S): when an ally in your Zone is attacked, the attack targets you instead, at Disadvantage. |
| 4 | **Pedigree:** once a round, an injury on you drops one tier. | **Beloved:** once a scene, reroll a failed Composure defense or Shock roll. | **Parley** (3 S, once a scene): an attack that would hit you stops short. It misses, and the attacker hears you out. |

---

### Willpower

**Offense: the Headsman.** *Sentence first, swing second.* Gear: Executioner's Cleavers & Censers; Siege Engines & Fire-Arrows.

| Rank | Arms | Edge | Technique |
|---|---|---|---|
| 1 | **Cut Down:** a Cleaver hit also leaves the target [SHAKEN] if it's below half health. | **Grim Name:** Advantage on checks to make people do what you say. | **Censer Swing** (1 S): once per scene (once a round from Rank 3), when a foe in reach drops to half health or below, make a free strike at it. |
| 2 | **Pyre-Smoke:** light your Censer as a Move beat; you and allies in your space are [HIDDEN] from ranged attacks for a round. | **Condemn:** your attacks on a foe below half health have Advantage. | **Sentence** (2 S): strike. On a hit the target is also [SHAKEN]. |
| 3 | **Judgment:** your Cleaver hits on a foe below half health are +1 tier. | **Iron Will:** immune to [COMPELLED] and [FUGUE]. | **Executioner's Sweep** (2 S): strike two foes in reach, one roll each. |
| 4 | **Final Stroke:** once a round, one of your Cleaver or Siege hits is +1 tier. | **Die Hard:** once a scene, while you're down, your dying count doesn't fall at the end of a round. | **Execution** (3 S, once a scene): strike every foe within 1 space, one roll each. Each hit carries **Dread (Fear)** and leaves the target [TERRIFIED] of you. |

**Defense: the Penitent.** *Pain is a debt, and you are paid up.* Armor: Reinforced Armor & Penitent Chains; Anchor: Reputation & Mandate.

| Rank | Armor | Edge | Technique (Reaction) |
|---|---|---|---|
| 1 | **Chains of Faith:** a foe who grapples you in Penitent Chains is [SHAKEN]. | **Steel Nerve:** Advantage on checks to resist pain, torture and temptation. | **Endure the Lash** (1 F; once per scene, once a round from Rank 3): against a Composure attack, roll an active defense even if you've used yours. |
| 2 | **Chain-Lash:** your Penitent Chains reach an adjacent foe: on a hit you may grapple it instead of injuring. | **Mandate:** Fear and Doubt attacks on you roll with Disadvantage. | **Refuse** (1 F): end [COMPELLED], [TERRIFIED] or [FUGUE] on yourself. |
| 3 | **Mortification:** while you're below half health, an injury on you drops one tier. | **Unbowed:** immune to [TERRIFIED]. | **Martyr** (2 S): take an attack aimed at an ally in your Zone. Its injury drops one tier. |
| 4 | **Penance:** once a round, an injury on you drops one tier. | **Indomitable:** once a scene, reroll a failed Composure defense, or keep your dying count from falling at the end of a round. | **Will Alone** (3 S, once a scene): an attack that would drop you misses. You don't fall; not yet. |

---

## Appendix E: What changed from v1 (2026-11-01)

**Canon alignment**
- **The wheel** is now Anumis → Mass → Omen → Motus → Vita → Aura → Ratio → Ordo → Lux → Flux → Nexus → Lex. Each Power breaks the next one clockwise; **counterweights** sit straight across and can't harm each other (§8.2). The Chaos Number, the Path table, Appendix B and Appendix C all follow it.
- **Kingdom arrays** are rebuilt on each Kingdom's canon pair: the pair's stats at 6, their counterweights at 2. Each Kingdom gains a **feature**; Avians get **the Truth Geas**.
- **Powers have a nature** (Body or Mind). *(v3.1: the lore was re-sorted so it matches the stat halves exactly, §2.2.)* Null Tactic pools now follow the Tactic's stat, not the old Body/Mind grouping.
- **The twelve primes** and the three-prime rule (§8.4, §12.3): charms, prime-faced gear, piping, and a spark taking on her prime while channelling.
- **Folk grades** map onto tiers (§8.4). A starting spark is a feeler.
- **Partner Workings** for Kingdom pairs (§8.2).
- **Push and hold** apply to counterweight seals. The Mass T12 note now says Clary **held** the seal.
- **Crew roles** match the novel: Pilot (Jax), Navigator (Hazard), Shipwright (Clary), Core-Master (Kog), Purser (Pippen) and Voice (Leaf).
- **The Ouroboros** stat ring is renamed **the Verb Ring**.

**Nulls (canon: Nulls don't dampen magic)**
- Removed:
  - Dead Air (a Glitch jumping to someone else);
  - Emptiness, and every "your presence removes a Chaos tick" line;
  - Countering that fizzled an Anomaly for everyone;
  - Zone-wide Silences that switched a Power off for others.
- Added:
  - **Nothing to Grip**: a Null's rolls never Glitch, and Glitches, Wild Resonance and blowouts pass over them;
  - **Clean Hands**: relics go dark in a Null's hand, and Nulls make safe Core-Masters;
  - **Slipping** an Anomaly, which spares only the Null;
  - **the core-strap** (§9.4).

**Chaos and the cost of the spark**
- Only Power-using rolls can Glitch. Nulls never add or remove ticks.
- Added **quiet rounds** and **dead water** as the ways to bring the Tracker down, plus **Shadowfall** rules and an optional **flow-set Chaos Number**.
- **The cost ladder** in play: touch, work, fever, brittleness, blowout (§7.5).
- **Blowout** (§7.6), from the author's ruling of 2026-10-31: overchannelling while a surge comes through produces a random effect, many times stronger, never the same twice. The Luck Statues are one result (Glass).

**Combat (Playtest Sims 1 and 2)**
- Capacity costs are now **3 / 6 / 10**, so duels last about 7 rounds instead of 16.
- **Desperate Strike** and **Defensive Collapse** were added, so duels no longer stall.
- **Heavy gear** is balanced by three rules: the Battery shrinks by Holding Fees (§2.4), Heavy weapons cost 2 tokens a strike, and Light weapons Flurry. The Heavy vs Light win rate went from 87/13 to 48/52.

**Language** (no modern tech)
- Renamed:
  - Source Code → Pattern; Algorithm → Relation; Firewall → Warded Mind; Rootkey → Masterkey;
  - Orbital Drop → Skyfall; Event Horizon → the Swallowing; Mag-Lock → Hook-Foot;
  - Tech Blades & Shock Sticks → Aether-Blades & Spark-Rods; Flame Projectors → Fire-Pots & Naphtha Siphons;
  - and others.
- **Firearms** are marked rare, and their existence is for the author to confirm.

**Still to test:** group fights, the Anomaly token economy, Null against spark, the Chaos Tracker in play, and the blowout rate.

### v2.1 (2026-11-01, after Playtest Sim 3)
- **Muskets** are confirmed: rare and costly, but real.
- **Power Value:** an Anomaly adds a banded value to its roll (+1/+2/+3, like gear), and its Stamina cost equals that value. Scale above 6 buys size, not accuracy.
- **Kickers** need an Effect Rank at least equal to their tier.
- **Blowout** happens only on a miss by 6 while Surging. Other misses by 5+ give aether fever and a Wild Resonance.
- **Grip and hurl:** a Null resists grip effects at Advantage and shakes off their statuses; hurled effects hit a Null normally.
- **The Sunderer's** T5 passive is now +1 Net Margin against armor you've cracked to 0.
- **Results** (even fighters, stat 6; win % for the spark):

  | Matchup | v2 | v2.1 |
  |---|---|---|
  | T2 spark vs T2 Null | 49 | 52 |
  | T4 spark vs T4 Null | 65 | 52 |
  | T6 spark vs T6 Null (Sunderer) | 56 | 51 |
  | Blowouts per duel | 0.03–0.08 | 0.01–0.03 |

### v3 (2026-11-01): one casting system
- **Both paths cast.** Sparks bend a Power; Nulls are blind to one. Each learns twelve **Effects**, one per tier, and knows every Effect at or below their tier (Appendices B and C).
- **Casting:** 1 Focus base. Then **Effort** (Focus) buys precision: aim, extra targets, duration, control. **Power** (Stamina) buys force: margin, reach, size. The two together can't exceed your tier. **Mastery** gives tier ÷ 3 free points a cast.
- **Each Effect sets its delivery:** Touch, Ranged, Area, Self, Ally, React or Region. Anomaly Shapes and Power Value are retired.
- **One attack a turn,** whether an Effect or a weapon.
- **Matched risk.** Sparks fill the shared **Chaos Tracker** and risk fever and **blowout**. Nulls fill their own **Hollow** and risk the numbness and **Unmooring** (a new d12 table). Calm and Present no longer mishap.
- **Matched trade-offs (§8.7).**
  - Sparks have wide reach and help others well, but endanger the whole scene and can be found by the tray.
  - Nulls are close-in, resist grip and don't endanger others, but helpful grip (healing, rallies, charms) barely reaches them.
- **The Null Tactics** were rebuilt as Pillars. T2 is always the slip, T10 is always immunity, and each list has its own attack Effects.
- **Results (Playtest Sim 4), equal stats and gear, win % for the first side:**

  | Matchup | Result |
  |---|---|
  | Spark T2 vs Null T2 | 49 / 51 |
  | Spark T4 vs Null T4 | 50 / 50 |
  | Spark T6 vs Null T6 | 50 / 50 |
  | Spark T4 vs Null T2 | 61 / 39 |
  | Spark T6 vs Null T2 | 63 / 37 |
  | Null T6 vs Null T2 | 63 / 37 |
  | Spark T6 vs Spark T2 | 60 / 40 |

  **Tiers now matter,** and the two paths are even at every tier.

### v3.1 (2026-11-01): Body and Mind aligned
- **The lore follows the rules** (author's choice). Body Powers are Mass, Ordo, Flux, Motus, Vita and Nexus, the Powers of matter, governed by the Body stats. Mind Powers are Ratio, Anumis, Omen, Lux, Aura and Lex, the Powers of meaning, governed by the Mind stats.
- **Kingdom pairs** are still one of each. **Counterweights** now share a nature: Strength, Dexterity and Constitution are Body; Intelligence, Wisdom and Charisma are Mind.
- **No mechanic changed.** Only labels moved: the §2.2 note, the Path table, the Kingdom table and the Appendix C headings.
- **Lore docs updated to match:**
  - `The_Twelve_Powers_Canon`, `the-spark-and-the-twelve-powers`, `The 12 Powers`, `Power_Pairings`;
  - `Ocean_Wardens`, `the-grey-wardens`, `Dragon_Roster`;
  - `Canon_Brief`, `Canon_Precedence`, `Style_Sheet`, `Outline_36`.
- **In the lore,** the Ocean Wardens now lean Mind (precision, knowing, patience) and the land Wardens lean Body (weight, cold, heat, motion).

### v3.2 (2026-11-01): Character creation as evolution
- **Making a character** now has two halves. **Being** is Origin and then seven evolution steps: Frame, Covering, Limbs, Gait, Senses, Instinct and Temper. **Life** is Upbringing, Verb, Path, Crew Role and Loadout (Part Three).
- **Kingdom arrays** are lowered to pair 6, counterweights 2 and everything else 3 (total 40). Each Being step gives a trait and **+1 to any stat** the player chooses, so a finished character still totals 48.
- **The Growth Cap** replaces the Overflow Rule: no stat may rise more than +2 above its Kingdom base during creation, so the highest a starting stat can be is 8.
- **The 72 Lineages** are now **known peoples** (§4.8). Each one is a set of defining picks plus a signature trait locked to one **key pick**, and every old Lineage trait is kept as a signature. Earlier picks gate options and traits, never stat choices. Picks that match no people make something new.
- **Kingdom feature:** the Insect feature is now *Six-Legged Stance*. Natural armor moved to the Chitin, Scale and Bark coverings.
- **The worked example** (Clary) is rebuilt under the new steps. The *Wager*'s crew is given as recipes (§4.9).
- **Untested:** whether any combination of traits is too strong. Worth a sim pass on Massive + Talons + Fierce, and on Flight at T2.

### v3.3 (2026-11-01): fixes from Playtest Sim 5
- **Chaos Tracker:** casting adds +1 a round however many sparks cast (+2 if any pours in more than 6). Three sparks vs three Nulls went from 36% to 51%. Duels are unchanged.
- **Bosses** take one turn per two heroes and get back 1 Stamina and 1 Focus each turn (§13.2). Four heroes vs a T8 boss: 96% → 57%.
- **Flurry:** the second strike is at Disadvantage (§5.5). Light vs Medium: 67% → 54%. Light vs Heavy: 70% → 55%.
- **Flight:** missiles and thrown things hit a flier, and staying aloft costs 1 Stamina a round (§4.4). Bow-flier vs ground fighter: 99% → 48%.
- **Perfect Pack:** +1 instead of Advantage (§4.8). 65% → 56%.
- **Partner Workings** cast at the sum of both tiers (§8.8). They now match separate casting for damage with a quarter of the mishaps.
- **GM tip:** against a Null, throw; don't grip (§13.3).

### v3.3 (continued): Callings
- **24 Callings** (Appendix D): an Offense and a Defense track for every stat, written fresh. Each has three branches (Arms or Armor, Edge, Technique) of four ranks, opening at T2, T5, T8 and T11. Rank 2 of every Arms or Armor branch is **Lighter Load** (Holding Fee −1).
- **Reactions:** one a round, no beat, paid from the Battery (§11.4).
- **Gear Mastery** (old §11.4) and **Attribute milestones** (old §11.3) are folded in: their perks are now Arms/Armor Rank 4 and Edge ranks.
- **Untested:** every Calling. A sim pass is needed, especially for Lighter Load, the once-per-scene "no injury" Reactions, and multi-target Techniques.

### v3.4 (2026-11-01): fixes from Playtest Sim 6
- **Pike:** Grind +1 from the second round on the same foe (was up to +3). Shield-Bash at −1, leaves [OFF-BALANCE] (not [STAGGERED]), not twice in a row. 98% → 76–78%.
- **Headsman** (renamed from "the Executioner" to avoid clashing with the Lux Null Pillar; its Rank 4 Arms perk is now **Final Stroke**): Judgment only against a foe below half health; Condemn gives +1 on the next attack, once per foe per scene. 84–93% → 65–82%.
- **Aether-Blade:** Weak Point once per foe per scene. 79–84% → 50–55% (needs a buff).
- **Ravager:** Rend's [BLEEDING] doesn't stack. **Hide:** Troll Blood once per scene.
- **Chain-Fist:** Pain Is Fuel is +1 on the next attack after a Minor or worse; Hammer-Blow +1; Gut Punch is a normal strike that also stuns on a Minor. Rank 1: 39% → 60%.
- **Shade:** Turn the Blade deals a Graze (Minor if the miss was by 5+). R4: 98% → 72%.
- **Reckoner and Peacock:** Angle of Least Harm and Disarming Smile cost 2 F + 1 S, and against weapon attacks work once per scene. 94–97% → 63–69%.
- **Knife-Dancer:** First In also lets you hold your action. Acting first is a small disadvantage (45/55) because of Defensive Collapse.
- **Bosses** (T+2, 3× HP, one turn per hero) and **Mooks** (§13.2).
- **Positioning (§5.7) rewritten:** range bands, engagement and parting strikes, flanking (+1), cover (partial +1, full), high ground (+1), difficult ground, shoving, tripping, grappling and [GRAPPLED], hiding, charging and readying, and Areas.

### v3.5 (2026-11-01): Active defense and Guard (Playtest Sim 7)
- **One active (rolled) defense a round.** Every other attack hits your **Guard** (defense stat + Armor Value, no die). You choose which attacks to roll against, before the attacker rolls (§1.2).
- **Defense Callings give more active defenses:** +1 at Rank 2, +1 more at Rank 4.
- **Defensive Collapse** now means no active defenses with that pool empty. The **Zero State** defense is Armor Value alone.
- **Encounter tables and the boss rule retuned** for Guard (§13.2): bosses are the party's tier +1, 3× HP (2× at T9+), one turn per hero.
- **Effect:** crowds are now dangerous (1½ soldiers per hero is a hard fight; 2 per hero is a wipe), and offense-heavy parties gain. The heroes' party lost to the Breaker/Knife-Dancer/Headsman/Ravager party 76–93% of the time, up from about 75%.

### v3.6 (2026-11-01): quick, deadly, and nobody walks away clean (Playtest Sim 8)
- **Design target** written into Part Five: quick, deadly, tactical; the winner limps away.
- **Injury tiers** start one point sooner (Graze 1, Minor 2–5, Major 6–9, Critical 10+), and capacity costs are **4/8/12**.
- **After the fight**, the downed keep making Adrenaline checks until stabilized or dead.
- **The shakes:** at the Come-Down, a Composure Graze for everyone who fought, and a Composure Minor for whoever dropped a thinking creature.
- **Results:** duels 7.4 → about 5 rounds; winners untouched 27% → 22%; winners with a Major or worse 30% → 34% in duels and 58% → 63% in party fights.
- **Boss and encounter tables** retuned (§13.2).

### v3.7 (2026-11-01): fear, morale and threat negation (Playtest Sim 9)
- **The dying blow is removed** (author: it wasn't the intent).
- **The author's combat pillars** replace the v3.6 design box at the top of Part Five.
- **New §5.10, Fear, morale and breaking:** Shock rolls (d12 + Willpower vs 10, or a Composure Minor) when an ally drops, takes a Critical or dies; breaking at 0 Composure (foes flee or surrender; heroes freeze); Demoralizing as a Mind-beat attack; a list of threat-negation options.
- **Boss and encounter tables retuned** (§13.2). Bosses are now party tier +1, with 3× HP at T1–4, 4× at T5–8 and 2× at T9–12.
- **Still owed:** Composure attacks are thin in the Callings. The author wants abilities to threaten the mind as often as the body; a Callings pass for that is next.

### v3.8 (2026-11-01): Composure in the Callings (Playtest Sim 10)
- **Dread** (a Major or worse hit also deals a Composure injury one tier lower) is on 13 Techniques.
- **New or reworked Composure Techniques:** Hedge of Steel, Disarm, Spark-Jolt, Vivisect, Mark the Prey, Volley, Feint, Taunt, Humiliate, Condemn, Earthbreaker and Sentence.
- **Mind attacks** are always rolled against (d12 + Willpower + Status). Mind Defense Callings add their Rank to that roll and to Shock rolls.
- **Several strikes, one defense:** a Flurry, *Savage* and *Death of a Thousand* face a single defense. The Flurry's second strike is no longer at Disadvantage. Under Guard, Light weapons had climbed to 82–86% against Medium and Heavy; they're now 54–59%.
- **Results:** every Calling sits at 40–87%, and most at 52–78%. A party with a Voice (Gallant) beats 8 soldiers 45–55% at T2–T5, against 35–41% without one, and about 1 foe in 4 flees.

### v3.9 (2026-11-01): Mind gear and the near miss (Playtest Sim 11)
- **Part Six rewritten as Composure Combat:** Mind attacks use the same roll, tiers, active defense and Guard as blades, with their own active Mind defense each round.
- **Mind gear (§12.4):** a Prop (attack) and an Anchor (defense) for every stat. They're items, tokens, stances, scents and noises, not magic. Weights, values and Focus fees work like physical gear. The old Status is now the Anchor.
- **Anchors steady you:** an Anchor's value adds to Shock rolls.
- **The near miss:** a Graze costs 2 Composure.
- **Encounter table retuned:** steadier foes run less, so crowds are deadlier (§13.2).

### v3.10 (2026-11-02): typed Composure injuries
- **Six Composure injury types**, each with a Body–Mind pair (§6.1): **Fear** (Fortitude + Willpower), **Doubt** (Endurance + Logic), **Anxiety** (Reflex + Intuition), **Rage** (Might + Knowledge), **Grief** (Vitality + Charm) and **Madness** (Finesse + Awareness: the whispers, hallucination, losing hold of what's real).
- **No random Mind cards.** Every Composure source names its type, and the type sets the Minor, Major and Critical effects. The Mind deck is retired.
- **The pair** resists Shock (the better of the two), Anchors of either stat give +1 against that type, and you can Ground it only with the pair's Body stat.
- **One dedicated social attack per stat** (§6.2), each with a fixed type. In a fight, Composure comes from events (Shock, near misses, the shakes) and from typed riders: **Dread (type)**, Shock rolls, and the converted Techniques (Mark the Prey, Feint, Taunt, Humiliate, Condemn, Grand Gesture).
- **Typed sources:** Shock (Grief for a fall, Fear for a Critical, Madness for the monstrous, Anxiety for an ambush), a Graze (Anxiety) and the shakes (Anxiety and Grief).
- **Props reworked** to match their attacks: Vitality's is now Mementos & Blood-Price, Logic's Ledgers & Proofs, Knowledge's Relics & Forbidden Texts. The Headsman's Edge "Dread" is renamed **Grim Name**.
- **Not yet simulated:** the type effects. The capacity numbers are unchanged from v3.9.

### v3.11 (2026-11-02): Airships (Part Fourteen, Draft)
- **A ship's skill is her crew.** Ships have Class, Hull, Hull Value, Handling, Coils, Drive, Lanes, Stations and Cargo (§14.1).
- **Noise** (author's design) is the ship's Composure: a 0–12 track of interference between the drive's intent and its result. It's fed by sparked crew's Fear, Anxiety and Rage, by Effects worked aboard, by damage, flows and overdrive. The Voice grounds it, the Core-Master settles it, and Nulls don't feed it. Every drive action takes a **drift check**: Weak, Drift, Bleed-wash or Surge, and a Blowout at 12 (§14.2).
- **Stations** for Helm, Navigator, Core, Hull, Voice and Guns, plus what the Bosun, Surgeon and Purser do aboard (§14.3).
- **Ship combat:** sky range bands, opposed Maneuvers for position and the weather gauge, gunnery against Evade (active) or the Guard, rams, boarding as normal combat (§14.4).
- **Twelve drive actions**, one per prime coil (§14.5).
- **The Ship deck** of 12 damage cards, sinking, and repairs (§14.6).
- **Sky travel:** lanes by height, charts that die each Meander, a Navigator's roll per leg, supplies, fuel-stone, and an encounter table (§14.7).
- **Ships as assets:** classes, hull materials, drives, fittings, and upkeep. Prices are left to the author (§14.8). Example: the *Write Wager* (§14.9).
- **Not yet simulated.** Invented details are marked Draft for the author's review.

### v3.12 (2026-11-02): ship guns (author's ruling)
- **Three families of gun:** spring guns (cheap, silent, line-carrying: the commonest), blackstone guns (loud, hard-hitting, misfire), and D-Dust **charm-shot** (dear ammunition with a stored working; twelve effects, one per Power).
- **Tether:** a ballista or scorpion bolt with a line, used for boarding, towing, salvage and grapple fights.
- **Blackstone** is a naturally occurring black powder. It looks like D-Dust and is dead to magic, but it burns and it blows. Rules for kegs aboard, and for counterfeit fuel.

### v3.13 (2026-11-05): airships tuned, Aerotime, ambient chaos (Playtest Sims 12–13)

- **Ship combat fixes (Sim 12):**
  - One Evade covers a volley.
  - Every Maneuver and Evade takes a drift check.
  - Every Minor-or-worse hull hit is +1 Noise.
  - Any gun may fire one band past its range at −2.
  - Cutting a line and *Read the Air* are both vs 10.
- **Noise is a nuisance, not a catastrophe.** It costs the odd botched maneuver or Evade in a fight. Surges and Blowouts belong to the bad sky. **Charge:** stored, pre-shaped power that skips a drift check (§14.2).
- **Overflow coil:** a rare, dear, imperfect fitting that drinks drifts on a 5+ and stores up to 3 Charge (§14.8).
- **Charm-shot rewritten:** every charm now wins 53–71% against plain shot. Changed: Mass, Nexus, Ordo, Flux, Lex, Motus, Omen, Vita, Aura and Anumis (§14.4).
- **Ramming rewritten** around class **Mass**. **Collisions** added (Draft). **Skim the Flow** added: +3 to the Maneuver, +2 Noise, 1 Charge, and no fuel burned on a skimmed leg (§14.4).
- **Ambient chaos (§7.7, Draft):** the scene's chaos state penalizes every check (Nulls exempt) and Power checks more, and raises ships' Noise floors. Lanes set the state in the sky (§14.7). Tested at ship scale only.
- **Aerotime (§14.10):** no Power aboard, strike before you fall, answer the hoist, the brotherhood of the air, and Rabid ships. Ships strike at a quarter Hull, a Keel Major or a Core Critical.
- **Fixed:** the Drives table, which had been split by a stray note.

### v3.14 (2026-11-08): charms, chems and names
From the February 2026 brainstorm, mined into `BRUTAL_Ideas_Bank.md`.
- **§12.5 (new):** market charms as stored workings, **[CUT]** charms that go off on a natural 1 (as at the Wharfside stall in the novel), chems and draughts with crashes by purity grade, and salves.
- **Appendix C renames:**
  - Omen T1 Sixth Sense → **Foreboding** (it clashed with the Intuition Calling's *Sixth Sense*; *Hunch* is taken by the Intuition Defense Calling);
  - Mass T10 Anchor-Weight → **Become Mountain**;
  - Omen T5 Probability Shift → **Lucky Break**;
  - Lux T4 Refraction → **Bend Light**;
  - Lex T1 Suppress → **Forbid**;
  - Vita T5 Hyper-Regen → **Second Heart**.
- **Not added:** the brainstorm's social armory and gear mastery perks. Mind gear (§12.4, §6.2) and the Callings (§11.4, Appendix D) already cover them.
- **Shelved:** the GM-less card mode (Deck-Delver) waits until the core rules are finished.
- **Typos found by the test bench:** Snare-Lock's [IMMOBILIZE] → [IMMOBILIZED]; the Frogs' Warning Colours [SICKENED] (never defined) → [POISONED].
- **No core mechanic changed.** §12.5 is untested (Playtest Sim 14).

### v3.15 (2026-11-08): Playtest Sim 14 fixes
- **§7.7:** on foot, the "every check" penalty applies only in a Breach (−1); aboard ship the old values stand.
- **§12.5:**
  - a charm's release is not your attack;
  - Thunder-Charm is now a Startle on the whole Zone;
  - Leech-Blood restores 4 capacity a Refresh;
  - Sage's Tea gives +1 Mastery a cast;
  - Vigor Salts can overfill the Battery.

### v3.16 (2026-11-08): Playtest Sim 15 fixes
- **§8.1 The Bolt:** every spark knows a T0 hurl injury of their School's type.
- **§8.2 Healing:** healing a Major costs 3 Focus; an Effect can heal a creature once a round.
- **§8.8:** counterweight Effects can't touch each other at all.
- **Appendix B:**
  - The Challenge is one target (the whole area at T8);
  - Twice and Stone Heart are once per scene.
- **Appendix C:** The Well, The Lattice and Core-Heat give +1 tier instead of a fixed Major (the T7 cliffs).
- **§5.7:** shooting into melee is −1.
- **Part Four:**
  - Trample is a better charge, not a free strike;
  - Sturdy +4 HP;
  - Withdraw lets you strike.
- **§12.5:** Thunder-Charm hits 2 creatures.
- **Part Thirteen:** one hard fight is a day.
- **Results:** in Playtest Sim 16 and the test bench.

### v3.17 (2026-11-08): School and Pillar tuning, names (Playtest Sim 17)
- **Deliveries:** an injuring Area no longer fills a whole Zone at T7+ (it grows by Power spent on Reach). That was the T7 cliff that put Mass and Motus at 96%.
- **Lex:**
  - *The Command* and *The Verdict* now carry a Psychic injury;
  - *The Edict* adds a Psychic Graze;
  - Lex grips Nulls without the Null's Advantage. Lex is will, not Power: a Null still shakes off its tags.
- **Lux:** *The Spotlight* and *Dazzle* now carry a Radiant injury.
- **Aura:** *Sever* carries a Spirit injury.
- **The Commander:** *The Order* gives an ally a free strike; *Formation* restores Composure and a token and gives +1.
- **The Ghost:** *Surgical Strike* works on anyone, +1 tier against the unaware.
- **Renamed (duplicate names, found by the test bench lint):**
  - Wrangler T7 Heave → **Overturn**;
  - Trapwright T2 Slip the Current → **Slip the Arc**;
  - Vanguard T5 Iron Will → **Stone Nerve**;
  - Motus T8 Thunderclap → **Thunder-Peal**;
  - Aura T10 Beloved → **Hearts Turn**.

  The Calling perks keep their names.

### v3.18 (2026-11-08): Balance across every choice set: Callings, Schools and Pillars (Playtest Sim 18)
- **The standard:** no choice in a set may win more than 5 points above or below that set's average, at T2, T5 and T8.
- **Toughness**, a new balance entry:
  - **Callings (Appendix D):** a Toughness column, per Rank;
  - **Schools and Pillars (Appendices C and B):** a Toughness line, per tier band (T2, T5, T8).

  It adds to (or takes from) HP and your attack rolls or active defense, and it stacks. The values were set by simulation and checked on fresh dice.
- **Limits:**
  - Toughness applies to characters built with Callings and Paths. GM foes from the encounter tables (mooks, soldiers, bosses, §13) don't use it.
  - Each Rank's values average out across the set, so the game is no easier or harder overall. A random party wins as often as before.
  - Path Toughness is capped at ±8 HP and ±2 to rolls per band. Entries at a cap are listed in Sim 18 as candidates for an Effect rewrite.
- **Results:**
  - Calling spread fell from 18–38 points to 7–9.
  - School and Pillar spread fell from 29–68 points to 5–11.
  - Full results in Playtest Sim 18.

### v4.0 (2026-11-08): Tools, not buffs
The author's direction: *"abilities should be an action or reaction that causes something that can't be done normally, or saves your bacon when it hits the fan."* No ability adds a number.
- **§1.5, Advantage and Disadvantage:**
  - every edge is Advantage and every handicap is Disadvantage;
  - they never stack, and any of each cancel;
  - "Advantage on your defense" means the attacker rolls with Disadvantage, so it works on your Guard too.
- **Where numbers come from:** stats, gear values, and the tokens you spend. Nowhere else.
- **§2.3, health is fixed at creation.** Raising Vitality, Fortitude or Willpower no longer raises HP. You get harder to kill through tools.
- **Toughness (v3.18) is removed** from Appendices B, C and E.
- **Appendix D, the Callings:**
  - 66 cells that added or subtracted numbers are now Advantage, Disadvantage or a new tool. Examples: *Turtle* and *Dodge* put an attack at Disadvantage; *Riposte* strikes back as a Reaction; *Titan's Heft* wields a Heavy weapon one-handed; *Die Hard* rerolls a failed Adrenaline check.
  - **Rank 2 of every Arms and Armor branch** now gives a tool (*Smash Through*, *Iron Hug*, *Shield-Wall*, *Change Places*…), and Lighter Load comes with it.
  - *Stamina Wall* (+2 HP) is now **Plate-Sleep**.
- **Injury tiers stay** where they come from a setup or a risk: an ambush, a wound-up shot, a held foe, *Haymaker*. They aren't roll bonuses; they're what happens.
- **Situations (Part Five):**
  - Advantage: flanking, high ground, a charge (attacks on you have Advantage too), and attacks on a foe you grapple.
  - Disadvantage: shooting into melee, shooting one band past a weapon's reach, and partial cover (on ranged attacks and Areas against you).
- **Also converted:**
  - Shock-roll triggers, Anchors against their type, and the Anxiety and Rage injuries;
  - [OFF-BALANCE], [GRAPPLED] and [ENRAGED];
  - the Spine card, the draughts, and the ambient chaos table (Restless: no Advantage on Power checks; Surging: Disadvantage on them; Breach: Disadvantage on everything);
  - the ship helm, gun and drive modifiers in Part Fourteen. Ship stats (Hull Value, Handling) stay.
- **Traits:**
  - *Sturdy* (was +4 HP): nothing your size knocks you [PRONE], and you carry a downed ally at full Move;
  - *Trample*: the charged foe checks Balance or falls [PRONE];
  - *Withdraw*: attacks on you are at Disadvantage;
  - *Perfect Pack*: you count as flanking;
  - *Hive-Echo*: you both have Advantage.
- **Pillars:** *Stitch*, *Formation* and *Find the Seam* lose their numbers.
- **§13.2, bosses:** the party's tier, with 2.5× HP at T1–4 and 1.5× at T5+. Heroes' health no longer grows, so bosses don't need to outgrow it.
- **Results:** in Playtest Sim 19.

### v4.1 (2026-11-08): One template per tier (Playtest Sim 20, draft)
The author's direction: *"every power, calling, etc should have the same basic ability at each tier, just flavored different or designed for different tactics."*
- **Appendix D:** all 24 Callings rewritten to one template, shown at the top of the appendix.
  - **Rank 1:** a rider, a knack, and a free basic action on a trigger.
  - **Rank 2:** a gear tool, a fight edge, and a status strike (Offense) or status shrug (Defense).
  - **Rank 3:** a setup payoff, an immunity, and a strike on two foes (Offense) or protect-an-ally (Defense).
  - **Rank 4:** a once-a-round tier shift, a once-a-scene reroll, and a once-a-scene signature.
- **Token costs** are paid in Stamina or Focus, your choice. With Mind Callings paying in Focus and Body Callings in Stamina, the Mind Callings had a second pool and came out on top.
- **Appendices B and C:** all 12 Schools and 12 Pillars rewritten to one 12-tier template: Strike, Ward, Control, Utility, Protect, Area, Move, Ally, Big Hit, Mastery, Field, Miracle.
  - Grip and hurl follow it too: in every School, the Strike, Area and Big Hit hurl, and the Ward, Control and Ally Effects grip.
- **Chaos has a slot.** At T10 every spark can *ride the leak*: when the Chaos Number is its Power, its workings have Advantage and can't Glitch. Every Null is *Hollow* there and makes *dead air*: Glitches in its Zone pass over everyone.
- **Part Four:** every Tree step is built to one slot:
  - Frame: a maneuver;
  - Covering: once per scene, an injury drops one tier;
  - Limbs: a body tool;
  - Gait: a way of moving;
  - Senses: a sense, plus one kind of thing that can't surprise you;
  - Instinct: a tactic, in and out of a fight;
  - Temper: once per scene, one Advantage or one shrug.

  All 73 peoples' signatures now match the slot of the key pick they replace.
- **Renamed** (the duplicate-name check):
  - Vanguard T7 → *Close Ranks*;
  - Ravager R1 → *Pile On*;
  - Saboteur T9 → *Called It*;
  - Lex T9 → *Heart-Stop*;
  - Harrier T8 → *Lucky Opening*;
  - Motus T8 → *Wake-Ride*;
  - Dervish T11 → *Whirling Advance*;
  - Ravager R3 → *Strong Stomach*.
- **Decided with the author (Sim 20):**
  - **Rank 1's free action is once per scene**, and once a round from Rank 3.
  - **Armor weight is a trade (§12.1):**
    - Light armor: one more active defense a round, and the first attack on you each round is at Disadvantage;
    - Medium armor: a free 1-space shift when an attack misses you;
    - Heavy armor: its value.
- **Every Offense Technique carries Dread** of its stat's type, so Composure stays as much in play as health.
- **§13.2 retuned:**
  - a boss is a Rank above the party: party tier +3 (×3 HP at T1–4, ×1.5 at T5–7), or +2 at T8+ (×2.5);
  - rank-and-file foes are built at the party's tier.
- **Results:** in Playtest Sim 20.

### v4.1 gear (2026-11-08): Weight classes are trades (Playtest Sim 21)
- **Weapons (§5.5):**
  - **Light:** Flurry's second strike comes only if the first hits.
  - **Medium:** *Balanced*, a miss gives you Advantage on your next attack on that foe.
  - **Heavy:** *Weighty* is 2 tokens a strike, or 1 for a planted swing, and a hit knocks the target [OFF-BALANCE].
- **Armor (§12.1):**
  - **Light:** the first attack on you each round is at Disadvantage, and you get one more active defense from Defense Rank 2.
  - **Medium:** a miss on you gives you Advantage on your next attack on that foe.
  - **Heavy:** its value, but the first attack on you each round has Advantage.
- **Aether-tech** rolls at Disadvantage in a Surging scene, instead of losing value.
- **Results:**
  - Offense Callings within about ±6, Defense within ±7–9;
  - what's left is the derived stats (Willpower feeds both health pools; Speed matters little).
  - Full results in Playtest Sim 21.

### v4.2 (2026-11-08): The derived stats, rebuilt (Playtest Sim 22)
- **§2.3:** the derived table now follows three rules: every stat feeds exactly two derived stats; no pair of stats shares a derived stat twice; every stat feeds one pool (Health, Composure, Stamina, Focus) and one sense (Perception, Speed, Stealth, Balance).
- **The cause:** Willpower fed both health pools, and Endurance fed both Composure and Stamina, while Finesse and Awareness fed no pool at all.
- **The new table:**
  - **Health** = Vitality + Fortitude + Intuition;
  - **Composure** = Willpower + Awareness + Endurance;
  - **Stamina** = Might + Reflex + Charm;
  - **Focus** = Logic + Knowledge + Finesse;
  - **Perception** = Awareness + Intuition + Finesse;
  - **Speed** = Reflex + Vitality + Logic;
  - **Stealth** = Knowledge + Charm + Endurance;
  - **Balance** = Might + Fortitude + Willpower.
- **§12.1:** Heavy armor doesn't get the Defense Calling's extra active defenses.
- **The example character** (Part Three) is recalculated.
- **Results:**
  - every Offense Calling within ±5;
  - every Defense Calling within ±5 at T5 and T8, and ±6 at T2;
  - full results in Playtest Sim 22.

### v4.3 (2026-11-08): Pools that count, and Speed (Playtest Sim 23)
- **§2.4:** your Battery is your Stamina or Focus minus fees, with no flat 10 and no Reserve. Heavy loadouts refresh slower (the 50% Rule).
- **§2.3, §5.7:** Speed sets how far a Move takes you (1 space per 5 Speed), is the save against Areas, traps and blasts (the attacker rolls against your Speed), and decides chases.
- **§13.2:** every boss has 2× HP. Its tier is the party's +3 at T1–4, +2 at T5–7 and +1 at T8+.

### v4.4 (2026-11-08): Daily energy (Playtest Sim 23)
The author's design: *"call your pool the daily amount of energy you got… you can swing a sword and defend yourself but casting a spell or using advanced weapon training costs energy."*
- **§2.4:** Stamina and Focus are the day's energy, minus loadout.
  - **Free:** moving, a basic strike, active defenses.
  - **Costs energy:** Techniques, Reactions, workings, a Flurry's second strike, social attacks.
  - **Recovery:** no refresh in a fight. An hour's rest restores a quarter; a night restores all.
  - **Running on empty:** Disadvantage on that pool's rolls.
- **Weapons:** a Flurry's second strike costs 1 Stamina. Medium weapons gain *Parry*. Heavy weapons can't Flurry or Parry.
- **Results and open tuning:** in Playtest Sim 23.

### v4.5 (2026-11-08): Senses at half, lighter armor, and the bow (Playtest Sim 24)
- **§2.3, senses in a roll:** a sense is three stats, so it's used at half. A roll against one must beat its guard, **half the sense + 5**: your **Dodge** (Speed) against Areas, traps and blasts, and your **Footing** (Balance) against shoves. Raw Speed (about 21 at T8) was a wall no Area could climb, which made every School's Area Effect nearly useless and made the one School whose Area works on Composure, Aura, look far too strong.
- **§12.1, Light armor:** no Holding Fee, and **Roll With It** (once a round, 1 Stamina turns a Minor on you into a Graze).
- **§5.7, ranged weapons:**
  - **Under the Bow:** a foe advancing on a shooter across open ground makes an Anxiety check (10 + the weapon's Value) or flinches: half its Move that turn.
  - **Keep Your Distance:** a shooter can leave engagement for 1 Stamina, with no parting strike.
- **Aura's Composure attacks are unchanged.** Once Areas worked, Aura sat at the School average (−2 to 0).

### v4.6 (2026-11-08): The body pays for magical healing
- **§8.2:** a healing working costs the **patient** Stamina (2 for a Minor, 4 for a Major) as well as the healer's Focus. The healed injury becomes a **knitted wound**: its capacity is back, but it still needs its treatment, and a Major or worse to that location tears it open. Magic can't regrow lost parts.
- **§10.2:** the treatment ladder gains the **Knitted** step.
- **Mundane healing** (Medics, kits, surgeons) costs no Stamina and leaves no knitted wound, but it's slow.
- **Vita *Quicken*** and **Medic** text updated to match.
- Not simulated: from here, testing moves to the table.

### v4.7 (2026-11-09): After the first played session (Playtest Sim 25)
Author's rulings:
- **§13.2, foes come prepared:** every foe carries a Mind Anchor: Light for rank-and-file, Medium for leaders and veterans, Heavy for fanatics and bosses. The old v3.9 foe-count table is retired.
- **§5.10, last legs:** a foe looks for a way out only at **a quarter of its Health or Composure**, not at half Composure. Heroes are told when they're on their last legs, and choose for themselves. A leader breaking is now a Fear Shock for their side.
- **§5.4, one reduction per hit:** a hit drops at most one tier, whatever the sources.
- **§5.7, Take your time (Aim):** give up this turn's attack, and your next attack has Advantage (which cancels half cover). An injury, or a full Move into another Zone, spoils it.
- **§10.3, rest restores Health and Composure** (a quarter an hour, all with a night), but never capacity lost to injuries.
- **§10.1, the shakes** hit only those who took a Composure injury, or a Minor or worse.

Clarifications from the session:
- **§5.2, "Any reactions?":** the GM names a hit's tier and pauses before applying it.
- **§5.2, ties and targets:** Speed ties are settled by player choice or Reflex. A declared target that's gone can be swapped, or the action held.
- **§5.7, movement:** a Move crosses one Zone (any Speed) or shifts spaces within one, with an example. Charges and Under the Bow flinches are defined at Zone scale; open ground is defined; diagonals count as adjacent.
- **§5.4:** body injuries shred Stamina, Composure injuries shred Focus. Adrenaline Shock lapses after your next turn.
- **Part Six, social attacks:** they reach 2 Zones; a tie is a stalemate; talk is free.
- **§12.5:** a draught takes a Body beat.
- **Stale text fixed:**
  - §5.1 (basic strikes are free);
  - Step 13's fees and the Clary example (Light gear has no fee; the current Flurry);
  - §5.4's running on empty;
  - *Steady Nerve* (no "Awe").

### v4.8 (2026-11-09): Words aren't weapons (Playtest Sim 26)
Author's rulings:
- **§5.10 / Part Six, two arenas:**
  - Out of a fight, social attacks (Persuade, Intimidate, Command…) wound Composure.
  - In a fight, Composure damage comes only from combat effects: Dread, Shock, Grazes, typed Calling riders and Composure Effects. Talk is free, and a foe on its last legs may take an offer, but words don't wound.
  - "Demoralizing" (a social attack on a Mind beat mid-fight) is retired.
- **§5.2, redirecting:** if your target falls, breaks, flees or surrenders before your turn, you may redirect your whole action, Move included, to any foe you can reach. The round stays simultaneous in spirit.

Fixes from Sim 26:
- **§5.9, death:** only Criticals from failed Adrenaline checks count toward death. Most characters survive one failure. The GM announces dying clocks.
- **§8.1, strikes are basic:** a Bolt and a T1 Strike Effect have no base cost; Effort and Power still do.

### v4.9 (2026-11-09): Nulls are inert to two Powers, not all (author's ruling)
- **§8.3, §9.1:** a Null is **inert to their Pillar's Power and its counterweight**.
  - Grip of those two (help or harm) rolls at the Null's Advantage, and their statuses shake off.
  - **Every other Power reaches them normally**, healing included.
  - **The Power that breaks theirs is +1 tier against them**, as the wheel works for sparks.
- **Retired:**
  - the blanket grip Advantage against Nulls;
  - the Lex exception;
  - the 7+ / half-strength rule for helping a Null.
- **§8.4:** a Faint Null (Hollow 4+) can't be reached by their two inert Powers at all.
- **Kept, as canon:** deaf to the whispers; no fever; charms and relics go dark; Clean Conduit (their rolls never Glitch, and Glitches pass over them).


### v4.10 (2026-11-12): No one-stat builds, talk without wounds (author's rulings, Playtest Sims 25–26)
- **Step 13, §2.4, §12.1: the Doubling Fee.** A stat's first job (weapon, armor, Path, Prop, Anchor) is free; each further job on the same stat costs +1, +2, +3, +4 energy (1, 3, 6, 10 in total), from Stamina for a Body stat and Focus for a Mind stat. Iconic doubles cost 1; everything on one stat costs 10. A flat fee, so Light gear can't dodge it.
- **Appendix D, §2.4: Techniques are paid by what they do.** Strikes, shots, physical defenses and Moves cost Stamina; social attacks, defenses against Composure attacks and clearing a mind status cost Focus. 31 Mind-Calling Techniques that strike or guard bodies now show S. Retires "Stamina or Focus, your choice" (v4.1), which let Mind-built fighters ignore Stamina and Body-built ones ignore Focus.
- **§6.3 (new): Persuasion** *(author's ruling)*. Haggling, bargaining, favors and casual bluffs are a skill check whose **Difficulty is the target's current Composure**, so a social attack first can soften them, at the price of hostility. What you ask sets Advantage or Disadvantage; against orders or duty only pressure works. 7+: yes, and more; 3–6: yes; 0–2: yes, for a price; below 0: no. No Composure damage, no Focus. Social attacks (§6.2) are for hostile talk. §5.10 and Part Six updated to match.
- **Part Six: One voice** *(author's ruling)*. Several people pressuring one target in a round make one attack: one speaks, the others give Advantage. Works both ways. Ends the four-on-one dog-pile.
- **§5.10, last legs** *(author's ruling)*: giving up is about nerve, not Health. A foe looks for a way out when its **Composure** reaches a quarter (written on the card, rounded up), or when it takes a **Major or Critical** and fails a **Nerve check** (d12 + the better of Fortitude or Willpower + Anchor) against its mindset: hireling 14, rank-and-file 11, veteran or leader 8, fanatics and bosses never. The Health quarter is retired.
- **§13.2, foe Mind defense:** the better of the Anchor's stat or Willpower, plus the Anchor's value (Sim 26: Mother Gallow's Charm Anchor did nothing).
- **§5.6, locked tags:** a free action that needs a locked tag costs 1 Stamina (with [BIPED] locked, each Move in a fight costs 1 Stamina).
- **§11.1–11.2, Stars:** a Star no track of yours can take fills a segment of that stat's Growth Bar.
- **Names:** the Intuition Edge *Feint* is now **First Read** (the Clash stance keeps Feint); the Logic Arms rank 1 *Pin* is now **Nail Down** (Mass T3 keeps Pin); the Logic Armor rank 4 *Reckoning* is now **Margin of Error** (a Reckoning is also the canon year). §5.10's list of typed riders drops three Techniques that no longer exist.
- **Worked example:** Clary's Logic fills two jobs (awl and binder), so her Focus energy is 11.

### v5.2 (2026-11-15): Foes are stat cards (author's design)
- **§13.2, rewritten:** a foe is a **Rank** card, **Body** cards (a Body stat, its value and a part: its Health), **Nerve** cards (a Mind stat, its value and a part, with its skilled actions and powers tucked under them: its Composure) and the heroes' **Gear** cards. It attacks and defends like a hero: d12 + the card's value + the gear's. Wounds turn cards face-down (Minor 1, Major 2, Critical 3), and a turned card's stat counts as 1, so every wound weakens it. Aim at any card you can see at Disadvantage. Build a foe by choosing cards or flipping them; more cards make it tougher and give it more tricks.
- **Uncarded stats** use the foe's lowest face-up card of that half (Body or Nerve), so a one-card mook can roll any check (author's ruling).
- **Resolve is now the Nerve cards** (§5.10): Hireling 1, Rank-and-file 2, Veteran or Leader 3; fear turns one card, a Composure injury its tier, a fallen leader all of them. **Sworn** fanatics never break.
- **§5.0** items 6 and 10 updated. Bosses keep Health and Composure until boss cards are tested.
- **The foe deck** (print-and-play): 72 stat cards (each stat at values 3–8), 6 Rank cards and the Sworn card.

### v5.1 (2026-11-14): The Ladder of Being, the Life picks, mortal wounds (author's rulings)
- **§2.1, the V12 scale:** the author's definitions (1 the bare minimum, 3 the everyday villager, 6 world-class mastery, 7–12 the stuff of stories). No stat starts above 6.
- **Part Three, rewritten:** Kingdom (pair stats 5, counterweights 2, the rest 3: 38) → **the Ladder of Being**, six rungs by classic attribute (Order: Strength; Family: Wisdom; Genus: Constitution; Species: Charisma; Variant: Dexterity; Temperament: Intelligence), each stat offered once → **the Life picks**: Upbringing (Defense Calling, armor, tag), Training (Offense Calling, weapon), Power, Second Power, each +1 to four different stats, none above 6. **48 points**, every build; the cap is built in. Cut: the Verb Ring, the Growth Cap check, the Loadout step. Crew Role moved to §14.3a.
- **Part Four, rewritten:** 36 traits written once; six Kingdom ladders (36 Orders, 216 Families: the peoples). The 72 old peoples and their signatures are folded into Families. The *Wager*'s crew recipes need rebuilding (§4.3).
- **§1.4: any stat, if you can say how.** No skill ranks; the method sets the stat and the Difficulty.
- **§5.9, mortal wounds:** dropped by a Critical, the hired and rank-and-file die; heroes, veterans and leaders have 1 round; a hero's **Death's Door** (d12 + any stat you can say how vs 10) makes it 3. **Fanatics have no Resolve** and fight to the death.
- **Orders are build only** (author's ruling after Creation Test 1): the Mammal, Aquatic and Insect hunter Orders were regrouped by build (Bruisers, Runners; Great Fish; Brutes), so hunters take their Reflex or Finesse at Variant. Raccoons are now Small-Kin.
- **Cards (Part Three, Draft):** every starting rule is a card: People, Calling, Power and Gear decks (174 starter cards, print-and-play). A card holds its whole rule, statuses included; once-per-scene abilities are turned sideways when used.
- **Creation Test 2 fixes:** Appendix C lists each School's Bolt (T0); Upbringing armor and Training weapons show their weights, with a melee/ranged table; §4.4 shows the stat each rung raises; the Doubling Fee follows the stat's nature, not the gear's; the second Power's T1 Strike costs 1 Focus (stated in Part Three); last legs rounds down.
- **Quick build (§4.4):** 36 ready-made peoples, one per Order, with the Ladder picked and the stats worked out; a player picks one and goes straight to the Life picks (author's idea, to speed up creation).
- **Growth targets:** villager 36, hero 48, veteran about 60 (one or two stats at 8–9), legend 10+. Growth pacing still to tune.

### v5.0 (2026-11-14): The streamlining pass (author's ruling: "simplify, but still fix the problems")
*Six releases of playtest patches (v4.10–v4.15) each fixed a real problem, and together they piled up exceptions. v5.0 keeps every fix and cuts the machinery.*
- **§5.0 (new): the fight on one page.** If it isn't on that page, nobody needs it to play.
- **Reductions:** one of yours and one of a friend's on each hit. **Cut:** one reduction a round, the ally-extra rule, Pressed hard, Second Wind. *Still fixes:* the healer gets to help (Sim 30), a ganged-up hero isn't left bare (Sim 31); the abilities' own once-per-scene limits stop the stacking (Sim 29).
- **Foes:** every foe but bosses is cards and **Resolve**, and **foes never roll Shocks**: a short table of what costs Resolve. **Cut:** last legs by stake, the Nerve check, foe Shocks by cause, one-Shock-per-type. *Still fixes:* foes quit when they should (Sims 29–30), the leader rule breaks a crew (Sim 30).
- **Shooting a charger:** a Ready. **Cut:** Under the Bow (the check, the flinch, wait them out, one mover per shooter). *Still fixes:* open ground at an archer is dangerous, and one archer can't wall a bridge (Sim 28).
- **The Clash:** d12 + your best stat; the wheel decides Advantage. **Cut:** the stance stat pairs, the −2 fallback, the habit rule (now a GM tip). *Still fixes:* the pick is a real guess (Sim 29), lopsided builds aren't trapped (Sim 30).
- **Spent:** no abilities from that pool, Disadvantage on its attacks and checks, defend normally. **Cut:** rest debt and its cap. *Still fixes:* running dry bites (Sim 31) without a second ledger.
- **Locked tags:** Disadvantage on rolls that need them, and a locked leg moves half a Zone. **Cut:** the energy-doubling and the 1-Stamina Move.
- **Field Treatment** no longer refunds energy (the debt it fixed is gone).
- **One Shock a round** for heroes, whatever the type.
- **§13.4** is now labelled what it is: rulings, not rules to learn.

### v4.15 (2026-11-14): Pressed hard, spent but standing (author's go-ahead, Playtest Sim 31)
- **§1.2, Pressed hard:** a third attacker in a round gives you one more free active defense. *Sim 31: two heroes dropped in one round under four blades each.*
- **§5.9, Spent:** active defenses roll normally; the rest debt is capped at one day's pool; Spent with a locked leg moves half a Zone.
- **§5.4, Second Wind:** restores a once-per-scene trait or Technique, or 1 energy if none is spent.
- **§5.10, Shock:** one Shock of each type a round.
- **§13.2:** cards that give other foes extra actions are always visible.
- **§10.2, Field Treatment:** also gives back 2 energy paid at the Come-Down, or clears 2 rest debt.
- **Clerical:** the shakes never take you below 1; Mend as a reduction costs the patient nothing; carrying by size; a hit on a stabilized downed hero restarts the count; sheets show "max now".

### v4.14 (2026-11-14): Fair stances, helping hands, a second wind (author's go-ahead, Playtest Sim 30)
- **§5.8, the Clash:** you may use **your best stat at −2** in any stance; the same stance on both sides rolls straight; the GM names both stances aloud. *Sim 30: a healer whose strong stats sit in Disengage was "decided before it starts", and a player misread which stance had won.*
- **§5.4: an ally's reduction is extra.** A Mend or Ward from someone else doesn't use your one reduction a round; a hit drops two tiers at most. **Second Wind:** the first Major or worse that lands on you in a scene gives back one spent once-per-scene Technique.
- **§13.2, deck-as-life:** visible cards are public; the GM shows a foe at half Resolve or less.
- **Balanced:** a Graze counts like a miss.
- **Clerical:** a tie at range is a Graze; the grapple line matches [GRAPPLED]; a near miss counts for the shakes. (Zone-scale movement was already in §5.7: any Move crosses one Zone, whatever your Speed.)

### v4.13 (2026-11-13): Stances that bite, foes made of cards (author's rulings, Playtest Sim 29)
- **§5.8, the Clash:** stances now beat stances. Each beats two, loses to two, and is even with one (the wheel **Press → Trick → Disengage → Hold → Feint → Maneuver**); the winning matchup rolls with **Advantage**. Foes have a habit stance on their card. *Sim 29: every fighter picked Press with their best stat, so the secret pick hid nothing.*
- **§13.2, deck-as-life is the default for foes** (bosses excepted): cards about half the Health they'd have had; Minor 2, Major 4, Critical 6 shredded, Traits and Abilities first, Core last; aim at a card at Disadvantage; a lost card's last copy takes its tags. A **Resolve** pile by stake (hireling 2, rank-and-file 4, veteran 6, fanatic 8) replaces Composure and last legs: Grazes and Composure injuries shred it, Bleeding takes 1 a turn, and the last one going puts the foe on its last legs. Worked example: the stoat cutthroat.

### v4.12 (2026-11-13): Foes that quit, one reduction, Spent (author's rulings, Playtest Sim 29)
- **§5.10, last legs:** the **Nerve check is retired.** Giving up runs on Composure alone. Last legs is set by stake: **hireling half, rank-and-file a third, veteran a quarter, fanatic never.** A foe makes a **Shock** when something happens *to it*, and **the cause picks the type** (a bad wound Fear, a throw or trip Rage, a feint Doubt, an ambush Anxiety, a friend down Grief, magic Madness), so no one stat pair guards every foe. **When the leader goes down, hirelings and rank-and-file are on their last legs at once.** *Sim 29: the last two foes fought on two rounds past sense; a veteran with a Medium Anchor could not fail Nerve 8.*
- **§5.4: one reduction a round** (was one per hit). *Sim 29: a light-armored archer turned every Minor into a Graze.* Several heroes hit at once: one injury at a time, each hero's own reduction first.
- **§5.9: Spent.** A pool at 0 means no Techniques, Effort or Reactions from it, and Disadvantage on that pool's rolls, until you rest. A bill bigger than your pool comes off your next rest.
- **Parry** unchanged (one attack a round), with a table tip: let a friend draw it.
- **Clerical:** React Effects use this round's Mind beat if unspent, otherwise next round's; grapple upkeep written down; a tie on a Grab, shove or trip is a Clash; a Painful Lesson needs a natural 1 on a **failed** roll; a field kit makes stabilizing cost 1 token; §13.4 adds the Sim 29 rulings.

### v4.11 (2026-11-12): Wait them out, Bolts that bite, Guard stays sharp (author's rulings, Playtest Sim 27)
- **§5.7, Under the Bow:** a flinch still moves you half the distance; at Zone scale you end in the middle of the next Zone, not stopped at its edge. And **wait them out:** a Move made after the shooter has loosed this round needs no check. *Sim 27: Harrow and Tesh made no attack in five rounds; four of six checks failed and each fail cost the whole Move.*
- **§8.1, the Bolt:** silent (a hidden caster stays hidden), elemental, and a light status by element on any hit (table in §8.1). *Sims 26–27: the bow beat the Bolt, and a Lux spark paid the Doubling Fee for a School she never cast.*
- **§13.4 (new): table rulings** from Sims 25–27 written in: spotting, high ground, body cover, carried loads, Under the Bow edges, Reaction timing, Effects with nothing printed, restoratives, and the talk and nerve edge cases.
- **Playtest Sim 28 fixes** (author's go-ahead): **Under the Bow pins one mover per shooter** a round; **the Doubling Fee curve is flatter** (+1/+1/+2/+2, totals 1/2/4/6); **plate ignores its first-attack Advantage if you didn't Move**; **a React Effect that only helps an ally doesn't use your Reaction** (it still costs Focus and your next Mind beat); the Reaction rules now say what counts as your one attack, that an unfired Ready leaves the Reaction free, and that a Readied basic strike is free. §13.4 adds the Sim 28 table rulings.
- **Names and timing** (author's rulings): **Scar** is now **Painful Lesson** (the natural-1 growth pip); the Saboteur's T7 *Reckoning* is now **Decisive Action** (a Reckoning is the canon year); only an attack on your own turn breaks "while you haven't attacked" (Shield-Kin keeps working through counter-strikes, Readies and intercepts).
- **§5.9, the dying countdown** (author's ruling): at 0 Health you're down with **6 rounds** to live (about half a minute), announced each round. Stabilizing or healing stops it; hits on the downed speed it up (Graze/Minor −1, Major −2, Critical kills). No more Adrenaline checks or getting back up. Zero Composure counts down the same way. §5.1 now says a round is about six seconds.
- **§5.4, §2.4, §10.1: the bill comes at the Come-Down** (author's ruling; the idea goes back to the author's original engine notes). A hit no longer takes energy in the fight: the shred is noted as owed and paid at the Come-Down. Capacity, Adrenaline Shock, Bleed and face-up Major/Critical cards still bite at once.
- **§5.7, Ready:** a Ready may include a 1-space step into reach (it spends your Move), and may **intercept**: "a foe attacks an ally next to me", and you take the attack instead.
- **Step 13, Doubling Fee:** the Path stays a job (author's ruling): powers strain a stat like gear and training do. Balance is the efficient way to build.
- **§1.2, Guard:** unchanged by the author's ruling, and now said plainly: a hit on your Guard is a sure hit, and your armor decides how bad. Heavy armor makes it bearable; leather doesn't.

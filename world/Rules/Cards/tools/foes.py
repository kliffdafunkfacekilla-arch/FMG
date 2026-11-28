import json
BODY={"Might":("arms","It can't wield a Heavy or two-handed weapon."),
"Endurance":("back","It can't charge, carry or grapple."),
"Finesse":("hands","Fine work fails, and it can't Parry."),
"Reflex":("legs, wings or fins","Half Move. A flier falls; a swimmer drifts."),
"Vitality":("blood","It tires: no Flurry, and no doubled beats."),
"Fortitude":("hide","Its natural armor (a hide or shell) loses its value.")}
NERVE={"Willpower":("will","It can't resist a command or a threat: Composure attacks on it have Advantage."),
"Charm":("voice","No orders, no parley, no calling for help."),
"Awareness":("eyes","[BLINDED]."),
"Intuition":("gut","It can be surprised and flanked, and takes no Reactions."),
"Logic":("plan","[ENRAGED]: it goes for the nearest foe."),
"Knowledge":("head","[CONFUSED].")}
cards=[]
for deck,tbl,col in (("Body",BODY,"Health"),("Nerve",NERVE,"Composure")):
    for st,(part,eff) in tbl.items():
        for v in range(3,9):
            body=[f"**{st} {v}** for every roll that uses {st}.",
                  f"**Face-down ({part}):** {st} counts as 1 (or its best other face-up {st} card). {eff}"]
            if deck=="Nerve": body.append("**Tucked here:** ____________ *(a Calling, Power or trait card; it goes when this card turns)*")
            else: body.append("*A body injury turns Body cards: Minor 1, Major 2, Critical 3.*")
            cards.append(dict(deck="Foe",kind=deck,name=f"{st} {v}",type=f"{deck} card · {part} · {col}",body=body,src="§13.2",big=str(v)))
RANKS=[("Mook","1 Body · 1 Nerve · values 3–4 · no Anchor","Out on any Minor or worse."),
("Hireling","2 Body · 1 Nerve · values 3–5 · Light Anchor (+1)","Its leader going down turns all its Nerve cards."),
("Rank-and-file","4 Body · 2 Nerve · values 4–6 · Light Anchor (+1)","The party's equal, one for one. Its leader going down turns all its Nerve cards."),
("Veteran","5 Body · 3 Nerve · values 5–7 · Medium Anchor (+2)","Keeps its nerve when its leader falls."),
("Leader","5 Body · 3 Nerve · values 5–7 · Medium Anchor (+2)","One Nerve card is a **Command** (always visible). When it goes down, its Hirelings and Rank-and-file lose all their Nerve."),
("Monster","6–10 Body · 2 Nerve · values 6–8 · Heavy Anchor (+3)","One Body card per size step past a person. Uses the Gear deck for jaws and hide.")]
for n,a,b in RANKS:
    cards.append(dict(deck="Foe",kind="Rank",name=n,type="Rank card",body=[f"**{a}**",b,"**Wounds:** body injuries turn Body cards, Composure injuries turn Nerve cards (Minor 1, Major 2, Critical 3). **Fear** turns 1 Nerve: a Major on it, a friend beside it drops, fire, magic or a monster.","**No Body cards:** down. **No Nerve cards:** it breaks and runs or yields.","**Aim:** at Disadvantage, a named card turns first."],src="§13.2, §5.10"))
cards.append(dict(deck="Foe",kind="Sworn",name="Sworn",type="Nerve card · fanatic",body=["Fear never turns this foe's Nerve cards, and it **never breaks**: it fights until it's down.","Composure injuries still turn its other Nerve cards and take their tucked tricks. This card is turned last.","*The zealous, the oath-bound, a cornered beast.*"],src="§13.2"))
cards.append(dict(deck="Foe",kind="Command",name="Command",type="Nerve card · leader · always visible",body=["Once a round, as its Mind beat, one ally in earshot takes a free Move or a free strike.","While it's face-up, its side's Hirelings and Rank-and-file keep their nerve.","**When this foe goes down, breaks, flees or yields:** they lose all their Nerve cards.","*Needs a voice: face-down Charm (voice) silences it.*"],src="§13.2, §5.10"))
json.dump(cards,open("foes.json","w"),indent=1,ensure_ascii=False)
print(len(cards))

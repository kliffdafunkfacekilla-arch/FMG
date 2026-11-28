import collections
BODY=["Might","Endurance","Finesse","Reflex","Vitality","Fortitude"]; MIND=["Knowledge","Logic","Awareness","Intuition","Charm","Willpower"]
half=lambda s:"Body" if s in BODY else "Mind"
# pairs (body, mind)
GEAR={"Might":{"W":("Might","Charm"),"A":("Might","Willpower")},
"Endurance":{"W":("Endurance","Awareness"),"A":("Endurance","Intuition")},
"Finesse":{"W":("Finesse","Logic"),"A":("Finesse","Willpower")},
"Reflex":{"W":("Reflex","Willpower"),"A":("Reflex","Awareness")},
"Vitality":{"W":("Vitality","Intuition"),"A":("Vitality","Knowledge")},
"Fortitude":{"W":("Fortitude","Knowledge"),"A":("Fortitude","Charm")},
"Knowledge":{"W":("Endurance","Knowledge"),"A":("Reflex","Knowledge")},
"Logic":{"W":("Reflex","Logic"),"A":("Fortitude","Logic")},
"Awareness":{"W":("Fortitude","Awareness"),"A":("Vitality","Awareness")},
"Intuition":{"W":("Might","Intuition"),"A":("Finesse","Intuition")},
"Charm":{"W":("Finesse","Charm"),"A":("Endurance","Charm")},
"Willpower":{"W":("Vitality","Willpower"),"A":("Might","Willpower")}}
# fix: solver had Might A = Logic and Willpower A = Might; keep solver grid exactly:
GEAR["Might"]["A"]=("Might","Logic")
POW={"Mass":("Might","Knowledge"),"Ordo":("Endurance","Logic"),"Flux":("Finesse","Awareness"),"Motus":("Reflex","Intuition"),"Vita":("Vitality","Charm"),"Nexus":("Fortitude","Willpower"),
"Anumis":("Finesse","Knowledge"),"Ratio":("Vitality","Logic"),"Lux":("Might","Awareness"),"Omen":("Fortitude","Intuition"),"Aura":("Reflex","Charm"),"Lex":("Endurance","Willpower")}
GEN={"L":2,"M":4,"H":6,"R1":4,"R2":6,"Bolt":2,"T1":2,"T2":4,"T3":4}
def price(kind,second=False): return 2+GEN[kind]+(1 if second else 0)
HEROES={
"Harrow":(dict(Might=6,Endurance=2,Finesse=4,Reflex=3,Vitality=4,Fortitude=5,Knowledge=6,Logic=2,Awareness=3,Intuition=5,Charm=4,Willpower=4),
 ["Might","Fortitude","Finesse","Intuition","Charm","Knowledge"],  # trait stats
 [("Maul","H",GEAR["Might"]["W"]),("Breaker R1","R1",GEAR["Might"]["W"]),("Chainmail","M",GEAR["Logic"]["A"]),("Reckoner R1","R1",GEAR["Logic"]["A"]),
  ("Wrangler T1","T1",POW["Mass"]),("Wrangler T2","T2",POW["Mass"]),("Medic T1 (2nd)","T1*",POW["Vita"])]),
"Kestrel":(dict(Might=4,Endurance=3,Finesse=6,Reflex=3,Vitality=4,Fortitude=3,Knowledge=4,Logic=4,Awareness=6,Intuition=3,Charm=4,Willpower=4),
 ["Might","Vitality","Reflex","Awareness","Willpower","Logic"],
 [("Longbow","M",GEAR["Awareness"]["W"]),("Hunter R1","R1",GEAR["Awareness"]["W"]),("Camouflage","L",GEAR["Finesse"]["A"]),("Shade R1","R1",GEAR["Finesse"]["A"]),
  ("Lux Bolt","Bolt",POW["Lux"]),("Lux T1","T1",POW["Lux"]),("Lux T2","T2",POW["Lux"]),("Motus T1 (2nd)","T1*",POW["Motus"])]),
"Tesh":(dict(Might=4,Endurance=4,Finesse=4,Reflex=3,Vitality=3,Fortitude=6,Knowledge=3,Logic=4,Awareness=4,Intuition=5,Charm=2,Willpower=6),
 ["Might","Fortitude","Finesse","Intuition","Willpower","Logic"],
 [("Weighted chain","M",GEAR["Fortitude"]["W"]),("Chain-Fist R1","R1",GEAR["Fortitude"]["W"]),("Reinforced plate","H",GEAR["Willpower"]["A"]),("Penitent R1","R1",GEAR["Willpower"]["A"]),
  ("Vanguard T1","T1",POW["Lex"]),("Vanguard T2","T2",POW["Lex"]),("Sponge T1 (2nd)","T1*",POW["Ordo"])]),
"Wick":(dict(Might=3,Endurance=4,Finesse=4,Reflex=4,Vitality=6,Fortitude=3,Knowledge=4,Logic=3,Awareness=3,Intuition=5,Charm=6,Willpower=3),
 ["Endurance","Vitality","Reflex","Intuition","Charm","Knowledge"],
 [("Thorn-knuckles","L",GEAR["Vitality"]["W"]),("Ravager R1","R1",GEAR["Vitality"]["W"]),("Spirit wards","L",GEAR["Intuition"]["A"]),("Hunch R1","R1",GEAR["Intuition"]["A"]),
  ("Vita Bolt","Bolt",POW["Vita"]),("Vita T1","T1",POW["Vita"]),("Vita T2","T2",POW["Vita"]),("Aura T1 (2nd)","T1*",POW["Aura"])]),
}
for n,(st,traits,cards) in HEROES.items():
    cnt=collections.Counter(traits); total=len(traits)
    for nm,k,(b,m) in cards:
        sec=k.endswith("*"); total+=price(k.rstrip("*"),sec); cnt[b]+=1; cnt[m]+=1
    over={s:f"{cnt[s]}/{st[s]}" for s in cnt if cnt[s]>st[s]}
    print(f"{n}: {len(cards)} paired cards + 6 traits | spent {total}/48 | Body sides {3+len(cards)}, Mind sides {3+len(cards)} | over: {over or 'none'}")

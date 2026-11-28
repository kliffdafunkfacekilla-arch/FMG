import itertools
B=["Might","Endurance","Finesse","Reflex","Vitality","Fortitude"]; M=["Knowledge","Logic","Awareness","Intuition","Charm","Willpower"]
# Powers fixed: Body powers = kingdom pairs (diagonal); Mind powers lead with partner:
PB={("Might","Knowledge"),("Endurance","Logic"),("Finesse","Awareness"),("Reflex","Intuition"),("Vitality","Charm"),("Fortitude","Willpower")}
PM={("Knowledge","Finesse"),("Logic","Vitality"),("Awareness","Might"),("Intuition","Fortitude"),("Charm","Reflex"),("Willpower","Endurance")}
# fiction preference for gear partners (higher = better), W = weapons group, A = armor
pref={
("W","Might"):{"Willpower":3,"Charm":1,"Intuition":1,"Logic":0},("A","Might"):{"Intuition":2,"Logic":1,"Willpower":2,"Charm":0},
("W","Endurance"):{"Awareness":3,"Intuition":1,"Knowledge":1,"Charm":0},("A","Endurance"):{"Knowledge":2,"Intuition":1,"Awareness":1,"Charm":0},
("W","Finesse"):{"Logic":3,"Intuition":2,"Willpower":1,"Charm":1},("A","Finesse"):{"Charm":2,"Intuition":2,"Logic":1,"Willpower":0},
("W","Reflex"):{"Awareness":3,"Logic":1,"Knowledge":0,"Willpower":1},("A","Reflex"):{"Logic":2,"Awareness":2,"Willpower":1,"Knowledge":1},
("W","Vitality"):{"Intuition":3,"Willpower":2,"Awareness":1,"Knowledge":0},("A","Vitality"):{"Willpower":2,"Knowledge":2,"Intuition":1,"Awareness":0},
("W","Fortitude"):{"Charm":1,"Knowledge":1,"Logic":1,"Awareness":1},("A","Fortitude"):{"Knowledge":3,"Logic":1,"Awareness":1,"Charm":0},
("W","Knowledge"):{"Reflex":2,"Finesse":3,"Vitality":0,"Might":1,"Endurance":1,"Fortitude":1},("A","Knowledge"):{"Vitality":1,"Reflex":2,"Endurance":1,"Fortitude":2,"Might":0,"Finesse":1},
("W","Logic"):{"Finesse":3,"Reflex":2,"Might":1,"Fortitude":1,"Vitality":2,"Endurance":0},("A","Logic"):{"Fortitude":3,"Endurance":2,"Might":2,"Reflex":0,"Finesse":0,"Vitality":0},
("W","Awareness"):{"Might":3,"Reflex":2,"Fortitude":2,"Finesse":2,"Vitality":0,"Endurance":1},("A","Awareness"):{"Reflex":2,"Vitality":2,"Endurance":1,"Fortitude":1,"Might":0,"Finesse":1},
("W","Intuition"):{"Reflex":2,"Finesse":2,"Might":2,"Endurance":0,"Fortitude":1,"Vitality":1},("A","Intuition"):{"Endurance":1,"Vitality":2,"Reflex":2,"Fortitude":1,"Finesse":1,"Might":0},
("W","Charm"):{"Reflex":3,"Finesse":3,"Might":1,"Endurance":0,"Vitality":1,"Fortitude":1},("A","Charm"):{"Endurance":1,"Finesse":2,"Reflex":1,"Vitality":2,"Might":0,"Fortitude":0},
("W","Willpower"):{"Might":3,"Endurance":2,"Fortitude":3,"Vitality":1,"Finesse":0,"Reflex":0},("A","Willpower"):{"Endurance":3,"Fortitude":3,"Might":2,"Vitality":1,"Reflex":0,"Finesse":0},
}
used=set(PB)|{(b,m) for m,b in PM}
free={b:[m for m in M if (b,m) not in used] for b in B}
best=None
# choose for each body row 2 of its 4 free cells to be body-led (W,A ordering), rest mind-led
rowopts={b:[(w,a) for w in free[b] for a in free[b] if w!=a] for b in B}
for combo in itertools.product(*[rowopts[b] for b in B]):
    bl=set()
    for b,(w,a) in zip(B,combo): bl|={(b,w),(b,a)}
    # mind-led cells per column
    ml={m:[b for b in B if (b,m) not in used and (b,m) not in bl] for m in M}
    if any(len(v)!=2 for v in ml.values()): continue
    sc=sum(pref[("W",b)].get(w,0)+pref[("A",b)].get(a,0) for b,(w,a) in zip(B,combo))
    mchoice={}
    for m in M:
        x,y=ml[m]; s1=pref[("W",m)][x]+pref[("A",m)][y]; s2=pref[("W",m)][y]+pref[("A",m)][x]
        mchoice[m]=(x,y) if s1>=s2 else (y,x); sc+=max(s1,s2)
    if best is None or sc>best[0]: best=(sc,combo,mchoice)
sc,combo,mc=best
print("score",sc)
for b,(w,a) in zip(B,combo): print(f"{b:10} W:{w:10} A:{a}")
for m,(w,a) in mc.items(): print(f"{m:10} W:{w:10} A:{a}")

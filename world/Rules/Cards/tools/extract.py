import re, json
s=open("/home/claude/rules/BRUTAL_Rulebook_v3.md").read()
def sect(a,b): i=s.index(a); return s[i:s.index(b,i+len(a))]
cards=[]
STAT_NAT={"Might":"Body","Endurance":"Body","Finesse":"Body","Reflex":"Body","Vitality":"Body","Fortitude":"Body","Knowledge":"Mind","Logic":"Mind","Awareness":"Mind","Intuition":"Mind","Charm":"Mind","Willpower":"Mind"}
# --- Kingdom features
kf=sect("**Kingdom features** (every member has them):","### Steps 2–7")
for k,f,e in re.findall(r"\| (Mammal|Reptile|Aquatic|Avian|Insect|Plant) \| \*\*(.+?)\*\* \| (.+?) \|",kf):
    cards.append(dict(deck="People",kind="Kingdom",name=f,type=f"Kingdom feature · {k}",body=[e],src="Part Three, Step 1"))
# --- traits
t=sect("### 4.1 The 36 traits","### 4.2 The six ladders")
lad=sect("### 4.2 The six ladders","### 4.3 Canon")
# kingdom-specific names for genus/species/variant
known={}
for k in ["Mammal","Reptile","Avian","Aquatic","Insect","Plant"]:
    blk=lad[lad.index("#### "+k):]; blk=blk[:blk.index("\n#### ",5)] if "\n#### " in blk[5:] else blk
    for rung in ["Genus","Species","Variant"]:
        m=re.search(r"- \*\*"+rung+r":\*\* (.+)",blk)
        for item in m.group(1).split(" · "):
            item=item.strip()
            mm=re.match(r"\*?\*?(.+?)\*?\*?(?: \((.+?)\))?$",item)
            nm=re.sub(r"\*","",mm.group(1)).strip(); par=mm.group(2)
            key=None
            if par: key=par.split(";")[0].split(",")[0].split(":")[0].strip()
            known.setdefault((rung,key or nm),[]).append(f"{k}: {nm}")
for k in ["Mammal","Reptile","Avian","Aquatic","Insect","Plant"]:
    blk=lad[lad.index("#### "+k):]
    blk=blk[:blk.index("- **Genus")]
    for on,tr in re.findall(r"^\| \*\*(.+?)\*\* \((\w+)",blk,re.M):
        known.setdefault(("Order",tr),[]).append(f"{k}: {on}")
rungs=[("Order (Strength): body plan","Order","**Family"),("**Family (Wisdom): senses**","Family","**Genus"),("**Genus (Constitution)","Genus","**Species"),("**Species (Charisma)","Species","**Variant"),("**Variant (Dexterity)","Variant","**Temperament"),("**Temperament (Intelligence)","Temperament","\n---\n")]
GENUS_BASE="Once per scene, an injury on you drops one tier."
for start,rung,end in rungs:
    i=t.index(start); blk=t[i:t.index(end,i+5)]
    for row in re.findall(r"^\| (\w+) \| \*\*(.+?)\*\*(.*?) \| (.+?) \|(?: (.+?) \|)?$",blk,re.M):
        stat,name,extra,rule,rule2=row
        body=[]
        if rung=="Genus": body=[GENUS_BASE, rule]
        elif rung=="Species": body=["**In a fight:** "+rule,"**Out of a fight:** "+rule2]
        else: body=[rule]
        kn=known.get((rung,name)) or known.get((rung,name.split()[0]))
        cards.append(dict(deck="People",kind="Trait",name={"Runner":"Runner / Wings","Swimmer":"Swimmer / Strider"}.get(name,name),type=f"Trait · {rung} · +{stat}",body=body,known=("Known as — "+"; ".join(kn)) if kn else "",src="§4.1",stat=stat))
# --- Callings rank 1
d=s[s.index("## Appendix D: The Callings"):s.index("## Appendix E")]
for m in re.finditer(r"^### (\w+)\n(.*?)(?=^### |\Z)",d,re.M|re.S):
    stat,blk=m.group(1),m.group(2)
    for cm in re.finditer(r"\*\*(Offense|Defense): (the [\w\-' ]+)\.\*\* \*(.+?)\* (Gear|Armor): (.+?)\n(.*?)(?=\*\*(?:Offense|Defense):|\Z)",blk,re.S):
        side,name,flav,gl,gear,tbl=cm.groups()
        r1=re.search(r"^\| 1 \| (.+?) \| (.+?) \| (.+?) \|$",tbl,re.M)
        a,e,tq=r1.groups()
        cost=re.search(r"\((\d [SF])",tq); 
        body=[ ("**Arms** — " if side=="Offense" else "**Armor** — ")+a, "**Edge** — "+e, "**Technique** — "+tq ]
        if side=="Offense": body.append("*Counts as your one attack; carries Dread of its stat (§D).*")
        else: body.append("*A Reaction (one a round). Rank 2 adds one more active defense a round.*")
        cards.append(dict(deck="Calling",kind=side,name=name[4:].strip().title() if False else name,type=f"{side} Calling · {stat} · Rank 1 (T2)",flavor=flav,body=body,gear=f"{gl}: {gear.strip().rstrip('.')}",src="Appendix D",stat=stat))
# --- Schools
c=s[s.index("## Appendix C: The spark Schools"):s.index("## Appendix D:")]
for m in re.finditer(r"^### (\w+): (\w+) · (\w+) · (\w+) · (\w+) · (\w+)\n(.*?)(?=^### |\Z)",c,re.M|re.S):
    power,school,stat,nat,prime,el,blk=m.groups()
    for row in re.findall(r"^\| ([012]) \| (.+?) \| (.+?) \| (.+?) \|$",blk,re.M):
        tier,nm,dl,wh=row
        nm=re.sub(r"\*\*|\(first School only\)","",nm).strip()
        cost={"0":"free","1":"free (2nd School: 1 F)","2":"1 F"}[tier]
        cards.append(dict(deck="Power",kind="School",name=(f"{power} Bolt" if tier=="0" else nm),type=f"School of {power} · {stat} · {'Bolt (T0)' if tier=='0' else 'T'+tier}",body=[wh],delivery=dl,cost=cost,src="Appendix C",stat=stat,power=power,extra=f"{school} · {prime} · {el}" ))
# --- Pillars
b=s[s.index("## Appendix B: The Null Pillars"):s.index("## Appendix C:")]
wheel={}
for row in re.findall(r"^\| (\w+) \| (\w+) \| (\w+) \| (\w+) \| (\w+) \|$",s[s.index("| Power | Breaks | Broken by |"):s.index("- **Breaking:**")],re.M):
    wheel[row[0]]=row
for m in re.finditer(r"^### (The [\w ]+): blind to (\w+) \((.+?)\) · (\w+)\n(.*?)(?=^### |\Z)",b,re.M|re.S):
    pil,power,what,stat,blk=m.groups()
    w=wheel[power]
    cards.append(dict(deck="Power",kind="Pillar",name=pil,type=f"Null Pillar · blind to {power} · {stat}",body=[f"**Inert to {power} and {w[3]}** (your Power and its counterweight): their grip rolls at your Advantage, and you shake off their statuses at the start of your turn.",f"**Weak to {w[2]}:** its Effects hit you one tier harder.","Every other Power reaches you normally, helpful or harmful. Nulls have no Bolt."],src="§9.1, Appendix B",stat=stat,power=power))
    for row in re.findall(r"^\| ([12]) \| (.+?) \| (.+?) \| (.+?) \|$",blk,re.M):
        tier,nm,dl,wh=row
        cost={"1":"free (2nd Pillar: 1 F)","2":"1 F"}[tier]
        cards.append(dict(deck="Power",kind="PillarFx",name=nm,type=f"{pil} · {stat} · T{tier}",body=[wh],delivery=dl,cost=cost,src="Appendix B",stat=stat,power=power))
# --- Gear
g=s[s.index("### 12.2 The twelve gear groups"):s.index("**Canon notes:**")]
WR={"wL":"**Light (+1, no fee).** **Flurry:** a Body beat makes two strikes against one defense; the second only if the first hits, for 1 Stamina.",
"wM":"**Medium (+2, fee 2).** **Balanced:** after a miss or a Graze, your next attack on that foe has Advantage. **Parry** (melee only): the first melee attack on you each round is at Disadvantage.",
"wH":"**Heavy (+3, fee 3).** **Weighty:** a hit knocks the target [OFF-BALANCE]. Can't Flurry or Parry.",
"aL":"**Light (+1, no fee).** The first attack on you each round is at Disadvantage. **Roll With It:** once a round, 1 Stamina turns a Minor on you into a Graze.",
"aM":"**Medium (+2, fee 2).** When an attack misses you, your next attack on that foe has Advantage.",
"aH":"**Heavy (+3, fee 3).** The first attack on you each round has Advantage, unless you didn't Move this turn. Your Calling's extra active defenses don't apply in it."}
for row in re.findall(r"^\| [A-L] \| (\w+) \| (.+?) \| (.+?) \| (.+?) \|$",g,re.M):
    stat=row[0]
    for slot,item in zip(["Armor","Melee","Ranged"],row[1:]):
        mm=re.match(r"(.+) \(([LMH])\)$",item.strip()); nm,wt=mm.groups()
        body=[WR[("a" if slot=="Armor" else "w")+wt]]
        if slot=="Ranged" and wt=="M": body=[body[0].replace(" **Parry** (melee only): the first melee attack on you each round is at Disadvantage.","")]
        if slot=="Armor": body.append(f"**Defense:** d12 + {stat} + {'123'['LMH'.index(wt)]}. **Guard:** {stat} + {'123'['LMH'.index(wt)]}.")
        else: body.append(f"**Attack:** d12 + {stat} + {'123'['LMH'.index(wt)]}." + (" Reach: two Zones." if slot=="Ranged" else ""))
        cards.append(dict(deck="Gear",kind=slot,name=nm,type=f"{slot} · {stat} · {dict(L='Light',M='Medium',H='Heavy')[wt]}",body=body,src="§12.1–12.2",stat=stat,weight=wt))
DREAD={"Might":"Fear","Endurance":"Grief","Finesse":"Rage","Reflex":"Anxiety","Vitality":"Grief","Fortitude":"Rage","Knowledge":"Madness","Logic":"Doubt","Awareness":"Anxiety","Intuition":"Madness","Charm":"Doubt","Willpower":"Fear"}
for c in cards:
    c["body"]=[re.sub(r"\s*\*\((?:v|wording v|author)[^)]*?\)\*","",p) for p in c["body"]]
    c["body"]=[re.sub(r"\s*\((?:v\d[^)]*)\)","",p) for p in c["body"]]
    if c["kind"]=="Offense":
        c["body"]=[p.replace("carries Dread of its stat (§D)",f"a Major or worse also deals **Dread ({DREAD[c['stat']]})**: a Composure injury one tier lower") for p in c["body"]]
json.dump(cards,open("cards.json","w"),indent=1,ensure_ascii=False)
from collections import Counter
print(len(cards),Counter((c["deck"],c["kind"]) for c in cards))

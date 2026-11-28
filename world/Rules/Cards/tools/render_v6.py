import json, re, html
H=json.load(open("heroes_v6.json"))
BODY=["Might","Endurance","Finesse","Reflex","Vitality","Fortitude"]
COL={"Trait":"#5b7a3a","Weapon (melee)":"#7d4a24","Weapon (ranged)":"#7a6224","Armor":"#6b5130","Offense Calling":"#8a2b22","Defense Calling":"#2b4f7a"}
def col(k): return COL.get(k,"#5e3a7a" if "School" in k else "#3f4650")
def md(t):
    t=html.escape(t,quote=False); t=re.sub(r"\*\*(.+?)\*\*",r"<b>\1</b>",t); return re.sub(r"\*(.+?)\*",r"<i>\1</i>",t)
STATUS={"OFF-BALANCE":"next defense at Disadvantage","WEAKENED":"Disadvantage on Might","SHAKEN":"Disadvantage on Willpower and Charm","BLEEDING":"loses 1 token a turn (foes: see GM)","HIDDEN":"can't be targeted until found"}
cards=[]
for hero,h in H.items():
    st=h["stats"]
    cards.append(dict(hero=hero,name=h["feature"][0],kind="Kingdom feature",text=h["feature"][1],cd="At will",sides=[],cost="free · never turns",push=False,react=False))
    for c in h["cards"]:
        sides=[(s,st[s]) for s in c["pair"]]
        t=c["text"]; m=re.search(r"(Light|Medium|Heavy) \+(\d)",t)
        nums=""
        if m and c["kind"].startswith(("Weapon","Armor")):
            v=int(m.group(2)); word="Attack" if c["kind"].startswith("Weapon") else "Defense"
            nums=" · ".join(f"{s} side: d12+{n+v}"+(f" (Guard {n+v})" if word=="Defense" else "") for s,n in sides)
            nums=f"**{word}:** "+nums
        tt=t.replace("not a Reaction","").replace("doesn't use your Reaction","")
        react=bool(re.search(r"a Reaction|uses your Reaction|\bReact\b",tt))
        cards.append(dict(hero=hero,name=c["name"],kind=c["kind"],text=t,cd=c["cd"],sides=sides,cost=c["cost"],nums=nums,push=c["cd"] in("Round","Scene"),react=react))
def card(c):
    sd="".join(f"<div class='sd {'b' if s in BODY else 'm'}'>☐ {'Body' if s in BODY else 'Mind'} side: <b>{s} {n}</b></div>" for s,n in c["sides"])
    chips=[c["cd"]]+(["Reaction"] if c["react"] else [])+(["can pay a Push"] if c["push"] else [])
    tags=[t for t in re.findall(r"\[([A-Z\-]+)\]",c["text"]) if t in STATUS]
    gl="".join(f"<div class='gl'><b>[{t}]</b> {STATUS[t]}</div>" for t in dict.fromkeys(tags))
    n=len(c["text"])+len(c.get("nums",""))
    fs=8.4 if n<200 else 7.6 if n<300 else 6.9 if n<400 else 6.3
    return f"""<div class='card' style='--c:{col(c["kind"])}'><div class='hd'><div class='deck'>{c['hero'].upper()} · {html.escape(c['kind'])}</div><div class='nm'>{md(c['name'])}</div></div>
<div class='chips'>{''.join(f"<span class='chip'>{x}</span>" for x in chips)}</div>
<div class='bd' style='font-size:{fs}pt'><p>{md(c['text'])}</p>{('<p>'+md(c['nums'])+'</p>') if c.get('nums') else ''}{gl}</div>
{sd}<div class='ft'><span>{html.escape(c['cost'])}</span><span>v6 · Sim 34</span></div></div>"""
css="""@page{size:Letter;margin:0}*{box-sizing:border-box}body{margin:0;font-family:Georgia,serif;color:#1d1a16}
.page{width:8.5in;height:11in;padding:.5in;display:grid;grid-template-columns:repeat(3,2.5in);grid-template-rows:repeat(3,3.5in);page-break-after:always}
.card{width:2.5in;height:3.5in;border:.6pt dashed #999;padding:.09in;display:flex;flex-direction:column;overflow:hidden;background:#fbf8f2}
.hd{background:var(--c);color:#fff;border-radius:4px;padding:3px 6px 4px}.deck{font-size:5.4pt;letter-spacing:1px;opacity:.85}.nm{font-size:10.5pt;font-weight:bold;line-height:1.1}
.chips{margin:3px 0 0;display:flex;gap:3px;flex-wrap:wrap}.chip{border:1px solid var(--c);color:var(--c);border-radius:8px;font-size:6.2pt;padding:0 5px;font-weight:bold}
.bd{flex:1;padding:3px 1px 0;line-height:1.22;overflow:hidden}.bd p{margin:0 0 3px}.gl{font-size:.82em;background:#efe8dc;border-radius:3px;padding:1px 3px;margin-top:2px}
.sd{font-size:7pt;border-top:.6pt solid #c9bfb2;padding:2px 2px}.sd.b{background:#f3e6e2}.sd.m{background:#e4e6f3}
.ft{display:flex;justify-content:space-between;font-size:5pt;color:#8a8078;border-top:.6pt solid var(--c);margin-top:2px;padding-top:1px}"""
pages=[]; 
for hero in H:
    hc=[c for c in cards if c["hero"]==hero]
    for i in range(0,len(hc),9): pages.append(hc[i:i+9])
out=f"<!doctype html><html><head><meta charset='utf-8'><title>B.R.U.T.A.L. v6 Hero Decks</title><style>{css}</style></head><body>"+"".join("<div class='page'>"+"".join(card(c) for c in p)+"</div>" for p in pages)+"</body></html>"
open("BRUTAL_v6_Hero_Decks.html","w").write(out)
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(); pg.goto("file:///home/claude/sim34/cards/BRUTAL_v6_Hero_Decks.html")
    print("overflow",pg.evaluate("()=>[...document.querySelectorAll('.bd')].filter(e=>e.scrollHeight>e.clientHeight+1).length"))
    pg.pdf(path="BRUTAL_v6_Hero_Decks.pdf",width="8.5in",height="11in",print_background=True); b.close()
print(len(cards),"cards",len(pages),"pages")

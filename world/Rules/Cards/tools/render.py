import json, re, html
import sys
SRC = sys.argv[1] if len(sys.argv)>1 else "/home/claude/cards/cards.json"
OUT = sys.argv[2] if len(sys.argv)>2 else "/home/claude/cards/BRUTAL_Starter_Cards_v5.1"
TITLE = sys.argv[3] if len(sys.argv)>3 else "B.R.U.T.A.L. Starter Cards v5.1"
cards = json.load(open(SRC))
_rb = open("/home/claude/rules/BRUTAL_Rulebook_v3.md").read()
_a = _rb[_rb.index("## Appendix A: Status tags"):_rb.index("## Appendix B:")]
STATUS = {}
for tags, eff in re.findall(r"^\| \*\*(.+?)\*\* \| (.+?) \|$", _a, re.M):
    for t in tags.split(" / "): STATUS[t.strip()] = eff
DELIV = {"Ranged":"Ranged: two Zones.","Touch":"Touch: an adjacent space; may use your Body beat.","React":"React: cast out of turn (this round's Mind beat if unspent, else next round's).","Self":"Self.","Ally":"Ally: one ally in reach.","Area":"Area: up to 3 creatures, one roll each.","Passive":"Passive: always on."}

COL = {  # header colour per deck/kind
    ("People", "Kingdom"): "#3d5a2a", ("People", "Trait"): "#5b7a3a",
    ("Calling", "Offense"): "#8a2b22", ("Calling", "Defense"): "#2b4f7a",
    ("Power", "School"): "#5e3a7a", ("Power", "Pillar"): "#3f4650", ("Power", "PillarFx"): "#59606b",
    ("Gear", "Armor"): "#6b5130", ("Foe","Body"): "#7a1f1f", ("Foe","Nerve"): "#2f2a6b", ("Foe","Rank"): "#222", ("Foe","Sworn"): "#4a0d0d", ("Foe","Command"): "#5a4a10", ("Gear", "Melee"): "#7d4a24", ("Gear", "Ranged"): "#7a6224",
}
DECK = {"Foe": "FOE", "People": "PEOPLE", "Calling": "CALLING", "Power": "POWER", "Gear": "GEAR"}

def md(t):
    t = html.escape(t, quote=False)
    t = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", t)
    t = re.sub(r"\*(.+?)\*", r"<i>\1</i>", t)
    return t

def card(c):
    col = COL[(c["deck"], c["kind"])]
    paras = list(c["body"])
    if c["deck"] == "Power" and c["kind"] != "Pillar":
        d = c.get("delivery","")
        paras.append(f"*Cast: your Mind beat. {DELIV.get(d,'')} Roll d12 + {c['stat']} + Effort (aim) against the target's defense. Effort + Power can't exceed your tier.*")
    tags = []
    for t in re.findall(r"\[([A-Z\-]+)\]", " ".join(paras)):
        if t in STATUS and t not in tags: tags.append(t)
    gl = "".join(f"<div class='gl'><b>[{t}]</b> {md(STATUS[t])}</div>" for t in tags)
    body = "".join(f"<p>{md(p)}</p>" for p in paras) + gl
    n = sum(len(p) for p in paras) + sum(len(STATUS[t])+10 for t in tags) + len(c.get("known", "")) + len(c.get("flavor", "")) + len(c.get("gear", ""))
    fs = 9.0 if n < 170 else 8.2 if n < 260 else 7.6 if n < 330 else 7.0 if n < 430 else 6.4 if n < 560 else 5.9
    chips = []
    if c.get("delivery"): chips.append(c["delivery"])
    if c.get("cost"): chips.append("Cost: " + c["cost"])
    chip = "".join(f'<span class="chip">{html.escape(x)}</span>' for x in chips)
    flav = f'<div class="flav">{md(c["flavor"])}</div>' if c.get("flavor") else ""
    extra = f'<div class="flav">{html.escape(c["extra"])}</div>' if c.get("extra") else ""
    foot = c.get("known") or c.get("gear") or ""
    stat = c.get("stat", "")
    return f'''<div class="card" style="--c:{col}">
  <div class="hd">{('<div class="big">'+c['big']+'</div>') if c.get('big') else ''}<div class="deck">{DECK[c["deck"]]}</div><div class="nm">{md(c["name"])}</div><div class="ty">{md(c["type"])}</div></div>
  {('<div class="chips">'+chip+'</div>') if chip else ''}
  <div class="bd" style="font-size:{fs}pt">{flav}{extra}{body}</div>
  {f'<div class="kn">{md(foot)}</div>' if foot else ''}
  <div class="ft"><span>{html.escape(c["src"])}</span><span>B.R.U.T.A.L. {"v5.2" if c["deck"]=="Foe" else "v5.1"}</span></div>
</div>'''

order = [("Foe","Rank"),("Foe","Sworn"),("Foe","Command"),("Foe","Body"),("Foe","Nerve"),("People","Kingdom")]
if False: order = [("People","Kingdom"),("People","Trait"),("Calling","Offense"),("Calling","Defense"),("Gear","Armor"),("Gear","Melee"),("Gear","Ranged")]
order = [o for o in order if any((c["deck"],c["kind"])==o for c in cards)] if cards[0]["deck"]=="Foe" else [("People","Kingdom"),("People","Trait"),("Calling","Offense"),("Calling","Defense"),("Gear","Armor"),("Gear","Melee"),("Gear","Ranged")]
seq = []
for o in order: seq += [c for c in cards if (c["deck"], c["kind"]) == o]
# Powers: each School's 3 cards together; each Pillar's identity + effects together
seq += [c for c in cards if c["kind"] == "School"]
for p in [c for c in cards if c["kind"] == "Pillar"]:
    seq.append(p); seq += [c for c in cards if c["kind"] == "PillarFx" and c["power"] == p["power"]]
assert len(seq) == len(cards)

pages = [seq[i:i+9] for i in range(0, len(seq), 9)]
css = """
@page { size: Letter; margin: 0; }
* { box-sizing: border-box; }
body { margin:0; font-family: Georgia, serif; color:#1d1a16; }
.page { width:8.5in; height:11in; padding:0.5in 0.5in; display:grid; grid-template-columns:repeat(3,2.5in); grid-template-rows:repeat(3,3.5in); page-break-after:always; }
.card { width:2.5in; height:3.5in; border:0.6pt dashed #999; padding:0.09in; display:flex; flex-direction:column; overflow:hidden; background:#fbf8f2; }
.hd { background:var(--c); color:#fff; border-radius:4px; padding:3px 6px 4px; }
.big { float:right; font-size:24pt; font-weight:bold; line-height:1; margin-top:2px; }
.deck { font-size:5.6pt; letter-spacing:2px; opacity:.8; }
.nm { font-size:11pt; font-weight:bold; line-height:1.1; }
.ty { font-size:6.4pt; opacity:.92; margin-top:1px; }
.chips { margin:3px 0 0; display:flex; gap:3px; flex-wrap:wrap; }
.chip { border:1px solid var(--c); color:var(--c); border-radius:8px; font-size:6.3pt; padding:0 5px; font-weight:bold; }
.bd { flex:1; padding:3px 1px 0; line-height:1.22; overflow:hidden; }
.bd p { margin:0 0 3px; }
.gl { font-size:0.82em; color:#3a322c; background:#efe8dc; border-radius:3px; padding:1px 3px; margin-top:2px; }
.flav { font-style:italic; color:#5a5048; margin-bottom:3px; }
.kn { font-size:5.6pt; color:#5a5048; border-top:0.6pt solid #c9bfb2; padding-top:2px; line-height:1.15; }
.ft { display:flex; justify-content:space-between; font-size:5pt; color:#8a8078; border-top:0.6pt solid var(--c); margin-top:2px; padding-top:1px; }
"""
out = f"<!doctype html><html><head><meta charset='utf-8'><title>{TITLE}</title><style>{css}</style></head><body>"
for pg in pages:
    out += "<div class='page'>" + "".join(card(c) for c in pg) + "</div>"
out += "</body></html>"
open(OUT+".html", "w").write(out)

from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b = pw.chromium.launch(); p = b.new_page()
    p.goto("file://"+OUT+".html")
    # overflow check
    over = p.evaluate("""() => [...document.querySelectorAll('.bd')].map((e,i)=>[i,e.scrollHeight-e.clientHeight]).filter(x=>x[1]>1)""")
    print("overflow:", over)
    p.pdf(path=OUT+".pdf", width="8.5in", height="11in", print_background=True)
    b.close()
print(len(pages), "pages")

import random, sys, json, os
# usage: python3 dice.py "label" n [adv|dis]   -> appends to roll log
st = os.path.join(os.path.dirname(__file__), 'rolls.log')
label = sys.argv[1]; n = int(sys.argv[2]) if len(sys.argv) > 2 else 1; mode = sys.argv[3] if len(sys.argv) > 3 else ''
out = []
for _ in range(n):
    a, b = random.randint(1, 12), random.randint(1, 12)
    out.append(max(a, b) if mode == 'adv' else min(a, b) if mode == 'dis' else a)
    if mode: out[-1] = f"{out[-1]} ({a},{b})"
line = f"{label}: {out}"
open(st, 'a').write(line + '\n'); print(line)

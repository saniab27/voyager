"""Produce reproducible candidate boards without publishing solutions."""
import argparse, json, random
from collections import defaultdict
from itertools import product
from pathlib import Path

PUBLIC = Path(__file__).resolve().parents[1] / 'public'
source = (PUBLIC/'places.js').read_text()
VERSION = json.loads(source.split(' = ',1)[1].split(';',1)[0])
PLACES = json.loads(source.split('const records = ')[1].strip().rstrip(';'))
WORDS = [record[5] for record in PLACES]
SIZES = [(5,4),(8,7),(7,6),(6,6),(7,7)]

def edges(w,h):
    return [list(range(1,w+1)), list(range(w,w*h+1,w)),
            list(range(w*(h-1)+1,w*h+1)), list(range(1,w*h,w))]

def familiar_loops(w,h):
    vocabulary = sorted({r[5] for r in PLACES if r[6] == 0})
    across = [s for s in vocabulary if len(s)==w]
    down = defaultdict(list)
    for s in vocabulary:
        if len(s)==h:
            down[s[0]+s[-1]].append(s)
    for t,b in product(across,repeat=2):
        if t==b:
            continue
        for r,l in product(down[t[-1]+b[-1]],down[t[0]+b[0]]):
            if len({t,r,b,l})==4:
                yield t,r,b,l

def generate(w,h,seed):
    rng = random.Random(seed)
    sides = edges(w,h)
    groups = defaultdict(list)
    for loop in familiar_loops(w,h):
        for i in (0,1):
            j = i+2
            for a,b in product(range(1,len(loop[i])-1),range(1,len(loop[j])-1)):
                clues = ((sides[i][a],loop[i][a]),(sides[j][b],loop[j][b]))
                groups[clues].append(loop)
    choices = list(groups)
    rng.shuffle(choices)
    for clues in sorted(choices,key=lambda c: -len(groups[c])):
        yield dict(width=w,height=h,version=VERSION,generator=1,seed=seed,
                   fixed=dict(clues),example=rng.choice(groups[clues]),familiar=len(groups[clues]))

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--seed',type=int,default=20261225)
    parser.add_argument('--count',type=int,default=10)
    args = parser.parse_args()
    from itertools import islice
    print(json.dumps([p for size in SIZES for p in islice(generate(*size,args.seed),args.count)],indent=2))

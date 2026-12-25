"""Build an additional edition without modifying any published date."""
from collections import Counter
from itertools import combinations, product
import json, random
from multiprocessing import Pool
from generate import PUBLIC, SIZES, VERSION, edges, familiar_loops, generate
from solve import solve, review

SEED = 20270209
ROOT = PUBLIC.parent

def signature(board):
    return board['width'],board['height'],tuple(sorted((int(k),v) for k,v in board['fixed'].items()))

def compact():
    groups = Counter()
    for loop in familiar_loops(5,4):
        sides = [list(zip(cells,word))[1:-1] for cells,word in zip(edges(5,4),loop)]
        for a,b in combinations(sides,2):
            groups.update(product(a,b))
    for clues,count in groups.items():
        if count>=3:
            yield dict(width=5,height=4,fixed=dict(clues),version=VERSION)

def candidates(previous):
    used = {signature(p) for p in previous}
    rng = random.Random(SEED)
    for size in SIZES:
        pool = compact() if size==(5,4) else generate(*size,SEED)
        pool = [b for b in pool if signature(b) not in used and b.get('familiar',10)>=8]
        rng.shuffle(pool)
        count = 0
        for board in pool:
            familiar = solve(board,0)
            if min(familiar['openings'])<2:
                continue
            yield board
            count += 1
            if count==22:
                break

def choose(previous,reports):
    seen = {frozenset(solve(p,0)['best']) for p in previous}
    rows = []
    for report in reports:
        if not report['passed']:
            continue
        board=report['board']
        familiar = frozenset(report['tiers'][0]['best'])
        if familiar in seen:
            continue
        seen.add(familiar)
        rows.append({k:board[k] for k in ('width','height','fixed','version')} |
                    {'best':report['tiers'][2]['best']})
    # Prefer the most plentiful size, with different dimensions on adjacent dates.
    result=[]
    last=previous[-1]
    while rows:
        size=lambda b:(b['width'],b['height'])
        counts=Counter(map(size,rows))
        choices=[b for b in rows if size(b)!=size(last)]
        if not choices:
            break
        last=max(choices,key=lambda b:counts[size(b)])
        rows.remove(last)
        result.append(dict(last,id=f'v2-{len(result)+1}'))
    return result

if __name__=='__main__':
    previous=json.loads((ROOT/'edition-v1.json').read_text())
    with Pool(3) as workers:
        reports=workers.map(review,candidates(previous),chunksize=1)
    selected=choose(previous,reports)
    print(len(selected),Counter((p['width'],p['height']) for p in selected))
    path=ROOT/'edition-v2.json'
    data=json.dumps(selected,indent=2)+'\n'
    if path.exists():
        if path.read_text()!=data:
            raise ValueError('The stored edition differs. Publish changes under a new version.')
    else:
        path.write_text(data)

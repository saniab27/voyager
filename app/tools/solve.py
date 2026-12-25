"""Exact offline scoring and editorial report. No browser dependencies."""
from collections import Counter, defaultdict
from functools import lru_cache
from math import asin, cos, radians, sin, sqrt
from generate import PLACES, edges

def solve(board, tier=2, records=PLACES):
    words = [p[5] for p in records]
    clues = {int(k):v for k,v in board['fixed'].items()}
    pools = []
    for side in edges(board['width'],board['height']):
        locks = [(j,clues[cell]) for j,cell in enumerate(side) if cell in clues]
        pools.append([i for i,p in enumerate(records) if p[6]<=tier and len(words[i])==len(side)
                      and all(words[i][j]==ch for j,ch in locks)])
    # Transposition exchanges top/left and bottom/right, preserving the loop.
    transpose = len(pools[0])*len(pools[2]) > len(pools[1])*len(pools[3])
    if transpose:
        pools.reverse()
    top,right,bottom,left = pools
    def groups(pool):
        by_pair = defaultdict(list)
        for i in pool:
            by_pair[words[i][0]+words[i][-1]].append(i)
        return by_pair
    rs,ls = groups(right),groups(left)
    coords = [(radians(p[2]),radians(p[3])) for p in records]
    @lru_cache(maxsize=300000)
    def distance(i,j):
        a,b = coords[i]
        c,d = coords[j]
        h = sin((a-c)/2)**2+cos(a)*cos(c)*sin((b-d)/2)**2
        return 12742*asin(min(1,sqrt(h)))

    best, answer, routes, spellings = -1, None, 0, 0
    viable = [set() for _ in pools]
    seen = set()
    for t in top:
        x = words[t]
        for b in bottom:
            y = words[b]
            if x==y:
                continue
            rights = rs[x[-1]+y[-1]]
            lefts = ls[x[0]+y[0]]
            if not rights or not lefts:
                continue
            blocked = {x,y}
            rights = [r for r in rights if words[r] not in blocked]
            lefts = [l for l in lefts if words[l] not in blocked]
            if not rights or not lefts:
                continue
            rc,lc = Counter(words[r] for r in rights),Counter(words[l] for l in lefts)
            combinations = len(rc)*len(lc)-len(rc.keys() & lc.keys())
            if not combinations:
                continue
            if (x,y) not in seen:
                seen.add((x,y))
                spellings += combinations
                viable[0].add(x)
                viable[2].add(y)
                viable[1].update(rc.keys()-lc.keys() if len(lc)==1 else rc)
                viable[3].update(lc.keys()-rc.keys() if len(rc)==1 else lc)
            # Only the strongest left leg for each distinct spelling can win.
            options = {}
            for l in lefts:
                cost = distance(t,l)+distance(b,l)
                if words[l] not in options or cost>options[words[l]][0]:
                    options[words[l]] = (cost,l)
            leaders = sorted(options.values(),reverse=True)[:2]
            for r in rights:
                count = len(lefts)-lc[words[r]]
                if not count:
                    continue
                routes += count
                cost,l = leaders[words[leaders[0][1]]==words[r]]
                score = cost+distance(t,r)+distance(b,r)
                if score>best:
                    best,answer = score,[t,r,b,l]
    distance.cache_clear()
    openings = [len(s) for s in viable]
    dead = [len({words[i] for i in pool})-n for pool,n in zip(pools,openings)]
    if transpose:
        openings.reverse()
        dead.reverse()
        if answer:
            answer.reverse()
    return dict(routes=routes,spellings=spellings,openings=openings,deadEnds=dead,
                score=max(best,0),best=[records[i][4] for i in answer] if answer else [])

def review(board):
    familiar,moderate,all_places = [solve(board,t) for t in range(3)]
    ratio = moderate['score']/all_places['score'] if all_places['score'] else 0
    passed = (familiar['spellings']>=3 and moderate['spellings']>=10
              and min(moderate['openings'])>=3 and ratio>=.75)
    return dict(board=board,tiers=[familiar,moderate,all_places],ratio=ratio,passed=passed)

from itertools import product
from math import acos, cos, radians, sin
import unittest
from generate import edges
from solve import solve

def exhaustive(board,records):
    best = -1
    count = 0
    spellings = set()
    sides = edges(board['width'],board['height'])
    for trip in product(records,repeat=4):
        words = tuple(p[5] for p in trip)
        if len(set(words))<4:
            continue
        letters = dict(board['fixed'])
        if any(len(side)!=len(word) or any(letters.setdefault(i,c)!=c for i,c in zip(side,word))
               for word,side in zip(words,sides)):
            continue
        count += 1
        spellings.add(words)
        score = 0
        for first,second in zip(trip,trip[1:]+trip[:1]):
            a,b,c,d = map(radians,first[2:4]+second[2:4])
            score += 6371*acos(min(1,sin(a)*sin(c)+cos(a)*cos(c)*cos(b-d)))
        best = max(best,score)
    return count,len(spellings),best

class SolverTests(unittest.TestCase):
    def test_exhaustive(self):
        for w,h,words,fixed in [
            (4,4,'abba abba axxa atta anna anna abba',{}),
            (5,4,'ghana asia malta guam guam alpha pasta',{10:'s',6:'u'}),
            (5,4,'spain nysa aruba soka soka spain',{3:'a',15:'s'})]:
            records = [[s,'city',i*5,i*9,str(i),s,0] for i,s in enumerate(words.split())]
            records.append([*records[-1][:4],'tie',records[-1][5],0])
            board = dict(width=w,height=h,fixed=fixed)
            expected = exhaustive(board,records)
            result = solve(board,records=records)
            self.assertGreater(expected[0],0)
            self.assertEqual(expected[:2],(result['routes'],result['spellings']))
            self.assertAlmostEqual(expected[2],result['score'],places=5)

    def test_demo(self):
        result = solve(dict(width=5,height=4,fixed={3:'a',15:'s'}))
        self.assertEqual(result['routes'],1073115)
        self.assertEqual(round(result['score']),76844)

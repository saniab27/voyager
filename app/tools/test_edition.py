"""Fast acceptance checks for the published data, independent of the generator."""
import json
import unittest
from math import asin, cos, radians, sin, sqrt
from generate import PUBLIC, PLACES, VERSION
from solve import solve

PLACES_BY_ID = {record[4]:record for record in PLACES}

def score(ids):
    total = 0
    for i,uid in enumerate(ids):
        a,b = map(radians,PLACES_BY_ID[uid][2:4])
        c,d = map(radians,PLACES_BY_ID[ids[i-1]][2:4])
        h = sin((a-c)/2)**2 + cos(a)*cos(c)*sin((b-d)/2)**2
        total += 12742*asin(sqrt(min(1,h)))
    return total

class EditionTests(unittest.TestCase):
    def test_playability(self):
        prior = set()
        for edition in (1,2):
            boards = json.loads((PUBLIC.parent/f'edition-v{edition}.json').read_text())
            for board in boards:
                with self.subTest(board=board['id']):
                    self.assertEqual(board['version'],VERSION)
                    familiar = solve(board,0)
                    moderate = solve(board,1)
                    self.assertGreaterEqual(familiar['spellings'],3)
                    self.assertGreaterEqual(moderate['spellings'],10)
                    self.assertGreaterEqual(min(moderate['openings']),3)
                    optimum = score(board['best'])
                    self.assertGreaterEqual(moderate['score'],.75*optimum)
                    self.assertLessEqual(moderate['score'],optimum+1e-6)
                    key = frozenset(familiar['best'])
                    if edition==2:
                        self.assertGreaterEqual(min(familiar['openings']),2)
                        self.assertNotIn(key,prior)
                    prior.add(key)

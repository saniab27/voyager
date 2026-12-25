import unittest
from itertools import islice
from generate import generate, SIZES, edges, familiar_loops

class GenerationTests(unittest.TestCase):
    def test_seeded_boards(self):
        for size in SIZES:
            one = list(islice(generate(*size,42),10))
            self.assertEqual(one,list(islice(generate(*size,42),10)))
            self.assertEqual(len(one),10)
            for board in one:
                letters = {}
                self.assertEqual(len(set(board['example'])),4)
                for side,word in zip(edges(*size),board['example']):
                    for cell,ch in zip(side,word,strict=True):
                        self.assertEqual(letters.setdefault(cell,ch),ch)
                self.assertEqual(len(board['fixed']),2)
                for cell,ch in board['fixed'].items():
                    self.assertEqual(letters[cell],ch)
                    self.assertEqual(sum(cell in side for side in edges(*size)),1)

    def test_example(self):
        self.assertIn(('ghana','asia','malta','guam'),familiar_loops(5,4))

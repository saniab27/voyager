"""Write review reports for a fixture and a reproducible batch of candidates."""
import json, random, sys
from multiprocessing import Pool
from pathlib import Path
from generate import SIZES, generate, PUBLIC
from solve import review

def batch(seed):
    yield json.loads((PUBLIC/'puzzles.js').read_text().split('=',1)[1].strip()[:-1])[0]
    for size in SIZES:
        candidates = [b for b in generate(*size,seed) if b['familiar']>=3]
        rng = random.Random(seed)
        rng.shuffle(candidates)
        yield from candidates[:16]

if __name__ == '__main__':
    with Pool(3) as workers, Path(sys.argv[1]).open('x') as out:
        for report in workers.imap(review,batch(20261225)):
            print(json.dumps(report,separators=(',',':')),file=out,flush=True)

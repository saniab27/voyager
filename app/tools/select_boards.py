"""Build this edition from reviewed rows in screen.py's deterministic report."""
from pathlib import Path
import json,sys
from generate import PUBLIC,VERSION

# Rows alternate sizes. Keep the A/S tutorial separate.
SELECTION = [
    [43,62,75,22,9], [38,49,65,21,2], [37,56,74,18,4],
    [41,51,76,17,3], [36,52,70,19,14], [32,50,71,26,1],
    [45,61,64,24,10], [47,60,79,30,15], [44,63,67,31,12],
    [40,48,68,23,13]
]

def select(reports):
    boards = []
    for row in SELECTION:
        for i in row:
            r = reports[i]
            b = r['board']
            assert r['passed'] and b['version']==VERSION
            assert not boards or (b['width'],b['height'])!=(boards[-1]['width'],boards[-1]['height'])
            boards.append(dict(id=f'v1-{i}',width=b['width'],height=b['height'],
                               fixed=b['fixed'],version=VERSION,best=r['tiers'][2]['best']))
    assert len({(b['width'],b['height'],tuple(sorted(b['fixed'].items()))) for b in boards})==len(boards)
    return boards

if __name__=='__main__':
    boards = select([json.loads(line) for line in Path(sys.argv[1]).read_text().splitlines()])
    target = PUBLIC.parent/'edition-v1.json'
    text = json.dumps(boards,indent=2)+'\n'
    if target.exists() and target.read_text()!=text:
        raise ValueError('Edition already exists. Create a new version.')
    target.write_text(text)

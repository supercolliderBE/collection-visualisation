import json, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from history import LANES, G, L
root = sys.argv[1]
recs = json.load(open(root + '/records.json'))
have = {}
for r in recs:
    for a in str(r['artists']).split('|'):
        if a: have.setdefault(a, set()).add(r['n'])
ids = {x['id'] for x in G}
bad = []
for x in G:
    seen = []
    for a in x['artists']:
        if a not in have: bad.append((x['id'], a))
        elif a not in seen: seen.append(a)
    x['artists'] = seen
    x['records'] = len(set().union(*[have[a] for a in seen])) if seen else 0
for f, t, n in L:
    assert f in ids and t in ids, (f, t)
assert len({x['id'] for x in G}) == len(G)
lanes = {k for k, _ in LANES}; assert all(x['lane'] in lanes for x in G)
if bad: print('NOT IN COLLECTION:', bad)
json.dump({'lanes': [{'id': k, 'name': n} for k, n in LANES], 'genres': G,
           'links': [{'source': f, 'target': t, 'note': n} for f, t, n in L]},
          open(root + '/history.json', 'w'), ensure_ascii=False, indent=0)
placed = set(a for x in G for a in x['artists'])
print(len(G), 'genres,', len(L), 'links,', len(placed), 'collection artists placed of', len(have))
from collections import Counter
deg = Counter([f for f, t, n in L] + [t for f, t, n in L])
print('unlinked:', [x['id'] for x in G if deg[x['id']] == 0])

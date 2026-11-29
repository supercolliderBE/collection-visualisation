import json, sys, re
sys.path.insert(0, sys.argv[1])
from curated import OUTSIDE, COLLAB, SAME, INFL, OUT_GENRES, GENRE_WIKI, GLINK, WIKI
from discogs_curated import COLLAB_D, SAME_D, INFL_D
SAME = SAME + SAME_D; INFL = INFL + INFL_D

D = sys.argv[2]
recs = json.load(open(D + '/records.json'))
old = json.load(open(sys.argv[1] + '/connections.orig.json'))
have = set(a for r in recs for a in str(r['artists']).split('|') if a)
genres = set(r['genre'] for r in recs)

def known(n):
    if n not in have and n not in OUTSIDE:
        raise SystemExit('Unknown artist: ' + n)

out, seen = [], {}
def add(e):
    k = (e['type'],) + tuple(sorted([e['source'], e['target']]))
    if e['type'] == 'Influence': k = (e['type'], e['source'], e['target'])
    if k in seen: return
    seen[k] = e; out.append(e)

# existing links from the first build
for l in old:
    t = {'On a record together': 'Collaboration', 'Same people': 'Same people', 'Influence / homage': 'Influence'}[l['type']]
    e = {'source': l['source'], 'target': l['target'], 'type': t, 'note': l['note']}
    if t == 'Collaboration':
        r = next((r for r in recs if r['title'] == l['note'] and l['source'] in r['artists'].split('|')), None)
        e.update(where='credited', note='Credited together on ' + l['note'])
        if r: e.update(release=r['title'], release_id=r['release_id'])
    else:
        e['where'] = 'in'
    add(e)

for a, b, what, rel in COLLAB:
    known(a); known(b)
    e = {'source': a, 'target': b, 'type': 'Collaboration', 'note': what, 'where': 'outside'}
    if rel:
        cand = [r for r in recs if rel.lower() in r['title'].lower() and ({a, b} & set(r['artists'].split('|')))]
        r = min(cand, key=lambda r: len(r['title'])) if cand else None
        if r: e.update(where='owned', release=r['title'], release_id=r['release_id'])
        else: print('not owned:', a, b, rel)
    add(e)

byid = {r['release_id']: r for r in recs}
for a, b, what, rid in COLLAB_D:
    known(a); known(b)
    r = byid[rid]
    add({'source': a, 'target': b, 'type': 'Collaboration', 'note': what, 'where': 'owned', 'release': r['title'], 'release_id': rid})

for a, b, what in SAME:
    known(a); known(b)
    add({'source': a, 'target': b, 'type': 'Same people', 'note': what, 'where': 'outside' if (a in OUTSIDE or b in OUTSIDE) else 'in'})
for a, b, what in INFL:
    known(a); known(b)
    add({'source': a, 'target': b, 'type': 'Influence', 'note': what, 'where': 'outside' if (a in OUTSIDE or b in OUTSIDE) else 'in'})

used = set(x for e in out for x in (e['source'], e['target']))
for n in OUTSIDE:
    if n not in used: print('outside artist never linked:', n)
artists = {n: {'outside': True, 'genre': g, 'wiki': w, 'about': d} for n, (g, w, d) in OUTSIDE.items() if n in used}
for n in have:
    artists[n] = {'wiki': WIKI.get(n, n)} if n not in WIKI or WIKI[n] else {'wiki': None}

gnodes = [{'id': g, 'outside': False, 'wiki': GENRE_WIKI.get(g)} for g in sorted(genres) if g != 'Unsorted']
gnodes += [{'id': g, 'outside': True, 'wiki': w} for g, w in OUT_GENRES.items()]
ids = set(n['id'] for n in gnodes)
for f, t, *_ in GLINK:
    assert f in ids and t in ids, (f, t)
glinks = [{'source': f, 'target': t, 'note': n, 'examples': ex} for f, t, n, ex in GLINK]

json.dump(out, open(D + '/connections.json', 'w'), ensure_ascii=False, indent=0)
json.dump(artists, open(D + '/artists.json', 'w'), ensure_ascii=False, indent=0)
json.dump({'nodes': gnodes, 'links': glinks}, open(D + '/genres.json', 'w'), ensure_ascii=False, indent=0)
from collections import Counter
print(len(out), Counter((e['type'], e['where']) for e in out))
print('outside artists', sum(1 for a in artists.values() if a.get('outside')), 'genre links', len(glinks))

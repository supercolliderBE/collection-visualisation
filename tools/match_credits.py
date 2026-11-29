"""Find collaborations between collection artists from Discogs release credits.

Input: a JSON dump {release_id: {t, a, x, tr}} fetched from api.discogs.com/releases/<id>
  t  = title
  a  = release artists [name, id, join]
  x  = release credits [name, id, role, tracks]
  tr = tracks with credits [title, artists[[name,id,join]], credits[[name,id,role]]]
Output: candidate pairs with evidence, written to tools/discogs_pairs.json
"""
import json, re, sys
from collections import defaultdict

root = sys.argv[1]
dump = json.load(open(sys.argv[2]))
recs = json.load(open(root + '/records.json'))
have = set(a for r in recs for a in str(r['artists']).split('|') if a)
norm = lambda s: re.sub(r'\s*\(\d+\)$', '', s or '').strip()
canon = {norm(a).lower(): a for a in have}
# the export spells some names differently from Discogs credits
canon.update({'el-p': 'El-P', 'rjd2': 'RJD2'})
find = lambda n: canon.get(norm(n).lower())

KEEP = re.compile(r'remix|featuring|vocals|voice|rap|producer|production|co-producer|scratches|guitar|bass|drums|keyboards|piano|synth|programmed|arranged|edited by|re-edit|mixed by|written|performer|percussion|saxophone|trumpet|strings|cello|violin|harp', re.I)
SKIP = re.compile(r'lacquer|mastered|design|photograph|art direction|liner notes|artwork|layout|management|a&r|executive|legal|booking|plated|pressed|lacquer|cover|illustration|copyright', re.I)

def kind(role):
    r = role.lower()
    if 'remix' in r: return 'remixed'
    if 'featur' in r or 'vocal' in r or 'rap' in r or 'voice' in r: return 'sang or rapped on'
    if 'produc' in r: return 'produced'
    if 'scratch' in r: return 'scratched on'
    if 'mixed by' in r: return 'mixed'
    if 'written' in r: return 'co-wrote'
    if 'edit' in r: return 'edited'
    return 'played on'

pairs = defaultdict(list)
by_id = {str(r['release_id']): r for r in recs}
for rid, d in dump.items():
    rel = by_id.get(str(rid))
    title = d.get('t') or (rel or {}).get('title', '')
    main = [find(a[0]) for a in d.get('a', [])]
    is_various = any(norm(a[0]).lower() == 'various' for a in d.get('a', []))
    main = [m for m in main if m]
    # release-level credits apply to the main artists (not on compilations, where they belong to single tracks)
    if not is_various:
        for name, _id, role, tracks in d.get('x', []):
            c = find(name)
            if not c or SKIP.search(role) or not KEEP.search(role) or 'mixed by' in role.lower(): continue
            for m in main:
                if m != c: pairs[tuple(sorted((c, m)))].append({'who': c, 'did': kind(role), 'role': role, 'to': m, 'track': tracks or '', 'release': title, 'release_id': rid})
    for ttitle, tartists, tcredits in d.get('tr', []):
        ta = [find(a[0]) for a in tartists]
        ta = [t for t in ta if t] or ([] if is_various else main)
        # several credited track artists (e.g. "X feat. Y", "X & Y")
        names = [find(a[0]) for a in tartists]
        joins = [a[2] for a in tartists]
        for i, n in enumerate(names):
            for j in range(i + 1, len(names)):
                if n and names[j] and n != names[j]:
                    pairs[tuple(sorted((n, names[j])))].append({'who': names[j], 'did': 'featured with', 'role': (joins[i] or '&').strip(), 'to': n, 'track': ttitle, 'release': title, 'release_id': rid})
        for name, _id, role in tcredits:
            c = find(name)
            if not c or SKIP.search(role) or not KEEP.search(role): continue
            for t in ta:
                if t != c: pairs[tuple(sorted((c, t)))].append({'who': c, 'did': kind(role), 'role': role, 'to': t, 'track': ttitle, 'release': title, 'release_id': rid})

out = [{'a': a, 'b': b, 'evidence': ev} for (a, b), ev in sorted(pairs.items(), key=lambda kv: -len(kv[1]))]
json.dump(out, open(root + '/tools/discogs_pairs.json', 'w'), ensure_ascii=False, indent=1)
print(len(out), 'pairs')
for p in out[:80]:
    e = p['evidence'][0]
    print(f"{p['a']} — {p['b']}: {e['who']} {e['did']} {e['to']} ({e['role']}) on '{e['track'] or e['release']}' [{len(p['evidence'])}]")

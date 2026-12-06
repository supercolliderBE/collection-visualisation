"""Build records.json from a Discogs collection CSV export.

Existing records keep their curated fields; new rows are derived from the CSV.
Usage: python3 tools/make_records.py <export.csv> .
"""
import csv, json, re, sys
sys.path.insert(0, 'tools')

def clean(a):
    return re.sub(r'\s*\(\d+\)$', '', a.strip()).replace('’', "'")

def medium(f):
    t = f.split(',')[0]
    if re.search(r'Cass', t): return 'Cassette'
    if re.search(r'DVD|Blu-ray', t): return 'DVD / Blu-ray'
    if re.search(r'CD|SACD', t): return 'CD'
    if re.search(r'LP|"|Vinyl|Flexi|Lathe|Acetate', t): return 'Vinyl'
    if 'File' in t: return 'File'
    return 'Vinyl' if re.search(r'LP|"', f) else 'CD'

def size(f, m):
    if m != 'Vinyl': return m
    t = f.split(',')[0]
    if '7"' in t: return '7"'
    if '10"' in t: return '10"'
    return '12" / LP'

def kind(f):
    if re.search(r'\bBox\b', f): return 'Box set'
    if re.search(r'\b(Comp|Mixed|P/Mixed)\b', f): return 'Compilation / Mix'
    if re.search(r'\bAlbum\b|\bMiniAlbum\b|\bLP\b', f): return 'Album'
    if re.search(r'\b(Single|EP|Maxi)\b|7"|10"|12"', f): return 'Single / EP'
    return 'Album'

SPLIT_ALWAYS = r'(?i) feat\. | featuring | ft\. | presents | vs\.? | versus | / | ● | \+ | · | \| | x |, '
def split_artists(a, known):
    if a in ('Various', 'Unknown Artist'): return []
    if clean(a) in known: return [clean(a)]
    parts = []
    for p in re.split(SPLIT_ALWAYS, a):
        p = clean(p)
        if not p: continue
        if p in known: parts.append(p); continue
        sub = [clean(x) for x in re.split(r' & | And | With | with | Und ', p)]
        parts += sub if len(sub) > 1 and any(s in known for s in sub) else [p]
    seen = []
    for p in parts:
        if p and p not in seen: seen.append(p)
    return seen


if __name__ == '__main__':
    from collections import Counter
    from genres_new import LABEL, ARTIST
    LABEL = {clean(k): v for k, v in LABEL.items()}
    src, D = sys.argv[1], sys.argv[2]
    rows = list(csv.DictReader(open(src, encoding='utf-8')))
    old = json.load(open(D + '/records.json'))
    oldby = {}
    for r in old: oldby.setdefault(r['release_id'], []).append(r)
    known = set(a for r in old for a in r['artists'].split('|') if a)
    solo = set(clean(r['Artist']) for r in rows if not re.search(r' & | And |/|,| With ', r['Artist']))
    K = known | solo
    agen = {}
    for r in old:
        for a in r['artists'].split('|'):
            if a: agen.setdefault(a, Counter())[r['genre']] += 1
    extra = json.load(open('tools/genres_discogs.json')) if __import__('os').path.exists('tools/genres_discogs.json') else {}
    def genre_of(arts, label, rid):
        for a in arts:
            if a in agen: return agen[a].most_common(1)[0][0]
            if a in ARTIST: return ARTIST[a]
        if label in LABEL: return LABEL[label]
        return extra.get(str(rid))
    out, todo, used = [], [], Counter()
    for row in rows:
        rid = int(row['release_id'])
        if rid in oldby and used[rid] < len(oldby[rid]):
            out.append(dict(oldby[rid][used[rid]])); used[rid] += 1; continue
        f = row['Format']; m = medium(f)
        arts = split_artists(row['Artist'], K)
        label = clean(row['Label'].split(',')[0])
        y = int(row['Released'] or 0) or None
        g = genre_of(arts, label, rid)
        if not g: todo.append(rid); g = 'Unsorted'
        out.append({'release_id': rid, 'artist': clean(row['Artist']) if not arts or len(arts) == 1 else re.sub(r'\s*\(\d+\)', '', row['Artist']),
                    'artists': '|'.join(arts), 'title': row['Title'], 'label': label, 'year': y, 'format': f,
                    'medium': m, 'has_cd': m == 'Vinyl' and bool(re.search(r'\bCD\b', f)), 'size': size(f, m),
                    'kind': kind(f), 'genre': g})
    for i, r in enumerate(out, 1): r['n'] = i
    json.dump(out, open(D + '/records.json', 'w'), ensure_ascii=False, indent=0)
    json.dump(todo, open('/tmp/genre_todo.json', 'w'))
    print(len(out), 'records;', len(todo), 'need a Discogs lookup')
    print(Counter(r['genre'] for r in out))

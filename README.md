# Record Collection

An interactive map of a record collection: who connects to whom, where the styles come from, every record by year, and the full catalogue with links to Discogs and Wikipedia.

It's a static site with no build step. Everything is served as-is.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The page: layout, styles and charts (D3 from cdnjs) |
| `records.json` | Every record from the Discogs export, with medium, format and genre |
| `connections.json` | Artist links: collaborations, same people, influences |
| `artists.json` | Wikipedia titles for artists, and the artists outside the collection |
| `history.json` | The genre history: 90 styles with dates, places, key figures, landmark records and influence links |
| `tools/` | Scripts and curated data that rebuild the JSON files |

## Rebuilding the data

```
python3 tools/make_data.py tools .      # connections.json and artists.json, from tools/curated.py
python3 tools/make_history.py .         # history.json, from tools/history.py
```

Both scripts check that every artist name they use exists in `records.json`.

## How the data was put together

- **Records:** titles, labels, formats and years come from a Discogs export of 25 November 2026. Medium and format are read from the Discogs format field, and a vinyl edition with a bonus CD counts as vinyl.
- **Collaborations:** credited collaborations come from the artist credits, split at "&", "feat.", "/", "vs." and similar. Collaborations outside the credits (guest singers, producers, remixes, side projects) were added by hand from general music knowledge. Where one appears on a record in the collection, it links to that release. Everything else is marked as outside the collection.
- **Curated tags:** genres (one per artist), same-people links, influence links, outside artists and the genre history are curated from general music knowledge. Treat them as a well-informed starting point rather than a reference work. Dates in the genre history are the approximate point most histories date a style from.
- **External links:** Wikipedia links go to the matching article where one exists and fall back to a Wikipedia search. Discogs artist and label links open a Discogs search, because the export has no artist or label IDs. Release links go to the exact pressing.

## Run it locally

The page loads its JSON with `fetch`, so open it through a local server rather than by double-clicking:

```
python3 -m http.server 8000
```

Then visit http://localhost:8000.

## Updating

1. Edit the data or the page.
2. Commit and push to `main`.

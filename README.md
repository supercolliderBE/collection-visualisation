# My Music Collection

An interactive map of my record collection: who connects to whom, how genres feed each other, every record by year, and the full catalogue with links to Discogs and Wikipedia.

It's a static site with no build step. It is served as-is by GitHub Pages.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The page: layout, styles and charts (D3 from cdnjs) |
| `records.json` | Every record from the Discogs export, with medium, format and genre |
| `connections.json` | Artist links: collaborations, same people, influences |
| `artists.json` | Wikipedia titles for artists, and the artists outside the collection |
| `genres.json` | The genre lineage map: genres, roots and influence arrows |
| `tools/` | Scripts that rebuild the connection data (`python3 tools/make_data.py tools .`) |

## Run it locally

The page loads its JSON with `fetch`, so open it through a local server rather than by double-clicking:

```
python3 -m http.server 8000
```

Then visit http://localhost:8000.

## Updating

1. Edit the data or the page.
2. Commit and push to `main`.
3. GitHub Pages republishes within a minute or two.

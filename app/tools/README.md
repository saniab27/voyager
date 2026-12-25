# Offline puzzle preparation

Run from the repository root with Python 3.11. The frozen 2026-12-25-v1 dictionary
retains the original accepted spellings, coordinates and row order for migration.
Rebuild it with the pinned GeoNames snapshot and original allowlist.

```sh
git show fb51698:app/public/places.js > /tmp/voyager-original.js
python3 -m pip download --no-deps --dest /tmp geonamescache==3.0.2
python3 app/tools/import_places.py /tmp/geonamescache-3.0.2-py3-none-any.whl /tmp/voyager-original.js
```

Columns are display name, region, latitude, longitude, stable ID, normalized spelling
and familiarity tier. Cities use GeoNames IDs matched by display name and coordinates
rounded to three decimals. [GeoNames](https://www.geonames.org/) data is filtered and
adapted under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
Country and territory points retain the demo's Google Public Data coordinates.
US states and continents retain approximate points. These use scoped IDs.
No new aliases or disputed-region changes are introduced in v1. Keep this snapshot
immutable when publishing future versions. The date is the dictionary build date.

Tier 0 includes regions and selected cities. Tier 1 adds capitals and large cities.
Tier 2 includes every remaining accepted location. These are editorial starting
points requiring playtesting. All tiers are accepted during play.

Generate candidates with `python3 -B app/tools/generate.py --seed 20261225 --count 10`.
The seed controls tie order and examples. Clue pairs use opposite sides and exclude
corners. Generation counts unique spellings and never writes to the public folder.
Run offline tests with `python3 -B -m unittest discover -s app/tools`.

## Screening

Run `python3 -B app/tools/screen.py /tmp/screening.jsonl` with a new output path.
The first line scores the original A/S tutorial. Later lines contain candidate
clues, example spellings, and exact results per tier including route counts,
distinct spelling counts, viable opening spellings per side, dead ends and best IDs.
The proposed gate is 3 familiar completions, 10 through tier 1, at least 3 viable
tier 1 openings per side and a tier 1 route worth 75% of the full optimum.
Review the examples for regional balance and repetition before selecting boards.
The tutorial fails the familiar gate and stays outside the screened daily pool.

Reproduce the selected 50 boards with `python3 -B app/tools/select_boards.py /tmp/screening.jsonl`.
The selection is pinned to the report order, seed and dictionary version.
Archive the report outside the published site for human review before release.

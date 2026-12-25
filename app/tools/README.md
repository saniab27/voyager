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

## Daily edition and release checks

The original 50 boards start on 21 December 2026 UTC. An additional 68 start
on 9 February 2027. The combined 118 boards repeat from 18 April 2027 unless
a new batch is appended before then. All clients must use the same app version
and an accurate device clock. No sign-in or network time service is required.

Reproduce the second batch with `python3 -B app/tools/extend.py`. This can
take several minutes. The second batch requires two familiar starting choices
on every side and excludes previously used sets of four best familiar place IDs.
It has no new 5 × 4 boards because none of the candidates met all the filters.
These checks estimate familiarity. Review the actual place names with players
before release. The automated Python suite rechecks the two approachable tiers
against the saved optima. Full dictionary optimization runs during generation.
The JavaScript suite checks every board with all 24 side orders for the best route
and follows hints through a familiar solution starting from each of the four sides.

Each UTC date has its own puzzle ID. Add future editions using a new effective
date in calendar.js and preserve earlier editions and dictionary versions.
The demo archive and practice fixture are separate from the streak calendar.
First results persist in browser storage. Replays and late archive completions
cannot increase a same-day streak. Clearing site data removes local history.

From a fresh checkout, run the following checks before publishing.

```sh
npm ci
node --test app/*.test.js
python3 -B -m unittest discover -s app/tools
npm run build
npm run preview
```

Use the repository root on Vercel with the Vite build command `npm run build`
and output directory `dist`. No backend or environment variables are needed.
Check that only bundled assets, geography, puzzle data and licenses are served.
The casual client exposes the best routes. It cannot verify competitive results.

Before a public release, review the selected candidates with players and test
the preview on physical phones. Check keyboard visibility, locked corners,
restore after two letters, Hint, replay, map panning and UTC rollover. A preview
domain and a production domain have separate browser storage.

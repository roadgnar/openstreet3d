# Instructions for coding agents

You are helping someone build a real city block in open 3D data. Python 3.9+ is the only requirement. There is nothing to install.

## Quick start

```sh
python3 kit/os3d.py next --json                    # cities to work on, best first
python3 kit/os3d.py next --school "georgia tech"   # find a city by school
python3 kit/os3d.py new ga/atlanta tech-square     # create a block
python3 kit/os3d.py index                          # rebuild the lists
python3 kit/os3d.py check --json                   # must report "ok": true
python3 -m unittest discover -s kit               # only if you changed kit/
```

## Do this in order

1. Ask the person which city or school they care about, unless they already said.
2. Agree on one block, about 100 to 150 metres long. Small and right beats big and rough.
3. Search open issues and pull requests for the same block, so two people do not build it twice.
4. Run `new`, then fill in `block.json`. The fields are in [spec/README.md](spec/README.md). A full example is in `examples/tiny-block/block.json`.
5. Run `index`, then `check`. Fix every problem it lists.
6. Open a pull request from a branch with one block in it. Ask the person before you push or open anything.

## Rules

- **Never make up a fact.** Every element names its source. If you estimated something, set `"basis": "inferred"`.
- **Only use sources that allow reuse.** Do not copy or trace Google Maps, Google Street View, Apple Maps or other closed maps.
- **No faces or licence plates.** Blur them before a photo goes anywhere near this repo.
- **No private data.** No names of residents, keys, signed links or anything from behind a login.
- **No heavy files in git.** Scans, video and files over 5 MB are hosted elsewhere and linked from `sources`.
- **Do not edit** `index.json` or `cities/README.md` by hand. `index` makes them.
- **Keep the credit.** Leave the `attribution` line in place.

## Where the data is

- **Somerville, MA:** `pip install "cyvl[viz] @ git+https://github.com/roadgnar/cyvl-spatial-sdk"`, then `cyvl.load_scene("somerville")`. Photos, LiDAR, signs, markings and pavement, with no account needed.
- **Anywhere else:** try the city's open data site for building footprints, USGS 3DEP for aerial LiDAR, and OpenStreetMap for streets. OpenStreetMap uses the ODbL licence, so record that in `sources`.

## Adding a city

Create `cities/<state>/<city>/city.json` by copying a neighbour, set `status` to `planned`, then add its `[longitude, latitude]` to `site/coordinates.json`. Run `index`, `check` and `node site/build.mjs`.

## Changing the website

`node site/build.mjs` writes the site to `site/dist`. It needs Node 18+ and nothing else. City pages, the format page and the agent guide are made from the files in this repo.

## Status words

- City: `coming_soon`, `planned`, `in_progress`, `live`. For `coming_soon`, Cyvl has not mapped the city yet. People can vote for it at its `vote` link, or build a block from open data now.
- Block: `draft`, `review`, `live`. Contributors use `draft` and `review`. A maintainer sets `live`.

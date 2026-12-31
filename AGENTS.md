# Instructions for coding agents

**Building an app, game or study on a street?** Read [llms.txt](https://openstreet3d.org/llms.txt) instead. It is shorter and starts from a working example.

**Running a starter app on this computer?** Read [starters/AGENTS.md](starters/AGENTS.md).

This page is for changing the repo itself: adding a block by hand, an example, a city or a fix.

## Add a block by hand

Python 3.9+ is the only requirement. There is nothing to install.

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

- **Somerville, MA:** `pip install "openstreet3d[photos] @ git+https://github.com/roadgnar/openstreet3d#subdirectory=sdk"`, then `openstreet3d.scan("somerville")`. Photos, LiDAR, signs, markings and pavement, with no account needed.
- **Anywhere else:** `openstreet3d.open("ADDRESS")` gives federal aerial LiDAR. Also try the city's open data site for building footprints, and US Census TIGER for streets. Record each source's licence in `sources`.

## Adding a city

Create `cities/<state>/<city>/city.json` by copying a neighbour, set `status` to `planned`, then add its `[longitude, latitude]` to `cities/coordinates.json`. Run `index` and `check`.

## Adding an example

1. Make `examples/<name>/index.js`. Import only from `https://openstreet3d.org/lib/model.js` (Elm Street in full 3D) or `https://openstreet3d.org/lib/openstreet3d.js` (LiDAR for any street). Keep it under about 100 lines.
2. The page gives you a `<canvas>`, an `<output>` for one line of text, and `.actions` for buttons.
3. Add a line to `examples/examples.json`. Set `model` to `elm-street` to give it a page on the site, and `any` to true only if you ran it on another street. An Elm Street example can name its twin for other streets in `elsewhere`.
4. Run `node kit/preview.mjs` and open http://localhost:4321/<name> to try it.
5. Save a real screenshot, 1280 by 800, as `examples/pictures/<name>.webp` and a 1200 by 630 `.jpg`.

## Adding a project to the showcase

Take it from a "Show your project" issue where the person gave permission. Add an entry to `showcase/projects.json` in the shape of `showcase/project.schema.json`: a first-person hook with the main result, background, the story (built, uses, found, next), each part with its own pictures or videos, a repo link, a live link if there is one, a card picture, and any pictures or videos with captions. Use only what the person wrote or what their repo and page say. Then run `python3 kit/os3d.py check`. The fields are explained in [docs/share.mdx](docs/share.mdx).

## Changing the tools

- **Browser library:** `lib/model.js` is built from `model/src`. Run `npm ci && npm run build` in `model/`.
- **Python package:** run `python -m pytest` in `sdk/`.
- **Data in `data/cities/`:** run `node kit/layers.mjs` after, so the field tables in the docs match.
- **Street scans** are too big for git. `node kit/get-blocks.mjs` downloads them.

The files in `data/` are served at `https://openstreet3d.org/v1/` and `lib/` at `https://openstreet3d.org/lib/`, so moving or renaming one breaks what people have built. The website itself is kept in a separate repo.

## Status words

- City: `coming_soon`, `planned`, `in_progress`, `live`. For `coming_soon`, Cyvl has not mapped the city yet. You can still build a block there from open data.
- Block: `draft`, `review`, `live`. Contributors use `draft` and `review`. A maintainer sets `live`.

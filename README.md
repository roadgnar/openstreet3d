<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo/dark.svg">
    <img alt="OpenStreet3D" src="docs/logo/light.svg" width="320">
  </picture>
</h1>

[![A real street in Somerville as a 3D model](https://openstreet3d.org/assets/share.jpg)](https://openstreet3d.org)

**Open 3D data for real city streets.** LiDAR, street photos, and road conditions found by computer vision. Free for research, teaching and personal projects, including training your own models, and ready for your coding agent. Built by [Cyvl](https://cyvl.com) and contributors.

[See the examples](https://openstreet3d.org/#examples) and [read the docs](https://docs.openstreet3d.org/)

## Start in one minute

Paste this into Claude Code, Codex, Cursor or any coding agent:

```text
Help me build something on a real city street with OpenStreet3D.

1. Read https://openstreet3d.org/llms.txt
2. Ask me these, one at a time:
   - What do I want to build, and who is it for?
   - Where? One street, a neighborhood or a whole city?
   - What do I need from the street: the 3D model, signs and curbs, road scores, photos or LiDAR?
   - Is it for research, a personal project or a business?
3. Start on Elm Street in Somerville, a finished 3D street.
   Pick the closest example at https://openstreet3d.org/#examples and get it running there.
4. Then use the data for the rest of Somerville: signs, ramps, trees, road scores and more.
5. Show me it working. Help me make it mine, then move it to my own street.
6. If I need a place you don't have, or this is for a business,
   write a short summary of my answers for me to send at https://openstreet3d.org/contact/
```

Or do it yourself:

```sh
pip install "openstreet3d @ git+https://github.com/roadgnar/openstreet3d#subdirectory=sdk"
openstreet3d start robot --at "416 Broadway, Nashville TN"
```

No key and no account. It works on almost any US street.

Your agent can also search the data itself:

```sh
claude mcp add --transport http openstreet3d https://openstreet3d.org/mcp
```

## Examples

Try them on Elm Street in Davis Square, Somerville. Each one is a short file.

| Example | What it does |
| --- | --- |
| [Survey from your desk](https://openstreet3d.org/examples/survey/) ([code](examples/survey/index.js)) | Cuts a section anywhere and saves it for CAD |
| [Design a street](https://openstreet3d.org/examples/design/) ([code](examples/design/index.js)) | Adds bike lanes, parking and sidewalk, and checks the fit |
| [Test a robot](https://openstreet3d.org/examples/delivery/) ([code](examples/delivery/index.js)) | Plans a delivery route around obstacles |
| [Plan road repairs](https://openstreet3d.org/examples/road-repairs/) ([code](examples/road-repairs/index.js)) | Sizes every crack and writes the work order |

**Run one on your own computer:** clone the repo, run `python3 -m http.server 8000` and open one of the [starters](starters/): a walk across the crosswalk, a falling box, sun and shadows, LiDAR colored by height, or a street tree count checked against OpenStreetMap.

More starter code for any US street: [bike lanes](examples/bike-lanes/index.js), [flooding](examples/flood/index.js), [6G antennas](examples/antenna/index.js), [a driving game](examples/drive/index.js), [cross sections](examples/section/index.js), [distances](examples/measure/index.js) and [the shortest one](examples/look/index.js).

## What is open today

- **Somerville, Massachusetts:** a full 3D model of Elm Street, LiDAR of Davis Square, plus 5,080 road condition scores, 3,782 signs, 748 curb ramps, 2,357 trees and more. Most layers cover part of the city.
- **The rest of the US:** 3D shape from US Geological Survey flights, wherever they have an open survey.
- **94 cities supported.** [See the map](https://openstreet3d.org/#cities).

## What is in this repo

```
data/         the open data, as plain files
examples/     programs to copy
starters/     small apps to run on your own computer
lib/          the browser library, built from model/
sdk/          the Python package
docs/         the pages at docs.openstreet3d.org
cities/       every city on the list
spec/ kit/    the block format, and tools to build a block by hand
showcase/     what people made
```

## Join in

- **Made something?** [Share it](https://github.com/roadgnar/openstreet3d/issues/new?template=show-your-project.yml) and get it on the site.
- **Want a dataset or a tool?** [Open an issue](https://github.com/roadgnar/openstreet3d/issues/new/choose).
- **Want to build a block or fix something?** See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Code is [MIT](LICENSE), and the Python package in `sdk/` is [Apache 2.0](sdk/LICENSE). Our data is [CC BY-NC 4.0](LICENSE-DATA.md): use it for research, teaching and personal projects, and credit "OpenStreet3D, built by Cyvl and contributors". For commercial use, [contact us](https://openstreet3d.org/contact/). Federal data is public domain.

This is an independent project. Listing a city or school here does not mean it takes part in or endorses the project.

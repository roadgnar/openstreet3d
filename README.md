# OpenStreet3D

[![A real street in Somerville as a 3D model](site/assets/share.jpg)](https://openstreet3d.org)

**Open 3D data for real city streets.** LiDAR, street photos, and road conditions found by computer vision. Free to build on, ready for your coding agent. Built by [Cyvl](https://cyvl.com) and contributors.

[See the examples](https://openstreet3d.org/examples/) and [read the docs](https://docs.openstreet3d.org/)

## Start in one minute

Paste this into Claude Code, Codex, Cursor or any coding agent:

```text
Help me build something on a real American street with OpenStreet3D.

1. Read https://openstreet3d.org/llms.txt
2. Ask me what I want to build, and which street or address to use.
3. Start from the closest example at https://openstreet3d.org/examples/ and get it running on that street.
4. Show me it working, then help me make it mine.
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

Each one is a short file that runs in the browser. All start in Davis Square. Seven of them move to any US street.

| Example | What it does |
| --- | --- |
| [Send a delivery robot](examples/robot/index.js) | Plans a route around obstacles |
| [Make it rain](examples/flood/index.js) | Shows where water collects |
| [Place a 6G antenna](examples/antenna/index.js) | Shows what it can reach and what blocks it |
| [Drive down the street](examples/drive/index.js) | A tiny driving game |
| [Cut a section for CAD](examples/section/index.js) | Saves a street profile as a DXF |
| [Check curb ramps](examples/ramps/index.js) | Finds ramps with no warning dots |
| [Rank streets for repair](examples/repairs/index.js) | Road condition, worst first |
| [Measure anything](examples/measure/index.js) | Distance between two clicks |
| [Look around](examples/look/index.js) | The shortest one |

## What is open today

- **Somerville, Massachusetts:** a street scan of Davis Square, plus 5,080 road condition scores, 3,782 signs, 748 curb ramps, 2,357 trees and more. Most layers cover part of the city.
- **The rest of the US:** 3D shape from US Geological Survey flights, wherever they have an open survey.
- **More street scans are coming.** [See the map](https://openstreet3d.org/#cities).

## What is in this repo

```
examples/     nine programs to copy
api/          address search and the MCP server
sdk/          the Python package
site/lib/     the browser library
site/v1/      the open data, as plain files
cities/       every city on the list
spec/ kit/    the block format, and tools to build a block by hand
showcase/     what people made
```

## Join in

- **Made something?** [Share it](https://github.com/roadgnar/openstreet3d/issues/new?template=show-your-project.yml) and get it on the site.
- **Want a dataset or a tool?** [Open an issue](https://github.com/roadgnar/openstreet3d/issues/new/choose).
- **Want to build a block or fix something?** See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Code is [MIT](LICENSE), and the Python package in `sdk/` is [Apache 2.0](sdk/LICENSE). Our data is [CC BY 4.0](LICENSE-DATA.md): use it for anything, and credit "OpenStreet3D, built by Cyvl and contributors". Federal data is public domain.

This is an independent project. Listing a city or school here does not mean it takes part in or endorses the project.

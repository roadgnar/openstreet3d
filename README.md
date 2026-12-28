# OpenStreet3D

[![LiDAR scan of Davis Square in Somerville, Massachusetts](site/assets/share.png)](https://openstreet3d.com)

**America's streets in 3D, open to everyone, built one block at a time.** Built by [Cyvl](https://cyvl.ai) and contributors.

Pick a street you know. Build it. Anyone can walk it, study it or improve it.

## Start in one minute

Paste this into Claude Code, Codex, Cursor or any coding agent:

> Clone https://github.com/roadgnar/openstreet3d, read AGENTS.md, and help me build a block near my school.

Or do it by hand. You need Python 3.9 or newer and nothing else.

```sh
git clone https://github.com/roadgnar/openstreet3d
cd openstreet3d
python3 kit/os3d.py next --school "MIT"       # find your city
python3 kit/os3d.py new ma/cambridge my-street # start a block
python3 kit/os3d.py check                      # check your work
```

## Where things stand

This is day one. All 50 states and DC have a folder, and [every city on the list](cities/README.md) is either planned or coming soon. No blocks are finished yet.

**Somerville, Massachusetts is the best place to start.** Its street photos, LiDAR and street layers are already public through the [Cyvl spatial SDK](https://github.com/roadgnar/cyvl-spatial-sdk). In other cities, start by finding a good block and its open data.

## How it is organized

```
cities/ma/somerville/city.json              one city
cities/ma/somerville/blocks/<block>/        one block
spec/                                       the block format
kit/                                        find, start and check blocks
site/                                       the website, openstreet3d.com
examples/tiny-block/                        a small made up block that passes every check
index.json                                  every city and block, for machines
```

## Vote for your city

Want Cyvl to map your city sooner? [Find it in the voting list](https://github.com/roadgnar/openstreet3d/issues?q=is%3Aissue+is%3Aopen+label%3Acity-vote+sort%3Areactions-%2B1-desc) and add a thumbs up. The cities with the most votes move to the front. Not there? [Ask for it](https://github.com/roadgnar/openstreet3d/issues/new?template=request-a-city.yml).

## Ways to help

- **Build a block.** See [CONTRIBUTING.md](CONTRIBUTING.md).
- **Suggest a block.** [Open an issue](https://github.com/roadgnar/openstreet3d/issues/new/choose) with the street and why it matters.
- **Bring your class or club.** Claim your campus and split it up by block.
- **Work for a city?** [Tell us](https://github.com/roadgnar/openstreet3d/issues/new/choose) which open data we should use.

## License

Code is [MIT](LICENSE). Block data is [CC BY 4.0](LICENSE-DATA.md): use it for anything, and credit "OpenStreet3D, built by Cyvl and contributors". Outside sources keep their own terms, listed in each block.

OpenStreet3D is an independent project. It is not affiliated with or endorsed by OpenStreetMap or the OpenStreetMap Foundation. Listing a city or school here does not mean it takes part in or endorses the project.

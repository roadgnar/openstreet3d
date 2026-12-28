# Open 3D Cities

**America's streets in 3D, open to everyone, built one block at a time.** Built by [Cyvl](https://cyvl.ai) and contributors.

Pick a street you know. Build it. Anyone can walk it, study it or improve it.

## Start in one minute

Paste this into Claude Code, Codex, Cursor or any coding agent:

> Clone https://github.com/roadgnar/open-3d-cities, read AGENTS.md, and help me build a block near my school.

Or do it by hand. You need Python 3.9 or newer and nothing else.

```sh
git clone https://github.com/roadgnar/open-3d-cities
cd open-3d-cities
python3 kit/o3c.py next --school "MIT"       # find your city
python3 kit/o3c.py new ma/cambridge my-street # start a block
python3 kit/o3c.py check                      # check your work
```

## Where things stand

This is day one. All 50 states and DC have a folder, and [100 cities](cities/README.md) are planned. No blocks are finished yet.

**Somerville, Massachusetts is the best place to start.** Its street photos, LiDAR and street layers are already public through the [Cyvl spatial SDK](https://github.com/roadgnar/cyvl-spatial-sdk). In other cities, start by finding a good block and its open data.

## How it is organized

```
cities/ma/somerville/city.json              one city
cities/ma/somerville/blocks/<block>/        one block
spec/                                       the block format
kit/                                        find, start and check blocks
examples/tiny-block/                        a small made up block that passes every check
index.json                                  every city and block, for machines
```

## Ways to help

- **Build a block.** See [CONTRIBUTING.md](CONTRIBUTING.md).
- **Suggest a block.** [Open an issue](https://github.com/roadgnar/open-3d-cities/issues/new/choose) with the street and why it matters.
- **Bring your class or club.** Claim your campus and split it up by block.
- **Work for a city?** [Tell us](https://github.com/roadgnar/open-3d-cities/issues/new/choose) which open data we should use.

## License

Code is [MIT](LICENSE). Block data is [CC BY 4.0](LICENSE-DATA.md): use it for anything, and credit "Open 3D Cities, built by Cyvl and contributors". Outside sources keep their own terms, listed in each block.

This is an independent project. Listing a city or school here does not mean it takes part in or endorses the project.

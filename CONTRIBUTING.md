# Contributing

The fastest way is to let a coding agent read [AGENTS.md](AGENTS.md) and work with you. The steps are the same by hand.

1. **Pick a block.** About 100 to 150 metres of a street you know. `python3 kit/os3d.py next` lists cities.
2. **Claim it.** Open a "Build a block" issue so nobody doubles up.
3. **Build it.** `python3 kit/os3d.py new <state>/<city> <block>`, then fill in `block.json` using the [field guide](spec/README.md).
4. **Check it.** `python3 kit/os3d.py index`, then `python3 kit/os3d.py check`.
5. **Send it.** Open a pull request with one block in it. A maintainer reviews it.

## What gets merged

- Every element has a source that allows reuse, and guesses are marked `inferred`.
- No faces, licence plates, private data or closed map data.
- Scans, video and files over 5 MB are linked, not committed.

By contributing, you agree that your code is shared under MIT and your block data under [CC BY-NC 4.0](LICENSE-DATA.md). You also agree that Cyvl can offer your block data under other terms, including commercial licenses.

**See something private or unsafe in the repo?** Open an issue that names the file, without repeating the private detail, and we will take it down.

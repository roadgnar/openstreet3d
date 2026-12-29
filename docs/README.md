# Docs

These pages are published with [Mintlify](https://www.mintlify.com/). Settings are in `docs.json`.

To see your changes, install Node 22.20 or newer (not 25), then run this in the `docs` folder:

```sh
npx mint@latest dev
```

Before a pull request, run `npx mint@latest validate` and `npx mint@latest broken-links`.

`layers.mdx` has a table made from the data. `node kit/layers.mjs` refreshes it.

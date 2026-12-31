# Starters: instructions for coding agents

Five small apps that run on your own computer. Each folder has an `index.html`, an `index.js` and a `README.md`. There is nothing to install and no key: the pages load the library and the data from openstreet3d.org.

| Starter | What it does | Data |
| --- | --- | --- |
| `walk` | A person walks the sidewalk and crosses at the crosswalk | Elm Street 3D model |
| `drop-box` | Drop a box and let it fall and settle on the real ground | Elm Street 3D model |
| `shadows` | The sun's shadows for any day and time, with a slider | Elm Street 3D model |
| `heights` | LiDAR points colored by height, click two to measure | Davis Square LiDAR |
| `street-trees` | Find and count the street trees, and check them against OpenStreetMap | Davis Square LiDAR and OpenStreetMap |

## Run one

```sh
git clone https://github.com/roadgnar/openstreet3d
cd openstreet3d
python3 -m http.server 8000
```

Then open `http://localhost:8000/starters/<name>/`, for example http://localhost:8000/starters/walk/.

- Any static server works instead of Python, such as `npx serve .`. Browser modules do not load from a `file://` address, so it has to be served.
- Serve from the top of the repo so the links to `LICENSE-DATA.md` work. Serving one folder also works.
- The 3D model is about 12 MB and the LiDAR about 18 MB. Each page asks openstreet3d.org for its files once and the browser keeps them.
- To check one without a screen, open it in headless Chrome and wait for `<body data-ready="1">`. Errors show in the text box at the top left.

## Change one

- Read the starter's `README.md` first: it says how it works and what to try.
- The 3D model's calls are in [docs/model.mdx](../docs/model.mdx). The LiDAR library's are in [docs/browser.mdx](../docs/browser.mdx).
- Keep the credit line at the bottom of the page. Add the credit for any other data you mix in, as [LICENSE-DATA.md](../LICENSE-DATA.md) asks.
- Units are metres. In the 3D model x runs along the street, z across it and y is up. In the LiDAR x is east, y is north and z is up.

## How starters differ from examples

[examples/](../examples/) holds one-file programs that the website runs on its own page. Starters are whole pages you run yourself, so they work from a fresh clone with one command, and are the place to start your own app.

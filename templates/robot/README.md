# Robot

A delivery robot that finds its own way along the Elm Street sidewalk.

**Data:** 3D model (mesh). **Change this first:** main.js: START, SPEED and CARGO.

## Run it

```sh
npx degit roadgnar/openstreet3d/templates/robot my-app
cd my-app
python3 -m http.server 8000
```

Open http://localhost:8000. No build step and nothing to install: `npx serve` works too. Browser modules do not load from a `file://` address, so serve the folder.

Routes come from `findPath` in `https://openstreet3d.org/lib/model.js`. The first load is about 12 MB.

The data is CC BY-NC 4.0: free for research, teaching and personal projects. Keep the credit "OpenStreet3D, built by Cyvl and contributors".

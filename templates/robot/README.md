# Robot

A delivery robot that finds its own way along the Elm Street sidewalk.

**Data:** 3D model (mesh). **Change this first:** main.js: START, SPEED and CARGO.

## Try it, then make it yours

Try it live: https://openstreet3d.org/templates/robot/

```sh
mkdir my-app && cd my-app
curl -fsSO 'https://openstreet3d.org/templates/robot/{index.html,main.js,README.md}'
python3 -m http.server 8000
```

Open http://localhost:8000. No build step. `npx serve` works too, and so does `npx degit roadgnar/openstreet3d/templates/robot my-app` for the copy. Browser modules do not load from a `file://` address, so serve the folder.

Routes come from `findPath` in `https://openstreet3d.org/lib/model.js`. The first load is about 12 MB.

The data is CC BY-NC 4.0: free for research, teaching and personal projects. Keep the credit "OpenStreet3D, built by Cyvl and contributors".

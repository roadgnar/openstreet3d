# GOAT simulator

A duck boat parade down Elm Street in full 3D, and the crowd loses it. A parody.

**Data:** 3D model (mesh). **Change this first:** main.js: HERO, CHEERS and SPEED.

## Run it

```sh
npx degit roadgnar/openstreet3d/templates/goat my-app
cd my-app
python3 -m http.server 8000
```

Open http://localhost:8000. No build step and nothing to install: `npx serve` works too. Browser modules do not load from a `file://` address, so serve the folder.

A parody, for fun. Not affiliated with or endorsed by anyone named in it, any team or any league. The first load is about 12 MB.

The data is CC BY-NC 4.0: free for research, teaching and personal projects. Keep the credit "OpenStreet3D, built by Cyvl and contributors".

# GOAT simulator

A duck boat parade down Elm Street in full 3D, and the crowd loses it. A parody.

**Data:** 3D model (mesh). **Change this first:** main.js: HERO, CHEERS and SPEED.

## Try it, then make it yours

Try it live: https://openstreet3d.org/templates/goat/

```sh
mkdir my-app && cd my-app
curl -fsSO 'https://openstreet3d.org/templates/goat/{index.html,main.js,README.md}'
python3 -m http.server 8000
```

Open http://localhost:8000. No build step. `npx serve` works too, and so does `npx degit roadgnar/openstreet3d/templates/goat my-app` for the copy. Browser modules do not load from a `file://` address, so serve the folder.

A parody, for fun. Not affiliated with or endorsed by anyone named in it, any team or any league. The first load is about 12 MB.

The data is CC BY-NC 4.0: free for research, teaching and personal projects. Keep the credit "OpenStreet3D, built by Cyvl and contributors".

# GOAT parade

A duck boat parade rolls down Elm Street, a real street in full 3D, and the crowd loses it. A parody.

**Data:** Mesh: Elm Street in Somerville, MA as a full 3D model, through lib/model.js. **Change this first:** main.js: HERO, CHEERS, SPEED and FANS.

## Try it, then make it yours

Try it live: https://openstreet3d.org/templates/goat/

```sh
mkdir my-app && cd my-app
curl -fsSO 'https://openstreet3d.org/templates/goat/{index.html,main.js,style.css,README.md}'
python3 -m http.server 8000
```

Open http://localhost:8000. No build step. `npx serve` works too, and so does `npx degit roadgnar/openstreet3d/templates/goat my-app` for the copy. Browser modules do not load from a `file://` address, so serve the folder.

The street is a full 3D model of Elm Street in Somerville, MA, built from Cyvl's scan. The boat, the fans and the confetti are drawn in `main.js`, so swap in your own.

**Parody.** Not affiliated with or endorsed by anyone named. Keep it that way: no team logos, wordmarks, uniforms or photos of real people.

The data is CC BY-NC 4.0: free for research, teaching and personal projects. Keep the credit "OpenStreet3D, built by Cyvl and contributors".

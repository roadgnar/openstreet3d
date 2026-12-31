# Dashcam

Play a real drive back like a dashcam, with a passenger who will not stop talking.

**Data:** Street photos (imagery). **Change this first:** main.js: START, FPS and CHATTER.

## Try it, then make it yours

Try it live: https://openstreet3d.org/templates/dashcam/

```sh
mkdir my-app && cd my-app
curl -fsSO 'https://openstreet3d.org/templates/dashcam/{index.html,main.js,README.md}'
python3 -m http.server 8000
```

Open http://localhost:8000. No build step. `npx serve` works too, and so does `npx degit roadgnar/openstreet3d/templates/dashcam my-app` for the copy. Browser modules do not load from a `file://` address, so serve the folder.

Each photo id ends in its frame number, so the next frame is that number plus one: `/v1/photos/ID`.

The data is CC BY-NC 4.0: free for research, teaching and personal projects. Keep the credit "OpenStreet3D, built by Cyvl and contributors".

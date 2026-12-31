# Street photos

Click the map, see the real street there, walk it with the arrow keys.

**Data:** Street photos (imagery). **Change this first:** main.js: START, CAMERA and caption().

## Try it, then make it yours

Try it live: https://openstreet3d.org/templates/street-photos/

```sh
mkdir my-app && cd my-app
curl -fsSO 'https://openstreet3d.org/templates/street-photos/{index.html,main.js,README.md}'
python3 -m http.server 8000
```

Open http://localhost:8000. No build step. `npx serve` works too, and so does `npx degit roadgnar/openstreet3d/templates/street-photos my-app` for the copy. Browser modules do not load from a `file://` address, so serve the folder.

Photos come from `https://openstreet3d.org/v1/photos?at=LAT,LON` and `/v1/photos/ID`. Faces and plates are blurred. If no photos are open near you yet, the page says so.

The data is CC BY-NC 4.0: free for research, teaching and personal projects. Keep the credit "OpenStreet3D, built by Cyvl and contributors".

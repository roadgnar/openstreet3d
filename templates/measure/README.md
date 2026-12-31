# Measure

Click two points for a real distance, in feet, metres and golden retrievers.

**Data:** LiDAR (point cloud). **Change this first:** main.js: AT and UNITS.

## Try it, then make it yours

Try it live: https://openstreet3d.org/templates/measure/

```sh
mkdir my-app && cd my-app
curl -fsSO 'https://openstreet3d.org/templates/measure/{index.html,main.js,README.md}'
python3 -m http.server 8000
```

Open http://localhost:8000. No build step. `npx serve` works too, and so does `npx degit roadgnar/openstreet3d/templates/measure my-app` for the copy. Browser modules do not load from a `file://` address, so serve the folder.

Add `#at=LAT,LON` to the address to measure another street. Units are metres underneath.

The data is CC BY-NC 4.0: free for research, teaching and personal projects. Keep the credit "OpenStreet3D, built by Cyvl and contributors".

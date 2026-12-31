# Measure

Click two points for a real distance, in feet, metres and golden retrievers.

**Data:** LiDAR (point cloud). **Change this first:** main.js: AT and UNITS.

## Run it

```sh
npx degit roadgnar/openstreet3d/templates/measure my-app
cd my-app
python3 -m http.server 8000
```

Open http://localhost:8000. No build step and nothing to install: `npx serve` works too. Browser modules do not load from a `file://` address, so serve the folder.

Add `#at=LAT,LON` to the address to measure another street. Units are metres underneath.

The data is CC BY-NC 4.0: free for research, teaching and personal projects. Keep the credit "OpenStreet3D, built by Cyvl and contributors".

# Drive

A box car on a real street measured with LiDAR. Everything you hit was really there.

**Data:** LiDAR (point cloud). **Change this first:** main.js: AT, TOP_SPEED and EXCUSES.

## Run it

```sh
npx degit roadgnar/openstreet3d/templates/drive my-app
cd my-app
python3 -m http.server 8000
```

Open http://localhost:8000. No build step and nothing to install: `npx serve` works too. Browser modules do not load from a `file://` address, so serve the folder.

The street comes from `https://openstreet3d.org/lib/openstreet3d.js`. Try another one: add `#at=LAT,LON` to the address.

The data is CC BY-NC 4.0: free for research, teaching and personal projects. Keep the credit "OpenStreet3D, built by Cyvl and contributors".

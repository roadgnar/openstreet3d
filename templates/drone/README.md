# Drone

Fly over any US address. The LiDAR is colored by height.

**Data:** LiDAR (point cloud). **Change this first:** main.js: ADDRESS, SPEED and START_HEIGHT.

## Run it

```sh
npx degit roadgnar/openstreet3d/templates/drone my-app
cd my-app
python3 -m http.server 8000
```

Open http://localhost:8000. No build step and nothing to install: `npx serve` works too. Browser modules do not load from a `file://` address, so serve the folder.

Addresses go through `https://openstreet3d.org/v1/find.json`. Most US places have aerial LiDAR, so there are roofs and trees but no storefronts.

The data is CC BY-NC 4.0: free for research, teaching and personal projects. Keep the credit "OpenStreet3D, built by Cyvl and contributors".

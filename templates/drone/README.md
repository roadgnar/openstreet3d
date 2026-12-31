# Drone

Fly over any US address. The LiDAR is colored by height.

**Data:** LiDAR (point cloud). **Change this first:** main.js: ADDRESS, SPEED and START_HEIGHT.

## Try it, then make it yours

Try it live: https://openstreet3d.org/templates/drone/

```sh
mkdir my-app && cd my-app
curl -fsSO 'https://openstreet3d.org/templates/drone/{index.html,main.js,README.md}'
python3 -m http.server 8000
```

Open http://localhost:8000. No build step. `npx serve` works too, and so does `npx degit roadgnar/openstreet3d/templates/drone my-app` for the copy. Browser modules do not load from a `file://` address, so serve the folder.

Addresses go through `https://openstreet3d.org/v1/find.json`. Most US places have aerial LiDAR, so there are roofs and trees but no storefronts.

The data is CC BY-NC 4.0: free for research, teaching and personal projects. Keep the credit "OpenStreet3D, built by Cyvl and contributors".

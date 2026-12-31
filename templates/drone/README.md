# Drone

Fly a drone over a real street in true color, or type any US address and fly there.

**Data:** Point clouds: Cyvl's street LiDAR of Davis Square, or federal aerial LiDAR for any US address, through lib/openstreet3d.js. **Change this first:** main.js: START, SPEED, CLIMB and START_HEIGHT.

## Try it, then make it yours

Try it live: https://openstreet3d.org/templates/drone/

```sh
mkdir my-app && cd my-app
curl -fsSO 'https://openstreet3d.org/templates/drone/{index.html,main.js,style.css,README.md}'
python3 -m http.server 8000
```

Open http://localhost:8000. No build step. `npx serve` works too, and so does `npx degit roadgnar/openstreet3d/templates/drone my-app` for the copy. Browser modules do not load from a `file://` address, so serve the folder.

It starts over Davis Square in Somerville, MA, Cyvl's own street scan in true color. Type an address and it goes through `https://openstreet3d.org/v1/find.json`, then opens federal aerial LiDAR there: roofs and trees, but no storefronts. Real drones stay under 400 ft; the readout tells you when you're over.

The data is CC BY-NC 4.0: free for research, teaching and personal projects. Keep the credit "OpenStreet3D, built by Cyvl and contributors".

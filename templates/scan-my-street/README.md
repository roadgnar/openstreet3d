# Scan my street

See how a street gets captured, watch it get laser-scanned, then step inside its real 360 photo.

**Data:** Fused: 360 street photos from `/v1/photos` and federal aerial LiDAR, through lib/openstreet3d.js. **Change this first:** main.js: SPOTS, LIDAR, RADIUS, REVEAL, TOUR and TRUE_COLOR.

## Try it, then make it yours

Try it live: https://openstreet3d.org/templates/scan-my-street/

```sh
mkdir my-app && cd my-app
curl -fsSO 'https://openstreet3d.org/templates/scan-my-street/{index.html,main.js,style.css,README.md}'
python3 -m http.server 8000
```

Open http://localhost:8000. No build step. `npx serve` works too, and so does `npx degit roadgnar/openstreet3d/templates/scan-my-street my-app` for the copy. Browser modules do not load from a `file://` address, so serve the folder.

## What it does

1. **How it's captured** (about 20 seconds, Skip any time). On the real street, a mapping car drives past with a sensor pod on its roof. Its laser spins and the points build up behind it; its cameras take 360 photos along the way, each one flashing where it was taken; then the photos and points line up. One short caption per beat says what LiDAR and 360 photos are, in plain words. It runs once, on the first spot; "How it's captured" plays it again.
2. **Watch the scan.** The whole block gets scanned in: a scan line sweeps across and the points drop into place, glowing by height. Captions follow along: "Laser scan: 565,608 points", "Diving to street level", "Real street photo, Oct 2026".
3. **Step inside.** The camera dives to the street and the nearest 360 photo dissolves in, then slowly pans.

Then pick another spot. Only places with real street photos are offered. The list comes from the live scans at `https://openstreet3d.org/v1/scans.json`, grouped by city: Cambridge today (Harvard, Kendall, Central, Inman and Porter Squares, and MIT on Mass Ave). A new city shows up on its own when its scan goes live, with one spot at its middle until you add named ones to `SPOTS`.

"Copy link" copies the page address with `?at=lat,lon`, so the link opens the same spot. A link to anywhere else opens the nearest listed spot and says so. Nothing is uploaded.

`LIDAR` picks where the points come from. Today that is federal aerial LiDAR (USGS 3DEP), which has roofs and trees but not storefronts. When street-level scan LiDAR streams to pages, point `LIDAR` at it and nothing else changes. The points are colored by height, not by their measured color, so LiDAR without color looks just as good. Set `TRUE_COLOR = true` to let them settle into their measured color where the LiDAR has one.

The car and its sensor pod in the walkthrough are drawn in `main.js` from simple shapes: a generic design, not any real product.

## Credits

- **Street photos:** OpenStreet3D, built by Cyvl and contributors. CC BY-NC 4.0.
- **LiDAR:** US Geological Survey 3DEP (public domain).
- **Rendering:** three.js (MIT), with its bloom pass.

The data is CC BY-NC 4.0: free for research, teaching and personal projects. Keep the credit "OpenStreet3D, built by Cyvl and contributors".

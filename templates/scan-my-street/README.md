# Scan my street

Pick a street and watch it get scanned. The LiDAR falls into place under a sweeping scan line, glowing by height. The camera dives to the street and the real 360 photo dissolves in, bringing the real color. Record it as a 9:16 video and post it.

**Data:** Fused: Cyvl's 360 street photos from `/v1/photos` and federal aerial LiDAR, through lib/openstreet3d.js. **Change this first:** main.js: SPOTS, LIDAR, RADIUS, REVEAL and TRUE_COLOR.

## Try it, then make it yours

Try it live: https://openstreet3d.org/templates/scan-my-street/

```sh
mkdir my-app && cd my-app
curl -fsSO 'https://openstreet3d.org/templates/scan-my-street/{index.html,main.js,style.css,README.md}'
python3 -m http.server 8000
```

Open http://localhost:8000. No build step. `npx serve` works too, and so does `npx degit roadgnar/openstreet3d/templates/scan-my-street my-app` for the copy. Browser modules do not load from a `file://` address, so serve the folder.

## What it does

1. **Pick a spot.** Only places with real street photos are offered. The list comes from the live scans at `https://openstreet3d.org/v1/scans.json`, grouped by city: Cambridge today (Harvard, Kendall, Central, Inman and Porter Squares, and MIT on Mass Ave). A new city shows up on its own when its scan goes live, with one spot at its middle until you add named ones to `SPOTS`.
2. **Watch the reveal** (about 8 seconds). It starts high over a dark scene, a scan line sweeps across and the points drop into place, glowing in a color for their height. The camera dives to the street and the nearest 360 photo dissolves in, then slowly pans. Captions say what's happening: "Laser scan: 565,608 points", "Diving to street level", "Real street photo, Oct 2026". A strip of three steps (pick a spot, watch the scan, share the video) lights up as it goes.
3. **Record it.** "Record 9:16 video" replays the reveal and saves it as a vertical video (MP4 where the browser can, WebM otherwise) with the place name and "openstreet3d.org" on it. On a phone it opens the share sheet.
4. **Share the link.** "Copy link" copies the page address with `?at=lat,lon`, so the link opens on the same spot. A link to anywhere else opens the nearest spot in the list and says so. Nothing is uploaded.

`LIDAR` picks where the points come from. Today that is federal aerial LiDAR (USGS 3DEP), which has roofs and trees but not storefronts. When Cyvl's street LiDAR streams to pages, point `LIDAR` at it and nothing else changes. The points are colored by height, not by their measured color, so LiDAR without color looks just as good. Set `TRUE_COLOR = true` to let them settle into their measured color where the LiDAR has one.

## Credits

- **Street photos:** OpenStreet3D, built by Cyvl and contributors. CC BY-NC 4.0.
- **LiDAR:** US Geological Survey 3DEP (public domain).
- **Rendering:** three.js (MIT), with its bloom pass.

The data is CC BY-NC 4.0: free for research, teaching and personal projects. Keep the credit "OpenStreet3D, built by Cyvl and contributors".

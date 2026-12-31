# Scan my street

See how a street becomes 3D in a 40-second film, watch a real street get laser-scanned, then step inside its real 360 photo.

**Data:** Fused: 360 street photos from `/v1/photos` and street-scan LiDAR (streamed where there is a scan, federal aerial LiDAR elsewhere), through lib/openstreet3d.js. The film uses the Elm Street 3D model and the Davis Square street scan, through lib/model.js. **Change this first:** main.js: SPOTS, LIDAR, RADIUS, REVEAL, FILM and TRUE_COLOR; film.js: BEATS and CAPTIONS.

## Try it, then make it yours

Try it live: https://openstreet3d.org/templates/scan-my-street/

```sh
mkdir my-app && cd my-app
curl -fsSO 'https://openstreet3d.org/templates/scan-my-street/{index.html,main.js,film.js,style.css,README.md}'
python3 -m http.server 8000
```

Open http://localhost:8000. No build step. `npx serve` works too, and so does `npx degit roadgnar/openstreet3d/templates/scan-my-street my-app` for the copy. Browser modules do not load from a `file://` address, so serve the folder.

## What it does

1. **How it's captured** (about 40 seconds; Skip or Esc any time). A short film on Elm Street in Somerville, Massachusetts:

   | Seconds | What you see |
   | --- | --- |
   | 0 to 4.6 | A car with a sensor on its roof drives out of the dark, headlights on. |
   | 4.6 to 13 | The sensor's laser spins and fires. Each beam stops where it hits something, and points appear there, glowing, then settle into a blue to yellow color by how strongly they reflect. |
   | 13 to 19 | The camera cranes up to the whole point cloud of the street. |
   | 19 to 27 | The sensor's cameras take a 360 photo every few metres: a flash, then a glass sphere holding the view from that spot. A wave of true color spreads out from each one over the points. |
   | 27 to 35 | The points mold into the finished 3D street. From the car outward, they snap to a grid, glow and melt away as the textured walls, windows, signs and trees grow in behind a glowing edge, and the golden-hour sky fades in. |
   | 35 to 46 | The car drives off down Elm Street into the low sun. The title "Every street, in 3D." ends it, with "Pick a spot". |

   One short caption per beat says what LiDAR and 360 photos are, in plain words. The film plays on a first visit only (set `FILM` in main.js to `'always'` or `'never'`), never for a `?at=` link or for people whose browser asks for less motion. "How it's captured" plays it again.

   What is real: the LiDAR is the published Davis Square street scan, and the finished street is the published Elm Street model with its photo textures. The model's own block has no published scan yet, so its points are sampled from the model's surfaces and colored from its photos. The photo spots are spaced evenly along the drive to show how photos are taken: the real photo positions on this street are not public yet. The car and its hard-hat sensor are modelled in film.js from three.js shapes. The film loads about 25 MB, so it waits while it loads and draws smaller on slower graphics chips to stay smooth.

2. **Watch the scan.** The whole block gets scanned in: a scan line sweeps across and the points drop into place, glowing by height. Captions follow along: "Laser scan: 565,608 points", "Diving to street level", "Real street photo, Oct 2026".
3. **Step inside.** The camera dives to the street and the nearest 360 photo dissolves in, then slowly pans.

Then pick another spot. Only places with real street photos are offered. The list comes from the live scans at `https://openstreet3d.org/v1/scans.json`, grouped by city: Cambridge today (Harvard, Kendall, Central, Inman and Porter Squares, and MIT on Mass Ave). A new city shows up on its own when its scan goes live, with one spot at its middle until you add named ones to `SPOTS`.

"Copy link" copies the page address with `?at=lat,lon`, so the link opens the same spot. A link to anywhere else opens the nearest listed spot and says so. Nothing is uploaded.

`LIDAR` picks where the points come from. With `lidar: 'scan'` it streams street-level scan LiDAR where there is a scan (storefronts, curbs and signs, read a piece at a time from a Potree 2.0 folder), and falls back to federal aerial LiDAR (USGS 3DEP: roofs and trees, no storefronts) everywhere else. Drop `lidar: 'scan'` to always use aerial. The points are colored by height, not by their measured color, so LiDAR without color looks just as good. Set `TRUE_COLOR = true` to let them settle into their measured color where the LiDAR has one.


## Credits

- **Street photos:** OpenStreet3D, built by Cyvl and contributors. CC BY-NC 4.0.
- **LiDAR:** US Geological Survey 3DEP (public domain). The film: the Davis Square street scan and the Elm Street 3D model, from OpenStreet3D.
- **Rendering:** three.js (MIT), with its bloom pass.

The data is CC BY-NC 4.0: free for research, teaching and personal projects. Keep the credit "OpenStreet3D, built by Cyvl and contributors".

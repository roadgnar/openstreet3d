# Scan my street

Watch a real street get laser-scanned, then step inside its real 360 photo.

**Data:** Fused: 360 street photos from `/v1/photos` and street-scan LiDAR from `/v1/lidar`, through lib/openstreet3d.js. **Change this first:** main.js: SPOTS, LIDAR, RADIUS, REVEAL and TRUE_COLOR.

## Try it, then make it yours

Try it live: https://openstreet3d.org/templates/scan-my-street/

```sh
mkdir my-app && cd my-app
curl -fsSO 'https://openstreet3d.org/templates/scan-my-street/{index.html,main.js,ramps.js,style.css,README.md}'
python3 -m http.server 8000
```

Open http://localhost:8000. No build step. `npx serve` works too, and so does `npx degit roadgnar/openstreet3d/templates/scan-my-street my-app` for the copy. Browser modules do not load from a `file://` address, so serve the folder.

## What it does

1. **Watch the scan.** The block around the spot gets scanned in: a scan line sweeps across and the points drop into place, colored by height. The caption counts them: "Laser scan: 565,608 points".
2. **Step inside.** The camera dives to the street and the nearest 360 photo dissolves in, then slowly pans.

Then pick another spot. Each of the 45 spots in `SPOTS` sits on a real 360 photo. Six are in Cambridge, Massachusetts, and 18 more cities have our street-scan LiDAR around the spot too. In the last 21 cities there is no street scan yet, so the points are federal aerial LiDAR, and the caption says so. Add your own as `[group, name, lat, lon]`. A link with `?at=` opens the nearest spot. With reduced motion turned on, it skips straight to the photo and holds still.

**The look** follows the OpenStreet3D design system: Instrument Sans, the color tokens, Aqua buttons and the glass edge are copied unchanged into `style.css`, and the height colors come from its elevation ramp for a black background (`ramps.js`, also unchanged). The page is always dark: it's a night scene, and points on black add light.

## Credits

- **Street photos and LiDAR:** OpenStreet3D, built by Cyvl and contributors. CC BY-NC 4.0.
- **Rendering:** three.js (MIT), with its bloom pass.
- **Look:** the OpenStreet3D design system (`ramps.js` and the tokens in `style.css`).

The data is CC BY-NC 4.0: free for research, teaching and personal projects. Keep the credit "OpenStreet3D, built by Cyvl and contributors".

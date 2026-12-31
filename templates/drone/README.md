# Drone

Fly a detailed quadcopter over a real street in true color, under a hazy sky, or type any US address and fly there.

**Data:** Point clouds: Cyvl's street LiDAR (Davis Square, and streamed street scans in Cambridge, MA), or federal aerial LiDAR anywhere else in the US, through lib/openstreet3d.js. **Change this first:** main.js: START, SPOTS, SPEED, CLIMB and START_HEIGHT.

## Try it, then make it yours

Try it live: https://openstreet3d.org/templates/drone/

```sh
mkdir my-app && cd my-app
curl -fsSO 'https://openstreet3d.org/templates/drone/{index.html,main.js,style.css,README.md}'
python3 -m http.server 8000
```

Open http://localhost:8000. No build step. `npx serve` works too, and so does `npx degit roadgnar/openstreet3d/templates/drone my-app` for the copy. Browser modules do not load from a `file://` address, so serve the folder.

It starts over Davis Square in Somerville, MA, Cyvl's own street scan in true color. Type an address and it goes through `https://openstreet3d.org/v1/find.json`, then opens our street-scan LiDAR there if there is a scan (`lidar: 'scan'`, streamed a piece at a time), or federal aerial LiDAR if not: roofs and trees, but no storefronts. Real drones stay under 400 ft; the readout tells you when you're over.

**Keys:** W/S forward and back, A/D turn, E/Q up and down, C for the gimbal camera with its own readout (altitude, speed, heading). Leave it alone for a few seconds and it flies itself in a slow circle.

**The real street photo:** Cambridge has Cyvl's 360 street photos (more cities are coming). Tap Harvard Square or Kendall Square, press C, then hold Q to come down. Below about 26 ft and stopped, it looks up the nearest 360 photo (`/v1/photos?camera=360`, within 25 m) and fades it in around the camera, with the date and distance. Drag to look around. Fly off or climb and it fades back to the LiDAR. `PHOTO_HEIGHT` and `PHOTO_RANGE` in `main.js` set when it appears.

The drone is built in `main.js` from plain shapes, no model file: a white body, four arms with motors, spinning props with a blur disc, landing gear, nav lights and a camera on a gimbal. It banks into turns and tilts as it speeds up. The sky, the sun and the haze that hides the edge of the data are set by `SUN` and the sky shader. Nothing is branded.

The data is CC BY-NC 4.0: free for research, teaching and personal projects. Keep the credit "OpenStreet3D, built by Cyvl and contributors".

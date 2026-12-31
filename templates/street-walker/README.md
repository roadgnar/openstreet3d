# Street walker

Walk a real street in 3D, click a blue dot to step into its 360 photo, arrow keys to walk on. Click a sign in the photo to pin it onto the LiDAR and download a CSV.

**Data:** Fused: Cyvl's 360 street photos (/v1/photos, Cambridge, MA) placed in LiDAR of the same spot. **Change this first:** main.js: START, PHOTOS and CAMERA_HEIGHT.

## Try it, then make it yours

Try it live: https://openstreet3d.org/templates/street-walker/

```sh
mkdir my-app && cd my-app
curl -fsSO 'https://openstreet3d.org/templates/street-walker/{index.html,main.js,style.css,README.md}'
python3 -m http.server 8000
```

Open http://localhost:8000. No build step. `npx serve` works too, and so does `npx degit roadgnar/openstreet3d/templates/street-walker my-app` for the copy. Browser modules do not load from a `file://` address, so serve the folder.

Photos come from `https://openstreet3d.org/v1/photos?at=LAT,LON&camera=360` and `/v1/photos/ID`. Faces and plates are blurred.

Two honest approximations, both noted in `main.js`. The API gives each photo's latitude, longitude and heading, but not yet the camera's height (`position` and `rotation` are empty), so the camera stands `CAMERA_HEIGHT` metres above the ground. The middle of each 360 photo is taken to face the photo's `heading`. The 3D around the photos is the library's LiDAR for that spot (`openStreet(canvas, { at })`). The scan's own LiDAR tiles are at `/v1/lidar` as `.copc.laz` files, too big to load in a page for now.

The data is CC BY-NC 4.0: free for research, teaching and personal projects. Keep the credit "OpenStreet3D, built by Cyvl and contributors".

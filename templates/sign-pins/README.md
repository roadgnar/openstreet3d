# Sign pins

Pin every sign (or pothole you are mad about) in real street photos, download a CSV.

**Data:** Street photos (imagery). **Change this first:** main.js: START, FIRST_LABEL and the CSV columns.

## Try it, then make it yours

Try it live: https://openstreet3d.org/templates/sign-pins/

```sh
mkdir my-app && cd my-app
curl -fsSO 'https://openstreet3d.org/templates/sign-pins/{index.html,main.js,README.md}'
python3 -m http.server 8000
```

Open http://localhost:8000. No build step. `npx serve` works too, and so does `npx degit roadgnar/openstreet3d/templates/sign-pins my-app` for the copy. Browser modules do not load from a `file://` address, so serve the folder.

Photos come from `https://openstreet3d.org/v1/photos`. Pins are saved in the page only; Download CSV keeps them.

The data is CC BY-NC 4.0: free for research, teaching and personal projects. Keep the credit "OpenStreet3D, built by Cyvl and contributors".

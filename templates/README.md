# Starter templates

One polished app for each kind of data, made to be copied and changed. Each folder is `index.html`, `main.js` (short, with a `CHANGE THIS` block at the top), `style.css` and a README. There is no build step.

Try any of them live at `https://openstreet3d.org/templates/NAME/`. To make one yours:

```sh
mkdir my-app && cd my-app
curl -fsSO 'https://openstreet3d.org/templates/drone/{index.html,main.js,style.css,README.md}'
python3 -m http.server 8000      # then open http://localhost:8000
```

Or copy it from GitHub: `npx degit roadgnar/openstreet3d/templates/drone my-app`.

| Template | Data | What it does |
| --- | --- | --- |
| [scan-my-street](scan-my-street) | Fused: photos + LiDAR | A short film of how a street becomes 3D, then watch a spot get scanned and step inside its real 360 photo |
| [drone](drone) | Point cloud | Fly a detailed quadcopter over a real street in true color, or any US address. C for the gimbal camera |
| [goat](goat) | Mesh | A duck boat parade down Elm Street with hundreds of animated fans. A parody |

[templates.json](templates.json) lists them for agents. Each `main.js` starts with a `CHANGE THIS` block: start there.

To add one: a new folder with the same four files (plus an optional `assets/` folder for models it loads), one obvious thing on screen in the first 30 seconds, and a line in `templates.json`.

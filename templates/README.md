# Starter templates

Tiny apps on real street data, made to be copied and changed. Each folder is `index.html`, `main.js` (under about 60 lines) and a README. There is no build step.

Try any of them live at `https://openstreet3d.org/templates/NAME/`. To make one yours:

```sh
mkdir my-app && cd my-app
curl -fsSO 'https://openstreet3d.org/templates/drive/{index.html,main.js,README.md}'
python3 -m http.server 8000      # then open http://localhost:8000
```

Or copy it from GitHub: `npx degit roadgnar/openstreet3d/templates/drive my-app`.

| Template | Data | What it does |
| --- | --- | --- |
| [street-photos](street-photos) | Street photos | Click the map, see the real street there, walk it with the arrow keys |
| [sign-pins](sign-pins) | Street photos | Pin signs or potholes in photos, download a CSV |
| [dashcam](dashcam) | Street photos | Play a real drive back like a dashcam |
| [drive](drive) | LiDAR | A box car on a real street. Everything you hit was really there |
| [drone](drone) | LiDAR | Fly over any US address, colored by height |
| [measure](measure) | LiDAR | Click two points for a real distance, in silly units too |
| [goat](goat) | 3D model | A duck boat parade down Elm Street. A parody |
| [robot](robot) | 3D model | A delivery robot that finds its own way along the sidewalk |

[templates.json](templates.json) lists them for agents. Each `main.js` starts with a `CHANGE THIS` block: start there.

To add one: a new folder with the same three files, one obvious thing on screen in the first 30 seconds, and a line in `templates.json`.
